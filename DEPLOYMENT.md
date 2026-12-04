# Deployment & Operations Guide

## 1. Supabase Setup

1. Create a Supabase project in `ap-south-1` (Mumbai) for lowest India latency.
2. Apply all SQL migrations in `supabase/migrations/` in chronological order (including `20261204000100_v5_qr_support_invoices.sql`) using the Supabase SQL Editor or CLI:
   ```bash
   supabase db push
   ```
3. Verify RLS policies and RPC functions (`redeem_meal_atomic`) are present.

## 2. Next.js Web Deployment (Vercel)

- **Root Directory**: `apps/web`
- **Framework**: Next.js 14
- **Required Environment Variables**:
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - `QR_SIGNING_SECRET`, `QR_HMAC_SECRET`, `SESSION_SIGNING_SECRET`, `ADMIN_GATE_SECRET`
  - `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV` (`sandbox` or `production`), `NEXT_PUBLIC_CASHFREE_ENV`
  - `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (for OTPs, 6-digit support tokens, and attached PDF invoices)
  - `GEMINI_API_KEY` (powers `/api/ai/*` smart search, menu parsing, kitchen forecast, and support concierge)
  - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (location autocomplete and interactive kitchen maps)

### Cashfree Webhook Endpoint

Configure Cashfree webhook callbacks to point to:

```text
https://www.thali.store/api/payments/cashfree/webhook
```

## 3. Android Release Builds

```bash
# Customer App
cd apps/mobile_customer
flutter pub get && flutter test
flutter build apk --release

# Partner App
cd apps/mobile_provider
flutter pub get && flutter test
flutter build apk --release
```

CI workflows in `.github/workflows/ci.yml` automatically verify Vitest, Next.js production builds, `flutter analyze`, and `flutter test` on every push and pull request targeting `main`.
