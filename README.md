# True Fresh Catering Bali — Operational Capstone Platform

Sistem operasional katering harian **True Fresh Catering Bali**: manajemen antrean chat WhatsApp & template copy-paste order, kalibrasi serta cetak PDF stiker thermal `70×50 mm` / `100×75 mm`, tampilan dapur **Zero-Finance**, buku kas & modul OCR struk pasar, analitik margin **Data Science**, serta ruang review tim Capstone.

## Arsitektur & Stack Teknologi

- **Backend (`apps/api`)**: Node.js 22 LTS (Pure ESM, TypeScript Strict), **Express.js v5 OOP** (`BaseController`, `Services`, `Repositories`, `AsyncKeyMutex` 4-layer anti-duplicate order), autentikasi **JWT Dual-Token HS256 + `scrypt` + RBAC ketat (`OWNER` vs `KITCHEN` Zero-Finance)**, SQLite (`node:sqlite` mode WAL, 13 tabel), Zod DTO validation, Helmet, CORS, Compression, Rate Limit, Multer + Sharp WebP sanitizer (`review <=150 KB @ 1280px`, `receipt <=400 KB @ 1600px`), Pino structured logger, OpenAPI 3.1.0 (`/api/v1/docs`).
- **Frontend (`apps/web`)**: React 19 + TypeScript (`.tsx`/`.ts`) + Vite, Tailwind CSS, TanStack Query (Server State), Zustand (UI State), OOP API client (`BaseApiService`), jsPDF generator ukuran kertas thermal native, serta **Panduan & Tur Klik** interaktif lintas halaman.
- **Kontrak Bersama (`packages/shared`)**: Skema Zod & tipe TypeScript tunggal untuk validasi klien–server.
- **Kamar Layanan Eksternal (`services/`)**: Ruang terisolasi opsional (`ai-ocr/` & `data-science/`) jika tim AI/DS memakai Python FastAPI/ML via `AI_OCR_SERVICE_URL` / `DS_ANALYTICS_SERVICE_URL`.
- **Infrastruktur & CI/CD**: Docker non-root (`Dockerfile` + `docker-compose.yml`), Vitest + Supertest (`28` pengujian mencakup keamanan JWT/RBAC, audit logika bisnis 4 rumus DS, uji beban konkuren `100 CCU`, & anti-race-condition), serta GitHub Actions CI + Auto-Deploy CD ke Ubuntu Server.

## Struktur Kamar Kerja Tim

```
apps/
  web/                            # Kamar Fullstack #2 (Vani) — Frontend React 19 + Vite
    README.md                     # Panduan kamar Frontend & penjelasan .tsx vs .jsx Dicoding
  api/                            # Kamar Fullstack #1 (Sulastian) — Backend Express v5 OOP
    src/
      config/                     # Loader .env (termasuk AI/DS service URL) & Pino logger
      contracts/                  # Spesifikasi OpenAPI 3.1 & HTML docs explorer
      controllers/                # 7 OOP Controllers mewarisi BaseController
      core/                       # BaseController
      db/                         # Skema SQLite WAL (13 tabel) & seed otomatis 4 minggu
      integrations/
        ai-ocr/                   # Kamar Adapter AI/OCR (BaseOcrProvider + HttpOcrProvider)
        data-science/             # Kamar Adapter DS (SqliteAnalyticsProvider 4 rumus DS + HttpAnalyticsProvider)
      middleware/                 # RequestId, Helmet/CORS/RateLimit, JWT/RBAC, Zod validate, Multer, ErrorHandler
      routes/                     # Router Express modular + Dependency Injection
      security/                   # TokenManager JWT HS256 (Dual-Token) & password hashing scrypt
      services/                   # Auth/Order/Finance Repository & Service, AsyncKeyMutex, WA/Excel parser
    tests/                        # Suite Vitest + Supertest (28 pengujian: API, Auth/RBAC, Business Logic Audit)
services/
  ai-ocr/                         # Kamar Python/eksternal opsional untuk AI Engineering (Widzar & Ilyasa)
  data-science/                   # Kamar Python/eksternal opsional untuk Data Science (Axel & Jihan)
packages/
  shared/                         # Kontrak Zod & DTO bersama
docs/                             # PRD, TRD, Tasks, & Kontrak API
deploy/                           # Skrip deploy manual & setup GitHub Self-Hosted Runner
CONTRIBUTING.md                   # Panduan kolaborasi lengkap & pembagian ruang lingkup tiap anggota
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
- Dokumentasi Kontrak API Interaktif: `http://127.0.0.1:3090/api/v1/docs` (Live: `https://capstone.oxiox.my.id/api/v1/docs`)
- Spesifikasi OpenAPI JSON: `http://127.0.0.1:3090/api/v1/openapi.json`
- Health Probe: `http://127.0.0.1:3090/healthz` & `http://127.0.0.1:3090/readyz`

## AI Model

Project True Fresh Catering menggunakan pretrained model resmi PaddleOCR:

- PP-OCRv5 Mobile Detection
- Latin PP-OCRv5 Mobile Recognition

Model menggunakan bobot pretrained resmi PaddleOCR, bukan hasil training dari awal atau fine-tuning sendiri. Implementasi OCR dilengkapi preprocessing gambar menggunakan OpenCV.

**Download AI OCR Models:**

[Google Drive - True Fresh AI OCR Models]https://drive.google.com/drive/folders/1AlDP7QthmVxkLcBLxQIjh3RIp05p-cWZ?usp=drive_link