-- Giảm egress: trả nội dung "rút gọn" kèm mã phiên bản; ảnh nhúng được tách ra
-- và tải riêng theo mã băm để trình duyệt chỉ tải mỗi ảnh một lần.
create table if not exists kf_modular.image_blobs(
  hash text primary key,
  data_uri text not null,
  created_at timestamptz not null default now()
);
create table if not exists kf_modular.lite_cache(
  content_key text primary key,
  source_stamp text not null,
  version text not null,
  value jsonb not null,
  built_at timestamptz not null default now()
);
alter table kf_modular.image_blobs enable row level security;
alter table kf_modular.lite_cache enable row level security;
revoke all on kf_modular.image_blobs, kf_modular.lite_cache from public, anon, authenticated;

create or replace function kf_modular.content_stamp(p_key text)
returns text language sql stable set search_path to '' as $$
  select case p_key
    when 'published/main' then
      (select c.xmin::text || ':' || coalesce(c.updated_at::text, '') from public.kf_content c where c.content_key = 'published/main')
    when 'published/snapshot' then
      (select coalesce(s.changed_at::text, '') from kf_modular.snapshot_state s where s.id)
      || ':' || (select count(*)::text || ':' || coalesce(max(e.xmin::text::bigint), 0)::text from kf_modular.snapshot_entries e)
  end;
$$;

create or replace function public.kf_service_read_lite(p_key text, p_have text default null)
returns jsonb
language plpgsql volatile security definer
set search_path to ''
set statement_timeout to '58s'
as $$
declare
  v_stamp text;
  v_row kf_modular.lite_cache%rowtype;
  v_src jsonb;
  v_text text;
  v_uri text;
  v_hash text;
begin
  if p_key not in ('published/main', 'published/snapshot') then
    raise exception 'Unsupported key' using errcode = '22023';
  end if;
  v_stamp := kf_modular.content_stamp(p_key);
  if v_stamp is null then return null; end if;
  select * into v_row from kf_modular.lite_cache where content_key = p_key;
  if not found or v_row.source_stamp <> v_stamp then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('kf_lite:' || p_key));
    select * into v_row from kf_modular.lite_cache where content_key = p_key;
    if not found or v_row.source_stamp <> v_stamp then
      if p_key = 'published/main' then
        select c.content_value into v_src from public.kf_content c where c.content_key = 'published/main';
      else
        v_src := kf_modular.assemble_snapshot();
      end if;
      v_text := v_src::text;
      for v_uri in
        select u from (
          select distinct m[1] u from pg_catalog.regexp_matches(v_text, 'data:image/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+', 'g') m
        ) d where pg_catalog.length(u) >= 2048
        order by pg_catalog.length(u) desc
      loop
        v_hash := pg_catalog.md5(v_uri);
        insert into kf_modular.image_blobs(hash, data_uri) values (v_hash, v_uri) on conflict (hash) do nothing;
        v_text := pg_catalog.replace(v_text, v_uri, 'kfimg:' || v_hash);
      end loop;
      v_row.content_key := p_key;
      v_row.source_stamp := v_stamp;
      v_row.value := v_text::jsonb;
      v_row.version := pg_catalog.md5(v_text);
      insert into kf_modular.lite_cache(content_key, source_stamp, version, value, built_at)
      values (p_key, v_stamp, v_row.version, v_row.value, pg_catalog.clock_timestamp())
      on conflict (content_key) do update
        set source_stamp = excluded.source_stamp, version = excluded.version,
            value = excluded.value, built_at = excluded.built_at;
    end if;
  end if;
  if p_have is not null and p_have = v_row.version then
    return pg_catalog.jsonb_build_object('version', v_row.version, 'unchanged', true);
  end if;
  return pg_catalog.jsonb_build_object('version', v_row.version, 'value', v_row.value);
end;
$$;

create or replace function public.kf_service_read_images(p_hashes text[])
returns jsonb
language sql stable security definer
set search_path to ''
as $$
  select coalesce(pg_catalog.jsonb_object_agg(b.hash, b.data_uri), '{}'::jsonb)
  from kf_modular.image_blobs b
  where b.hash = any(p_hashes[1:80]);
$$;

revoke all on function public.kf_service_read_lite(text, text) from public, anon, authenticated;
revoke all on function public.kf_service_read_images(text[]) from public, anon, authenticated;
revoke all on function kf_modular.content_stamp(text) from public, anon, authenticated;
grant execute on function public.kf_service_read_lite(text, text) to service_role;
grant execute on function public.kf_service_read_images(text[]) to service_role;
