-- Lưu cài đặt bán hàng bị chặn "UPDATE requires a WHERE clause": thêm điều kiện cho bảng một dòng kf_billing_settings.
create or replace function public.kf_admin_set_billing(p_prices jsonb, p_bank_code text, p_account_number text, p_account_name text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k text; v jsonb; price integer;
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_prices) <> 'object' then raise exception 'Giá không hợp lệ' using errcode = '22023'; end if;
  if nullif(trim(p_bank_code),'') is not null and trim(p_bank_code) !~ '^[A-Za-z0-9]{2,20}$' then raise exception 'Mã ngân hàng không hợp lệ' using errcode = '22023'; end if;
  if nullif(trim(p_account_number),'') is not null and trim(p_account_number) !~ '^[0-9A-Za-z]{4,30}$' then raise exception 'Số tài khoản không hợp lệ' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(p_prices) loop
    if not exists (select 1 from private.kf_plans where id = k and active) then continue; end if;
    price := case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric::integer end;
    if price is not null and (price < 10000 or price > 100000000) then raise exception 'Giá phải từ 10.000 đến 100.000.000 đồng' using errcode = '22023'; end if;
    update private.kf_plans set price_vnd = price, updated_at = now() where id = k;
  end loop;
  update private.kf_billing_settings set bank_code = nullif(trim(p_bank_code),''), account_number = nullif(trim(p_account_number),''),
    account_name = nullif(left(trim(p_account_name),80),''), updated_at = now() where id;
  return public.kf_admin_billing();
end $function$;
