-- Sửa hệ thống hội viên (2026-12-19)
-- 1. Quản trị kích hoạt được cả đơn đã hủy khi khách chuyển tiền muộn cho đơn đó.
-- 2. Thêm kf_member_history(): khách xem lịch sử các đơn đã thanh toán của chính mình.
-- 3. Trường "plan" trả về gói đầu tiên đang có giá, không cố định 'pro-nam'.
-- 4. kf_tier_daily bỏ gói cũ 'nam' (đã tắt) khỏi phép tính quy đổi khi nâng hoặc hạ gói.

create or replace function public.kf_admin_resolve_payment(p_payment_id bigint, p_order_code text, p_ignore boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
  if not found then raise exception 'Không có đơn với mã này' using errcode = 'P0001'; end if;
  if ord.status = 'paid' then raise exception 'Đơn này đã được thanh toán trước đó' using errcode = 'P0001'; end if;
  -- Đơn đang chờ hoặc đã hủy (khách chuyển tiền muộn) đều kích hoạt được.
  perform private.kf_apply_order(ord.id);
  update private.kf_orders set status = 'paid', paid_at = now(), payment_id = pay.id where id = ord.id;
  update private.kf_payments set status = 'manual', order_id = ord.id,
    note = coalesce(note || ' · ','') || case when ord.status = 'cancelled' then 'Quản trị xác nhận đơn đã hủy' else 'Quản trị xác nhận' end
  where id = pay.id;
  return jsonb_build_object('ok',true);
end $function$;

create or replace function public.kf_member_history()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x->>'paid_at') desc),'[]'::jsonb) from (
    select jsonb_build_object('code',o.code,'plan_name',p.name,'tier',o.tier,'amount_vnd',o.amount_vnd,
      'duration_days',o.duration_days,'paid_at',o.paid_at,'is_renewal',o.is_renewal) x
    from private.kf_orders o join private.kf_plans p on p.id = o.plan_id
    where o.user_id = auth.uid() and o.status = 'paid'
    order by o.paid_at desc limit 50) t);
end $function$;

revoke all on function public.kf_member_history() from public;
revoke all on function public.kf_member_history() from anon;
grant execute on function public.kf_member_history() to authenticated, service_role;

create or replace function private.kf_member_payload(p_user uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select jsonb_build_object(
    'expires_at', m.expires_at,
    'active', coalesce(m.expires_at > now(), false),
    'tier', case when m.expires_at > now() then m.tier end,
    'plan', (select jsonb_build_object('id',p.id,'name',p.name,'price_vnd',p.price_vnd,'duration_days',p.duration_days,'tier',p.tier)
             from private.kf_plans p where p.active and p.price_vnd is not null order by p.sort limit 1),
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
$function$;

create or replace function private.kf_tier_daily(p_tier text)
 returns numeric
 language sql
 stable security definer
 set search_path to ''
as $function$
  select min(price_vnd::numeric / duration_days) from private.kf_plans
  where tier = p_tier and price_vnd is not null and active;
$function$;

-- kf_admin_billing: chỉ đổi dòng 'plan'; phần còn lại giữ nguyên như bản 2026-12-18.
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
