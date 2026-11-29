# Kontrak API Backend — True Fresh Catering Bali (Express.js v5)

Dokumen ini menjadi acuan kontrak resmi antara tim **Fullstack (Sulastian & Vani)**, **AI Engineering (Widzar & Ilyasa)**, dan **Data Science (Axel & Jihan)**.  
Spesifikasi mesin (OpenAPI 3.1.0) juga tersedia langsung dari server Express pada:
- `GET /api/v1/openapi.json`
- `GET /api/v1/docs` (API Contract Explorer interaktif, Zero-CDN)

---

## 1. Pipeline Middleware Express v5

Urutan eksekusi setiap permintaan HTTP pada [app.ts](file:///home/denian/Project-Capstone/apps/api/src/app.ts):

1. `requestContextMiddlewares` — Menyematkan `X-Request-Id` (UUIDv4) & structured logging Pino (`pino-http`, redaksi cookie/authorization/PIN).
2. `helmet` — Header keamanan standar + CSP ramah SPA & `blob:` PDF `<iframe>` pratinjau thermal.
3. `cors` & `compression` & `cookieParser` & `express.json({ limit: '2mb' })`.
4. `express-rate-limit` — Pembatas global `2000 req/menit`.
5. `attachAuthContext` — Membaca peran aktif dari header `x-tf-role` atau signed HttpOnly cookie `tf_role` + sesi reviewer dari cookie `tf_reviewer`.
6. **Router Domain + Middleware Per-Endpoint**:
   - `requireOwnerRole()` (`403 ERR_RBAC_001` jika peran `KITCHEN`)
   - `requireRole(['OWNER', 'KITCHEN'])`
   - `requireReviewerSession()` (`401 ERR_PIN_001` jika belum verifikasi PIN tim)
   - `validateBody(ZodSchema)` (`400 ERR_VAL_001`)
   - `multer` memory storage (`uploadSingleExcel`, `uploadSingleReceipt`, `uploadReviewImages`) untuk `multipart/form-data`.
7. `notFoundHandler` (`404 ERR_VAL_001`) & `createErrorHandler` (`500 ERR_INTERNAL_001` tanpa membocorkan stack trace di produksi).

---

## 2. Matriks Hak Akses (RBAC) & Autentikasi

| Mekanisme | Target | Aturan |
|---|---|---|
| `x-tf-role` / cookie HMAC `tf_role` | Seluruh endpoint operasional | `OWNER` mengakses semua; `KITCHEN` **hanya** `/api/v1/kitchen/prep` & `/api/v1/auth/*` (endpoint order/kas/thermal mengembalikan `403 ERR_RBAC_001`). |
| Cookie HMAC `tf_reviewer` (via PIN) | `/api/v1/reviews` (`POST`), `/status` (`PATCH`) | Wajib verifikasi PIN tim; gagal 5x berturut-turut per IP dikunci 1 menit (`429 ERR_PIN_002`). |

---

## 3. Katalog Kode Error

| Kode | HTTP | Makna |
|---|---|---|
| `ERR_VAL_001` | `400` / `404` | Validasi Zod gagal, JSON malformed, atau entitas tidak ditemukan |
| `ERR_PIN_001` | `401` | PIN tim tidak cocok atau cookie `tf_reviewer` belum terverifikasi |
| `ERR_PIN_002` | `429` | Terlalu banyak percobaan PIN salah dalam 1 menit |
| `ERR_RATE_001` | `429` | Melebihi batas permintaan global (`2000 req/menit`) |
| `ERR_RBAC_001` | `403` | Peran `KITCHEN` dilarang mengakses resource finansial/admin |
| `ERR_UPLOAD_001` | `413` | Berkas melebihi batas ukuran atau kuota folder unggahan penuh |
| `ERR_UPLOAD_002` | `400` | Magic bytes bukan bitmap PNG/JPEG/WebP valid atau format SVG/HTML |
| `ERR_DUPLICATE_001` | `409` | Pesanan identik dikirim beruntun dalam 30 detik tanpa `Idempotency-Key` |
| `ERR_INTERNAL_001` | `500` | Kesalahan internal server tak terduga |

---

## 3.5 Arsitektur OOP Modular & Proteksi Race Condition

Backend disusun berlapis per modul fitur dengan pendekatan **OOP (`Controller -> Service -> Repository`)** menggunakan Dependency Injection agar perubahan di satu fitur tidak mengganggu fitur lain:
- `core/BaseController.ts` + `controllers/*.controller.ts` (HTTP adapter per modul).
- `services/*.service.ts` + Repository SQLite (`OrderRepository`, `OrderService`, `FinanceRepository`, `FinanceService`, `AsyncKeyMutex`).
- **4 Lapis Anti-Race-Condition**: (1) Header opsional `Idempotency-Key` + `X-Idempotent-Replay: true`, (2) `AsyncKeyMutex` FIFO per kunci, (3) Transaksi `BEGIN IMMEDIATE` + index unik SQLite (`idx_orders_idempotency`, `idx_finance_order_income`) serta fingerprint payload 30 detik (`ERR_DUPLICATE_001`), dan (4) Frontend `OrderApiService` (`apps/web/src/services/order.service.ts`) + deduplikasi sandbox 5 detik.

---

## 4. Daftar Endpoint API per Fitur (Urutan Method: GET -> POST -> PUT -> PATCH -> DELETE)

### 4.1 Health & Auth
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /healthz` | Public | Liveness probe (`express@5`) | FS |
| `GET /readyz` | Public | Readiness probe SQLite WAL | FS |
| `GET /api/v1/openapi.json` | Public | Dokumen OpenAPI 3.1.0 | FS |
| `GET /api/v1/docs` | Public | Explorer kontrak API interaktif (Zero-CDN) | FS |
| `GET /api/v1/auth/me` | `attachAuthContext` | Profil peran aktif sesi | FS |
| `POST /api/v1/auth/login-sim` | `validateBody(AuthLoginSimSchema)` | Login simulasi Owner / Kitchen | FS |
| `POST /api/v1/auth/switch-role` | `validateBody(AuthSwitchRoleSchema)` | Toggle cepat `OWNER` <-> `KITCHEN` | FS |

### 4.2 Orders & WA Parser
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/orders` | `requireOwnerRole()` | Daftar pesanan + filter `status` & `date` | FS |
| `POST /api/v1/orders` | `requireOwnerRole()`, `validateBody` | Tambah pesanan manual & sinkron kas jika `CONFIRMED` | FS |
| `POST /api/v1/orders/import-excel-preview` | `requireOwnerRole()`, `uploadSingleExcel` | Pratinjau `.xlsx` + komentar sel | FS |
| `POST /api/v1/orders/parse-wa` | `requireOwnerRole()`, `validateBody` | Ekstrak format chat WA menjadi struktur order | AE -> FS |
| `POST /api/v1/orders/pull-wa-dummy` | `requireOwnerRole()`, `validateBody` | Tarik batch chat WA simulasi per tanggal | FS / AE |
| `POST /api/v1/orders/:id/approve` | `requireOwnerRole()` | Setujui ke `CONFIRMED` & catat `INCOME` atomik | FS |
| `PATCH /api/v1/orders/:id` | `requireOwnerRole()`, `validateBody` | Perbarui pelanggan/paket/ongkir/catatan | FS |
| `PATCH /api/v1/orders/:id/schedule-day` | `requireOwnerRole()`, `validateBody` | Ubah porsi / `OFF` tanggal langganan | FS |
| `DELETE /api/v1/orders/:id` | `requireOwnerRole()` | Hapus pesanan | FS |

### 4.3 Thermal Studio
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/thermal/labels` | `requireOwnerRole()` | Ambil stiker pesanan `CONFIRMED` & kalibrasi | FS |
| `PUT /api/v1/thermal/calibration` | `requireOwnerRole()`, `validateBody` | Simpan offset X/Y & preset `70x50`/`100x75` | FS |

### 4.4 Kitchen Prep (Zero-Finance)
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/kitchen/prep` | `requireRole(['OWNER', 'KITCHEN'])` | Rekap porsi masak Zero-Finance (TTL Cache 5s) | FS |

### 4.5 Finance & OCR
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/finance/summary` | `requireOwnerRole()` | Ringkasan arus kas & master bahan | FS |
| `GET /api/v1/ingredients/autocomplete` | `requireOwnerRole()` | Autocomplete nama & harga bahan terakhir | FS |
| `POST /api/v1/finance/expenses` | `requireOwnerRole()`, `validateBody` | Catat pengeluaran belanja & update harga bahan | FS |
| `POST /api/v1/finance/ocr-simulate` | `requireOwnerRole()`, `uploadSingleReceipt` | Simulasi OCR nota + WebP <=400KB @1600px | AE -> FS |

### 4.6 Analytics DS
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/analytics/overview` | `requireOwnerRole()` | Margin paket, pelanggan loyal, harga bahan (TTL 10s) | DS <-> FS |

### 4.7 Team Review Hub
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/review-auth/session` | Public | Status unlock cookie PIN reviewer | FS |
| `GET /api/v1/reviews` | Public | Daftar tiket revisi UI/UX tim | FS |
| `GET /api/v1/reviews/summary` | Public | Ringkasan jumlah tiket per status/halaman | FS |
| `GET /uploads/:bucket/:filename` | Public | Unduh aman gambar WebP tersanitasi | FS |
| `POST /api/v1/review-auth/verify-pin` | `validateBody(VerifyPinSchema)` | Verifikasi PIN (lockout 5x/menit) | FS |
| `POST /api/v1/reviews` | `requireReviewerSession()`, `uploadReviewImages` | Kirim revisi + maks 2 screenshot WebP <=150KB | FS |
| `PATCH /api/v1/reviews/:id/status` | `requireReviewerSession()`, `validateBody` | Update status `BARU`/`DIPROSES`/`SELESAI` | FS |
