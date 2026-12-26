-- Xác nhận chuyển khoản bằng tay (2026-12-26), dùng khi chưa nối SePay.
-- 1. kf_admin_confirm_order: quản trị bấm "Đã nhận tiền" cho một đơn chờ (hoặc đơn đã hủy),
--    hệ thống ghi một khoản thanh toán 'manual', mở hoặc gia hạn gói như khi SePay báo tiền.
-- 2. kf_admin_billing trả thêm danh sách 'pending_orders'.

create or replace function public.kf_admin_confirm_order(p_order_code text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare ord private.kf_orders%rowtype; pay_id bigint; new_expiry timestamptz;
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  select * into ord from private.kf_orders where code = upper(trim(p_order_code)) for update;
  if not found then raise exception 'Không có đơn với mã này' using errcode = 'P0001'; end if;
  if ord.status = 'paid' then raise exception 'Đơn này đã được xác nhận trước đó' using errcode = 'P0001'; end if;
  insert into private.kf_payments(provider, provider_tx_id, amount_vnd, content, status, note, order_id)
  values ('manual', 'manual-' || ord.code, ord.amount_vnd, ord.code, 'manual',
          case when ord.status = 'cancelled' then 'Quản trị xác nhận chuyển khoản (đơn đã hủy)' else 'Quản trị xác nhận chuyển khoản' end, ord.id)
  returning id into pay_id;
  new_expiry := private.kf_apply_order(ord.id);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay_id where id = ord.id;
  return jsonb_build_object('ok',true,'code',ord.code,'expires_at',new_expiry);
end $function$;

revoke all on function public.kf_admin_confirm_order(text) from public;
revoke all on function public.kf_admin_confirm_order(text) from anon;
grant execute on function public.kf_admin_confirm_order(text) to authenticated, service_role;

create or replace function public.kf_admin_billing()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  if not public.kf_is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'price_vnd',price_vnd,'duration_days',duration_days,'tier',tier) order by sort),'[]')
              from private.kf_plans where active),
    'plan', (select to_jsonb(p) from private.kf_plans p where p.active and p.price_vnd is not null order by p.sort limit 1),
    -- Đơn chờ xác nhận chuyển khoản (và đơn hủy trong 14 ngày, phòng khách chuyển muộn).
    'pending_orders', (select coalesce(jsonb_agg(x order by (x->>'created_at') desc),'[]') from (
        select jsonb_build_object('code',o.code,'email',u.email,'plan_name',pl.name,'amount_vnd',o.amount_vnd,
          'created_at',o.created_at,'status',o.status,'is_renewal',o.is_renewal) x
        from private.kf_orders o
        join private.kf_plans pl on pl.id = o.plan_id
        left join auth.users u on u.id = o.user_id
        where o.status = 'pending' or (o.status = 'cancelled' and o.created_at > now() - interval '14 days')
        order by o.created_at desc limit 100) t),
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
end $function$;
