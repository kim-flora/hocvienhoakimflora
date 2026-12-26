-- Nhiều gói: Cơ bản (bài học) và Chuyên nghiệp (bài học + công cụ + lưu trữ cá nhân), mỗi gói có tháng và năm.
-- Lưu trữ cá nhân: bảng phối màu của từng thành viên gói Chuyên nghiệp.

alter table private.kf_plans add column if not exists tier text not null default 'pro' check (tier in ('basic','pro'));
alter table private.kf_plans add column if not exists sort integer not null default 0;
alter table private.kf_members add column if not exists tier text not null default 'pro' check (tier in ('basic','pro'));
alter table private.kf_orders add column if not exists tier text not null default 'pro' check (tier in ('basic','pro'));

insert into private.kf_plans(id,name,price_vnd,duration_days,tier,sort,active) values
  ('co-ban-thang','Cơ bản · 1 tháng',null,30,'basic',1,true),
  ('co-ban-nam','Cơ bản · 1 năm',null,365,'basic',2,true),
  ('pro-thang','Chuyên nghiệp · 1 tháng',null,30,'pro',3,true),
  ('pro-nam','Chuyên nghiệp · 1 năm',null,365,'pro',4,true)
on conflict (id) do nothing;
-- Gói cũ "nam" (mở toàn bộ) chuyển giá sang Chuyên nghiệp · 1 năm rồi ngừng bán.
update private.kf_plans n set price_vnd = coalesce(n.price_vnd, o.price_vnd)
  from private.kf_plans o where n.id = 'pro-nam' and o.id = 'nam';
update private.kf_plans set active = false, tier = 'pro' where id = 'nam';

create table if not exists private.kf_member_storage(
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('local','indexed')),
  entry_key text not null,
  entry_value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, area, entry_key)
);
alter table private.kf_member_storage enable row level security;

-- Giá mỗi ngày rẻ nhất của một hạng gói, dùng để quy đổi ngày khi nâng/hạ gói.
create or replace function private.kf_tier_daily(p_tier text)
returns numeric language sql stable security definer set search_path to '' as $$
  select min(price_vnd::numeric / duration_days) from private.kf_plans
  where tier = p_tier and price_vnd is not null and (active or id = 'nam');
$$;

-- Áp dụng một đơn đã thanh toán vào thành viên. Trả về ngày hết hạn mới.
create or replace function private.kf_apply_order(p_order uuid)
returns timestamptz language plpgsql security definer set search_path to '' as $$
declare
  ord private.kf_orders%rowtype;
  mem private.kf_members%rowtype;
  active boolean;
  basic_daily numeric := private.kf_tier_daily('basic');
  pro_daily numeric := private.kf_tier_daily('pro');
  ratio numeric;
  remaining numeric;
  result timestamptz;
begin
  select * into ord from private.kf_orders where id = p_order;
  insert into private.kf_members(user_id, expires_at, tier) values (ord.user_id, null, ord.tier)
  on conflict (user_id) do nothing;
  select * into mem from private.kf_members where user_id = ord.user_id for update;
  active := mem.expires_at is not null and mem.expires_at > now();
  ratio := case when basic_daily > 0 and pro_daily > 0 then basic_daily / pro_daily else 1 end;
  if not active or mem.tier = ord.tier then
    result := greatest(coalesce(mem.expires_at, now()), now()) + make_interval(days => ord.duration_days);
    update private.kf_members set expires_at = result, tier = ord.tier where user_id = ord.user_id;
  elsif ord.tier = 'pro' then
    -- Nâng cấp: số ngày Cơ bản còn lại được quy đổi theo giá trị sang ngày Chuyên nghiệp.
    remaining := extract(epoch from (mem.expires_at - now())) / 86400.0;
    result := now() + make_interval(days => ord.duration_days) + make_interval(secs => floor(remaining * ratio * 86400));
    update private.kf_members set expires_at = result, tier = 'pro' where user_id = ord.user_id;
  else
    -- Mua Cơ bản khi đang Chuyên nghiệp: cộng thêm số ngày tương ứng giá trị.
    result := mem.expires_at + make_interval(secs => floor(ord.duration_days * ratio * 86400));
    update private.kf_members set expires_at = result where user_id = ord.user_id;
  end if;
  return result;
end $$;

create or replace function private.kf_member_payload(p_user uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'expires_at', m.expires_at,
    'active', coalesce(m.expires_at > now(), false),
    'tier', case when m.expires_at > now() then m.tier end,
    -- Giữ khóa "plan" cho trang cũ (một gói) trong lúc chuyển đổi.
    'plan', (select jsonb_build_object('id',p.id,'name',p.name,'price_vnd',p.price_vnd,'duration_days',p.duration_days)
             from private.kf_plans p where p.id = 'pro-nam' and p.active),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price_vnd',p.price_vnd,'duration_days',p.duration_days,'tier',p.tier) order by p.sort),'[]')
              from private.kf_plans p where p.active and p.price_vnd is not null),
    'bank', (select case when s.bank_code is not null and s.account_number is not null
             then jsonb_build_object('bank_code',s.bank_code,'account_number',s.account_number,'account_name',s.account_name) end
             from private.kf_billing_settings s),
    'order', (select jsonb_build_object('code',o.code,'amount_vnd',o.amount_vnd,'created_at',o.created_at,'is_renewal',o.is_renewal,
                'plan_id',o.plan_id,'plan_name',p.name,'tier',o.tier)
              from private.kf_orders o join private.kf_plans p on p.id = o.plan_id
              where o.user_id = p_user and o.status = 'pending')
  )
  from (select 1) one
  left join private.kf_members m on m.user_id = p_user;
$$;

create or replace function public.kf_member_checkout(p_plan text default 'pro-nam')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  uid uuid := auth.uid();
  plan private.kf_plans%rowtype;
  existing private.kf_orders%rowtype;
  mem private.kf_members%rowtype;
  has_order boolean;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_plan = 'nam' then p_plan := 'pro-nam'; end if; -- trang cũ
  select * into plan from private.kf_plans where id = p_plan and active;
  if not found or plan.price_vnd is null then
    raise exception 'Gói chưa mở bán' using errcode = 'P0001';
  end if;
  if not exists (select 1 from private.kf_billing_settings where bank_code is not null and account_number is not null) then
    raise exception 'Chưa cấu hình tài khoản nhận tiền' using errcode = 'P0001';
  end if;
  select * into mem from private.kf_members where user_id = uid;
  if plan.tier = 'basic' and mem.tier = 'pro' and mem.expires_at > now() then
    raise exception 'Bạn đang dùng gói Chuyên nghiệp. Hãy gia hạn gói Chuyên nghiệp.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 7));
  select * into existing from private.kf_orders where user_id = uid and status = 'pending' for update;
  has_order := found;
  if has_order and (existing.amount_vnd <> plan.price_vnd or existing.plan_id <> plan.id
                or existing.created_at < now() - interval '7 days') then
    update private.kf_orders set status = 'cancelled' where id = existing.id;
    has_order := false;
  end if;
  if not has_order then
    insert into private.kf_orders(code,user_id,plan_id,amount_vnd,duration_days,tier,is_renewal)
    values (private.kf_new_order_code(), uid, plan.id, plan.price_vnd, plan.duration_days, plan.tier,
            exists (select 1 from private.kf_orders where user_id = uid and status = 'paid'));
  end if;
  return private.kf_member_payload(uid);
end $$;

-- Hủy mã đang chờ để chọn gói khác.
create or replace function public.kf_member_cancel_order()
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  update private.kf_orders set status = 'cancelled' where user_id = auth.uid() and status = 'pending';
  return private.kf_member_payload(auth.uid());
end $$;

create or replace function public.kf_billing_apply_sepay(p jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  tx text := nullif(p->>'id','');
  amount bigint := coalesce((p->>'transferAmount')::numeric, 0)::bigint;
  content text := upper(coalesce(p->>'content','') || ' ' || coalesce(p->>'code','') || ' ' || coalesce(p->>'description',''));
  bank_acc text;
  pay_id bigint;
  ord private.kf_orders%rowtype;
  candidate text;
  new_expiry timestamptz;
begin
  if tx is null then raise exception 'Missing transaction id' using errcode = '22023'; end if;
  if coalesce(p->>'transferType','in') <> 'in' or amount <= 0 then
    insert into private.kf_payments(provider_tx_id,amount_vnd,content,reference_code,account_number,gateway,transaction_at,status,note,raw)
    values (tx, amount, p->>'content', p->>'referenceCode', p->>'accountNumber', p->>'gateway', p->>'transactionDate', 'ignored', 'Không phải tiền vào', p)
    on conflict (provider, provider_tx_id) do nothing;
    return jsonb_build_object('status','ignored');
  end if;

  insert into private.kf_payments(provider_tx_id,amount_vnd,content,reference_code,account_number,gateway,transaction_at,status,raw)
  values (tx, amount, p->>'content', p->>'referenceCode', p->>'accountNumber', p->>'gateway', p->>'transactionDate', 'unmatched', p)
  on conflict (provider, provider_tx_id) do nothing
  returning id into pay_id;
  if pay_id is null then return jsonb_build_object('status','duplicate'); end if;

  select account_number into bank_acc from private.kf_billing_settings;
  if bank_acc is not null and coalesce(p->>'accountNumber','') <> ''
     and regexp_replace(p->>'accountNumber','\D','','g') <> regexp_replace(bank_acc,'\D','','g') then
    update private.kf_payments set note = 'Tiền vào tài khoản khác với tài khoản đã cấu hình' where id = pay_id;
    return jsonb_build_object('status','unmatched');
  end if;

  for candidate in select m[1] from regexp_matches(content, '(KF[A-Z0-9]{6})', 'g') as m loop
    select * into ord from private.kf_orders where code = candidate for update;
    exit when found;
  end loop;

  if ord.id is null then
    update private.kf_payments set note = 'Không tìm thấy mã đơn trong nội dung chuyển khoản' where id = pay_id;
    return jsonb_build_object('status','unmatched');
  end if;
  if ord.status <> 'pending' then
    update private.kf_payments set order_id = ord.id, note = 'Mã đơn ' || ord.code || ' đã ' ||
      case ord.status when 'paid' then 'thanh toán trước đó' else 'bị hủy' end where id = pay_id;
    return jsonb_build_object('status','unmatched');
  end if;
  if amount < ord.amount_vnd then
    update private.kf_payments set order_id = ord.id, note = 'Chuyển thiếu tiền so với đơn ' || ord.code where id = pay_id;
    return jsonb_build_object('status','unmatched');
  end if;

  new_expiry := private.kf_apply_order(ord.id);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay_id where id = ord.id;
  update private.kf_payments set status = 'matched', order_id = ord.id,
    note = case when amount > ord.amount_vnd then 'Chuyển dư ' || (amount - ord.amount_vnd) || ' đ' end
  where id = pay_id;
  return jsonb_build_object('status','matched','expires_at',new_expiry);
end $$;

create or replace function public.kf_admin_resolve_payment(p_payment_id bigint, p_order_code text, p_ignore boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare pay private.kf_payments%rowtype; ord private.kf_orders%rowtype;
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  select * into pay from private.kf_payments where id = p_payment_id for update;
  if not found or pay.status <> 'unmatched' then raise exception 'Giao dịch không ở trạng thái chờ xử lý' using errcode = 'P0001'; end if;
  if p_ignore then
    update private.kf_payments set status = 'ignored', note = coalesce(note || ' · ','') || 'Quản trị bỏ qua' where id = pay.id;
    return jsonb_build_object('ok',true);
  end if;
  select * into ord from private.kf_orders where code = upper(trim(p_order_code)) for update;
  if not found or ord.status <> 'pending' then raise exception 'Mã đơn không tồn tại hoặc không còn chờ thanh toán' using errcode = 'P0001'; end if;
  perform private.kf_apply_order(ord.id);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay.id where id = ord.id;
  update private.kf_payments set status = 'manual', order_id = ord.id,
    note = coalesce(note || ' · ','') || 'Quản trị xác nhận' where id = pay.id;
  return jsonb_build_object('ok',true);
end $$;

drop function if exists public.kf_member_access(uuid,text,boolean);
create or replace function public.kf_member_access(p_user uuid, p_device text, p_claim boolean)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare m private.kf_members%rowtype;
begin
  if p_device !~ '^[a-f0-9]{64}$' then raise exception 'Invalid device' using errcode = '22023'; end if;
  select * into m from private.kf_members where user_id = p_user for update;
  if not found or m.expires_at is null or m.expires_at <= now() then
    return jsonb_build_object('active',false,'expires_at',m.expires_at);
  end if;
  if p_claim then
    update private.kf_members set active_device = p_device, device_seen_at = now() where user_id = p_user;
    return jsonb_build_object('active',true,'device_ok',true,'expires_at',m.expires_at,'tier',m.tier);
  end if;
  if m.active_device is distinct from p_device then
    return jsonb_build_object('active',true,'device_ok',false,'expires_at',m.expires_at,'tier',m.tier);
  end if;
  update private.kf_members set device_seen_at = now() where user_id = p_user;
  return jsonb_build_object('active',true,'device_ok',true,'expires_at',m.expires_at,'tier',m.tier);
end $$;

-- ===== Lưu trữ cá nhân (chỉ gói Chuyên nghiệp còn hạn) =====
create or replace function private.kf_personal_key(p_key text)
returns boolean language sql immutable set search_path to '' as $$
  select p_key in ('kimflora_saved_palettes_v1','kimflora_saved_palette_sequence_v2',
                   'kimflora_age_custom_palettes_v1','kimflora_age_custom_sequence_v1');
$$;

create or replace function public.kf_member_storage_load()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from private.kf_members where user_id = uid and tier = 'pro' and expires_at > now()) then
    return jsonb_build_object('enabled',false,'local','{}'::jsonb,'indexed','{}'::jsonb);
  end if;
  return jsonb_build_object('enabled',true,
    'local',(select coalesce(jsonb_object_agg(entry_key, entry_value),'{}') from private.kf_member_storage where user_id = uid and area = 'local'),
    'indexed',(select coalesce(jsonb_object_agg(entry_key, entry_value),'{}') from private.kf_member_storage where user_id = uid and area = 'indexed'));
end $$;

-- p_changes: [{"area":"local","key":"...","value":<json>|null}] ; value null = xóa.
create or replace function public.kf_member_storage_save(p_changes jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  uid uuid := auth.uid();
  ch jsonb;
  total bigint;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from private.kf_members where user_id = uid and tier = 'pro' and expires_at > now()) then
    raise exception 'Lưu trữ cá nhân dành cho gói Chuyên nghiệp còn hạn' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 50 then
    raise exception 'Dữ liệu không hợp lệ' using errcode = '22023';
  end if;
  for ch in select * from jsonb_array_elements(p_changes) loop
    if (ch->>'area') not in ('local','indexed') or not private.kf_personal_key(ch->>'key') then continue; end if;
    if ch->'value' is null or jsonb_typeof(ch->'value') = 'null' then
      delete from private.kf_member_storage where user_id = uid and area = ch->>'area' and entry_key = ch->>'key';
    else
      insert into private.kf_member_storage(user_id, area, entry_key, entry_value)
      values (uid, ch->>'area', ch->>'key', ch->'value')
      on conflict (user_id, area, entry_key) do update set entry_value = excluded.entry_value, updated_at = now();
    end if;
  end loop;
  select coalesce(sum(length(entry_value::text)),0) into total from private.kf_member_storage where user_id = uid;
  if total > 1000000 then
    raise exception 'Vượt dung lượng lưu trữ cá nhân (1 MB)' using errcode = 'P0001';
  end if;
  return jsonb_build_object('ok',true,'bytes',total);
end $$;

-- ===== Quản trị =====
create or replace function public.kf_admin_billing()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'price_vnd',price_vnd,'duration_days',duration_days,'tier',tier) order by sort),'[]')
              from private.kf_plans where active),
    'plan', (select to_jsonb(p) from private.kf_plans p where id = 'pro-nam'),
    'settings', (select jsonb_build_object('bank_code',bank_code,'account_number',account_number,'account_name',account_name) from private.kf_billing_settings),
    'stats', jsonb_build_object(
      'members_total', (select count(*) from auth.users u where not exists (select 1 from private.kim_flora_admins a where a.user_id = u.id)),
      'members_active', (select count(*) from private.kf_members where expires_at > now()),
      'members_basic', (select count(*) from private.kf_members where expires_at > now() and tier = 'basic'),
      'members_pro', (select count(*) from private.kf_members where expires_at > now() and tier = 'pro'),
      'expiring_30d', (select count(*) from private.kf_members where expires_at > now() and expires_at <= now() + interval '30 days'),
      'revenue_month', (select coalesce(sum(p.amount_vnd),0) from private.kf_payments p where p.status in ('matched','manual') and p.received_at >= month_start),
      'revenue_total', (select coalesce(sum(p.amount_vnd),0) from private.kf_payments p where p.status in ('matched','manual')),
      'orders_paid_month', (select count(*) from private.kf_orders where status = 'paid' and paid_at >= month_start),
      'renewals_paid', (select count(*) from private.kf_orders where status = 'paid' and is_renewal),
      'due_members', (select count(distinct o.user_id) from private.kf_orders o where o.status = 'paid' and o.paid_at + make_interval(days => o.duration_days) <= now()),
      'renewed_members', (select count(distinct o.user_id) from private.kf_orders o where o.status = 'paid' and o.is_renewal),
      'unmatched', (select count(*) from private.kf_payments where status = 'unmatched')
    ),
    'revenue_by_month', (select coalesce(jsonb_agg(x order by x->>'month'),'[]') from (
        select jsonb_build_object('month', to_char(q.mon,'YYYY-MM'), 'amount', sum(q.amount_vnd), 'count', count(*)) x
        from (select date_trunc('month', received_at at time zone 'Asia/Ho_Chi_Minh') mon, amount_vnd
              from private.kf_payments where status in ('matched','manual') and received_at >= now() - interval '12 months') q
        group by q.mon) t),
    'payments', (select coalesce(jsonb_agg(x order by (x->>'received_at') desc),'[]') from (
        select jsonb_build_object('id',p.id,'amount_vnd',p.amount_vnd,'content',p.content,'status',p.status,'note',p.note,
          'received_at',p.received_at,'order_code',o.code,'plan_name',pl.name,'email',u.email) x
        from private.kf_payments p
        left join private.kf_orders o on o.id = p.order_id
        left join private.kf_plans pl on pl.id = o.plan_id
        left join auth.users u on u.id = o.user_id
        where p.status <> 'ignored'
        order by p.received_at desc limit 100) t),
    'members', (select coalesce(jsonb_agg(x order by (x->>'created_at') desc),'[]') from (
        select jsonb_build_object('user_id',u.id,'email',u.email,'created_at',u.created_at,
          'email_confirmed', u.email_confirmed_at is not null,
          'expires_at',m.expires_at,'tier',m.tier,
          'paid_orders',(select count(*) from private.kf_orders o where o.user_id = u.id and o.status = 'paid'),
          'pending_code',(select o.code || ' · ' || pl.name from private.kf_orders o join private.kf_plans pl on pl.id = o.plan_id where o.user_id = u.id and o.status = 'pending')) x
        from auth.users u
        left join private.kf_members m on m.user_id = u.id
        where not exists (select 1 from private.kim_flora_admins a where a.user_id = u.id)
        order by u.created_at desc limit 1000) t)
  );
end $$;

-- p_prices: {"co-ban-thang": 50000, "pro-nam": null, ...}; null = ngừng bán gói đó.
create or replace function public.kf_admin_set_billing(p_prices jsonb, p_bank_code text, p_account_number text, p_account_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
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
    account_name = nullif(left(trim(p_account_name),80),''), updated_at = now();
  return public.kf_admin_billing();
end $$;

create or replace function public.kf_admin_set_member_expiry(p_user uuid, p_expires_at timestamptz, p_tier text)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if p_tier not in ('basic','pro') then raise exception 'Gói không hợp lệ' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Không tìm thấy thành viên' using errcode = 'P0001'; end if;
  insert into private.kf_members(user_id, expires_at, tier) values (p_user, p_expires_at, p_tier)
  on conflict (user_id) do update set expires_at = excluded.expires_at, tier = excluded.tier;
  return jsonb_build_object('ok',true);
end $$;

-- Bản cũ (trang quản trị trước đây): giữ để không lỗi trong lúc chuyển đổi.
create or replace function public.kf_admin_set_billing(p_price integer, p_bank_code text, p_account_number text, p_account_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  return public.kf_admin_set_billing(jsonb_build_object('pro-nam', p_price), p_bank_code, p_account_number, p_account_name);
end $$;
create or replace function public.kf_admin_set_member_expiry(p_user uuid, p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  return public.kf_admin_set_member_expiry(p_user, p_expires_at, coalesce((select tier from private.kf_members where user_id = p_user), 'pro'));
end $$;

-- Bảng giá công khai cho trang giới thiệu (không cần đăng nhập).
create or replace function public.kf_public_plans()
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'price_vnd',price_vnd,'duration_days',duration_days,'tier',tier) order by sort),'[]')
  from private.kf_plans where active and price_vnd is not null;
$$;

revoke all on function private.kf_tier_daily(text) from public, anon, authenticated;
revoke all on function private.kf_apply_order(uuid) from public, anon, authenticated;
revoke all on function private.kf_personal_key(text) from public, anon, authenticated;
revoke all on function public.kf_member_cancel_order() from public, anon;
revoke all on function public.kf_member_access(uuid,text,boolean) from public, anon, authenticated;
revoke all on function public.kf_member_storage_load() from public, anon;
revoke all on function public.kf_member_storage_save(jsonb) from public, anon;
revoke all on function public.kf_admin_set_billing(jsonb,text,text,text) from public, anon;
revoke all on function public.kf_admin_set_member_expiry(uuid,timestamptz,text) from public, anon;
revoke all on function public.kf_admin_set_billing(integer,text,text,text) from public, anon;
revoke all on function public.kf_admin_set_member_expiry(uuid,timestamptz) from public, anon;
grant execute on function public.kf_admin_set_billing(integer,text,text,text) to authenticated;
grant execute on function public.kf_admin_set_member_expiry(uuid,timestamptz) to authenticated;
revoke all on function public.kf_public_plans() from public;
grant execute on function public.kf_member_cancel_order() to authenticated;
grant execute on function public.kf_member_storage_load() to authenticated;
grant execute on function public.kf_member_storage_save(jsonb) to authenticated;
grant execute on function public.kf_admin_set_billing(jsonb,text,text,text) to authenticated;
grant execute on function public.kf_admin_set_member_expiry(uuid,timestamptz,text) to authenticated;
grant execute on function public.kf_member_access(uuid,text,boolean) to service_role;
grant execute on function public.kf_public_plans() to anon, authenticated;
