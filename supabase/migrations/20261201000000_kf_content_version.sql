-- Kim Flora: content version fingerprints to cut Supabase egress.
--
-- Clients keep a copy of published content in IndexedDB and send its version.
-- The server compares fingerprints inside Postgres (no content leaves the
-- database) and only returns the full document when it actually changed.
--
-- The fingerprint is md5 of the stored JSON text. It is only used for change
-- detection, not for security.

create or replace function public.kf_service_content_version(p_key text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_key is null or p_key !~ '^published/[A-Za-z0-9_-]{1,100}$' then
    return null;
  end if;
  if p_key = 'published/snapshot' then
    -- Snapshot is stored one key per row; hash the assembled document.
    return md5(coalesce(public.kf_service_read_snapshot()::text, ''));
  end if;
  return (select md5(c.content_value::text)
            from public.kf_content c
           where c.content_key = p_key);
end;
$$;

revoke all on function public.kf_service_content_version(text) from public, anon, authenticated;
grant execute on function public.kf_service_content_version(text) to service_role;

-- Same fingerprint for signed-in administrators using the Data API directly
-- (admin.html reads published content without the Edge Function).
create or replace function public.kf_content_version(p_key text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not coalesce(public.kf_is_admin(), false) then
    raise exception 'Chỉ quản trị viên có quyền thực hiện.' using errcode = '42501';
  end if;
  return public.kf_service_content_version(p_key);
end;
$$;

revoke all on function public.kf_content_version(text) from public, anon;
grant execute on function public.kf_content_version(text) to authenticated;
