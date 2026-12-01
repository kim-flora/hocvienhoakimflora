-- Thành viên trả phí: gói, đơn hàng, giao dịch SePay, thời hạn thành viên.
-- Mọi bảng nằm trong schema private (không mở qua Data API).
-- Học viên dùng mã cũ (kf_guest_credentials) không bị ảnh hưởng.

create table if not exists private.kf_plans(
  id text primary key,
  name text not null,
  price_vnd integer check (price_vnd is null or price_vnd between 10000 and 100000000),
  duration_days integer not null check (duration_days between 1 and 3660),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into private.kf_plans(id,name,price_vnd,duration_days)
values ('nam','Gói 1 năm',null,365)
on conflict (id) do nothing;

create table if not exists private.kf_billing_settings(
  id boolean primary key default true check (id),
  bank_code text,
  account_number text,
  account_name text,
  updated_at timestamptz not null default now()
);
insert into private.kf_billing_settings(id) values (true) on conflict do nothing;

create table if not exists private.kf_members(
  user_id uuid primary key references auth.users(id) on delete cascade,
  expires_at timestamptz,
  active_device text,
  device_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists private.kf_orders(
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^KF[A-Z0-9]{6}$'),
  user_id uuid references auth.users(id) on delete set null,
  plan_id text not null references private.kf_plans(id),
  amount_vnd integer not null check (amount_vnd > 0),
  duration_days integer not null,
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  is_renewal boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  payment_id bigint
);
create index if not exists kf_orders_user_idx on private.kf_orders(user_id, created_at desc);
create unique index if not exists kf_orders_one_pending on private.kf_orders(user_id) where status = 'pending';

create table if not exists private.kf_payments(
  id bigserial primary key,
  provider text not null default 'sepay',
  provider_tx_id text not null,
  amount_vnd bigint not null,
  content text,
  reference_code text,
  account_number text,
  gateway text,
  transaction_at text,
  received_at timestamptz not null default now(),
  order_id uuid references private.kf_orders(id),
  status text not null check (status in ('matched','unmatched','ignored','manual')),
  note text,
  raw jsonb,
  unique (provider, provider_tx_id)
);
create index if not exists kf_payments_status_idx on private.kf_payments(status, received_at desc);

alter table private.kf_plans enable row level security;
alter table private.kf_billing_settings enable row level security;
alter table private.kf_members enable row level security;
alter table private.kf_orders enable row level security;
alter table private.kf_payments enable row level security;

-- Gia hạn thành viên: cộng từ ngày hết hạn hiện tại nếu còn hạn, nếu không thì từ bây giờ.
create or replace function private.kf_extend_member(p_user uuid, p_days integer)
returns timestamptz language plpgsql security definer set search_path to '' as $$
declare result timestamptz;
begin
  insert into private.kf_members(user_id, expires_at)
  values (p_user, now() + make_interval(days => p_days))
  on conflict (user_id) do update
    set expires_at = greatest(coalesce(private.kf_members.expires_at, now()), now()) + make_interval(days => p_days)
  returning expires_at into result;
  return result;
end $$;

create or replace function private.kf_new_order_code()
returns text language plpgsql set search_path to '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
begin
  loop
    candidate := 'KF';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from private.kf_orders where code = candidate);
  end loop;
  return candidate;
end $$;

create or replace function private.kf_member_payload(p_user uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'expires_at', m.expires_at,
    'active', coalesce(m.expires_at > now(), false),
    'plan', (select jsonb_build_object('id',p.id,'name',p.name,'price_vnd',p.price_vnd,'duration_days',p.duration_days)
             from private.kf_plans p where p.id = 'nam' and p.active),
    'bank', (select case when s.bank_code is not null and s.account_number is not null
             then jsonb_build_object('bank_code',s.bank_code,'account_number',s.account_number,'account_name',s.account_name) end
             from private.kf_billing_settings s),
    'order', (select jsonb_build_object('code',o.code,'amount_vnd',o.amount_vnd,'created_at',o.created_at,'is_renewal',o.is_renewal)
              from private.kf_orders o where o.user_id = p_user and o.status = 'pending')
  )
  from (select 1) one
  left join private.kf_members m on m.user_id = p_user;
$$;

-- Thành viên đã đăng nhập: xem trạng thái của chính mình.
create or replace function public.kf_member_status()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  return private.kf_member_payload(auth.uid());
end $$;

-- Thành viên đã đăng nhập: tạo (hoặc dùng lại) mã thanh toán.
create or replace function public.kf_member_checkout(p_plan text default 'nam')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  uid uuid := auth.uid();
  plan private.kf_plans%rowtype;
  existing private.kf_orders%rowtype;
  has_order boolean;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into plan from private.kf_plans where id = p_plan and active;
  if not found or plan.price_vnd is null then
    raise exception 'Gói chưa mở bán' using errcode = 'P0001';
  end if;
  if not exists (select 1 from private.kf_billing_settings where bank_code is not null and account_number is not null) then
    raise exception 'Chưa cấu hình tài khoản nhận tiền' using errcode = 'P0001';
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
    insert into private.kf_orders(code,user_id,plan_id,amount_vnd,duration_days,is_renewal)
    values (private.kf_new_order_code(), uid, plan.id, plan.price_vnd, plan.duration_days,
            exists (select 1 from private.kf_orders where user_id = uid and status = 'paid'));
  end if;
  return private.kf_member_payload(uid);
end $$;

-- Gọi từ hàm webhook SePay (service role). Chống ghi trùng theo mã giao dịch.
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

  new_expiry := private.kf_extend_member(ord.user_id, ord.duration_days);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay_id where id = ord.id;
  update private.kf_payments set status = 'matched', order_id = ord.id,
    note = case when amount > ord.amount_vnd then 'Chuyển dư ' || (amount - ord.amount_vnd) || ' đ' end
  where id = pay_id;
  return jsonb_build_object('status','matched','expires_at',new_expiry);
end $$;

-- Gọi từ hàm đọc nội dung (service role): kiểm tra còn hạn và thiết bị đang dùng.
-- p_claim = true khi mở tài liệu: thiết bị này trở thành thiết bị đang xem.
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
    return jsonb_build_object('active',true,'device_ok',true,'expires_at',m.expires_at);
  end if;
  if m.active_device is distinct from p_device then
    return jsonb_build_object('active',true,'device_ok',false,'expires_at',m.expires_at);
  end if;
  update private.kf_members set device_seen_at = now() where user_id = p_user;
  return jsonb_build_object('active',true,'device_ok',true,'expires_at',m.expires_at);
end $$;

-- ===== Quản trị =====
create or replace function public.kf_admin_billing()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'plan', (select to_jsonb(p) from private.kf_plans p where id = 'nam'),
    'settings', (select jsonb_build_object('bank_code',bank_code,'account_number',account_number,'account_name',account_name) from private.kf_billing_settings),
    'stats', jsonb_build_object(
      'members_total', (select count(*) from auth.users u where not exists (select 1 from private.kim_flora_admins a where a.user_id = u.id)),
      'members_active', (select count(*) from private.kf_members where expires_at > now()),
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
          'received_at',p.received_at,'order_code',o.code,'email',u.email) x
        from private.kf_payments p
        left join private.kf_orders o on o.id = p.order_id
        left join auth.users u on u.id = o.user_id
        where p.status <> 'ignored'
        order by p.received_at desc limit 100) t),
    'members', (select coalesce(jsonb_agg(x order by (x->>'created_at') desc),'[]') from (
        select jsonb_build_object('user_id',u.id,'email',u.email,'created_at',u.created_at,
          'email_confirmed', u.email_confirmed_at is not null,
          'expires_at',m.expires_at,
          'paid_orders',(select count(*) from private.kf_orders o where o.user_id = u.id and o.status = 'paid'),
          'pending_code',(select o.code from private.kf_orders o where o.user_id = u.id and o.status = 'pending')) x
        from auth.users u
        left join private.kf_members m on m.user_id = u.id
        where not exists (select 1 from private.kim_flora_admins a where a.user_id = u.id)
        order by u.created_at desc limit 1000) t)
  );
end $$;

create or replace function public.kf_admin_set_billing(p_price integer, p_bank_code text, p_account_number text, p_account_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if p_price is not null and (p_price < 10000 or p_price > 100000000) then raise exception 'Giá không hợp lệ' using errcode = '22023'; end if;
  if nullif(trim(p_bank_code),'') is not null and trim(p_bank_code) !~ '^[A-Za-z0-9]{2,20}$' then raise exception 'Mã ngân hàng không hợp lệ' using errcode = '22023'; end if;
  if nullif(trim(p_account_number),'') is not null and trim(p_account_number) !~ '^[0-9A-Za-z]{4,30}$' then raise exception 'Số tài khoản không hợp lệ' using errcode = '22023'; end if;
  update private.kf_plans set price_vnd = p_price, updated_at = now() where id = 'nam';
  update private.kf_billing_settings set bank_code = nullif(trim(p_bank_code),''), account_number = nullif(trim(p_account_number),''),
    account_name = nullif(left(trim(p_account_name),80),''), updated_at = now();
  return public.kf_admin_billing();
end $$;

-- Ghép tay một giao dịch chưa khớp vào mã đơn (hoặc bỏ qua giao dịch).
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
  perform private.kf_extend_member(ord.user_id, ord.duration_days);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay.id where id = ord.id;
  update private.kf_payments set status = 'manual', order_id = ord.id,
    note = coalesce(note || ' · ','') || 'Quản trị xác nhận' where id = pay.id;
  return jsonb_build_object('ok',true);
end $$;

-- Đặt thời hạn thành viên bằng tay (tặng, chuyển học viên cũ, thu hồi). null = khóa ngay.
create or replace function public.kf_admin_set_member_expiry(p_user uuid, p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Không tìm thấy thành viên' using errcode = 'P0001'; end if;
  insert into private.kf_members(user_id, expires_at) values (p_user, p_expires_at)
  on conflict (user_id) do update set expires_at = excluded.expires_at;
  return jsonb_build_object('ok',true);
end $$;

-- Quyền gọi hàm: mặc định Postgres cấp cho PUBLIC, phải thu hồi rõ ràng.
revoke all on function private.kf_extend_member(uuid,integer) from public, anon, authenticated;
revoke all on function private.kf_new_order_code() from public, anon, authenticated;
revoke all on function private.kf_member_payload(uuid) from public, anon, authenticated;
revoke all on function public.kf_member_status() from public, anon;
revoke all on function public.kf_member_checkout(text) from public, anon;
revoke all on function public.kf_billing_apply_sepay(jsonb) from public, anon, authenticated;
revoke all on function public.kf_member_access(uuid,text,boolean) from public, anon, authenticated;
revoke all on function public.kf_admin_billing() from public, anon;
revoke all on function public.kf_admin_set_billing(integer,text,text,text) from public, anon;
revoke all on function public.kf_admin_resolve_payment(bigint,text,boolean) from public, anon;
revoke all on function public.kf_admin_set_member_expiry(uuid,timestamptz) from public, anon;
grant execute on function public.kf_member_status() to authenticated;
grant execute on function public.kf_member_checkout(text) to authenticated;
grant execute on function public.kf_admin_billing() to authenticated;
grant execute on function public.kf_admin_set_billing(integer,text,text,text) to authenticated;
grant execute on function public.kf_admin_resolve_payment(bigint,text,boolean) to authenticated;
grant execute on function public.kf_admin_set_member_expiry(uuid,timestamptz) to authenticated;
grant execute on function public.kf_billing_apply_sepay(jsonb) to service_role;
grant execute on function public.kf_member_access(uuid,text,boolean) to service_role;
