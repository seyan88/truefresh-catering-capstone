---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Technical Requirements Document (TRD) — True Fresh Catering Bali Operational Platform v2.0"
version: "2.0.0"
date: 2026-12-20
standards:
  - "TRD-Engineering-Standard (8 Pillars)"
  - "ADR-001 Modern Toolchain 2026"
  - "AGENTS.md Graph-First & 4-Chamber OOP"
---

# Technical Requirements Document (TRD) v2.0
## Arsitektur Teknis Produksi: Express v5 OOP + SQLite WAL + React 19 + FastAPI PaddleOCR + Gemini

Dokumen ini memetakan implementasi teknis aktual (**HOW & WHERE**) beserta perbaikan *Mode Evil* pada seluruh modul di [prd.md](./prd.md) dan terhubung langsung dengan peta graf kode [MOC-Project.md](./MOC-Project.md).

---

## Pilar 1: System Topology & Architecture (C4 & Data Flow)

### 1.1 C4 Container Topology (`docker-compose.yml`)
```mermaid
flowchart TD
    USER["Browser Owner / Dapur (1440px / 768px / 390px)"] -->|"HTTPS (Cloudflare Tunnel ~100s proxy cap)"| EXPRESS["truefresh-capstone (Node 22 + Express v5 OOP :3090)"]
    USER --- SPA["Frontend SPA (apps/web: React 19 + Vite + Tailwind v4 + TanStack Query + Zustand)"]
    EXPRESS -->|"Static SPA + /uploads/* + /api/v1/*"| SPA
    EXPRESS -->|"SQLite WAL (13 Tabel)"| DB[("data/capstone_proto.db")]
    EXPRESS -->|"Sharp WebP Sanitizer"| DISK[("uploads/receipts/*.webp")]
    EXPRESS -->|"POST /extract-receipt (OCR_TIMEOUT_MS=180000)"| AIOCR["ai-ocr (FastAPI + PaddleOCR PP-OCRv5 Mobile :8000, 1536m / 2.0 CPU)"]
    EXPRESS -->|"generateContent (GEMINI_TIMEOUT_MS=60000)"| GEMINI["Google Gemini API (@google/genai ReceiptExtractor)"]
    EXPRESS -->|"Optional DS_ANALYTICS_SERVICE_URL"| DS["External DS Service / Default SqliteAnalyticsProvider"]
```

### 1.2 End-to-End Pipeline Scan Nota Belanja (Mode Evil Hardened)
```mermaid
sequenceDiagram
    autonumber
    actor O as Owner (/finance)
    participant W as FinancePage + imageCompressor.ts
    participant E as Express FinanceController
    participant S as Sharp imageStorage.ts
    participant P as FastAPI ai-ocr (PR #8 + run_in_threadpool)
    participant G as Gemini ReceiptExtractor

    O->>W: Pilih foto nota (JPG/PNG/WebP)
    W->>W: compressImageToWebP(maxSide=1600px, <=400KB) + revokeObjectURL
    W->>E: POST /api/v1/finance/ocr-simulate (AbortController signal)
    E->>S: sanitizeAndStoreWebP() -> cek magic bytes & simpan uploads/receipts/<uuid>.webp
    E->>P: HttpOcrProvider.extractReceipt() -> POST http://ai-ocr:8000/extract-receipt
    P->>P: cv2.resize(MAX_IMAGE_SIZE=1024, max(1, int(...)))
    P->>P: await run_in_threadpool(ocr.predict, image) [Non-blocking: /health tetap 200 OK!]
    P-->>E: JSON { rawText, totalLines, lines, avgConfidence, processingTime }
    E->>G: ReceiptExtractor.extract(rawText) -> Zod ReceiptExtractionSchema
    G-->>E: Items terstruktur [{ ingredientName, qty, unit, unitPriceIdr, confidence }]
    E-->>W: HTTP 200 OK (atau cleanup file sementara + 502/503/504 -> tampil ocr-error-banner)
    O->>W: Koreksi / tambah manual -> SaveExpense (validasi lokal + POST /api/v1/finance/expenses)
```

---

## Pilar 2: API & Interface Contracts (`BaseController` OOP + Zod)

Seluruh 7 controller mewarisi `BaseController` (`apps/api/src/core/BaseController.ts`): `HealthAuthController`, `OrdersController`, `ThermalController`, `KitchenController`, `FinanceController`, `AnalyticsController`, dan `ReviewsController`.

| Domain | Endpoint Inti | Guard / RBAC | Controller & Service Utama |
|---|---|---|---|
| **Health & Docs** | `GET /healthz`, `GET /readyz`, `GET /api/v1/openapi.json`, `GET /api/v1/docs` | Publik | `HealthAuthController` (verifikasi SQLite `WAL` di `/readyz`) |
| **Auth & Staff** | `POST/PUT/DELETE /api/v1/authentications`, `GET /api/v1/auth/me`, `GET/POST/PATCH/DELETE /api/v1/auth/staff` | JWT + `requireOwnerRole()` untuk `/staff` | `HealthAuthController` + `TokenManager` + `AuthService` |
| **Orders & WA** | `GET/POST/PATCH/DELETE /api/v1/orders`, `POST /pull-wa-dummy`, `POST /parse-wa`, `POST /import-excel-preview`, `PATCH /:id/schedule-day`, `POST /:id/approve` | `requireOwnerRole()` | `OrdersController` -> `OrderService` -> `OrderRepository` + `AsyncKeyMutex` |
| **Thermal** | `GET /api/v1/thermal/labels`, `PUT /api/v1/thermal/calibration` | `requireOwnerRole()` | `ThermalController` |
| **Kitchen** | `GET /api/v1/kitchen/prep` | `OWNER \| KITCHEN` (**Zero-Finance DTO**) | `KitchenController` |
| **Finance & OCR** | `GET /api/v1/finance/summary`, `GET /api/v1/ingredients/autocomplete`, `POST /api/v1/finance/ocr-simulate`, `POST /api/v1/finance/expenses` | `requireOwnerRole()` ONLY | `FinanceController` -> `HttpOcrProvider`/`SimulatedOcrProvider` + `ReceiptExtractor` + `FinanceService` |
| **Analytics DS** | `GET /api/v1/analytics/overview` | `requireOwnerRole()` ONLY | `AnalyticsController` -> `SqliteAnalyticsProvider`/`HttpAnalyticsProvider` + `TtlSingleflightCache` |
| **AI OCR Service** | `GET /health`, `POST /extract-receipt` | Internal Docker (`ai-ocr:8000`) | `services/ai-ocr/main.py` (`PP-OCRv5_mobile_det` + `latin_PP-OCRv5_mobile_rec`) |

---

## Pilar 3: Data Model & ERD (SQLite WAL — 13 Tabel)

Skema didefinisikan di [database.ts](file:///home/denian/Project-Capstone/apps/api/src/db/database.ts) dengan `PRAGMA journal_mode = WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout = 5000`:

1. **Auth & Staf:** `users`, `authentications` (refresh token store, dihapus instan saat logout atau penonaktifan akun).
2. **Operasional Pesanan:** `customers`, `menu_packages`, `orders` (kolom `idempotency_key` & `fingerprint`), `order_items`, `order_schedule_days` (`UNIQUE(order_item_id, service_date)`).
3. **Keuangan & Bahan:** `ingredients` (`normalized_name UNIQUE`), `finance_entries`, `expense_items`.
4. **Cetak & Legacy Review API:** `printer_calibrations`, `review_threads`, `review_attachments`.

**Indeks Kunci Anti-Duplikat & Performa:**
- `idx_orders_idempotency` (`UNIQUE WHERE idempotency_key IS NOT NULL`)
- `idx_orders_fingerprint` (`orders(fingerprint, created_at DESC)`)
- `idx_finance_order_income` (`UNIQUE WHERE order_id IS NOT NULL AND entry_type = 'INCOME'`)
- `idx_orders_date_status`, `idx_schedule_date_off`, `idx_finance_date_type`, `idx_users_username`, `idx_auth_user_id`.

---

## Pilar 4: State Management & Frontend–Backend Contract

- **Server State (`TanStack Query`):** Query keys terpisah dan terinvalidasi otomatis setelah mutasi (`['orders']`, `['kitchen', 'prep']`, `['thermal', 'labels']`, `['finance', 'summary']`, `['analytics', 'overview', from, to, piePeriod]`).
- **Client UI State (`Zustand` — `useUiStore.ts` & `useWaPullSandboxStore.ts`):**
  - `useUiStore`: menyimpan sesi auth (`accessToken`, `refreshToken`, `authUser`), `activeRole`, `colorScheme`, state panduan (`isGuideOpen`, `hasSeenGuide`, `isSpotlightOpen`). Seluruh state `guideAudience` (`'UMKM' | 'TIM'`) telah dihapus pada PR #7.
  - `useWaPullSandboxStore`: menampung overlay sandbox tarikan chat WA harian dan otomatis di-reset oleh `RouteAutoRestoreGuard` saat keluar dari `ORDER_RELATED_ROUTES`.
- **HTTP Client (`apiClient.ts` & `BaseApiService`):** Otomatis menyisipkan header `x-tf-role`, `Authorization: Bearer ...`, `Idempotency-Key`, menangani refresh token saat `401`, dan mendukung `init?.signal` untuk pembatalan `AbortController` pada upload OCR (`FinancePage.tsx`).

---

## Pilar 5: Security, Auth, RBAC & Upload Hardening

1. **Password & Token:** Password staf di-hash memakai `scrypt` per-user salt (`password.ts`); token akses & refresh ditandatangani `HS256` (`token.ts`) dengan secret minimum 32 karakter (`env.ts`).
2. **Isolasi Role (`authRbac.ts`):** Token JWT selalu mengesampingkan header `x-tf-role` di mode produksi/strict agar akun `KITCHEN` tidak dapat menyamar sebagai `OWNER`.
3. **Upload Nota (`imageStorage.ts`):** Batas ukuran upload terkompresi, verifikasi *magic bytes* bitmap (`JPEG`/`PNG`/`WebP`), re-encode `Sharp` tanpa EXIF ke UUID filename, kuota direktori `MAX_UPLOAD_DIR_MB`, dan cleanup otomatis `unlinkSync` jika tahap OCR/Gemini melempar error.
4. **4-Layer Anti-Duplikat Order:** Client `Idempotency-Key` -> Server `AsyncKeyMutex` -> SQLite `BEGIN IMMEDIATE` + index `UNIQUE` -> Window fingerprint 30 detik (`409 ERR_DUPLICATE_001`).

---

## Pilar 6: AI OCR Resilience & Error Taxonomy

### Perbaikan Mode Evil pada Pipeline OCR
1. **Non-Blocking Threadpool (`services/ai-ocr/main.py`):** Menjalankan `ocr.predict(image)` via `await run_in_threadpool(ocr.predict, image)` sehingga event loop Uvicorn tetap bebas melayani `GET /health` (`200 OK`, `< 10ms`) dan mencegah Docker menandai kontainer `unhealthy` saat memproses nota padat.
2. **Safe Dimension Resize:** Menggunakan `max(1, int(width * scale))` & `max(1, int(height * scale))` sebelum `cv2.resize(..., interpolation=cv2.INTER_AREA)` untuk mencegah crash pada rasio gambar ekstrem.
3. **Timeout Budget & Fallback:** `OCR_TIMEOUT_MS` default dinaikkan ke `180000` di [docker-compose.yml](file:///home/denian/Project-Capstone/docker-compose.yml#L18); namun karena Cloudflare Tunnel membatasi request HTTP di kisaran ~100 detik, optimasi `PP-OCRv5 Mobile` (`~23–26s` terukur di `i5-12400F`) menjadi garis pertahanan utama, disertai banner error inline & input manual penuh jika timeout/gagal.

**Error Codes Kritis:** `ERR_AUTH_001`, `ERR_RBAC_001`, `ERR_DUPLICATE_001` (`409`), `ERR_UPLOAD_001`, `ERR_UPLOAD_002`, `ERR_OCR_UNAVAILABLE` (`502`), `ERR_OCR_EMPTY` (`502`), `ERR_GEMINI_UNAVAILABLE` (`502`/`503`), `ERR_GEMINI_RATE_LIMIT` (`429`), `ERR_GEMINI_TIMEOUT` (`504`).

---

## Pilar 7: Containerization & CI/CD Auto-Deploy

- **`docker-compose.yml`:** Menjalankan 2 layanan dalam bridge network internal:
  - `truefresh-capstone` (`mem_limit: 512m`, port `127.0.0.1:3090:3090`, terhubung ke `AI_OCR_SERVICE_URL=http://ai-ocr:8000` & `OCR_TIMEOUT_MS=180000`).
  - `ai-ocr` (`mem_limit: 1536m`, `cpus: "2.0"`, `OMP_NUM_THREADS=2`, `FLAGS_use_mkldnn=0`, volume cache `truefresh_ocr_paddlex_cache` & `truefresh_ocr_cache`, healthcheck `/health` 30s).
- **CI/CD (`.github/workflows/ci.yml`):** Push/PR ke `main` menjalankan `npm ci && npm run build && npm run typecheck && npm run test` di Node 22; merge/push ke `main` oleh `seyan88` memicu self-hosted runner `[self-hosted, linux, x64, truefresh-prod]` untuk rebuild Docker & verifikasi `/healthz` + `/readyz`.

---

## Pilar 8: QA, Testing Pyramid & Verification Gates

- **Unit & Integration (`npm run test`):** `apps/api/tests/` (`api.test.ts`, `auth-authorization.test.ts`, `business-logic.audit.test.ts`, `receipt-extractor.test.ts`) -> wajib `37/37` lulus.
- **Logic Audit (`npm run --workspace=apps/api verify:logic`):** Verifikasi rumus DS, Zero-Finance RBAC, dan agregasi non-`LIMIT 60` -> wajib `11/11` lulus.
- **Python Syntax & Container Probe:** `python3 -m py_compile services/ai-ocr/main.py` + uji `/extract-receipt` bersamaan dengan `/health` konkuren di kontainer `--cpus=2.0 --memory=1536m`.
- **Browser E2E & Optical QA:** Verifikasi rute `/login`, `/orders`, `/kitchen`, `/finance`, dan `/analytics` (`0` console error).
