---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Task Roadmap (Two-Phase Generation — Phase 2 Atomic Tasks T001..T022)"
version: "2.0.0"
date: 2026-11-28
status: "COMPLETED (Phase 2 Verified)"
---

# Peta Rencana Implementasi Atomik (`tasks.md`) — Fase 2

## Relevant Files
- `package.json`, `tsconfig.base.json`, `.env.example`, `.gitignore` — Konfigurasi monorepo root Pure ESM
- `packages/shared/src/contracts.ts` — Skema Zod tunggal & *API Contract Samples* (FS, AE, DS)
- `apps/api/src/config/env.ts` — Validasi `.env` fail-fast via Zod
- `apps/api/src/db/database.ts`, `apps/api/src/db/seed.ts` — Skema SQLite WAL (`node:sqlite`) & seed data aktual `pesanan.xlsx`
- `apps/api/src/services/cache.ts` — In-memory TTL cache + singleflight (pola SATYA `>= 100 CCU`)
- `apps/api/src/services/imageStorage.ts` — Validasi magic bytes + kompresi `sharp` 2 profil WebP (`<= 150 KB` & `<= 400 KB`)
- `apps/api/src/services/waParser.ts` — Dummy WA batch per tanggal, parser 2-pola & import `pesanan.xlsx`
- `apps/api/src/middleware/guards.ts` — RBAC `OWNER`/`KITCHEN` + cookie PIN HMAC-SHA256
- `apps/api/src/routes/*.ts`, `apps/api/src/server.ts` — Fastify routes, static SPA & `/uploads`
- `apps/api/tests/api.test.ts` — Suite tes Vitest unit & integrasi
- `apps/web/src/styles/tokens.css`, `apps/web/src/styles/login-craft.css` — OKLCH Warm Balinese Kitchen Craft, Mode Malam Lembut, & Diagonal Login Craft
- `apps/web/src/stores/useUiStore.ts`, `apps/web/src/stores/useWaPullSandboxStore.ts` — State UI & Ephemeral Sandbox Auto-Restore Guard
- `apps/web/src/lib/imageCompressor.ts`, `apps/web/src/lib/screenCapture.ts` — Kompresor Canvas WebP 2 profil & tangkap layar aktif
- `apps/web/src/components/*.tsx` — AppShell, QuickRoleSwitcher, RouteAutoRestoreGuard, FloatingReviewDrawer, BeforeAfterSlider, ApiContractDialog
- `apps/web/src/pages/*.tsx` — LoginPage, OverviewPage, OrdersPage, ThermalStudioPage, KitchenPage, FinancePage, AnalyticsPage, ReviewHubPage
- `Dockerfile`, `docker-compose.yml`, `deploy/deploy-ubuntuserver.sh` — Kemasan produksi & skrip deploy `oxiox.my.id`

---

## Atomic Tasks (`T001..T022`)

### Phase 1: Monorepo Setup, Shared Zod Contracts & SQLite WAL
- [x] T001 [Setup] Inisialisasi root `package.json`, `tsconfig.base.json`, `.env.example`, `.env`, dan `.gitignore`
- [x] T002 [Shared] Susun `packages/shared/src/contracts.ts` (3 paket aktual, 7 reviewer, `ORDER_RELATED_ROUTES`, Zod DTO & `API_CONTRACT_SAMPLES`)

### Phase 2: Backend API Fastify (`apps/api`) & Vitest Verification
- [x] T003 [API] Implementasi `config/env.ts` fail-fast Zod dan `db/database.ts` (`node:sqlite` WAL + tabel lengkap termasuk `order_schedule_days`)
- [x] T004 [API] Implementasi `db/seed.ts` dengan data realistis `pesanan.xlsx` (Gaby, Gya, Michelle, Petrina, Chanda, Genia, Maria C, Grace, Yumy, bahan pasar, & review awal)
- [x] T005 [API] Implementasi `services/cache.ts` (SATYA TTL Cache + Singleflight) & `services/imageStorage.ts` (magic bytes + `sharp` 2 profil WebP, `concurrency(1)`)
- [x] T006 [API] Implementasi `services/waParser.ts` (dummy WA per tanggal, parser 2-pola, & parser `pesanan.xlsx` + `comments1.xml`)
- [x] T007 [API] Implementasi `middleware/guards.ts` (HMAC `tf_reviewer` cookie, rate-limit, strict `OWNER`/`KITCHEN` guard)
- [x] T008 [API] Implementasi routes `health`, `auth`, `orders` (`pull-wa-dummy`, multi-item CRUD, `schedule-day`, `approve`), `thermal`, `kitchen` (zero-finance), `finance` (`ocr-simulate`, `expenses`, `ingredients`), `analytics`, `reviews`
- [x] T009 [QA] Tulis & jalankan `apps/api/tests/api.test.ts` (Vitest: kompresi 2 profil, tolak SVG/HTML, RBAC kitchen zero-finance, pull-wa-dummy + CRUD + approve, PIN & review upload)

### Phase 3: Frontend Shell, Taste-Skill Design System & Diagonal Login Craft
- [x] T010 [Web] Setup `apps/web` Vite + React 19 + Tailwind CSS + `@fontsource/playfair-display` + `@fontsource/plus-jakarta-sans` + `lenis` (0 bare CDN)
- [x] T011 [Web] Implementasi `index.html` anti-FOUC `<meta name="color-scheme" content="light dark">` & `styles/tokens.css` (OKLCH *Warm Balinese Kitchen Craft* + *Mode Malam Lembut* + Anchor Positioning Tab Underline)
- [x] T012 [Web] Implementasi `useUiStore.ts`, `useWaPullSandboxStore.ts`, dan `RouteAutoRestoreGuard.tsx` (`ORDER_RELATED_ROUTES`)
- [x] T013 [Web] Implementasi `LoginPage.tsx` & `login-craft.css` (adaptasi presisi IG `@code_and_craft.dev`: bezel emas konsentris, tirai diagonal emerald `OWNER` <-> `KITCHEN`, `inert` + `aria-hidden`)
- [x] T014 [Web] Implementasi `AppShell.tsx` (navigasi Anchor Underline + `startViewTransition` rapid-click safe + `Lenis` isolated + `QuickRoleSwitcher` + Theme Toggle)

### Phase 4: 6 Modul Operasional Interaktif & API Contract Preview
- [x] T015 [Web] Implementasi `OverviewPage.tsx` (asymmetric editorial command bento, sinkron dengan `useWaPullSandboxStore`)
- [x] T016 [Web] Implementasi `OrdersPage.tsx` (tombol *Tarik Data Chat WA (Hari Ini)*, badge `Belum Disetujui`/`Sudah Disetujui`, CRUD penuh tambah/hapus/ganti paket, *Subscription Schedule Grid* `responsive-table`, Import `pesanan.xlsx`, & API Contract Dialog)
- [x] T017 [Web] Implementasi `ThermalStudioPage.tsx` (`70mm x 50mm` live preview, exclude `OFF`, kalibrasi `--print-offset-x/y`, `@media print`, & Grid Ruler) dan `KitchenPage.tsx` (tab WITA, progress kompor, request 2-lapis, 0 data uang)
- [x] T018 [Web] Implementasi `FinancePage.tsx` (arus kas, `Net Margin`, modal `<dialog closedby="any">` Scan Struk OCR `printed`/`handwriting` + Confidence Badge + autocomplete bahan) dan `AnalyticsPage.tsx` (grafik margin per paket, tren bahan, pelanggan loyal, & JSON Contract DS)

### Phase 5: Sistem Review Publik (*Floating Review Drawer* & `/review-hub`)
- [x] T019 [Web] Implementasi `lib/imageCompressor.ts` (`<= 150 KB @ 1280px` & `<= 400 KB @ 1600px`), `lib/screenCapture.ts`, `BeforeAfterSlider.tsx`, `FloatingReviewDrawer.tsx` (PIN gate, `Ctrl+V`/upload/auto-capture, indikator hemat KB), dan `ReviewHubPage.tsx`

### Phase 6: Containerization, Full Verification & Daemon Serve
- [x] T020 [Infra] Buat `Dockerfile` (multi-stage `node:22-alpine`, `USER node`), `docker-compose.yml`, dan `deploy/deploy-ubuntuserver.sh`
- [x] T021 [QA] Jalankan `npm test`, `npm run typecheck && npm run build`, `legacy-scan`, `audit.py`, uji beban `>= 100 CCU`, & Playwright E2E + inspeksi visual 3 viewport (`1440px`, `768px`, `390px`)
- [x] T022 [Ops] Jalankan server produksi di port `3090`, verifikasi `/healthz`, `sdd_release_gate.py`, dan sinkronkan progres ke Obsidian Vault

### Phase 7: Production Mode Evil QA Bugfixes (`T023..T028`)
- [x] T023 [RBAC] Kunci tombol `"Buka Halaman Ini"` untuk role `KITCHEN` di `InteractiveGuideTour.tsx`, tambah route guard `KITCHEN` di `App.tsx`, dan perbarui copy `guideContent.ts`
- [x] T024 [Spotlight] Perbaiki `SpotlightCoachmarkTour.tsx` agar polling menunggu target setelah flip kartu `/login` dan `"Lanjut Tanpa Klik"` tidak melompati Step 2
- [x] T025 [LoginUI] Perbaiki overlap `.login-topbar` vs `"Masuk Dapur"`, tombol mata `pointer-events: auto`, celah scroll bawah, dan percepat durasi tirai di `login-craft.css`
- [x] T026 [Shell&Orders] Hilangkan flash header saat logout di `AppShell.tsx`, bersihkan teks `"Review Tim"` & tambah filter pencarian di `OrdersPage.tsx`
- [x] T027 [Analytics] Tambah `min-w-0` di `AnalyticsPage.tsx` (hilangkan overflow mobile `390px`) dan perbaiki penomoran minggu kalender di `analytics.provider.ts`
- [ ] T028 [CSP&Verify] Izinkan `static.cloudflareinsights.com` di `security.ts`, lulus `build + typecheck + test + verify:logic + browser QA`, lalu re-index `codebase-memory`
