# True Fresh Catering Bali — Operational Capstone Platform

Sistem operasional katering harian **True Fresh Catering Bali**: manajemen antrean chat WhatsApp & template copy-paste order, kalibrasi serta cetak PDF stiker thermal `70×50 mm` / `100×75 mm`, tampilan dapur **Zero-Finance**, buku kas & simulasi OCR struk pasar, analitik margin **Data Science**, serta ruang review tim Capstone.

## Arsitektur & Stack Teknologi

- **Backend (`apps/api`)**: Node.js 22 LTS (Pure ESM, TypeScript Strict), **Express.js v5**, SQLite (`node:sqlite` mode WAL), Zod DTO validation, Helmet, CORS, Compression, Rate Limit, Multer + Sharp WebP sanitizer (`review <=150 KB @ 1280px`, `receipt <=400 KB @ 1600px`), Pino structured logger, OpenAPI 3.1.0 (`/api/v1/docs`).
- **Frontend (`apps/web`)**: React 19 + Vite, Tailwind CSS, TanStack Query (Server State), Zustand (UI State), jsPDF generator ukuran kertas thermal native, serta **Panduan & Tur Klik** interaktif lintas halaman.
- **Kontrak Bersama (`packages/shared`)**: Skema Zod & tipe TypeScript tunggal untuk validasi klien-server.
- **Infrastruktur & Pengujian**: Docker non-root (`Dockerfile` + `docker-compose.yml`), Vitest + Supertest (`13` suite pengujian termasuk uji beban konkuren `100 CCU`).

## Struktur Folder Utama

```
apps/
  api/
    src/
      config/       # Loader .env & Pino logger
      contracts/    # Spesifikasi OpenAPI 3.1 & HTML docs explorer
      controllers/  # Request handlers per domain
      db/           # Skema SQLite WAL & data seed
      middleware/   # RequestId, Helmet/CORS/RateLimit, RBAC, Zod validate, Multer, ErrorHandler
      routes/       # Router Express modular
      services/     # Order/Finance transactions, TTL+Singleflight cache, WA/Excel parser, Sharp WebP
    tests/          # Suite Vitest + Supertest
  web/              # Aplikasi React SPA
packages/
  shared/           # Kontrak Zod & DTO bersama
docs/               # PRD, TRD, Tasks, & Kontrak API
deploy/             # Skrip deployment ke Ubuntu Server
```

## Menjalankan Secara Lokal

```bash
# 1. Salin konfigurasi environment
cp .env.example .env

# 2. Instal dependensi workspace
npm install

# 3. Bangun shared contracts, backend Express, dan frontend Vite
npm run build

# 4. Jalankan typecheck dan seluruh test suite (Vitest + Supertest)
npm run typecheck
npm run test

# 5. Jalankan server produksi tunggal (API + Frontend di port 3090)
npm start
```

Setelah berjalan:
- Aplikasi Web: `http://127.0.0.1:3090`
- Dokumentasi Kontrak API Interaktif: `http://127.0.0.1:3090/api/v1/docs`
- Spesifikasi OpenAPI JSON: `http://127.0.0.1:3090/api/v1/openapi.json`
- Health Probe: `http://127.0.0.1:3090/healthz` & `http://127.0.0.1:3090/readyz`
