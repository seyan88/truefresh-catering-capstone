# Panduan Kolaborasi Tim — True Fresh Catering Bali

Dokumen ini menjadi panduan cepat bagi seluruh tim (**Fullstack**, **AI Engineering**, dan **Data Science**) untuk langsung menjalankan sistem secara lokal di laptop masing-masing, melihat hasilnya, dan mengirim perubahan ke GitHub melalui **Pull Request**.

---

## 1. Prasyarat Lokal

- **Node.js 22 LTS** (wajib versi `>= 22` karena backend memakai modul bawaan `node:sqlite`)
- **Git**

---

## 2. Jalankan Proyek di Laptop Masing-Masing (< 2 Menit)

Database SQLite (`11` tabel mode WAL) dan data contoh akan otomatis dibuat saat server pertama kali menyala—kamu **tidak perlu** koneksi ke server produksi.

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

# 5. Jalankan test suite untuk memastikan lingkungan lokal sehat
npm run typecheck
npm run test

# 6. Nyalakan server tunggal (Frontend + Express API di port 3090)
npm start
```

Atau jalankan dalam **mode development (auto-reload)** di 2 terminal terpisah:
- Terminal 1 (Backend Express): `npm run dev:api`
- Terminal 2 (Frontend Vite): `npm run dev:web`

Setelah menyala, buka:
- **Aplikasi Web**: `http://127.0.0.1:3090`
- **API Contract Explorer (Request/Response JSON)**: `http://127.0.0.1:3090/api/v1/docs` (versi live: `https://capstone.oxiox.my.id/api/v1/docs`)
- **OpenAPI 3.1.0 JSON**: `http://127.0.0.1:3090/api/v1/openapi.json`

---

## 3. Pembagian Slot Integrasi Tim

| Divisi | Fokus Integrasi | Berkas Acuan Utama |
|---|---|---|
| **Fullstack (Sulastian & Vani)** | Auth/session real, alur pesanan produksi, thermal print, & penyesuaian UI/UX | [apps/api/src/](apps/api/src/), [apps/web/src/](apps/web/src/), [packages/shared/src/contracts.ts](packages/shared/src/contracts.ts) |
| **AI Engineering (Widzar & Ilyasa)** | Integrasi model/ekstraksi nyata untuk Parser Chat WA (`/api/v1/orders/parse-wa`) & OCR Nota (`/api/v1/finance/ocr-simulate`) | [waParser.ts](apps/api/src/services/waParser.ts), [finance.controller.ts](apps/api/src/controllers/finance.controller.ts) |
| **Data Science (Axel & Jihan)** | Pemodelan margin paket, pelanggan loyal, harga bahan & endpoint analitik (`/api/v1/analytics/overview`) | [analytics.controller.ts](apps/api/src/controllers/analytics.controller.ts) |

---

## 4. Alur Kerja GitHub (Branch -> Push -> Pull Request -> CI)

1. Selalu tarik kondisi terbaru `main` sebelum mulai fitur baru:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Buat branch kerja sesuai divisi & fitur:
   ```bash
   git checkout -b feat/ae-ocr-real
   # contoh lain: feat/ds-margin-forecast, feat/fs-auth-jwt, fix/ui-orders
   ```
3. Kembangkan kode dan uji di lokal (`npm run build && npm run typecheck && npm run test`).
4. Commit & push ke branch milikmu (**jangan push langsung ke `main`**):
   ```bash
   git add .
   git commit -m "feat(ae): hubungkan OCR struk ke model ekstraksi nyata"
   git push -u origin feat/ae-ocr-real
   ```
5. Buka GitHub dan klik **Compare & pull request** ke branch `main`.
   - GitHub Actions (**CI**) otomatis menjalankan `npm ci`, `npm run build`, `npm run typecheck`, dan `npm run test`.
   - Jika seluruh check hijau dan sudah di-review, PR siap di-merge ke `main`.
