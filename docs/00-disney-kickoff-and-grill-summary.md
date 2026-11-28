---
project: Project-Capstone
partner: True Fresh Catering Bali (@truefreshcatering.bali)
title: "Disney 3-Room Kickoff & /grill-me Decisions Summary"
date: 2026-11-28
team:
  - "Sulastian Setiadi (Fullstack Web Lead)"
  - "Vani (Fullstack Web Developer)"
  - "Axel (Project Lead & Data Science / UMKM Liaison)"
  - "Jihan (Data Science)"
  - "Widzar Destian (AI Engineer)"
  - "Ilyasa Karim (AI Engineer)"
status: Locked for PRD & TRD
---

# Disney 3-Room Kickoff & Keputusan Terkunci (`/grill-me`)

Dokumen ini mengunci arah konseptual, batasan arsitektur, dan audit risiko (*Mode Evil*) untuk **Prototipe Web Publik Interaktif & Sistem Kolaborasi Review Tim** proyek Capstone Asah Dicoding 2026 — **True Fresh Catering Bali**.

Sumber rujukan proyek:
- Arsip Chat WhatsApp Tim: `arsip_diskusi_chat_wa/` (01–08)
- Obsidian Primary Brain MOC: `06 - Extended Projects/02 - Projects & Tasks/Capstone-True-Fresh-Catering/00 - MOC Capstone True Fresh Catering Bali.md`

---

## 1. Ringkasan 7 Keputusan Terkunci (`/grill-me`)

| No | Cabang Keputusan | Keputusan Terkunci | Alasan & Dampak ke Desain |
| :--- | :--- | :--- | :--- |
| **1** | **Cakupan Modul Prototipe** | **Seluruh 6 Modul Inti + Sistem Review Tim:** (1) Owner Command Overview, (2) Rekap Order WA + Import Excel `pesanan.xlsx`, (3) Studio Cetak Stiker Thermal `70x50mm`, (4) Layar Produksi Dapur, (5) Buku Kas + Scan Struk AI/OCR + Master Bahan, (6) Analitik & Insight DS. | Seluruh 6 anggota tim lintas path (**FS:** Sulastian & Vani; **DS:** Axel & Jihan; **AE:** Widzar & Ilyasa) dapat langsung meninjau dan mengomentari modul masing-masing dalam satu alur terintegrasi. |
| **2** | **Alur Autentikasi & RBAC** | **Halaman Login Simulasi (`UC-AUTH-01`) + Quick Role Switcher** di topbar (`Owner` <-> `Tim Dapur`). | Menguji langsung skenario login resmi sekaligus memudahkan reviewer berpindah peran dalam 1 klik untuk membuktikan bahwa tampilan Dapur bebas data finansial. |
| **3** | **Pengalaman Komentar & Revisi** | **Floating Review Drawer** di setiap halaman + **Halaman Rekap `/review-hub`**. | Reviewer mengomentari langsung dari halaman aktif (otomatis mengunci rute halaman, mendukung unggah & `Ctrl+V` foto *Before/After*, auto-capture layar *Before*, dan slider pembanding *Before/After*), sementara tim FS melacak status tiket (`Baru`, `Diproses`, `Selesai`) di `/review-hub`. |
| **4** | **Keamanan Link Publik & Anti-Spam** | **Tampilan Web Terbuka Publik + Kirim Revisi Wajib Pilih Nama Tim + 1 PIN Tim** (diverifikasi server) + *rate-limit* upload. | Siapa saja (termasuk dosen/mentor atau owner di Bali) bisa melihat demo secara instan, namun hanya anggota tim/owner ber-PIN yang bisa menulis komentar dan mengunggah foto ke server. |
| **5** | **Kedalaman Simulasi & Sinkronisasi AE/DS** | **Interaktif Nyata Lintas Modul + Tombol "Lihat JSON Contract"**. | Paste teks chat WA -> ekstrak draf -> Approve -> otomatis memperbarui Prep List Dapur, antrean Label Thermal, dan Kas Pemasukan. Unggah foto struk -> simulasi OCR editable -> memperbarui Pengeluaran & Net Margin. Widzar, Ilyasa, Axel, dan Jihan bisa menginspeksi skema JSON kontrak API langsung di UI. |
| **6** | **Art Direction (*Taste-Skill*)** | **Warm Balinese Kitchen Craft + Toggle Mode Malam Lembut**. | Latar terang hangat (*Warm Cream/Alabaster* anti-silau), aksen Hijau Pandan/Daun (konfirmasi & kesegaran), aksen Rempah/Terakota (aksi prioritas), *Tone-Step OKLCH Depth*, *Strict 2-Line Headline* (`<= 32` karakter), serta Mode Malam Lembut untuk kerja rekap pukul 20:00–22:00 WITA. |
| **7** | **Target Penayangan Publik & Storage** | **100% Zero-Cost Stateful (`Rp 0,-`):** Node.js Pure ESM + Fastify + SQLite WAL + Berkas Gambar WebP Terkompresi di Disk (`uploads/reviews/*.webp`), dipublikasikan via **Cloudflare Tunnel / Tailscale Funnel / VPS Dokploy**. | Database tetap sangat ringan (hanya menyimpan metadata & path relatif, nol BLOB gambar), bebas biaya layanan cloud berbayar, dan konsisten 100% dengan arsitektur produksi Capstone. |

---

## 2. Room 1 — The Dreamer (*Dream Brief*, Ideasi Bebas Batasan)

> **Mental Model:** *"Bagaimana jadinya jika owner di Denpasar dan 6 mahasiswa Capstone di berbagai kota bisa mencoba seluruh alur kerja True Fresh Catering secara nyata, lalu memberikan saran perubahan visual Before/After langsung di halaman yang bersangkutan tanpa ribet kirim file mentah ke WhatsApp?"*

### Visi Dua Lapisan Pengalaman
1. **Lapisan A — Pengalaman Operasional *True Fresh Catering Bali*:**
   - **Mengatasi *Midnight Sorting Fatigue*:** Owner membuka tab *Kotak Masuk WA*, melihat chat mentah pelanggan di kiri dan form terstruktur di kanan (`Nama penerima`, `Alamat + ancer-ancer + share lokasi`, `No.Tlp`, `Orderan`, `ongkir sesuai jarak`). Satu klik *Approve*, pesanan masuk ke jadwal masak, antrean cetak thermal, dan buku kas secara bersamaan.
   - **Mengatasi Ketergantungan Catatan Kertas & Ketik Ulang:** Di subuh hari, owner memotret nota belanja pasar, meninjau hasil ekstraksi OCR, lalu menyimpan pengeluaran dengan *autocomplete* nama bahan yang pernah dicatat sebelumnya.
   - **Layar Dapur Tanpa Distraksi Finansial:** Tim dapur membuka tablet dapur dan hanya melihat jumlah porsi per paket, rekap bahan mentah, kuota kompor per sesi (Pagi/Siang/Sore WITA), serta sorotan tebal untuk catatan khusus seperti *sambal pisah* atau *alergi udang*.
2. **Lapisan B — Pengalaman Kolaborasi Revisi Tim (*Review Overlay*):**
   - Di pojok layar setiap halaman hadir tombol **"Beri Masukan / Revisi"** yang tidak mengganggu area kerja utama.
   - Saat dibuka, laci (*Floating Review Drawer*) sudah tahu halaman apa yang sedang dibuka pengguna (misalnya `/thermal-studio` atau `/kitchen-prep`).
   - Anggota tim tinggal menekan **"Tangkap Layar Sebagai Before"** atau menempel gambar referensi baru via `Ctrl+V` pada kolom **Before** dan **After**, menuliskan saran (*Bug UI*, *Tambah Fitur*, *Alur Kerja*, atau *Kontrak API*), lalu membandingkannya lewat *Before/After Slider* interaktif.
   - Sulastian dan Vani memantau seluruh umpan balik lintas halaman lewat `/review-hub` untuk menggerakkan status dari `Baru` -> `Diproses` -> `Selesai`.

---

## 3. Room 2 — The Realist (*Realist Blueprint*, Terjemahan Teknis Terukur)

> **Mental Model:** *"Terjemahkan Dream Brief menjadi arsitektur yang benar-benar bisa dijalankan hari ini dengan standar ADR-001, biaya Rp 0,-, dan aman diakses secara publik."*

### Pemetaan Stack Modern 2026 (Patuh ADR-001)
- **Frontend:** Vite + React 19 + TypeScript Strict + Tailwind CSS + TanStack Query (Server State) + Zustand (Client UI State seperti tema Warm/Night, drawer terbuka/tertutup, dan sesi reviewer).
- **Animasi & Navigasi Mulus:** Vendor lokal `Lenis` (`lenis.min.js` self-hosted, tanpa CDN polos) dengan isolasi `prevent` pada kontainer scroll internal & modal `<dialog>`, serta transisi tab/halaman menggunakan `document.startViewTransition` berpenjaga `activeViewTransition?.skipTransition?.()`.
- **Backend:** Node.js LTS Pure ESM (`"type": "module"`) + Fastify + Zod (validasi DTO & env fail-fast) + Pino (structured JSON logging).
- **Database & Penyimpanan Media:** SQLite dalam mode **WAL (`Write-Ahead Logging`)** melalui `better-sqlite3` untuk metadata operasional + metadata review, serta disk lokal/Docker volume (`uploads/reviews/*.webp`) untuk berkas gambar terkompresi.
- **Pipeline Kompresi Gambar 2-Lapis (Anti-Bloat DB):**
  1. **Lapis 1 (Browser / Client-Side):** Sebelum request keluar dari browser, gambar `Before` dan `After` diproses via `createImageBitmap()` + `HTMLCanvasElement.toBlob('image/webp', quality)` dengan batas lebar maksimum `1280px` dan *adaptive quality loop* (`0.78 -> 0.68 -> 0.58`) hingga ukuran berkas di bawah **`150 KB`**.
  2. **Lapis 2 (Server / Fastify + `sharp`):** Server memverifikasi *magic bytes* gambar, menolak format berbahaya (SVG/HTML/executable), melakukan *re-encode* WebP via `sharp` (membuang seluruh metadata EXIF/GPS demi privasi & keamanan, dengan `sharp.concurrency(1)` dan `sharp.cache(false)` agar ramah RAM WSL2), menyimpan berkas ke disk sebagai `<uuid>.webp`, dan hanya menyimpan path relatifnya ke SQLite.
- **Testing & Quality Gates:** Vitest (unit & integration test), Playwright (E2E + inspeksi 3 viewport `1440px`, `768px`, `390px`), `npx modern-web-guidance@latest legacy-scan .`, serta uji beban `>= 100 CCU`.
- **Publikasi Zero-Cost (`Rp 0,-`):** Aplikasi dikemas dalam multi-stage Docker (`node:22-alpine`, `USER node`) dengan persistent volume untuk SQLite dan folder `uploads/`, lalu dipublikasikan ke tim menggunakan **Cloudflare Tunnel (`cloudflared`)**, **Tailscale Funnel**, atau **VPS + Dokploy** (non-Vercel sesuai aturan *deployment-hosting-advisor*).

---

## 4. Room 3 — The Critic (*Mode Evil Audit Risk Register & Patch*)

> **Mental Model:** *"Jika prototipe publik ini jebol keamanannya, membengkakkan server, atau gagal membantu tim Capstone, di mana tepatnya titik kegagalannya?"*

| No | Risiko / Skenario Gagal (*Mode Evil*) | Dampak jika Terjadi | Mitigasi Wajib di Blueprint (Patch ke PRD & TRD) |
| :--- | :--- | :--- | :--- |
| **1** | **Upload Abuse, Disk Exhaustion, atau File Polyglot/XSS (SVG/HTML)** pada link publik. | Penyerang membanjiri disk VPS/laptop dengan ribuan file raksasa atau mengunggah HTML/SVG berisi skrip XSS di jalur `/uploads/reviews/`. | 1. Endpoint upload wajib cookie sesi reviewer hasil verifikasi PIN server.<br>2. Rate-limit ketat (`max 10 upload / 10 menit / IP`).<br>3. Validasi **magic bytes** biner asli (PNG/JPEG/WebP), tolak mutlak SVG/HTML.<br>4. Wajib re-encode ulang lewat `sharp` ke WebP (`max 1280px`), strip EXIF, nama file UUID acak, header `X-Content-Type-Options: nosniff`, dan batas kuota disk total (mis. 500 MB). |
| **2** | **Kebocoran PIN Tim di Bundle JavaScript Frontend.** | Siapa pun yang membuka DevTools Sources bisa membaca PIN tim, lalu mengirim spam komentar mengatasnamakan anggota tim. | PIN tim disimpan sebagai `TEAM_REVIEW_PIN` di `.env` backend (tidak pernah dikirim ke frontend). Frontend mengirim PIN ke `POST /api/v1/review-auth/verify-pin` (dengan rate-limit *brute-force* 5x/menit) untuk mendapatkan `HttpOnly; SameSite=Lax` signed cookie. |
| **3** | **Kebocoran Data Keuangan ke Role `KITCHEN` (BOLA / Broken Access Control).** | Staf dapur atau penguji yang membuka DevTools Network tab tetap bisa melihat nominal omset, harga paket, ongkir, atau laba bersih di JSON API. | Wajib **Server-Side DTO Projection**: endpoint `/api/v1/kitchen/*` secara eksplisit hanya me-select dan mengembalikan kolom non-finansial (`customer_name`, `package_name`, `quantity`, `delivery_slot`, `special_notes`), sehingga nominal rupiah tidak pernah keluar dari server pada role `KITCHEN`. |
| **4** | **Cetakan Stiker Thermal `70x50mm` Melenceng saat Dicoba di Printer Bali.** | Label box terpotong di tengah atau meluber ke stiker kedua karena perbedaan margin driver printer thermal di Denpasar vs laptop dev di Bandung. | Kunci aturan CSS `@page { size: 70mm 50mm; margin: 0; }` + kontainer `70mm x 50mm` dengan `break-after: page`, validasi lokal via Chromium Save-as-PDF 100%, sediakan pengaturan variabel `--print-offset-x` dan `--print-offset-y` yang tersimpan di DB, serta lembar cetak *Calibration Grid Ruler*. |
| **5** | **Database SQLite Membengkak oleh Foto *Before/After* Mentah.** | Ukuran file `.db` membengkak ke ratusan MB, backup lambat, dan kueri `/review-hub` melambat drastis. | Dilarang keras menyimpan Base64/BLOB gambar di SQLite. Gambar dikompresi dua lapis (`Browser Canvas <= 150 KB` -> `Server sharp WebP`) ke folder `uploads/reviews/` dan database hanya menyimpan string path `/uploads/reviews/<uuid>.webp` + ukuran byte. |
| **6** | **Konsumsi RAM Berlebih / OOM pada WSL2 (`2.8 GiB` RAM).** | Proses konversi gambar `sharp` paralel atau browser headless Playwright membuat container/WSL2 crash saat diuji. | Setel `sharp.concurrency(1)` dan `sharp.cache(false)` di backend; batasi dimensi max `1280px` sejak dari browser; gunakan antrean sekuensial saat pemrosesan batch atau uji Playwright headless. |
| **7** | **Ketidaksinkronan Skema Data Antara Tim FS, AE, dan DS.** | Output JSON dari model OCR/NLP (Widzar/Ilyasa) atau pipeline analitik (Axel/Jihan) ternyata berbeda nama field dengan yang diharapkan backend/frontend (Sulastian/Vani). | Sediakan laci **"Lihat JSON Contract"** langsung di UI (modul WA Draft Parser, OCR Struk, dan Analitik DS) yang bersumber dari skema Zod tunggal (`packages/shared/contracts/`), sehingga tim AE & DS bisa langsung mengomentari atau menguji kontrak datanya. |
| **8** | **Over-compression pada Foto Nota Tulisan Tangan (`handwriting/`) Menurunkan Akurasi OCR.** | Mengompres foto struk belanja pasar tulisan tangan terlalu kecil (`<= 150 KB` @ `1280px`) membuat angka nominal & tulisan tangan buram bagi model OCR tim AE. | Pisahkan **2 Profil Kompresi WebP**: **Profil A (`review_before_after`)** `<= 150 KB @ 1280px` untuk bukti revisi UI, dan **Profil B (`ocr_receipt`)** `<= 400 KB @ 1600px (q=0.85)` untuk foto nota `printed`/`handwriting` (tetap memangkas ~90% dari ukuran mentah 3.0–4.7 MB). |
| **9** | **Sandbox Demo "Tarik Data WA" Mengotori DB Publik Bersama atau Menghapus Komentar Revisi Tim saat Auto-Restore.** | Aksi uji coba satu reviewer memengaruhi reviewer lain atau fitur auto-restore ikut menghapus tiket review tim di `/review-hub`. | Pisahkan tegas **`useWaPullSandboxStore` (*Ephemeral Session Overlay*)** yang otomatis `restore` ke kondisi kosong saat pindah ke rute tidak terkait (`/analytics`, `/review-hub`, `/login`) dari penyimpanan SQLite permanen milik `/api/v1/reviews`. |

---

## 5. Data Aktual Lapangan Terverifikasi (28 Nov 2026)

Hasil inspeksi langsung terhadap berkas operasional mitra dan dataset yang dikumpulkan tim:

1. **Berkas Excel Operasional Nyata (`Data/pesanan.xlsx`):**
   - **3 Nama Paket Aktual:** `Nasi kotak`, `Paket Super Hemat`, dan `Paket Keluarga`.
   - **Model Bisnis Matriks Langganan Multi-Hari:** Kolom aktual memuat `No`, `Nama Pemesan`, kolom matriks tanggal harian (`3 - Kam` s/d `24 - Sab`), `Alamat`, `HP`, `PAKET`, `REQUEST KHUSUS`, `Keterangan`, `Ongkir`, dan `Harga`. Satu pelanggan dapat memiliki lebih dari satu baris paket aktif sekaligus (contoh: *Gya*, *Grace*, *Meliana*).
   - **Status `OFF` & Pergeseran Jadwal:** Sel tanggal dapat bernilai angka porsi (`1`, `2`, `4`, `8`) atau `OFF` yang menggeser tanggal selesai periode langganan (contoh: *"5 s/d 24 Okt 16, 17 OFF jadi sampai tgl 26"*).
   - **Request Khusus 2 Lapis:** Pantangan permanen pelanggan (contoh: `Genia` -> *"no seafood"*) ditambah catatan khusus per-tanggal dari komentar sel Excel (*Simri*), misalnya *"Tidak Acar Kuning, ganti Sawi Ijo"*, *"Ayam goreng"*, dan *"Ikan suir tidak pedas"*.
   - **Pola Chat WA Langganan Multi-Minggu:** Pelanggan mengirimkan jadwal per minggu beserta tanggal libur di tengah periode (mis. libur luar kota 2 minggu).
2. **Dataset Nota Google Drive (`receipt/` — 46 Foto `.jpg` Asli, Modifikasi 21 Nov):**
   - **`handwriting/` (20 foto, 3.0–3.8 MB):** Nota tulisan tangan pasar tradisional.
   - **`printed/` (26 foto, 2.7–4.7 MB):** Struk cetak toko/supermarket.
   - Keduanya menuntut klasifikasi `printed` vs `handwriting` + indikator skor kepercayaan (*OCR Confidence Badge*) di antarmuka `/finance` agar owner dapat memverifikasi baris tulisan tangan yang meragukan.
3. **Aturan Tarik Data Chat WA Dummy (Per-Hari), Penanda Persetujuan & Auto-Restore:**
   - **Terbatas Tanggal Hari Tersebut:** Tombol **"Tarik Data Chat WA (Hari Ini)"** hanya menarik chat pada tanggal terpilih dari **pool dummy WA** di fase prototipe.
   - **Penanda Tegas:** Setiap pesanan wajib memiliki badge **`Belum Disetujui`** (`DRAFT_PENDING_REVIEW`) atau **`Sudah Disetujui`** (`CONFIRMED`).
   - **CRUD Penuh Antisipasi Tak Terbaca & Edit Menu:** Owner dapat menambah pesanan manual, menghapus pesanan, serta **menambah item menu, menghapus item menu, atau mengganti paket** (`Nasi kotak` / `Paket Super Hemat` / `Paket Keluarga`) dalam satu pesanan.
   - **Auto-Restore saat Pindah Halaman Tidak Terkait:** Antrean tarikan WA baru dimulai kosong (*baseline* sebelum tarik diklik), tetap sinkron selama berpindah di rute operasional terkait (`/` Overview, `/orders`, `/thermal-studio`, `/kitchen`, `/finance`), dan **otomatis me-*restore* kembali ke *baseline* (kosong)** saat berpindah ke halaman tidak terkait (`/analytics`, `/review-hub`, `/login`) tanpa menyentuh data permanen komentar revisi tim.
