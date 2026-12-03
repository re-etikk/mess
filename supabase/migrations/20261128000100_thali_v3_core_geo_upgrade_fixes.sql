-- Thali V3: IST-safe QR redemption, upgrade linkage, single-slot uniqueness,
-- dual geo-radius & upgrade platform fee config. Safe & idempotent.

-- 1. Remote configuration knobs for upgrade switch fee & dual geo-radius
alter table public.platform_app_config
  add column if not exists upgrade_platform_fee_paise integer not null default 2500
    check (upgrade_platform_fee_paise >= 0 and upgrade_platform_fee_paise <= 25000),
  add column if not exists delivery_radius_km numeric(5,1) not null default 12.0
    check (delivery_radius_km > 0 and delivery_radius_km <= 100),
  add column if not exists pickup_radius_km numeric(5,1) not null default 4.5
    check (pickup_radius_km > 0 and pickup_radius_km <= 50);

-- 2. Upgrade lineage & duration metadata on subscriptions
alter table public.subscriptions
  add column if not exists upgrade_from_subscription_id uuid,
  add column if not exists replaced_by_subscription_id uuid,
  add column if not exists upgrade_details jsonb,
  add column if not exists duration_days integer;

-- 3. Deduplicate active meal_slots per (provider_id, lower(trim(name)))
do $$
declare
  dup record;
  keeper_id uuid;
begin
  for dup in
    select provider_id, lower(trim(name)) as norm_name
    from public.meal_slots
    where active = true and lower(trim(name)) <> 'all'
    group by provider_id, lower(trim(name))
    having count(*) > 1
  loop
    select id into keeper_id
    from public.meal_slots
    where provider_id = dup.provider_id
      and active = true
      and lower(trim(name)) = dup.norm_name
    order by (single_meal_price_paise is not null) desc, created_at asc
    limit 1;

    update public.menu_items
    set meal_slot_id = keeper_id
    where provider_id = dup.provider_id
      and meal_slot_id in (
        select id from public.meal_slots
        where provider_id = dup.provider_id
          and active = true
          and lower(trim(name)) = dup.norm_name
          and id <> keeper_id
      );

    update public.meal_slots
    set active = false, updated_at = now()
    where provider_id = dup.provider_id
      and active = true
      and lower(trim(name)) = dup.norm_name
      and id <> keeper_id;
  end loop;
end $$;

create unique index if not exists meal_slots_provider_name_active_uidx
  on public.meal_slots (provider_id, lower(trim(name)))
  where active = true;

-- 4. Upgrade atomic pickup redemption RPC with IST-date start check & slot affinity
create or replace function public.redeem_meal_atomic(
  p_customer_id uuid,
  p_provider_id uuid,
  p_service_date date,
  p_slot_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_provider public.providers%rowtype;
  v_slot public.meal_slots%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_daily_limit smallint;
  v_new_credits integer;
  v_booking_id uuid;
  v_redemption_id uuid;
  v_existing boolean;
  v_meal_count integer;
  v_local_now time;
  v_service_at timestamptz;
  v_idempotency_key text;
  v_norm_slot text := lower(trim(p_slot_name));
begin
  select * into v_provider
  from public.providers
  where id = p_provider_id and status = 'active';

  if not found then
    return jsonb_build_object('success', false, 'code', 'PROVIDER_NOT_ACTIVE', 'error', 'Provider is not active.');
  end if;

  if p_service_date <> (now() at time zone v_provider.timezone)::date then
    return jsonb_build_object('success', false, 'code', 'INVALID_SERVICE_DATE', 'error', 'QR is not for today.');
  end if;

  select * into v_slot
  from public.meal_slots
  where provider_id = p_provider_id and active = true and lower(trim(name)) = v_norm_slot
  order by (single_meal_price_paise is not null) desc, created_at asc
  limit 1;

  if not found then
    return jsonb_build_object('success', false, 'code', 'INVALID_SLOT', 'error', 'Meal slot is not active for this provider.');
  end if;

  v_local_now := (now() at time zone v_provider.timezone)::time;
  if (v_slot.starts_at_local <= v_slot.ends_at_local
      and (v_local_now < v_slot.starts_at_local or v_local_now > v_slot.ends_at_local))
     or (v_slot.starts_at_local > v_slot.ends_at_local
      and (v_local_now < v_slot.starts_at_local and v_local_now > v_slot.ends_at_local)) then
    return jsonb_build_object('success', false, 'code', 'OUTSIDE_MEAL_SLOT', 'error', 'Meal slot is not currently serving.');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    p_customer_id::text || ':' || p_provider_id::text || ':' || p_service_date::text || ':' || v_slot.id::text,
    0
  ));

  select exists (
    select 1
    from public.meal_redemptions mr
    join public.meal_bookings mb on mb.id = mr.booking_id
    where mr.customer_id = p_customer_id
      and mr.provider_id = p_provider_id
      and mb.service_date = p_service_date
      and mb.meal_slot_id = v_slot.id
  ) into v_existing;

  if v_existing then
    return jsonb_build_object('success', false, 'code', 'ALREADY_REDEEMED', 'error', 'A meal was already redeemed for this slot today.');
  end if;

  select s.* into v_subscription
  from public.subscriptions s
  where s.customer_id = p_customer_id
    and s.provider_id = p_provider_id
    and s.status = 'active'
    and (
      s.starts_at is null
      or s.starts_at <= now()
      or (s.starts_at at time zone v_provider.timezone)::date <= p_service_date
    )
    and (
      s.expires_at is null
      or s.expires_at > now()
    )
    and (
      exists (
        select 1
        from public.plan_meal_slots pms
        where pms.plan_id = s.plan_id and pms.meal_slot_id = v_slot.id
      )
      or not exists (
        select 1
        from public.plan_meal_slots pms_any
        where pms_any.plan_id = s.plan_id
      )
    )
    and (
      s.plan_type_snapshot = 'fixed_period'
      or (s.plan_type_snapshot = 'meal_credits' and coalesce(s.remaining_meal_credits, 0) > 0)
    )
  order by
    case
      when s.selected_slots is null or s.selected_slots = '{}'::jsonb or (s.selected_slots ? v_norm_slot) then 0
      else 1
    end asc,
    s.created_at desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('success', false, 'code', 'NO_ACTIVE_SUBSCRIPTION', 'error', 'No valid meal entitlement is available.');
  end if;

  select daily_meal_limit into v_daily_limit
  from public.subscription_plans
  where id = v_subscription.plan_id and provider_id = p_provider_id and active = true;

  v_daily_limit := coalesce(v_daily_limit, 4);

  select count(*)::integer into v_meal_count
  from public.meal_redemptions mr
  where mr.subscription_id = v_subscription.id
    and (mr.redeemed_at at time zone v_provider.timezone)::date = p_service_date;

  if v_meal_count >= v_daily_limit then
    return jsonb_build_object('success', false, 'code', 'DAILY_LIMIT_REACHED', 'error', 'The daily meal limit has been reached.');
  end if;

  v_service_at := (p_service_date + v_slot.starts_at_local) at time zone v_provider.timezone;
  v_idempotency_key := 'pickup-qr:' || p_customer_id::text || ':' || p_provider_id::text || ':' || p_service_date::text || ':' || v_slot.id::text;

  insert into public.meal_bookings (
    customer_id, provider_id, booking_type, subscription_id, meal_slot_id,
    fulfillment_mode, status, service_at, service_date, idempotency_key
  ) values (
    p_customer_id, p_provider_id, 'subscription_meal', v_subscription.id, v_slot.id,
    'pickup', 'redeemed', v_service_at, p_service_date, v_idempotency_key
  ) on conflict (customer_id, idempotency_key) do nothing
  returning id into v_booking_id;

  if v_booking_id is null then
    return jsonb_build_object('success', false, 'code', 'ALREADY_REDEEMED', 'error', 'A meal was already redeemed for this slot today.');
  end if;

  if v_subscription.plan_type_snapshot = 'meal_credits' then
    update public.subscriptions
    set remaining_meal_credits = remaining_meal_credits - 1,
        status = case when remaining_meal_credits = 1 then 'expired'::public.subscription_status else status end,
        updated_at = now()
    where id = v_subscription.id
    returning remaining_meal_credits into v_new_credits;
  else
    v_new_credits := null;
  end if;

  insert into public.meal_redemptions (
    booking_id, subscription_id, customer_id, provider_id,
    fulfillment_mode, confirmation_method, metadata
  ) values (
    v_booking_id, v_subscription.id, p_customer_id, p_provider_id,
    'pickup', 'pickup_qr', jsonb_build_object('meal_slot_id', v_slot.id, 'service_date', p_service_date)
  ) returning id into v_redemption_id;

  return jsonb_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'booking_id', v_booking_id,
    'subscription_id', v_subscription.id,
    'plan_type', v_subscription.plan_type_snapshot,
    'remaining_credits', v_new_credits,
    'redeemed_at', now()
  );
end;
$$;

revoke all on function public.redeem_meal_atomic(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function public.redeem_meal_atomic(uuid, uuid, date, text) to service_role;
