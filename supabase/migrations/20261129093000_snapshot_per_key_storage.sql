-- Kim Flora: store the editor snapshot one key per row.
-- Before: every autosave rewrote the whole ~30 MB published/snapshot row, which
-- saturated disk I/O, caused lock/statement timeouts and "Chưa đồng bộ".
-- After: kf_patch_snapshot writes only the changed keys into
-- kf_modular.snapshot_entries. Readers assemble the snapshot from those rows.
-- The legacy kf_content 'published/snapshot' row is refreshed by pg_cron after
-- edits have been quiet for a short while, for older cached pages only.
-- A full copy of the data before this change is in schema kf_backup (*_20261129_1620).

create table if not exists kf_modular.snapshot_state(
  id boolean primary key default true check (id),
  changed_at timestamptz not null default clock_timestamp(),
  materialized_at timestamptz
);
insert into kf_modular.snapshot_state(id) values (true) on conflict do nothing;
revoke all on kf_modular.snapshot_state from public, anon, authenticated;

alter table kf_modular.snapshot_entries alter column entry_value set compression lz4;

-- Rebuild the per-key rows from the current published snapshot (source of truth).
do $rebuild$
declare s jsonb;
begin
  select content_value into s from public.kf_content
   where content_key = 'published/snapshot' for update;
  if s is null or s->>'format' is distinct from '1' then
    raise exception 'published/snapshot missing or invalid';
  end if;
  delete from kf_modular.snapshot_entries;
  insert into kf_modular.snapshot_entries(area, entry_key, entry_value)
    select 'local', key, value from jsonb_each(coalesce(s->'local', '{}'::jsonb))
    union all
    select 'indexed', key, value from jsonb_each(coalesce(s->'indexed', '{}'::jsonb));
  update kf_modular.snapshot_state
     set changed_at = clock_timestamp(), materialized_at = clock_timestamp();
end
$rebuild$;

create or replace function kf_modular.assemble_snapshot()
returns jsonb
language sql
stable
set search_path to ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 1,
    'local', coalesce((select pg_catalog.jsonb_object_agg(e.entry_key, e.entry_value)
                         from kf_modular.snapshot_entries e where e.area = 'local'), '{}'::jsonb),
    'indexed', coalesce((select pg_catalog.jsonb_object_agg(e.entry_key, e.entry_value)
                           from kf_modular.snapshot_entries e where e.area = 'indexed'), '{}'::jsonb),
    'capturedAt', (select s.changed_at from kf_modular.snapshot_state s)
  );
$$;
revoke all on function kf_modular.assemble_snapshot() from public, anon, authenticated;

-- Admin read (browser, signed-in Kim Flora administrators only).
create or replace function public.kf_read_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
set statement_timeout to '58s'
as $$
begin
  if auth.uid() is null or not public.kf_is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return kf_modular.assemble_snapshot();
end;
$$;
revoke all on function public.kf_read_snapshot() from public, anon;
grant execute on function public.kf_read_snapshot() to authenticated;

-- Server read for the kf-guest-access Edge Function (service role only).
create or replace function public.kf_service_read_snapshot()
returns jsonb
language sql
stable
security definer
set search_path to ''
set statement_timeout to '58s'
as $$ select kf_modular.assemble_snapshot(); $$;
revoke all on function public.kf_service_read_snapshot() from public, anon, authenticated;
grant execute on function public.kf_service_read_snapshot() to service_role;

-- Same signature and validation as before; now writes only the keys that changed.
create or replace function public.kf_patch_snapshot(
  p_local jsonb default '{}'::jsonb,
  p_indexed jsonb default '{}'::jsonb,
  p_remove_local text[] default '{}'::text[],
  p_remove_indexed text[] default '{}'::text[])
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '58s'
set lock_timeout to '30s'
as $$
declare
  k text;
begin
  if auth.uid() is null or not public.kf_is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  p_local := coalesce(p_local, '{}'::jsonb);
  p_indexed := coalesce(p_indexed, '{}'::jsonb);
  p_remove_local := coalesce(p_remove_local, '{}'::text[]);
  p_remove_indexed := coalesce(p_remove_indexed, '{}'::text[]);
  if pg_catalog.jsonb_typeof(p_local) <> 'object'
     or pg_catalog.jsonb_typeof(p_indexed) <> 'object'
     or pg_catalog.octet_length(p_local::text) + pg_catalog.octet_length(p_indexed::text) > 15000000 then
    raise exception 'Invalid snapshot patch' using errcode = '22023';
  end if;
  for k in select key from pg_catalog.jsonb_each(p_local)
    union select key from pg_catalog.jsonb_each(p_indexed)
    union select pg_catalog.unnest(p_remove_local)
    union select pg_catalog.unnest(p_remove_indexed)
  loop
    if k !~* '^(kimflora_|kf_)'
      or k ~* '(^|[_:-])(auth|password|secret|token|session|pin)($|[_:-])' then
      raise exception 'Invalid data key' using errcode = '22023';
    end if;
  end loop;

  -- Removals first; a key that is also being written keeps the new value.
  delete from kf_modular.snapshot_entries e
   where e.area = 'local' and e.entry_key = any(p_remove_local) and not (p_local ? e.entry_key);
  delete from kf_modular.snapshot_entries e
   where e.area = 'indexed' and e.entry_key = any(p_remove_indexed) and not (p_indexed ? e.entry_key);

  insert into kf_modular.snapshot_entries as e (area, entry_key, entry_value)
    select 'local', key, value from pg_catalog.jsonb_each(p_local)
    union all
    select 'indexed', key, value from pg_catalog.jsonb_each(p_indexed)
  on conflict (area, entry_key) do update
    set entry_value = excluded.entry_value
    where e.entry_value is distinct from excluded.entry_value;

  update kf_modular.snapshot_state set changed_at = pg_catalog.clock_timestamp() where id;
  return pg_catalog.jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.kf_patch_snapshot(jsonb, jsonb, text[], text[]) from public, anon;
grant execute on function public.kf_patch_snapshot(jsonb, jsonb, text[], text[]) to authenticated;

-- Refresh the legacy single-row copy only after edits have been quiet for 90 s.
create or replace function kf_modular.materialize_snapshot()
returns void
language plpgsql
set search_path to ''
set lock_timeout to '5s'
set statement_timeout to '240s'
as $$
declare st kf_modular.snapshot_state%rowtype;
begin
  select * into st from kf_modular.snapshot_state where id;
  if st.materialized_at is not null and st.changed_at <= st.materialized_at then return; end if;
  if st.changed_at > pg_catalog.clock_timestamp() - interval '90 seconds' then return; end if;
  update public.kf_content
     set content_value = kf_modular.assemble_snapshot(),
         updated_at = pg_catalog.clock_timestamp()
   where content_key = 'published/snapshot';
  update kf_modular.snapshot_state set materialized_at = st.changed_at where id;
end;
$$;
revoke all on function kf_modular.materialize_snapshot() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'kf-materialize-snapshot';
select cron.schedule('kf-materialize-snapshot', '*/2 * * * *', 'select kf_modular.materialize_snapshot();');
