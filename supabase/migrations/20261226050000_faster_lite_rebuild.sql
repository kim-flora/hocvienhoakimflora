-- Dựng lại bản rút gọn trong một lượt quét. Cách cũ quét lại toàn văn bản cho từng ảnh,
-- nên người vào đầu tiên sau mỗi lần lưu phải chờ hơn 20 giây. Kết quả trả về giữ nguyên.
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
      -- Cắt tại mỗi "data:image/"; phần đầu mỗi mảnh là đuôi của một ảnh nhúng.
      with pieces as materialized (
        select s.ord, s.piece,
               case when s.ord > 1
                 then pg_catalog.substring(s.piece, '^[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+') end as tail
        from pg_catalog.string_to_table(v_src::text, 'data:image/') with ordinality s(piece, ord)
      ), hashed as materialized (
        select p.ord, p.piece, p.tail,
               case when pg_catalog.length(p.tail) + 11 >= 2048
                 then pg_catalog.md5('data:image/' || p.tail) end as hash
        from pieces p
      ), saved as (
        insert into kf_modular.image_blobs(hash, data_uri)
        select distinct on (h.hash) h.hash, 'data:image/' || h.tail
        from hashed h where h.hash is not null
        order by h.hash
        on conflict (hash) do nothing
      )
      select pg_catalog.string_agg(
               case when h.ord = 1 then h.piece
                    when h.hash is not null
                      then 'kfimg:' || h.hash || pg_catalog.substr(h.piece, pg_catalog.length(h.tail) + 1)
                    else 'data:image/' || h.piece end, '' order by h.ord)
        into v_text
      from hashed h;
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

revoke all on function public.kf_service_read_lite(text, text) from public, anon, authenticated;
grant execute on function public.kf_service_read_lite(text, text) to service_role;
