# Map of Content (MOC) & Peta Ketergantungan Kodebase A -> Z

> [!NOTE]
> Dokumen ini berfungsi sebagai peta navigasi terstruktur (*Map of Content*) yang disinkronkan dengan graf MCP **`codebase-memory`** (proyek `truefresh-catering-capstone`). Setiap fitur dapat ditelusuri langsung dari UI Browser (`apps/web`) -> Kontrak (`packages/shared`) -> Backend Express (`apps/api`) -> Layanan AI/DS (`services/`) -> Tabel SQLite (`database.ts`).

---

## 1. Dokumen Fondasi Proyek
- **Product Requirements:** [prd.md](./prd.md) (`v2.0.0` — *WHAT & WHY*, FRS, nFRS)
- **Technical Requirements:** [trd.md](./trd.md) (`v2.0.0` — *HOW & WHERE*, 8 Pilar)
- **API Contract Referensi:** [api-contract.md](./api-contract.md)
- **Aturan Kerja Tim & Agent:** [AGENTS.md](../AGENTS.md)
- **Infra & Deployment:** [docker-compose.yml](../docker-compose.yml) | [ci.yml](../.github/workflows/ci.yml)

---

## 2. Peta Pembagian Kamar & Alur Koneksi (A -> B -> C -> D)

```mermaid
flowchart LR
    subgraph WEB["Kamar Frontend (apps/web — Vani)"]
        W_APP["App.tsx + AppShell.tsx"]
        W_LOGIN["LoginPage.tsx"]
        W_ORD["OrdersPage.tsx"]
        W_THM["ThermalStudioPage.tsx + thermalPdf.ts"]
        W_KIT["KitchenPage.tsx"]
        W_FIN["FinancePage.tsx + imageCompressor.ts"]
        W_ANA["AnalyticsPage.tsx"]
        W_STF["StaffPage.tsx"]
        W_HTTP["apiClient.ts + BaseApiService + OrderApiService"]
    end

    subgraph SHARED["Shared Contracts"]
        SH["packages/shared/src/contracts.ts"]
    end

    subgraph API["Kamar Backend Core (apps/api — Sulastian)"]
        R["routes/*.routes.ts -> index.ts"]
        MW["authRbac.ts + validate.ts + upload.ts"]
        C_AUTH["HealthAuthController"]
        C_ORD["OrdersController -> OrderService -> OrderRepository"]
        C_FIN["FinanceController -> FinanceService -> FinanceRepository"]
        C_ANA["AnalyticsController -> TtlSingleflightCache"]
        C_KIT["KitchenController"]
        C_THM["ThermalController"]
        DB[("db/database.ts (SQLite WAL 13 Tabel)")]
    end

    subgraph AI["Kamar AI / OCR (Widzar & Ilyasa)"]
        OCR_PRV["ocr.provider.ts (HttpOcrProvider / SimulatedOcrProvider)"]
        PY_OCR["services/ai-ocr/main.py (FastAPI + PP-OCRv5 Mobile + run_in_threadpool)"]
        GEM["receipt-extractor.ts (Gemini ReceiptExtractor)"]
    end

    subgraph DS["Kamar Data Science (Axel & Jihan)"]
        DS_PRV["analytics.provider.ts (SqliteAnalyticsProvider / HttpAnalyticsProvider)"]
    end

    W_APP --> W_LOGIN & W_ORD & W_THM & W_KIT & W_FIN & W_ANA & W_STF
    W_LOGIN & W_ORD & W_THM & W_KIT & W_FIN & W_ANA & W_STF --> W_HTTP
    W_HTTP <-->|"Zod DTO"| SH
    W_HTTP -->|"HTTP + JWT + x-tf-role"| R --> MW
    MW --> C_AUTH & C_ORD & C_FIN & C_ANA & C_KIT & C_THM
    C_FIN --> OCR_PRV --> PY_OCR
    C_FIN --> GEM
    C_ANA --> DS_PRV
    C_AUTH & C_ORD & C_FIN & DS_PRV & C_KIT & C_THM --> DB
```

---

## 3. Matriks Traceability A-to-Z Per Fitur (Siapa Terhubung ke Mana)

| Fitur / Halaman | Titik Awal Frontend (`apps/web`) | Route & Middleware Backend (`apps/api`) | Service / Provider / AI / DS | Tabel Database & File Storage |
|---|---|---|---|---|
| **Login & Sesi JWT** | [LoginPage.tsx](../apps/web/src/pages/LoginPage.tsx) -> [apiClient.ts](../apps/web/src/lib/apiClient.ts) + [useUiStore.ts](../apps/web/src/stores/useUiStore.ts) | [healthAuth.routes.ts](../apps/api/src/routes/healthAuth.routes.ts) -> `attachAuthContext` ([authRbac.ts](../apps/api/src/middleware/authRbac.ts)) | [HealthAuthController](../apps/api/src/controllers/healthAuth.controller.ts) -> `AuthService`, `TokenManager`, `password.ts` | `users`, `authentications` |
| **Manajemen Staf** | [StaffPage.tsx](../apps/web/src/pages/StaffPage.tsx) | `GET/POST/PATCH/DELETE /api/v1/auth/staff` (`requireOwnerRole`) | `HealthAuthController` -> `AuthService` | `users`, `authentications` |
| **Orders, WA Parser & 4-Layer Anti-Duplikat** | [OrdersPage.tsx](../apps/web/src/pages/OrdersPage.tsx) -> [order.service.ts](../apps/web/src/services/order.service.ts) -> [baseApi.service.ts](../apps/web/src/services/baseApi.service.ts) | [orders.routes.ts](../apps/api/src/routes/orders.routes.ts) (`validateBody`) | [OrdersController](../apps/api/src/controllers/orders.controller.ts) -> [order.service.ts](../apps/api/src/services/order.service.ts) + `waParser.ts` + `excelPreview.ts` + `AsyncKeyMutex` ([concurrencyLock.ts](../apps/api/src/services/concurrencyLock.ts)) | `customers`, `menu_packages`, `orders`, `order_items`, `order_schedule_days`, `finance_entries` |
| **Cetak Label Thermal** | [ThermalStudioPage.tsx](../apps/web/src/pages/ThermalStudioPage.tsx) + [thermalPdf.ts](../apps/web/src/lib/thermalPdf.ts) | [thermal.routes.ts](../apps/api/src/routes/thermal.routes.ts) | [ThermalController](../apps/api/src/controllers/thermal.controller.ts) | `orders`, `order_schedule_days`, `customers`, `printer_calibrations` |
| **Dapur Zero-Finance** | [KitchenPage.tsx](../apps/web/src/pages/KitchenPage.tsx) | [kitchen.routes.ts](../apps/api/src/routes/kitchen.routes.ts) (`requireRole(['OWNER','KITCHEN'])`) | [KitchenController](../apps/api/src/controllers/kitchen.controller.ts) -> [kitchen.service.ts](../apps/api/src/services/kitchen.service.ts) | `orders`, `order_items`, `order_schedule_days` (tanpa kolom nominal) |
| **Buku Kas & Scan Nota AI OCR** | [FinancePage.tsx](../apps/web/src/pages/FinancePage.tsx) + [imageCompressor.ts](../apps/web/src/lib/imageCompressor.ts) | [finance.routes.ts](../apps/api/src/routes/finance.routes.ts) (`requireOwnerRole`, `uploadSingleReceipt`) | [FinanceController](../apps/api/src/controllers/finance.controller.ts) -> [ocr.provider.ts](../apps/api/src/integrations/ai-ocr/ocr.provider.ts) -> [services/ai-ocr/main.py](../services/ai-ocr/main.py) -> [receipt-extractor.ts](../apps/api/src/services/gemini/receipt-extractor.ts) + [finance.service.ts](../apps/api/src/services/finance.service.ts) | `finance_entries`, `expense_items`, `ingredients`, disk `uploads/receipts/*.webp` |
| **Analitik & 4 Grafik DS** | [AnalyticsPage.tsx](../apps/web/src/pages/AnalyticsPage.tsx) | [analytics.routes.ts](../apps/api/src/routes/analytics.routes.ts) (`requireOwnerRole`) | [AnalyticsController](../apps/api/src/controllers/analytics.controller.ts) -> [analytics.provider.ts](../apps/api/src/integrations/data-science/analytics.provider.ts) + `TtlSingleflightCache` | `orders`, `order_items`, `order_schedule_days`, `finance_entries`, `expense_items` |
| **Panduan & Tur Klik** | [InteractiveGuideTour.tsx](../apps/web/src/components/InteractiveGuideTour.tsx) + [SpotlightCoachmarkTour.tsx](../apps/web/src/components/SpotlightCoachmarkTour.tsx) | Client-only UI | [guideContent.ts](../apps/web/src/lib/guideContent.ts) + [spotlightSteps.ts](../apps/web/src/lib/spotlightSteps.ts) + [useUiStore.ts](../apps/web/src/stores/useUiStore.ts) | `localStorage` (`tf-has-seen-guide`) |

---

## 4. Aturan Pemeliharaan Graf (`codebase-memory`)
1. Sebelum mengubah fungsi/endpoint di atas, telusuri ketergantungan dengan `trace_path` atau `search_graph` pada proyek `truefresh-catering-capstone`.
2. Setelah perubahan kode/dokumen selesai, jalankan `index_repository` (`mode: "full"`) agar peta koneksi tetap akurat dan terhindar dari regresi silang antar-kamar tim.
