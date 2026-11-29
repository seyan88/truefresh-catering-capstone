# Kamar Backend (`apps/api`) — Express v5 OOP, SQLite WAL & Gateway Integrasi

Folder ini adalah ruang kerja **Backend API (Fullstack #1 — Sulastian)** sekaligus pintu gerbang integrasi resmi untuk modul **AI/OCR (`Widzar & Ilyasa`)** dan **Data Science (`Axel & Jihan`)**.

---

## Kenapa Backend Ini Memakai TypeScript Strict + Express v5 OOP?

1. **Keamanan Kontrak Lintas Divisi:** Backend memvalidasi seluruh request dan response dengan Zod (`packages/shared`) serta tipe TypeScript ketat sehingga kesalahan format JSON terdeteksi saat build (`npm run typecheck`), bukan saat demo presentasi.
2. **Isolasi Per Fitur (OOP Controller -> Service -> Repository):** Setiap domain bisnis terpisah di kelasnya masing-masing mewarisi `BaseController` agar penambahan fitur tim AI/DS tidak pernah merusak logika transaksi pesanan maupun keamanan RBAC.
3. **4 Lapis Proteksi Anti-Race-Condition Pesanan:** Dilindungi `Idempotency-Key` + `AsyncKeyMutex` + transaksi SQLite `BEGIN IMMEDIATE` + index `UNIQUE` (`idx_orders_idempotency`, `idx_finance_order_income`) serta HTTP `409 ERR_DUPLICATE_001`.

---

## Peta Folder `apps/api/src/`

| Folder | Tanggung Jawab | Penanggung Jawab Utama |
|---|---|---|
| `core/`, `config/`, `middleware/`, `db/` | Fondasi OOP `BaseController`, env loader, HMAC cookie, RBAC Zero-Finance, Helmet/CORS/RateLimit, skema SQLite WAL (11 tabel) | **Sulastian (FS #1)** |
| `controllers/`, `routes/` | 7 controller domain & delegasi route Express v5 | **Sulastian (FS #1)** |
| `services/` | Logika transaksi `OrderService`, `FinanceService`, `AsyncKeyMutex`, `TtlSingleflightCache`, `imageStorage` Sharp WebP, `waParser`, `excelSample` | **Sulastian (FS #1)** |
| `integrations/ai-ocr/` | **Kamar Integrasi AI/OCR** (`BaseOcrProvider`, `SimulatedOcrProvider`, `HttpOcrProvider`) | **Widzar & Ilyasa (AI)** |
| `integrations/data-science/` | **Kamar Integrasi Data Science** (`BaseAnalyticsProvider`, `SqliteAnalyticsProvider`, `HttpAnalyticsProvider`) | **Axel & Jihan (DS)** |
| `contracts/` | Spesifikasi OpenAPI 3.1.0 (`/api/v1/openapi.json`) & Explorer Zero-CDN (`/api/v1/docs`) | **Sulastian (FS #1)** |

## Panduan Cepat Menjalankan Test & Docs API

- Explorer Interaktif (Request & Response JSON lengkap): `http://127.0.0.1:3090/api/v1/docs` (Live: `https://capstone.oxiox.my.id/api/v1/docs`)
- Test Suite (Vitest + Supertest, termasuk uji 100 CCU & anti-duplikat): `npm run test`
