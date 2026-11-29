# True Fresh Catering Bali — Workspace Engineering Rules & Workflow

Panduan wajib untuk setiap sesi pengembangan, refactoring, dan perbaikan bug di `/home/denian/Project-Capstone` (Monorepo Fullstack **Express v5 + SQLite WAL + React 19 + Zod Shared Contracts**).

## 1. Protokol Graph-First (`codebase-memory`)

- **Identitas Graph:** Proyek `truefresh-catering-capstone` di `/home/denian/Project-Capstone`.
- **Wajib Telusuri Graph Sebelum Baca File:** Sebelum melakukan refactor, debugging, atau penambahan fitur, WAJIB mulai dengan menelusuri graph MCP `codebase-memory` (`search_graph`, `trace_path`, `get_file_outline`, `get_code_snippet`, `get_architecture`) untuk melacak simbol dan edge yang terhubung, BUKAN membaca seluruh file dari awal hingga akhir.
- **Sinkronisasi Pasca-Ubah:** Setiap selesai mengubah struktur kode, menambah kelas/fungsi, atau melakukan refactor, WAJIB jalankan `index_repository` (`repo_path: "/home/denian/Project-Capstone"`, `name: "truefresh-catering-capstone"`, `mode: "full"`) agar graph selalu sinkron dengan commit terbaru.

## 2. Standar Arsitektur OOP & Anti-Race-Condition

Pertahankan isolasi per modul agar maintenance fitur tidak saling merusak:

- **Backend Controllers (`apps/api/src/controllers/*.controller.ts`):** Semua controller mewarisi `BaseController` (`apps/api/src/core/BaseController.ts`): `HealthAuthController`, `OrdersController`, `ThermalController`, `KitchenController`, `FinanceController`, `AnalyticsController`, dan `ReviewsController`.
- **Backend Services, Repositories & Lock (`apps/api/src/services/`):** Logika domain dan akses SQLite terpisah dalam kelas OOP (`OrderRepository`, `OrderService` di `order.service.ts`; `FinanceRepository`, `FinanceService` di `finance.service.ts`; `AsyncKeyMutex` di `concurrencyLock.ts`). Route di `apps/api/src/routes/*.ts` hanya mendelegasikan request ke method controller.
- **Frontend Services (`apps/web/src/services/`):** Komunikasi HTTP memakai `BaseApiService` (`baseApi.service.ts`) dan turunannya seperti `OrderApiService` (`order.service.ts`) dengan injeksi `x-tf-role`, header `Idempotency-Key`, serta deduplikasi request *in-flight*.
- **4 Lapis Proteksi Anti-Duplikat Pesanan (Wajib Dipertahankan):**
  1. Client `Idempotency-Key` + header `X-Idempotent-Replay` + deduplikasi *in-flight* di `BaseApiService`.
  2. Server `AsyncKeyMutex` untuk mengunci eksekusi paralel berdasarkan kunci idempotensi / identitas order.
  3. Transaksi SQLite `BEGIN IMMEDIATE` + index `UNIQUE` (`idx_orders_idempotency`, `idx_finance_order_income`) agar *double-insert* mustahil di level database.
  4. Deteksi *duplicate fingerprint* dalam jendela 30 detik yang mengembalikan HTTP `409` (`ERR_DUPLICATE_001`).

## 3. Gerbang Verifikasi, GitHub CI & Status Deploy Live

- **Gerbang Wajib Pra-Push:** Sebelum `git push` atau membuka Pull Request ke `main`, WAJIB lulus 100%:
  ```bash
  npm run build && npm run typecheck && npm run test
  ```
- **GitHub Actions CI (Aktif):** Setiap `push` atau `pull_request` ke branch `main` otomatis memicu `.github/workflows/ci.yml` di `ubuntu-latest` (Node 22, `npm ci`, `build`, `typecheck`, `test`).
- **Status CD ke Server Live (`https://capstone.oxiox.my.id`):** Pipeline `.github/workflows/ci.yml` saat ini menjalankan **CI (verifikasi otomatis)**, belum menjalankan **CD (auto-deploy)** ke server. Untuk menayangkan perubahan ke server Ubuntu produksi (`100.96.90.104` port `3090`), jalankan:
  ```bash
  ./deploy/deploy-ubuntuserver.sh
  ```
  Lalu verifikasi endpoint `/healthz` dan `/readyz` (`sqliteWal: true`). (Untuk auto-deploy otomatis pasca-merge `main`, opsinya memasang GitHub Self-Hosted Runner di Ubuntu Server.)

## 4. Arsitektur Monorepo untuk Kolaborasi Tim

Repositori GitHub `seyan88/truefresh-catering-capstone` memuat sistem lengkap (**bukan frontend saja**):
- `apps/web/` — Frontend React 19 + Vite + Tailwind + Zustand (mode `npm run dev:web` me-proxy `/api`, `/uploads`, `/healthz` ke `http://127.0.0.1:3090`).
- `apps/api/` — Backend Express v5 OOP + SQLite WAL (`11` tabel & seed otomatis).
- `packages/shared/` — Skema validasi & kontrak TypeScript/Zod bersama.

Saat anggota tim meng-clone repositori dan menjalankan `npm start` (atau `npm run dev:api` + `npm run dev:web`), server dan database SQLite lokal otomatis dibuat terisolasi di laptop masing-masing tanpa mengganggu data produksi.

## 5. Pencatatan Primary Brain (WSL Obsidian Only)

- Catat keputusan arsitektur, refactor penting, dan ringkasan progres ke `/home/denian/obsidian-vault/06 - Extended Projects/02 - Projects & Tasks/Capstone-True-Fresh-Catering/`.
- **DILARANG** menyinkronkan catatan internal ini secara otomatis ke vault Hermes (`/vault` / `100.96.90.104`).
