create index if not exists kf_guest_attempts_client_created_idx
  on private.kf_guest_login_attempts (client_digest, created_at);

create index if not exists kf_guest_attempts_created_idx
  on private.kf_guest_login_attempts (created_at);

create or replace function public.kf_guest_reserve_login(bucket text)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  attempt_id bigint;
begin
  if bucket is null or bucket !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid bucket';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(bucket, 0));
  if (select count(*) from private.kf_guest_login_attempts
      where client_digest = bucket and created_at >= pg_catalog.now() - interval '15 minutes') >= 20 then
    return null;
  end if;
  insert into private.kf_guest_login_attempts (client_digest)
    values (bucket) returning id into attempt_id;
  return attempt_id;
end;
$$;

create or replace function public.kf_guest_release_login(bucket text, attempt_id bigint)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from private.kf_guest_login_attempts
    where id = attempt_id and client_digest = bucket;
$$;

revoke all on function public.kf_guest_reserve_login(text) from public, anon, authenticated;
revoke all on function public.kf_guest_release_login(text, bigint) from public, anon, authenticated;
grant execute on function public.kf_guest_reserve_login(text) to service_role;
grant execute on function public.kf_guest_release_login(text, bigint) to service_role;
grant usage on schema private to service_role;
grant select, insert, delete on private.kf_guest_login_attempts to service_role;

do $$
declare
  sequence_name regclass := pg_catalog.pg_get_serial_sequence('private.kf_guest_login_attempts', 'id');
begin
  if sequence_name is not null then
    execute pg_catalog.format('grant usage on sequence %s to service_role', sequence_name);
  end if;
end;
$$;

select cron.schedule('kf-purge-login-attempts', '*/15 * * * *', $job$
  delete from private.kf_guest_login_attempts where created_at < now() - interval '1 day';
$job$);
