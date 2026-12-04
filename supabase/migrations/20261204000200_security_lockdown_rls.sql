-- Thali Security Lockdown, Strict Owner-Scoped RLS & WhatsApp Contact Schema (2026-12-04)

-- 1. WhatsApp Chat support columns (Platform + Kitchen Partner)
alter table if exists public.platform_app_config
  add column if not exists support_whatsapp text not null default '';

alter table if exists public.providers
  add column if not exists whatsapp_number text,
  add column if not exists whatsapp_chat_enabled boolean not null default true;

-- 2. Revoke direct anon / authenticated table privileges on internal/sensitive security & finance tables
-- Backend Next.js routes access these strictly via service_role.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'auth_otps',
    'audit_logs',
    'idempotency_records',
    'payment_webhook_events',
    'financial_ledger_entries',
    'delivery_payouts',
    'platform_billing_settings',
    'platform_commission_rules',
    'provider_billing_accounts',
    'commercial_agreements',
    'admin_team_permissions'
  ]
  loop
    if to_regclass('public.' || tbl) is not null then
      execute format('alter table public.%I enable row level security', tbl);
      execute format('revoke all on table public.%I from anon', tbl);
      execute format('revoke insert, update, delete, truncate on table public.%I from authenticated', tbl);
      if tbl <> 'admin_team_permissions' then
        execute format('revoke select on table public.%I from authenticated', tbl);
      end if;
    end if;
  end loop;
end $$;

-- 3. Strict owner/kitchen-scoped RLS on user & financial tables so direct client queries only ever see own data
drop policy if exists "subscriptions_own_read" on public.subscriptions;
create policy "subscriptions_own_read" on public.subscriptions
  for select to authenticated
  using (
    customer_id::text = (select auth.uid()::text)
    or exists (
      select 1 from public.providers p
      where p.id::text = subscriptions.provider_id::text
        and p.owner_user_id::text = (select auth.uid()::text)
    )
    or exists (
      select 1 from public.provider_memberships pm
      where pm.provider_id::text = subscriptions.provider_id::text
        and pm.user_id::text = (select auth.uid()::text)
        and pm.active
    )
  );

drop policy if exists "meal_bookings_own_read" on public.meal_bookings;
create policy "meal_bookings_own_read" on public.meal_bookings
  for select to authenticated
  using (
    customer_id::text = (select auth.uid()::text)
    or exists (
      select 1 from public.providers p
      where p.id::text = meal_bookings.provider_id::text
        and p.owner_user_id::text = (select auth.uid()::text)
    )
    or exists (
      select 1 from public.provider_memberships pm
      where pm.provider_id::text = meal_bookings.provider_id::text
        and pm.user_id::text = (select auth.uid()::text)
        and pm.active
    )
  );

drop policy if exists "meal_redemptions_own_read" on public.meal_redemptions;
create policy "meal_redemptions_own_read" on public.meal_redemptions
  for select to authenticated
  using (
    customer_id::text = (select auth.uid()::text)
    or exists (
      select 1 from public.providers p
      where p.id::text = meal_redemptions.provider_id::text
        and p.owner_user_id::text = (select auth.uid()::text)
    )
    or exists (
      select 1 from public.provider_memberships pm
      where pm.provider_id::text = meal_redemptions.provider_id::text
        and pm.user_id::text = (select auth.uid()::text)
        and pm.active
    )
  );

drop policy if exists "notifications_own_read" on public.notifications;
create policy "notifications_own_read" on public.notifications
  for select to authenticated
  using (user_id::text = (select auth.uid()::text));

drop policy if exists "notifications_own_update" on public.notifications;
create policy "notifications_own_update" on public.notifications
  for update to authenticated
  using (user_id::text = (select auth.uid()::text))
  with check (user_id::text = (select auth.uid()::text));

drop policy if exists "support_tickets_own_read" on public.support_tickets;
create policy "support_tickets_own_read" on public.support_tickets
  for select to authenticated
  using (
    created_by::text = (select auth.uid()::text)
    or about_user_id::text = (select auth.uid()::text)
  );

drop policy if exists "payment_transactions_own_read" on public.payment_transactions;
create policy "payment_transactions_own_read" on public.payment_transactions
  for select to authenticated
  using (customer_id::text = (select auth.uid()::text));

drop policy if exists "refunds_own_read" on public.refunds;
create policy "refunds_own_read" on public.refunds
  for select to authenticated
  using (
    requested_by::text = (select auth.uid()::text)
    or exists (
      select 1 from public.payment_transactions pt
      where pt.id = refunds.payment_transaction_id
        and pt.customer_id::text = (select auth.uid()::text)
    )
  );

drop policy if exists "promo_redemptions_own_read" on public.promo_redemptions;
create policy "promo_redemptions_own_read" on public.promo_redemptions
  for select to authenticated
  using (customer_id::text = (select auth.uid()::text));

drop policy if exists "provider_settlements_owner_read" on public.provider_settlements;
create policy "provider_settlements_owner_read" on public.provider_settlements
  for select to authenticated
  using (
    exists (
      select 1 from public.providers p
      where p.id::text = provider_settlements.provider_id::text
        and p.owner_user_id::text = (select auth.uid()::text)
    )
  );

drop policy if exists "provider_settlement_items_owner_read" on public.provider_settlement_items;
create policy "provider_settlement_items_owner_read" on public.provider_settlement_items
  for select to authenticated
  using (
    exists (
      select 1 from public.provider_settlements ps
      join public.providers p on p.id = ps.provider_id
      where ps.id = provider_settlement_items.settlement_id
        and p.owner_user_id::text = (select auth.uid()::text)
    )
  );

drop policy if exists "provider_compliance_owner_read" on public.provider_compliance_documents;
create policy "provider_compliance_owner_read" on public.provider_compliance_documents
  for select to authenticated
  using (
    exists (
      select 1 from public.providers p
      where p.id::text = provider_compliance_documents.provider_id::text
        and p.owner_user_id::text = (select auth.uid()::text)
    )
  );

drop policy if exists "delivery_assignments_participant_read" on public.delivery_assignments;
create policy "delivery_assignments_participant_read" on public.delivery_assignments
  for select to authenticated
  using (
    exists (
      select 1 from public.meal_bookings mb
      where mb.id = delivery_assignments.booking_id
        and (
          mb.customer_id::text = (select auth.uid()::text)
          or exists (
            select 1 from public.providers p
            where p.id = mb.provider_id and p.owner_user_id::text = (select auth.uid()::text)
          )
        )
    )
  );
