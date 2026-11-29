# True Fresh Catering Bali — Workspace Engineering Rules & Workflow

Panduan wajib untuk setiap sesi pengembangan, refactoring, dan perbaikan bug di `/home/denian/Project-Capstone` (Monorepo Fullstack **Express v5 + SQLite WAL + React 19 + Zod Shared Contracts**).

## 1. Protokol Graph-First (`codebase-memory`)

- **Identitas Graph:** Proyek `truefresh-catering-capstone` di `/home/denian/Project-Capstone`.
- **Wajib Telusuri Graph Sebelum Baca File:** Sebelum melakukan refactor, debugging, atau penambahan fitur, WAJIB mulai dengan menelusuri graph MCP `codebase-memory` (`search_graph`, `trace_path`, `get_file_outline`, `get_code_snippet`, `get_architecture`) untuk melacak simbol dan edge yang terhubung, BUKAN membaca seluruh file dari awal hingga akhir.
- **Sinkronisasi Pasca-Ubah:** Setiap selesai mengubah struktur kode, menambah kelas/fungsi, atau melakukan refactor, WAJIB jalankan `index_repository` (`repo_path: "/home/denian/Project-Capstone"`, `name: "truefresh-catering-capstone"`, `mode: "full"`) agar graph selalu sinkron dengan commit terbaru.

## 2. Pembagian Kamar Kerja Tim & Standar Arsitektur OOP

Pertahankan isolasi per kamar kerja dan per modul agar maintenance fitur tidak saling merusak:

- **Kamar Frontend (`apps/web/` — Fullstack #2 / Vani):** UI React 19 + TypeScript (`.tsx`/`.ts`), Tailwind CSS, Zustand (`stores/`), komunikasi HTTP via `BaseApiService` (`apps/web/src/services/baseApi.service.ts`) & `OrderApiService` (`order.service.ts`) dengan injeksi `x-tf-role`, `Idempotency-Key`, serta deduplikasi *in-flight*.
- **Kamar Backend Core (`apps/api/src/` — Fullstack #1 / Sulastian):** Seluruh 7 controller mewarisi `BaseController` (`apps/api/src/core/BaseController.ts`): `HealthAuthController`, `OrdersController`, `ThermalController`, `KitchenController`, `FinanceController`, `AnalyticsController`, dan `ReviewsController`. Logika domain & akses SQLite terpisah dalam kelas OOP (`OrderRepository`, `OrderService` di `order.service.ts`; `FinanceRepository`, `FinanceService` di `finance.service.ts`; `AsyncKeyMutex` di `concurrencyLock.ts`).
- **Kamar Integrasi AI/OCR (`apps/api/src/integrations/ai-ocr/` + `services/ai-ocr/` — Widzar & Ilyasa):** Kontrak `BaseOcrProvider`, `SimulatedOcrProvider`, dan `HttpOcrProvider` (otomatis aktif jika `AI_OCR_SERVICE_URL` diisi; aman fallback jika service Python offline).
- **Kamar Integrasi Data Science (`apps/api/src/integrations/data-science/` + `services/data-science/` — Axel & Jihan):** Kontrak `BaseAnalyticsProvider`, `SqliteAnalyticsProvider`, dan `HttpAnalyticsProvider` (otomatis aktif jika `DS_ANALYTICS_SERVICE_URL` diisi; dibungkus `TtlSingleflightCache`).
- **4 Lapis Proteksi Anti-Duplikat Pesanan (Wajib Dipertahankan):**
  1. Client `Idempotency-Key` + header `X-Idempotent-Replay` + deduplikasi *in-flight* di `BaseApiService`.
  2. Server `AsyncKeyMutex` untuk mengunci eksekusi paralel berdasarkan kunci idempotensi / identitas order.
  3. Transaksi SQLite `BEGIN IMMEDIATE` + index `UNIQUE` (`idx_orders_idempotency`, `idx_finance_order_income`) agar *double-insert* mustahil di level database.
  4. Deteksi *duplicate fingerprint* dalam jendela 30 detik yang mengembalikan HTTP `409` (`ERR_DUPLICATE_001`).

## 3. Gerbang Verifikasi, GitHub CI & Auto-Deploy CD Live

- **Gerbang Wajib Pra-Push:** Sebelum `git push` atau membuka Pull Request ke `main`, WAJIB lulus 100%:
  ```bash
  npm run build && npm run typecheck && npm run test
  ```
- **GitHub Actions CI + Auto-Deploy CD (`.github/workflows/ci.yml`):**
  - Job `ci` berjalan otomatis di `ubuntu-latest` (Node 22) pada setiap `push` dan `pull_request` ke `main`.
  - Job `deploy` berjalan otomatis **hanya** setelah `ci` hijau dan perubahan di-merge/push ke `main` oleh lead `seyan88` (`if: github.event_name == 'push' && github.ref == 'refs/heads/main' && github.actor == 'seyan88'`), menargetkan **GitHub Self-Hosted Runner** (`[self-hosted, linux, x64, truefresh-prod]`) di Ubuntu Server (`100.96.90.104`) untuk membangun ulang container `truefresh-capstone-proto` dan memverifikasi `/healthz` + `/readyz` (`sqliteWal: true`).
  - Fallback deploy manual tetap tersedia lewat `./deploy/deploy-ubuntuserver.sh`.

## 4. Pencatatan Primary Brain (WSL Obsidian Only)

- Catat keputusan arsitektur, refactor penting, dan ringkasan progres ke `/home/denian/obsidian-vault/06 - Extended Projects/02 - Projects & Tasks/Capstone-True-Fresh-Catering/`.
- **DILARANG** menyinkronkan catatan internal ini secara otomatis ke vault Hermes (`/vault` / `100.96.90.104`).
