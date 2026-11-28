---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Technical Requirements Document (TRD) — True Fresh Catering Bali Interactive Prototype & Review Hub"
version: "1.0.0"
date: 2026-11-28
standards:
  - "TRD-Engineering-Standard (8 Pillars)"
  - "ADR-001 Modern Toolchain 2026"
  - "SATYA Concurrency Pattern (>= 100 CCU)"
---

# Technical Requirements Document (TRD)
## Arsitektur Teknis Prototipe Web Interaktif & Sistem Revisi *Before/After*

Dokumen ini menerjemahkan seluruh kebutuhan fungsional dan non-fungsional di [prd.md](./prd.md) ke dalam cetak biru teknis (**HOW & WHERE**) yang terukur, aman, dan 100% Zero-Cost (`Rp 0,-`).

---

## Pilar 1: System Topology & Architecture (C4 & Data Flow)

### 1.1 C4 Context Diagram
```mermaid
flowchart LR
    OWNER["Owner & Tim Dapur UMKM"] -->|"Akses Web & Uji Alur"| WEB["Sistem Prototipe True Fresh Catering"]
    TIM["Tim Capstone 6 Orang (FS, DS, AE)"] -->|"Akses Publik, Review & Foto Before/After"| WEB
    WEB -->|"Ekspos Aman Rp 0"| TUNNEL["Cloudflare Tunnel / Tailscale Funnel / Dokploy"]
    WEB -->|"Cetak CSS @media print"| PRINTER["Printer Thermal 70x50mm / PDF"]
```

### 1.2 C4 Container Diagram
```mermaid
flowchart TD
    USER["Browser Tim & Owner (1440px / 768px / 390px)"] -->|"HTTPS / HTTP"| PROXY["Reverse Proxy / Tunnel Ingress"]
    PROXY -->|"Static Assets + API"| API["Backend API (Node.js Pure ESM + Fastify + Zod + Pino)"]
    subgraph FRONTEND["Frontend SPA (Vite + React 19 + Tailwind + TanStack Query + Zustand)"]
        APP["6 Modul Operasional UMKM"]
        DRAWER["Floating Review Drawer + Canvas WebP Compressor"]
    end
    USER --- FRONTEND
    API -->|"SQL Queries (WAL Mode)"| DB["SQLite Database (capstone_proto.db)"]
    API -->|"sharp Re-Encode & Read WebP"| DISK["Disk Storage (uploads/reviews/*.webp)"]
    API -->|"TTL Cache + Singleflight"| CACHE["In-Memory Read Cache"]
```

### 1.3 Dual-Layer Image Compression Data Flow (Anti-Bloat DB)
```mermaid
sequenceDiagram
    autonumber
    actor R as Reviewer Tim
    participant C as Browser Canvas Compressor
    participant F as Fastify Multipart + Guard
    participant S as sharp WebP Processor
    participant D as Disk Storage
    participant DB as SQLite WAL

    R->>C: Pilih / Ctrl+V / Auto-Capture Foto Before & After (mis. 5 MB)
    C->>C: Resize max width 1280px & encode WebP (q=0.78 -> <= 150 KB)
    C->>F: POST /api/v1/reviews (Cookie PIN + Multipart WebP <= 250 KB/file)
    F->>F: Verifikasi PIN Cookie, Rate-Limit, & Magic Bytes PNG/JPEG/WebP
    F->>S: sharp(buffer).rotate().resize(1280).webp({quality:78}) + Strip EXIF
    S->>D: Tulis berkas aman ke uploads/reviews/<uuid>.webp
    F->>DB: Simpan metadata teks, page_slug, & path relatif saja (0 BLOB)
    DB-->>R: HTTP 201 Created + URL WebP ringan untuk Slider Before/After
```

---

## Pilar 2: API & Interface Contracts (Zod DTO & Standard Envelope)

### 2.1 Standar Envelope JSON
- **Sukses (`200` / `201`):**
  ```json
  { "success": true, "data": { "...": "..." }, "meta": { "requestId": "req-01" } }
  ```
- **Gagal (`400`, `401`, `403`, `404`, `413`, `429`, `500`):**
  ```json
  { "success": false, "error": { "code": "ERR_VAL_001", "message": "Deskripsi galat terstruktur", "details": [] } }
  ```

### 2.2 Katalog Endpoint Inti

| Domain | Method & Route | Auth / Guard | Ringkasan Request & Response DTO (Zod) |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /healthz` & `GET /readyz` | Publik | Cek liveness proses Node & readiness `SELECT 1` pada SQLite WAL. |
| **Auth** | `POST /api/v1/auth/login-sim` | Publik | Body: `{ role: "OWNER" \| "KITCHEN", name: string }`. Mengembalikan cookie/token sesi simulasi. |
| **Auth** | `POST /api/v1/auth/switch-role` | Prototipe | Body: `{ role: "OWNER" \| "KITCHEN" }`. Mengganti peran aktif untuk menguji batasan RBAC. |
| **Orders** | `GET /api/v1/orders` | `OWNER` | Query `?status=DRAFT\|CONFIRMED&date=YYYY-MM-DD`. Mengembalikan daftar pesanan baseline + item paket. |
| **Orders** | `POST /api/v1/orders/pull-wa-dummy` | `OWNER` | Body: `{ targetDate: YYYY-MM-DD }`. Mengambil batch dummy chat WA khusus tanggal tersebut dengan status `DRAFT_PENDING_REVIEW` (`Belum Disetujui`) / `CONFIRMED` (`Sudah Disetujui`) ke *ephemeral sandbox* tanpa menulis permanen ke DB baseline. |
| **Orders** | `POST /api/v1/orders/parse-wa` | `OWNER` | Body: `{ rawText: string (1..4000) }`. Output: draf terstruktur 2-pola (form order tunggal maupun jadwal langganan multi-minggu + hari libur) beserta kontrak JSON AE. |
| **Orders** | `POST /api/v1/orders/import-excel-preview` | `OWNER` | Memetakan kolom aktual `pesanan.xlsx` (`No`, `Nama Pemesan`, matriks tanggal harian & `OFF`, `Alamat`, `HP`, `PAKET`, `REQUEST KHUSUS`, `Keterangan`, `Ongkir`, `Harga`) termasuk membaca *cell comments* (`xl/comments1.xml`). |
| **Orders** | `POST /api/v1/orders`, `PATCH /api/v1/orders/:id`, `DELETE /api/v1/orders/:id` | `OWNER` | CRUD penuh pesanan & item menu (`addItem`, `removeItem`, `changePackage` antar `Nasi kotak` / `Paket Super Hemat` / `Paket Keluarga`, validasi Zod `quantity >= 1`, `ongkir >= 0`). |
| **Orders** | `PATCH /api/v1/orders/:id/schedule-day` | `OWNER` | Body: `{ orderItemId, serviceDate, quantity, isOff, daySpecialNote }`. Mengubah jumlah porsi, toggle status `OFF`, atau *override* catatan khusus pada tanggal tertentu. |
| **Orders** | `POST /api/v1/orders/:id/approve` | `OWNER` | Transaksi SQLite atomik: ubah status ke `CONFIRMED` + buat entri pemasukan di `finance_entries` (omset + ongkir) + siapkan data antrean thermal & prep list untuk seluruh tanggal aktif (`is_off = 0`). |
| **Thermal** | `GET /api/v1/thermal/labels` | `OWNER` | Mengambil label pesanan `CONFIRMED` yang aktif (`is_off = 0`) per tanggal/sesi + profil kalibrasi aktif + gabungan catatan permanen & *day_special_note*. |
| **Thermal** | `PUT /api/v1/thermal/calibration` | `OWNER` | Body: `{ offsetXMm: number (-15..15), offsetYMm: number (-15..15), printerWidthMm: 70, printerHeightMm: 50 }`. |
| **Kitchen** | `GET /api/v1/kitchen/prep` | `OWNER \| KITCHEN` | **Strict Zero-Finance DTO:** hanya mengembalikan `{ date, slot, totalBoxes, packageBreakdown, specialNotesQueue, capacityLimit }` untuk jadwal aktif (`is_off = 0`). Tanpa `price`, `totalAmount`, `ongkir`, atau `margin`. |
| **Finance** | `GET /api/v1/finance/summary` | `OWNER` ONLY | Mengembalikan total pemasukan, total pengeluaran, `netMargin`, daftar transaksi, dan master `ingredients`. |
| **Finance** | `POST /api/v1/finance/ocr-simulate` | `OWNER` ONLY | Menerima foto nota (`Profil OCR <= 400 KB @ 1600px`) + optional hint `receiptType`, mengembalikan `{ receiptType: "printed" \| "handwriting", items: [{ ..., confidence }] }` + pratinjau kontrak JSON OCR AE. |
| **Finance** | `POST /api/v1/finance/expenses` | `OWNER` ONLY | Body: `{ receiptDate, merchantName, items: [{ ingredientName, qty, unit, unitPrice }] }`. Upsert otomatis ke tabel `ingredients` untuk autocomplete. |
| **Analytics** | `GET /api/v1/analytics/overview` | `OWNER` ONLY | Menghitung margin per paket, tren harga bahan pasar, dan pelanggan loyal (cached TTL + singleflight) + pratinjau kontrak JSON DS. |
| **Review Auth** | `POST /api/v1/review-auth/verify-pin` | Publik (Rate-Limit) | Body: `{ reviewerName: enum, pin: string (4..12) }`. Memverifikasi terhadap `TEAM_REVIEW_PIN`, menerbitkan signed `HttpOnly` cookie `tf_reviewer`. |
| **Review Auth** | `GET /api/v1/review-auth/session` | Publik | Mengembalikan `{ unlocked: boolean, reviewerName: string \| null }`. |
| **Reviews** | `GET /api/v1/reviews` | Publik | Query `?pageSlug=...&status=...&author=...`. Mengembalikan daftar thread beserta URL gambar WebP ringan. |
| **Reviews** | `GET /api/v1/reviews/summary` | Publik | Ringkasan jumlah tiket per halaman & per status untuk `/review-hub` (cached TTL singkat). |
| **Reviews** | `POST /api/v1/reviews` | `tf_reviewer` Cookie | `multipart/form-data`: fields (`pageSlug`, `activeRole`, `category`, `comment`, `viewportWidth`) + optional files `beforeImage`, `afterImage` (`<= 512 KB` raw upload cap, hasil akhir `<= 150 KB` WebP). |
| **Reviews** | `PATCH /api/v1/reviews/:id/status` | `tf_reviewer` Cookie | Body: `{ status: "BARU" \| "DIPROSES" \| "SELESAI", resolutionNote?: string }`. |
| **Media** | `GET /uploads/reviews/:filename` | Publik | Menyajikan berkas `.webp` terverifikasi nama UUID dengan header `Cache-Control: public, max-age=31536000, immutable` dan `X-Content-Type-Options: nosniff`. |

---

## Pilar 3: Data Model & ERD (SQLite WAL)

### 3.1 Entity-Relationship Diagram (Mermaid)
```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : "memesan"
    MENU_PACKAGES ||--o{ ORDER_ITEMS : "dipilih_dalam"
    ORDERS ||--|{ ORDER_ITEMS : "memiliki"
    ORDER_ITEMS ||--|{ ORDER_SCHEDULE_DAYS : "dijadwalkan_per_hari"
    ORDERS ||--o| FINANCE_ENTRIES : "menghasilkan_pemasukan"
    FINANCE_ENTRIES ||--o{ EXPENSE_ITEMS : "merinci_belanja"
    INGREDIENTS ||--o{ EXPENSE_ITEMS : "dirujuk_autocomplete"
    REVIEW_THREADS ||--o{ REVIEW_ATTACHMENTS : "melampirkan_webp"

    CUSTOMERS {
        text id PK
        text name
        text phone
        text address
        text map_link
        text permanent_dietary_note
    }
    ORDERS {
        text id PK
        text customer_id FK
        text status
        text delivery_date
        text delivery_slot
        integer ongkir_idr
        integer total_idr
        text special_notes
        text raw_wa_text
    }
    ORDER_ITEMS {
        text id PK
        text order_id FK
        text package_id FK
        integer quantity
        integer unit_price_idr
    }
    ORDER_SCHEDULE_DAYS {
        text id PK
        text order_item_id FK
        text service_date
        integer quantity
        integer is_off
        text day_special_note
    }
    INGREDIENTS {
        text id PK
        text normalized_name UK
        text display_name
        text default_unit
        integer last_unit_price_idr
    }
    FINANCE_ENTRIES {
        text id PK
        text entry_type
        text order_id FK
        text receipt_type
        text receipt_image_path
        text title
        integer amount_idr
        text entry_date
    }
    EXPENSE_ITEMS {
        text id PK
        text finance_entry_id FK
        text ingredient_id FK
        real qty
        text unit
        integer unit_price_idr
    }
    REVIEW_THREADS {
        text id PK
        text page_slug
        text active_role
        text reviewer_name
        text category
        text comment
        text status
    }
    REVIEW_ATTACHMENTS {
        text id PK
        text thread_id FK
        text slot_kind
        text file_path
        integer byte_size
        integer width_px
        integer height_px
    }
```

### 3.2 Spesifikasi SQL DDL & Konfigurasi SQLite WAL
- Seluruh koneksi SQLite mengaktifkan:
  ```sql
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  ```
- **Indeks Performa Wajib:**
  - `idx_orders_date_status` pada `orders(delivery_date, status, delivery_slot)`
  - `idx_schedule_date_off` pada `order_schedule_days(service_date, is_off)`
  - `idx_ingredients_norm` unik pada `ingredients(normalized_name)`
  - `idx_finance_date_type` pada `finance_entries(entry_date, entry_type)`
  - `idx_reviews_page_status` pada `review_threads(page_slug, status, created_at DESC)`
- **Aturan Anti-BLOB:** Tabel `review_attachments` maupun `finance_entries` (`receipt_image_path`) **tidak memiliki** kolom `BLOB`. Hanya menyimpan path relatif (contoh: `/uploads/reviews/9b1deb4d.webp`), `byte_size`, `width_px`, dan `height_px`.
- **Audit Trail:** Setiap tabel inti menyertakan kolom `created_at TEXT NOT NULL DEFAULT (datetime('now'))` dan `updated_at TEXT NOT NULL DEFAULT (datetime('now'))`.

---

## Pilar 4: State Management, Client-Server Sync & Ephemeral WA Pull Sandbox

Mengikuti standar **Bulletproof-React + ADR-001**, pemisahan state dikunci menjadi 3 lapisan yang tegas:

1. **Server State (`TanStack Query`):**
   - Seluruh data bisnis *baseline* dan data permanen `/review-hub` dari API dikelola oleh React Query (`staleTime: 15_000` ms untuk list operasional, `60_000` ms untuk analitik DS).
   - **Cross-Module Cache Invalidation:**
     - Mutasi `approveOrder` dan `toggleScheduleDay` otomatis memanggil `invalidateQueries` untuk `['orders']`, `['kitchen', 'prep']`, `['thermal', 'labels']`, `['finance', 'summary']`, dan `['analytics']`.
     - Mutasi `createExpense` memanggil `invalidateQueries` untuk `['finance']`, `['ingredients']`, dan `['analytics']`.
     - Mutasi `submitReview` / `updateReviewStatus` memanggil `invalidateQueries` untuk `['reviews']` dan `['reviews', 'summary']`.
2. **Client UI State (`Zustand`):**
   - Menyimpan state UI lokal murni: `themeMode` (`"warm"` | `"night"`), `isReviewDrawerOpen`, `activeRolePreview` (`"OWNER"` | `"KITCHEN"`), dan `reviewerSession` (`{ unlocked, reviewerName }`).
   - **Pantangan Keras:** DILARANG menyalin data permanen server (`orders` baseline, `finance` baseline, atau `reviews`) ke store Zustand.
3. **Ephemeral WA Pull Sandbox & Route Auto-Restore Guard (`useWaPullSandboxStore`):**
   - Untuk kebutuhan demo publik yang bersih tanpa saling menimpa database antar reviewer, hasil klik **"Tarik Data Chat WA (Hari Ini)"** (`POST /api/v1/orders/pull-wa-dummy`) dikelola di store sesi *ephemeral* khusus `useWaPullSandboxStore` (`pulledDate`, `isPulled`, `pulledOrders[]`) yang bekerja sebagai *overlay* di atas tampilan operasional.
   - **Konstanta Rute Terkait:** `ORDER_RELATED_ROUTES = ['/', '/orders', '/thermal-studio', '/kitchen', '/finance']`.
   - **Mekanisme Auto-Restore:** *Route Watcher* pada layout utama memantau perubahan `pathname`. Selama pengguna berada di dalam `ORDER_RELATED_ROUTES`, data tarikan dummy + hasil CRUD (`tambah/hapus/ganti paket`) + status `Belum Disetujui` / `Sudah Disetujui` tetap aktif dan ikut memproyeksikan pratinjau ke Dapur, Thermal, dan Kas. Begitu pengguna berpindah ke rute **tidak terkait** (di luar `ORDER_RELATED_ROUTES`, yakni `/analytics`, `/review-hub`, `/login`), store otomatis memanggil `restoreToBaseline()` yang mengosongkan `pulledOrders` dan mengembalikan `isPulled = false` ke keadaan sebelum tombol tarik diklik.
   - **Isolasi Mutlak:** `restoreToBaseline()` **tidak pernah** menyentuh data permanen komentar & foto revisi *Before/After* di `/api/v1/reviews`.

---

## Pilar 5: Security, Auth, RBAC & Upload Hardening

1. **Kompresi 2-Lapis & 2 Profil Media (Anti-Bloat DB + Tajam untuk OCR):**
   - **Browser Pre-Compression (`apps/web/src/lib/imageCompressor.ts`):**
     - Mengonversi File/Blob/Clipboard paste/Auto-Capture menjadi `ImageBitmap` + `<canvas>` sesuai profil:
       - **Profil A (`review_before_after`):** maks lebar `1280px`, loop `canvas.toBlob('image/webp', q)` (`0.78 -> 0.68 -> 0.58 -> 0.48`) sampai ukuran hasil `<= 150 KB`.
       - **Profil B (`ocr_receipt` — `printed` / `handwriting`):** maks lebar `1600px`, `quality = 0.85` (turun adaptif hanya jika di atas `400 KB`) agar goresan angka tulisan tangan pada nota tetap tajam terbaca model OCR tim AE.
   - **Server Hardening (`apps/api/src/services/imageStorage.ts`):**
     - Batas body multipart Fastify: maksimal `6 MB` per file mentah masuk (antisipasi unggahan langsung dari HP bila fallback pre-compress gagal) dan maksimal `2` file per request (`beforeImage`, `afterImage`).
     - Verifikasi **magic bytes** asli di buffer awal (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`). Format lain (termasuk `image/svg+xml`, `text/html`, PDF, atau skrip) langsung ditolak (`400 ERR_UPLOAD_002`).
     - Pemrosesan ulang via `sharp(buffer, { limitInputPixels: 25_000_000 })` dengan `sharp.concurrency(1)` & `sharp.cache(false)`: memutar orientasi aman, resize & re-encode sesuai profil (`1280px <= 150 KB` untuk review, `1600px q=85 <= 400 KB` untuk nota OCR), otomatis **menghapus seluruh metadata EXIF/GPS/IPTC**.
     - Penyimpanan dengan nama UUID acak (`crypto.randomUUID() + '.webp'`) ke folder masing-masing (`uploads/reviews/` dan `uploads/receipts/`), pengecekan kuota total direktori (`MAX_UPLOAD_DIR_MB = 500`), serta header respons `X-Content-Type-Options: nosniff` dan `Content-Security-Policy: default-src 'none'`.
2. **Verifikasi PIN Tim Tanpa Kebocoran Bundle:**
   - `TEAM_REVIEW_PIN` dibaca hanya oleh backend dari `.env` (perbandingan *constant-time* `crypto.timingSafeEqual`).
   - Cookie `tf_reviewer` ditandatangani HMAC-SHA256 (`COOKIE_SECRET`) dengan atribut `HttpOnly; SameSite=Lax; Path=/`.
   - Rate limiter pada `/api/v1/review-auth/verify-pin` (maks 5 gagal/menit/IP) dan `/api/v1/reviews` (maks 10 kiriman/10 menit/IP).
3. **RBAC Strict Server-Side Projection:**
   - Middleware peran memeriksa role aktif; rute `/api/v1/finance/*`, `/api/v1/orders/*`, `/api/v1/thermal/*`, dan `/api/v1/analytics/*` mewajibkan `role === 'OWNER'`.
   - Rute `/api/v1/kitchen/prep` menggunakan skema Zod output terpisah yang secara fisik tidak memuat kolom harga, ongkir, atau profit.

---

## Pilar 6: Observability, Pino Logging, Error Taxonomy & Concurrency >= 100 CCU

1. **Structured Logging (Pino):**
   - Output JSON terstruktur dengan `reqId`, `method`, `url`, `statusCode`, `responseTime`, `role`, dan `action`. Data sensitif (cookie, `TEAM_REVIEW_PIN`, nomor telepon penuh pelanggan) di-*redact* otomatis oleh konfigurasi `redact` Pino.
2. **Error Taxonomy Baku:**
   - `ERR_AUTH_001`: Sesi login simulasi tidak valid.
   - `ERR_RBAC_001`: Role `KITCHEN` dilarang mengakses data finansial/admin.
   - `ERR_PIN_001`: Sesi PIN reviewer belum terbuka atau kedaluwarsa.
   - `ERR_PIN_002`: Terlalu banyak percobaan PIN salah (`429`).
   - `ERR_VAL_001`: Payload gagal validasi skema Zod.
   - `ERR_UPLOAD_001`: Ukuran berkas atau kuota disk review terlampaui (`413`).
   - `ERR_UPLOAD_002`: Tipe berkas biner bukan gambar valid / terdeteksi non-bitmap (`400`).
   - `ERR_SYS_001`: Kegagalan internal SQLite / I/O disk (`500`).
3. **Ketahanan Beban `>= 100 CCU` (Pola SATYA Spatial Gateway):**
   - Endpoint baca yang sering diakses publik saat review bersama (`/api/v1/analytics/overview`, `/api/v1/reviews/summary`, `/api/v1/kitchen/prep`) dilindungi **In-Memory TTL Cache (5–15 detik) + Singleflight Deduplication** agar 100 permintaan serentak hanya memicu 1 kali kueri komputasi ke SQLite.
   - Seluruh aset statis hasil build Vite dan vendor lokal (`lenis.min.js`) serta gambar `/uploads/reviews/*.webp` dilayani dengan kompresi Gzip/Brotli, `ETag`, dan `Cache-Control` panjang untuk meminimalkan beban CPU & bandwidth tunnel.

---

## Pilar 7: Containerization & Zero-Cost Public Deployment Specs

1. **Multi-Stage Dockerfile (Non-Root):**
   - **Stage 1 (`builder`):** `node:22-alpine`, build workspace `packages/shared`, bundle frontend Vite (`apps/web/dist`), dan kompilasi backend TypeScript (`apps/api/dist`).
   - **Stage 2 (`runner`):** `node:22-alpine` ramping dengan hanya dependensi produksi, menjalankan `USER node`, memaparkan port `3000`, serta me-mount 2 volume persisten:
     - `/app/data` (menyimpan `capstone_proto.db` + `-wal` + `-shm`)
     - `/app/uploads/reviews` (menyimpan seluruh gambar WebP revisi tim)
2. **Validasi `.env.example` Fail-Fast via Zod:**
   - Variabel wajib: `PORT=3000`, `NODE_ENV=production`, `DATABASE_PATH=/app/data/capstone_proto.db`, `UPLOAD_DIR=/app/uploads/reviews`, `TEAM_REVIEW_PIN`, `COOKIE_SECRET`, `MAX_UPLOAD_DIR_MB=500`, `PUBLIC_ORIGIN`. Server langsung berhenti dengan pesan jelas jika salah satu rahasia hilang saat startup.
3. **Opsi Penayangan Publik Rp 0,- (Non-Vercel Stateful):**
   - **Opsi A (Paling Cepat untuk Diskusi Tim):** Jalankan container lokal -> ekspos aman lewat **Cloudflare Tunnel (`cloudflared tunnel`)** atau **Tailscale Funnel**.
   - **Opsi B (Aktif 24/7 Mandiri):** Deploy container + volume persisten ke **VPS + Dokploy** (*open-source PaaS*) sehingga link publik aktif 24 jam tanpa bergantung pada laptop menyala.

---

## Pilar 8: QA, Testing Pyramid & Release Verification Gates

1. **Unit & Integration Tests (`Vitest`):**
   - Uji fungsi kompresi & konversi gambar + deteksi *magic bytes* (menolak SVG/HTML palsu, memastikan output WebP `<= 150 KB` tanpa EXIF).
   - Uji **Zero-Finance Leak RBAC:** memverifikasi `GET /api/v1/kitchen/prep` tidak memiliki properti uang dan `GET /api/v1/finance/summary` return `403` untuk role `KITCHEN`.
   - Uji sinkronisasi atomik `Approve Pesanan`: 1 aksi memperbarui `orders`, `kitchen`, `thermal`, dan `finance`.
   - Uji verifikasi PIN reviewer, rate-limit `429`, pengiriman komentar *Before/After*, dan update status di `/review-hub`.
2. **E2E & 3-Viewport Optical QA (`Playwright`):**
   - Uji alur lengkap: Login/Switch Role -> Paste WA -> Approve -> Cek Dapur & Thermal -> Buka Review Drawer -> Verify PIN -> Upload & Slider *Before/After* -> Cek `/review-hub`.
   - Uji interaksi *smooth scroll* (`Lenis`) & klik cepat beruntun antar tab menu tanpa error konsol JS (`0 console errors`).
   - Tangkapan layar & inspeksi layout pada **`1440px` (Desktop)**, **`768px` (Tablet Dapur)**, dan **`390px` (Mobile)**.
3. **Compliance & Load Gates:**
   - `npx modern-web-guidance@latest legacy-scan .` -> wajib `0 findings`.
   - Uji beban `>= 100 CCU` (`autocannon`) pada endpoint baca & `/uploads/reviews/*` -> wajib `0` error `5xx`.
   - `python3 /home/denian/.gemini/config/skills/autonomous-end-to-end-sdd/scripts/sdd_release_gate.py pre-publish-check --project-dir .` sebelum publikasi.
