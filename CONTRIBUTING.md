# Panduan Kolaborasi Tim — True Fresh Catering Bali

Dokumen ini memetakan **"kamar kerja" masing-masing divisi** (Fullstack Frontend, Fullstack Backend, AI Engineering, dan Data Science) agar seluruh anggota tim bisa langsung meng-clone, menjalankan sistem di laptop masing-masing, mengirim Pull Request tanpa *merge conflict*, dan menayangkan fitur yang sudah disetujui ke web live `https://capstone.oxiox.my.id`.

---

## 1. Prasyarat Lokal

- **Node.js 22 LTS** (wajib `>= 22` karena backend memakai modul bawaan `node:sqlite`)
- **Git**
- *(Opsional khusus AI/DS jika memakai Python)*: Python 3.10+ di dalam subfolder kamar masing-masing (`services/ai-ocr/` atau `services/data-science/`).

---

## 2. Pembagian "Kamar Kerja" & Ruang Lingkup Tim

| Divisi & PIC | Ruang Lingkup & Tanggung Jawab | Folder Kamar Kerja Utama | Panduan Kamar |
|---|---|---|---|
| **Fullstack #1 (Backend Core & DevOps)** — **Sulastian (`@seyan88`)** | Arsitektur Express v5 OOP, skema & transaksi SQLite WAL, proteksi anti-race-condition 4 lapis, autentikasi/RBAC Zero-Finance, thermal print engine, kontrak API OpenAPI/Zod, Docker, & CI/CD Auto-Deploy server | [apps/api/src/](apps/api/src/) (`core`, `db`, `middleware`, `controllers`, `routes`, `services`), [packages/shared/](packages/shared/), [.github/](.github/), [deploy/](deploy/) | [apps/api/README.md](apps/api/README.md) |
| **Fullstack #2 (Frontend UI/UX & Client Integration)** — **Vani** | Penyempurnaan halaman UI React (`Overview`, `Orders`, `Thermal Studio`, `Kitchen`, `Finance`, `Analytics`, `Review Hub`), komponen reusable, UX modal/tabel/tur interaktif, responsivitas `1440px`/`768px`/`390px`, validasi form klien, dan pemanggilan endpoint API melalui `apps/web/src/services/` | **[apps/web/src/](apps/web/src/)** (`pages/`, `components/`, `styles/`, `stores/`, `services/`, `lib/`) — **tidak perlu menyentuh backend/SQLite** | [apps/web/README.md](apps/web/README.md) |
| **AI Engineering (OCR & WA Parser)** — **Widzar & Ilyasa** | Model OCR nota belanja pasar (`POST /api/v1/finance/ocr-simulate`) & ekstraksi order chat WA (`POST /api/v1/orders/parse-wa`). **Bebas pilih Python atau TypeScript**: taruh Python di `services/ai-ocr/` + isi `AI_OCR_SERVICE_URL` di `.env`, atau implementasikan langsung di `BaseOcrProvider` (`apps/api/src/integrations/ai-ocr/`) | [apps/api/src/integrations/ai-ocr/](apps/api/src/integrations/ai-ocr/) · [apps/api/src/services/waParser.ts](apps/api/src/services/waParser.ts) · [services/ai-ocr/](services/ai-ocr/) | [services/ai-ocr/README.md](services/ai-ocr/README.md) |
| **Data Science (Margin, Loyalty & Forecast)** — **Axel & Jihan** | Pemodelan margin paket menu, pelanggan loyal, fluktuasi harga bahan, & forecasting (`GET /api/v1/analytics/overview`). **Bebas pilih Python atau TypeScript/SQL**: taruh Python di `services/data-science/` + isi `DS_ANALYTICS_SERVICE_URL` di `.env`, atau modifikasi `BaseAnalyticsProvider` | [apps/api/src/integrations/data-science/](apps/api/src/integrations/data-science/) · [services/data-science/](services/data-science/) | [services/data-science/README.md](services/data-science/README.md) |

---

## 3. Kenapa Proyek Ini Memakai TypeScript (`.ts` / `.tsx`), Bukan `.jsx`?

Di modul pembelajaran React Dicoding, latihan memang memakai JavaScript murni (`.jsx`), karena tujuannya mengenalkan dasar `state`, `props`, dan `hooks`. Namun seperti dijelaskan di modul React v19 Dicoding sendiri, `React.propTypes` sudah dihapus di React 19 dan proyek produksi dianjurkan memakai **TypeScript** atau **Zod** untuk menjaga kontrak data:

1. **Mencegah Error Integrasi Lintas-Divisi Lebih Awal:** Karena Frontend (Vani), Backend (Sulastian), AI (Widzar/Ilyasa), dan DS (Axel/Jihan) bekerja paralel, TypeScript + [packages/shared/src/contracts.ts](packages/shared/src/contracts.ts) langsung menyalakan garis merah di editor jika nama field JSON berubah—jauh sebelum error terjadi di browser.
2. **Sama Persis dengan React `.jsx`:** Seluruh sintaks JSX, Tailwind, `useState`, `useEffect`, dan `fetch` tetap identik di file `.tsx`. Panduan ringkas konversi `.jsx` -> `.tsx` tersedia di [apps/web/README.md](apps/web/README.md).
3. **Tim AI & Data Science Tetap Bebas Python:** Kewajiban TypeScript hanya pada aplikasi web (`apps/web` & `apps/api`). Tim AI dan DS tetap bebas menulis Python di dalam kamar `services/ai-ocr/` dan `services/data-science/`.

---

## 4. Jalankan Proyek Lengkap di Laptop Masing-Masing (< 2 Menit)

Repositori ini adalah **Monorepo utuh (Frontend + Backend + Database)**. Database SQLite (`11` tabel mode WAL) dan data contoh akan otomatis tercipta di laptopmu tanpa mengganggu server produksi live.

```bash
# 1. Clone repositori
git clone https://github.com/seyan88/truefresh-catering-capstone.git
cd truefresh-catering-capstone

# 2. Salin environment default
cp .env.example .env

# 3. Instal seluruh dependensi workspace
npm install

# 4. Build semua workspace (shared contracts, Express v5 API, React web)
npm run build

# 5. Jalankan verifikasi tipe dan seluruh automated test
npm run typecheck
npm run test

# 6. Nyalakan server tunggal (Frontend + Express API di port 3090)
npm start
```

Atau jalankan dalam **mode development (hot reload)** di 2 terminal terpisah:
- Terminal 1 (Backend Express port 3090): `npm run dev:api`
- Terminal 2 (Frontend Vite port 5173, proxy otomatis ke `3090`): `npm run dev:web`

Setelah menyala, buka:
- **Aplikasi Web**: `http://127.0.0.1:3090` (atau `http://127.0.0.1:5173` saat mode `dev:web`)
- **API Contract Explorer (Request & Response JSON lengkap)**: `http://127.0.0.1:3090/api/v1/docs` (versi live: `https://capstone.oxiox.my.id/api/v1/docs`)
- **OpenAPI 3.1.0 JSON**: `http://127.0.0.1:3090/api/v1/openapi.json`

---

## 5. Alur Kerja GitHub: Branch -> PR -> CI -> ACC -> Auto-Deploy Live

1. Selalu tarik kondisi terbaru `main` sebelum mulai fitur baru:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Buat branch kerja sesuai divisi & fitur (**dilarang push langsung ke `main`**):
   ```bash
   git checkout -b feat/fs-orders-ui
   # contoh lain: feat/ae-ocr-real, feat/ds-margin-forecast, fix/thermal-modal
   ```
3. Fokus bekerja di **kamar masing-masing** sesuai tabel bagian 2.
4. Uji di lokal sampai bersih sebelum push:
   ```bash
   npm run build && npm run typecheck && npm run test
   ```
5. Commit & push branch milikmu:
   ```bash
   git add .
   git commit -m "feat(ui): rapikan filter status pesanan di OrdersPage"
   git push -u origin feat/fs-orders-ui
   ```
6. Buka GitHub dan klik **Compare & pull request** menuju branch `main`:
   - **Tahap CI Otomatis:** GitHub Actions (`ubuntu-latest`) otomatis menjalankan `npm ci`, `build`, `typecheck`, dan `test`. Kode PR yang gagal verifikasi tidak akan bisa di-merge, dan **tidak menyentuh server live**.
   - **Tahap ACC & Auto-Deploy (CD):** Setelah PR di-review, di-**Approve**, dan di-**Merge ke `main`**, workflow `deploy` otomatis menyinkronkan kode ke Ubuntu Server, membangun ulang kontainer Docker (dengan menjaga `data/` & `uploads/` produksi tetap utuh), memverifikasi `/healthz` + `/readyz`, dan langsung menayangkan pembaruan di **`https://capstone.oxiox.my.id`**.
