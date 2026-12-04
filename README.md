# Thali Platform Monorepo

Thali (`https://www.thali.store`) is a daily tiffin, mess subscription, and kitchen operations platform across Web (Next.js 14) and two native Flutter apps (Customer + Kitchen Partner).

## Repository Layout

```text
├── apps/
│   ├── web/                # Next.js 14 App Router storefront, APIs, Partner & Admin Portals
│   ├── mobile_customer/    # Flutter diner app (Explore, Single Meal + Plans Checkout, QR Scan)
│   └── mobile_provider/    # Flutter kitchen partner app (Queue, Menu, Plans, Daily QR, Analytics)
├── supabase/
│   ├── migrations/         # Ordered PostgreSQL + RLS schema migrations
│   └── seed.sql            # Optional seed script for local development
├── scripts/
│   └── generate_app_icons.py
├── DEPLOYMENT.md           # Production deployment & Supabase/Vercel setup checklist
└── .env.example            # Required environment variables template
```

## Architecture Summary

- **Web & REST API (`apps/web`)**: Next.js 14 App Router deployed on Vercel. Handles public kitchen discovery (`/explore`, `/provider/[id]`, `/join/[id]`), isolated Customer (`/customer/dashboard`) & Partner (`/provider/portal`) workspaces, and an isolated HMAC-gated Admin Console (`/admin/login` -> `/admin/console`).
- **Checkout & Authoritative Pricing (`apps/web/src/lib/checkout-pricing.ts`)**: All payment totals, promo discounts, prorated plan upgrades, and single-meal orders are verified server-side. Supports Cashfree Online Checkout + Counter Cash approval workflows with attached PDF 1.4 tax invoices (`/api/invoices/[id]`).
- **Counter Attendance (`apps/web/src/lib/crypto.ts`, `redemption-not-ready.ts`)**: Generates daily kitchen QR payloads plus 6-digit counter PINs verified atomically in Supabase (`redeem_meal_atomic`).
- **Mobile Apps (`apps/mobile_customer`, `apps/mobile_provider`)**: Flutter 3+ apps sharing the same REST APIs on `https://www.thali.store`, supporting dark/light themes, multi-language switching (`en`, `hi`, `en_IN`), dynamic promo carousels, Google Maps discovery, AI concierge, and OS heads-up/scheduled notifications.
- **Transactional Mail & Support (`apps/web/src/lib/notifications.ts`, `support-store.ts`)**: Branded HTML email templates via Resend (OTP codes, PDF subscription invoices, kitchen registration receipts, and 6-digit `#XXXXXX` support tokens).

## Local Development

### 1. Web & API (`apps/web`)

```bash
cd apps/web
npm ci
npm test          # Vitest suite
npm run lint      # ESLint
npm run build     # Production Next.js build
npm run dev       # Dev server on http://localhost:3000
```

### 2. Customer Flutter App (`apps/mobile_customer`)

```bash
cd apps/mobile_customer
flutter pub get
flutter analyze --no-pub
flutter test
flutter run --dart-define=API_BASE_URL=https://www.thali.store
```

### 3. Kitchen Partner Flutter App (`apps/mobile_provider`)

```bash
cd apps/mobile_provider
flutter pub get
flutter analyze --no-pub
flutter test
flutter run --dart-define=API_BASE_URL=https://www.thali.store
```
