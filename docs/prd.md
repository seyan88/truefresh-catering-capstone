---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Product Requirements Document (PRD) — True Fresh Catering Bali Operational Platform v2.0"
version: "2.0.0"
date: 2026-12-20
standards:
  - "PRD-Spec-Kit-SDD"
  - "ADR-001 Modern Toolchain 2026"
  - "RFC 2119 (SHALL / MUST)"
---

# Product Requirements Document (PRD) v2.0
## Platform Operasional Harian, AI OCR Nota Belanja, Cetak Thermal & Analitik — True Fresh Catering Bali

> [!NOTE]
> Pembaruan dari `v1.0.0` (Fase Prototipe & Review Hub) ke **`v2.0.0` (Fase Produksi Terintegrasi AI OCR + Gemini + JWT Auth + Analitik DS Dinamis)** sesuai hasil penggabungan PR #2, PR #3, PR #6, PR #7, PR #8, dan hasil audit *Mode Evil*.

---

## 1. Project Constitution & Prinsip Non-Negosiasi

1. **Zero-Cost Mandate (`Rp 0,-`):** Seluruh pustaka, basis data SQLite WAL, pipeline kompresi WebP (`sharp` + Canvas), model OCR lokal (`PaddleOCR PP-OCRv5 Mobile`), Gemini API tier gratis, alat pengujian (`Vitest`), hingga publikasi via Docker + Cloudflare Tunnel **WAJIB** bebas biaya lisensi komersial.
2. **Modern Toolchain 2026 (ADR-001):** Vite, React 19, Tailwind CSS v4, TanStack Query, Zustand (UI-only state), Express v5 OOP (`BaseController`, Services, Repositories, `AsyncKeyMutex`), Zod Shared Contracts, SQLite `node:sqlite` WAL, Pino structured logger, dan Vitest + Supertest.
3. **Human-in-the-Loop & Presisi Batasan UMKM:** Sistem **TIDAK BOLEH** memaksa pelanggan mengisi web form e-commerce kaku dan **TIDAK BOLEH** membalas chat WhatsApp secara otomatis. Pemilik usaha tetap memverifikasi draf pesanan, hasil OCR nota belanja, serta jadwal libur (`OFF`) sebelum finalisasi.
4. **Zero-Finance Kitchen Isolation:** Role `KITCHEN` dilarang keras menerima atau melihat nominal omzet, ongkir, harga paket, maupun laba bersih baik di DOM frontend maupun di payload JSON API.
5. **Anti-Bloat Storage & Mode Evil Resilience:** Gambar nota belanja dikompresi ke WebP (`<= 400 KB @ 1600px` sisi terpanjang), disimpan di disk (`/uploads/receipts/*.webp`, `0 BLOB` di SQLite), dan layanan OCR eksternal tidak boleh memblokir healthcheck maupun menjatuhkan form input manual saat sedang bermasalah.

---

## 2. Ringkasan Eksekutif & Perubahan Fase 1 -> Produksi v2.0

| Aspek | Fase 1 (`v1.0.0` Prototipe) | Fase Produksi (`v2.0.0` Aktual) |
|---|---|---|
| **Autentikasi & Staf** | Login simulasi + Quick Role Switcher + `/review-hub` | **Dual-Token JWT (`HS256` + `scrypt`)**, manajemen akun staf (`/staff` khusus `OWNER`), pencabutan token instan saat staf dinonaktifkan (`AUTH_MODE=strict` siap pakai, `hybrid` opsional untuk demo). |
| **UI Review Internal** | Drawer komentar *Before/After* + `/review-hub` + tab `Untuk Tim Capstone` | Seluruh UI internal tim (`/review-hub`, tombol `Lewati ke Dashboard →`, tab `TIM` pada panduan) **telah dibersihkan** dari tampilan UMKM; **Panduan & Tur Klik Interaktif** dipertahankan khusus pengguna UMKM (`OWNER`/`KITCHEN`). |
| **Scan Nota OCR (`/finance`)** | Simulasi JSON statis (`Uji Simulasi`) | **Real Pipeline:** Upload foto asli (`JPG`/`PNG`/`WebP`) -> kompresi sisi terpanjang `1600px` -> `POST /api/v1/finance/ocr-simulate` -> **FastAPI PaddleOCR `PP-OCRv5 Mobile`** (`MAX_IMAGE_SIZE=1024`) -> **Gemini `ReceiptExtractor`** -> fallback inline ke input manual jika gagal. |
| **Analitik DS (`/analytics`)** | Ringkasan dasar margin & kontrak JSON | **4 Visualisasi DS Dinamis:** Margin per paket, Pie Kontribusi Pembayaran/Pengeluaran (`7` vs `30` hari dinamis), Multi-Line Beban Produksi Harian (`PAGI/SIANG/SORE`), & Komposisi Paket Mingguan. |

---

## 3. Problem Statement & SMART Measurable Goals

### Problem Statement
UMKM **True Fresh Catering Bali** menghadapi empat hambatan operasional harian: kelelahan rekap order malam dari chat WhatsApp (*Midnight Sorting Fatigue*), risiko pesanan ganda akibat input berulang, penulisan manual stiker kemasan box `70×50 mm` / `100×75 mm`, serta penumpukan nota belanja pasar (termasuk tulisan tangan) yang lambat dicatat ke pembukuan kas dan sulit dianalisis margin per paketnya.

### SMART Goals
| ID | Sasaran Terukur | Target Kuantitatif (`v2.0.0`) |
|---|---|---|
| **G-01** | Keamanan Akses & Zero-Finance | `100%` endpoint bisnis menolak token tidak valid (`401`) di mode `strict` & `0` kebocoran field rupiah ke role `KITCHEN`. |
| **G-02** | Anti-Duplikat Pesanan | `0` pesanan ganda akibat double-click/retry berkat **4 lapis proteksi** (`Idempotency-Key` client, `AsyncKeyMutex`, SQLite `UNIQUE` + `BEGIN IMMEDIATE`, dan jendela fingerprint 30 detik HTTP `409`). |
| **G-03** | Kinerja Layanan AI OCR di Docker | Puncak RAM kontainer `ai-ocr` **`< 1 GiB`** (tercapai `~621 MiB`), waktu inferensi tipikal **`< 30 detik`** pada mesin host (`i5-12400F`, `2.0 CPU`), dan `/health` tetap merespons `200 OK` selama proses OCR berlangsung. |
| **G-04** | Keberlangsungan Input Kas saat Gangguan OCR | `100%` pengguna tetap bisa mengisi pengeluaran belanja manual di modal `/finance` jika layanan OCR/Gemini mengalami gangguan (`ocr-error-banner` inline). |
| **G-05** | Ketahanan Beban Operasional | P95 endpoint baca operasional `< 150ms` dan melayani `>= 100 CCU` dengan `0` error `5xx` (TTL Cache + Singleflight). |

---

## 4. User Personas & Core Journeys

| Persona | Role Sistem | Hak Akses & Tujuan Utama |
|---|---|---|
| **Owner Katering** | `OWNER` | Mengelola seluruh modul: Overview (`/`), Antrean Order & Parser WA (`/orders`), Cetak Thermal (`/thermal-studio`), Dapur (`/kitchen`), Keuangan & AI OCR (`/finance`), Analitik DS (`/analytics`), dan Manajemen Staf (`/staff`). |
| **Staf Dapur** | `KITCHEN` | Terkunci ke `/kitchen` (Zero-Finance): melihat agregasi jumlah box aktif (non-`OFF`) per slot `PAGI`/`SIANG`/`SORE` WITA dan gabungan pantangan permanen + *override* harian. |

### Alur Kerja End-to-End (A -> Z)
1. **Login (`/login`)** -> Memilih mode Owner atau Dapur -> Mendapat Access Token + Refresh Token -> Pengguna `KITCHEN` diarahkan ke `/kitchen`, `OWNER` ke `/`.
2. **Pesanan & Jadwal (`/orders`)** -> Paste chat WA atau impor pratinjau Excel -> Parsing 2-pola -> Edit multi-menu / toggle `OFF` / catatan tanggal -> `Setujui Pesanan` (atomik ke `CONFIRMED` + `INCOME` di buku kas).
3. **Produksi & Cetak (`/kitchen` & `/thermal-studio`)** -> Dapur memantau total porsi tanpa rupiah; admin mencetak PDF thermal `70×50 mm` / `100×75 mm` berkalibrasi offset.
4. **Belanja & AI OCR (`/finance`)** -> Unggah foto nota pasar -> Kompres WebP sisi terpanjang `1600px` -> `POST /api/v1/finance/ocr-simulate` -> PaddleOCR + Gemini mengekstrak item -> Koreksi & `Simpan Pengeluaran` (upsert `ingredients` + perbarui laba bersih & analitik).
5. **Analitik DS (`/analytics`)** -> Tinjau grafik margin paket, pie pemasukan/pengeluaran (`7`/`30` hari), beban produksi harian, dan komposisi paket mingguan.

---

## 5. Cakupan Modul Operasional Produksi (7 Rute Aktif + `/login`)

1. **`/login` — Autentikasi Dual-Token & Pemilih Mode (`LoginPage.tsx`):** Login `OWNER`/`KITCHEN` + tombol *Tur Klik* & *Panduan UMKM* (bebas rute dev `/review-hub` & `Lewati ke Dashboard`).
2. **`/` — Owner Command Overview (`OverviewPage.tsx`):** KPI harian, antrean mendesak, dan akses cepat modul.
3. **`/orders` — Antrean Order, Parser WA 2-Pola, Matriks Jadwal & Excel Preview (`OrdersPage.tsx`):** CRUD penuh, `Idempotency-Key` 4 lapis, toggle `OFF`, dan *sandbox* tarikan WA.
4. **`/thermal-studio` — Studio Label Thermal (`ThermalStudioPage.tsx`):** Cetak PDF ukuran `70×50 mm` / `100×75 mm` via generator pure TypeScript (`thermalPdf.ts`) + kalibrasi offset X/Y.
5. **`/kitchen` — Layar Produksi Dapur Zero-Finance (`KitchenPage.tsx`):** Agregasi porsi non-`OFF` per sesi WITA + catatan diet/pantangan 2 lapis.
6. **`/finance` — Buku Kas, Master Bahan & AI OCR Nota (`FinancePage.tsx`):** Ringkasan pemasukan/pengeluaran/net margin, master autocomplete bahan, serta modal unggah foto nota nyata (`handwriting` / `printed`) dengan spinner, tombol batal aman (`AbortController`), validasi input manual, & banner error inline.
7. **`/analytics` — Analitik Margin & 4 Grafik Data Science (`AnalyticsPage.tsx`):** Margin paket, Pie kontribusi pembayaran vs belanja pasar (`7`/`30` hari), beban produksi harian, dan komposisi paket mingguan.
8. **`/staff` — Manajemen Akun Staf (`StaffPage.tsx`, `OWNER` only):** Tambah staf, aktif/nonaktifkan akun (memutus seluruh refresh token aktif), dan hapus akun.

---

## 6. Functional Requirement Specifications (FRS v2.0)

#### `FR-AUTH-01`: Autentikasi Dual-Token JWT & RBAC (`OWNER` vs `KITCHEN`)
Sistem `SHALL` memverifikasi username & password hash `scrypt` via `POST /api/v1/authentications`, menerbitkan Access Token (15 menit) dan Refresh Token (7 hari) bertanda tangan `HS256`, melakukan rotasi token via `PUT /api/v1/authentications`, dan mencabut token pada `DELETE /api/v1/authentications` atau saat staf dinonaktifkan di `/staff`.
- **Given** pengguna `KITCHEN` login valid dan mengirim header spoofing `x-tf-role: OWNER`, **When** mengakses endpoint `/api/v1/finance/*`, **Then** sistem `SHALL` menolak dengan `403 Forbidden` (`ERR_RBAC_001`).

#### `FR-ORD-01`: CRUD Pesanan, Matriks Jadwal & 4-Lapis Anti-Duplikat
Sistem `SHALL` menjaga keunikan pesanan melalui `Idempotency-Key`, `AsyncKeyMutex`, transaksi SQLite `BEGIN IMMEDIATE`, dan deteksi fingerprint 30 detik (`409 ERR_DUPLICATE_001`), serta mengecualikan jadwal `is_off = 1` dari kalkulasi dapur dan label thermal.

#### `FR-FIN-01`: Upload Foto Nota, AI OCR (PaddleOCR + Gemini) & Fallback Manual
Sistem `SHALL` memproses unggahan foto nota (`JPG`/`PNG`/`WebP`, kompresi sisi terpanjang `<= 1600px` `<= 400 KB`) melalui `POST /api/v1/finance/ocr-simulate`, menyimpannya ke disk `/uploads/receipts/*.webp`, mengekstrak teks melalui `HttpOcrProvider` (`services/ai-ocr` `PP-OCRv5 Mobile` + `run_in_threadpool` non-blocking), menstrukturkannya ke daftar item melalui `ReceiptExtractor` (`@google/genai`), dan menampilkan pesan error inline + form manual yang langsung bisa diisi jika OCR/Gemini gagal.
- **Scenario 1 (Sukses OCR):** **Given** foto nota tegak diunggah di `/finance` dan layanan `ai-ocr` + `GEMINI_API_KEY` aktif, **When** `POST /api/v1/finance/ocr-simulate` dipanggil, **Then** sistem `SHALL` mengembalikan `items[]` terstruktur + `receiptImagePath` dengan `/health` kontainer `ai-ocr` tetap responsif `200 OK` selama proses berlangsung.
- **Scenario 2 (Gagal OCR / Cancel Modal):** **Given** layanan OCR tidak tersedia, timeout, atau pengguna menutup modal sebelum proses selesai, **When** error terjadi atau modal ditutup, **Then** sistem `SHALL` membatalkan request yang tertinggal (`AbortController`), me-reset `receiptImagePath` lama, menampilkan `ocr-error-banner` (bila error), dan membiarkan form manual diisi serta disimpan lewat `POST /api/v1/finance/expenses`.

#### `FR-DS-01`: Analitik Operasional & 4 Visualisasi Data Science
Sistem `SHALL` menghitung agregasi margin paket, kontribusi pembayaran vs pengeluaran pasar (`window7` & `window30`), beban produksi per hari (`PAGI`/`SIANG`/`SORE`), dan komposisi paket mingguan melalui `SqliteAnalyticsProvider` (atau `HttpAnalyticsProvider` opsional) terbungkus `TtlSingleflightCache`.
- **Scenario (Switch Filter 7 vs 30 Hari):** **Given** pengguna berada di `/analytics`, **When** mengganti filter `7 Hari` <-> `30 Hari` dan kategori `Pemasukan` <-> `Pengeluaran`, **Then** `queryKey` TanStack Query `['analytics', 'overview', from, to, piePeriod]` `SHALL` memicu pembaruan data sesuai jendela aktif tanpa mismatch label.

---

## 7. Non-Functional Requirement Specifications (nFRS Matrix v2.0)

| ID | Kategori | Batasan / Target Kuantitatif | Kriteria Verifikasi |
|---|---|---|---|
| **NFR-OCR-01** | Kinerja & Isolasi Memori OCR | Peak RAM kontainer `ai-ocr` `< 1 GiB` (`mem_limit: 1536m`), `/health` merespons `200 OK` `< 500ms` meski inferensi aktif (`run_in_threadpool`), dan timeout Express default `180000ms` | Uji beban kontainer `--cpus=2.0 --memory=1536m` dengan request `/extract-receipt` + `/health` konkuren |
| **NFR-COMP-01** | Kompresi Media | Foto nota OCR: WebP sisi terpanjang `<= 1600px`, ukuran `<= 400 KB`, tanpa metadata EXIF, 0 `BLOB` DB | Uji integrasi `Sharp` & `compressImageToWebP` (`api.test.ts`) |
| **NFR-SEC-01** | Keamanan Auth & Upload | Payload divalidasi Zod; password hash `scrypt`; upload verifikasi magic bytes (`JPEG`/`PNG`/`WebP`); tolak SVG/HTML (`400 ERR_UPLOAD_002`) | `auth-authorization.test.ts` & `api.test.ts` (`37/37` Vitest) |
| **NFR-PERF-01** | Ketersediaan & Beban | P95 endpoint baca `< 150ms`, tahan `>= 100 CCU` `0` error `5xx`, SQLite `WAL` aktif (`/readyz` `sqliteWal: true`) | Uji `readyz` + `business-logic.audit.test.ts` |
| **NFR-COST-01** | Biaya Operasional | Rp 0,- (self-hosted Docker + SQLite + PaddleOCR open-source + Gemini free tier + Cloudflare Tunnel) | Audit `docker-compose.yml`, `.env.example`, dan `package.json` |
