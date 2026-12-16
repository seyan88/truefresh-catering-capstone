# Kontrak API Backend — True Fresh Catering Bali (Express.js v5)

Dokumen ini menjadi acuan kontrak resmi antara tim **Fullstack (Sulastian & Vani)**, **AI Engineering (Widzar & Ilyasa)**, dan **Data Science (Axel & Jihan)**.  
Spesifikasi mesin (OpenAPI 3.1.0) beserta contoh Request/Response JSON lengkap tersedia langsung dari server Express pada:
- `GET /api/v1/openapi.json`
- `GET /api/v1/docs` (API Contract Explorer interaktif, Zero-CDN — Live: `https://capstone.oxiox.my.id/api/v1/docs`)

---

## 1. Pipeline Middleware Express v5

Urutan eksekusi setiap permintaan HTTP pada [app.ts](../apps/api/src/app.ts):

1. `requestContextMiddlewares` — Menyematkan `X-Request-Id` (UUIDv4) & structured logging Pino (`pino-http`, redaksi cookie/authorization/PIN/password).
2. `helmet` — Header keamanan standar + CSP ramah SPA & `blob:` PDF `<iframe>` pratinjau thermal.
3. `cors` & `compression` & `cookieParser` & `express.json({ limit: '2mb' })`.
4. `express-rate-limit` — Pembatas global `2000 req/menit`.
5. `attachAuthContext` — Mendukung dua mode (`AUTH_MODE=hybrid|strict`):
   - **JWT Bearer Token (prioritas utama):** `Authorization: Bearer <accessToken>` (HS256, dicek status `is_active` staf di SQLite sehingga penonaktifan staf langsung mencabut akses).
   - **Kompatibilitas prototipe (`hybrid`):** header `x-tf-role` atau signed HttpOnly cookie `tf_role` bila header `Authorization` tidak dikirim (token Bearer tidak valid selalu ditolak `401 ERR_AUTH_001` tanpa fallback).
   - Sesi reviewer dari cookie HMAC `tf_reviewer`.
6. **Router Domain + Middleware Per-Endpoint**:
   - `requireOwnerRole()` (`403 ERR_RBAC_001` jika peran `KITCHEN`; `401 ERR_AUTH_001` pada mode `strict` tanpa JWT)
   - `requireRole(['OWNER', 'KITCHEN'])`
   - `requireReviewerSession()` (`401 ERR_PIN_001` jika belum verifikasi PIN tim)
   - `validateBody(ZodSchema)` (`400 ERR_VAL_001`)
   - `multer` memory storage (`uploadSingleExcel`, `uploadSingleReceipt`, `uploadReviewImages`) untuk `multipart/form-data`.
7. `notFoundHandler` (`404 ERR_VAL_001`) & `createErrorHandler` (`500 ERR_INTERNAL_001` tanpa membocorkan stack trace di produksi).

---

## 2. Matriks Hak Akses (RBAC) & Autentikasi

| Mekanisme | Target | Aturan |
|---|---|---|
| `Authorization: Bearer <accessToken>` (JWT HS256 Dual-Token) | Seluruh endpoint terproteksi | Diterbitkan lewat `POST /api/v1/authentications`, diperbarui lewat `PUT /api/v1/authentications`, dan dicabut lewat `DELETE /api/v1/authentications` atau saat `OWNER` menonaktifkan staf. |
| `x-tf-role` / cookie HMAC `tf_role` *(khusus `AUTH_MODE=hybrid`)* | Endpoint operasional saat transisi Frontend | `OWNER` mengakses semua; `KITCHEN` **hanya** `/api/v1/kitchen/prep` & `/api/v1/auth/me` (endpoint order/kas/thermal/analitik/staff mengembalikan `403 ERR_RBAC_001`). |
| Cookie HMAC `tf_reviewer` (via PIN) | `/api/v1/reviews` (`POST`), `/status` (`PATCH`) | Wajib verifikasi PIN tim; gagal 5x berturut-turut per IP dikunci 1 menit (`429 ERR_PIN_002`). |

---

## 3. Katalog Kode Error

| Kode | HTTP | Makna |
|---|---|---|
| `ERR_VAL_001` | `400` / `404` | Validasi Zod gagal, JSON malformed, atau entitas tidak ditemukan |
| `ERR_AUTH_001` | `401` | Kredensial salah, JWT access/refresh token tidak valid/kedaluwarsa, atau akun staf nonaktif |
| `ERR_PIN_001` | `401` | PIN tim tidak cocok atau cookie `tf_reviewer` belum terverifikasi |
| `ERR_PIN_002` | `429` | Terlalu banyak percobaan PIN salah dalam 1 menit |
| `ERR_RATE_001` | `429` | Melebihi batas permintaan global (`2000 req/menit`) |
| `ERR_RBAC_001` | `403` | Peran `KITCHEN` dilarang mengakses resource finansial/admin/manajemen staf |
| `ERR_UPLOAD_001` | `413` | Berkas melebihi batas ukuran atau kuota folder unggahan penuh |
| `ERR_UPLOAD_002` | `400` | Magic bytes bukan bitmap PNG/JPEG/WebP valid atau format SVG/HTML |
| `ERR_DUPLICATE_001` | `409` | Pesanan identik dikirim beruntun dalam 30 detik tanpa `Idempotency-Key` |
| `ERR_INTERNAL_001` | `500` | Kesalahan internal server tak terduga |

---

## 3.5 Arsitektur OOP Modular & Proteksi Race Condition

Backend disusun berlapis per modul fitur dengan pendekatan **OOP (`Controller -> Service -> Repository`)** menggunakan Dependency Injection agar perubahan di satu fitur tidak mengganggu fitur lain:
- `core/BaseController.ts` + `controllers/*.controller.ts` (7 OOP Controller).
- `services/*.service.ts` + Repository SQLite (`AuthRepository`, `AuthService`, `OrderRepository`, `OrderService`, `FinanceRepository`, `FinanceService`, `AsyncKeyMutex`) dengan **13 tabel SQLite mode WAL**.
- **4 Lapis Anti-Race-Condition**: (1) Header opsional `Idempotency-Key` + `X-Idempotent-Replay: true`, (2) `AsyncKeyMutex` FIFO per kunci, (3) Transaksi `BEGIN IMMEDIATE` + index unik SQLite (`idx_orders_idempotency`, `idx_finance_order_income`) serta fingerprint payload 30 detik (`ERR_DUPLICATE_001`), dan (4) Frontend `OrderApiService` (`apps/web/src/services/order.service.ts`) + deduplikasi sandbox 5 detik.

---

## 4. Daftar Endpoint API per Fitur (Urutan Method: GET -> POST -> PUT -> PATCH -> DELETE)

### 4.1 Health, Autentikasi JWT & Manajemen Staf
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /healthz` | Public | Liveness probe (`express@5`) | FS |
| `GET /readyz` | Public | Readiness probe SQLite WAL | FS |
| `GET /api/v1/openapi.json` | Public | Dokumen OpenAPI 3.1.0 | FS |
| `GET /api/v1/docs` | Public | Explorer kontrak API interaktif (Zero-CDN) | FS |
| `GET /api/v1/auth/me` | `attachAuthContext` | Profil peran & akun aktif sesi | FS |
| `GET /api/v1/auth/staff` | `requireOwnerRole()` | Daftar seluruh akun staf (tanpa password hash) | FS |
| `POST /api/v1/authentications` | `validateBody` | Login `username` + `password` (`scrypt`) -> `accessToken` & `refreshToken` JWT | FS |
| `POST /api/v1/auth/staff` | `requireOwnerRole()`, `validateBody` | Buat akun staf baru khusus `OWNER` (anti *self-register* publik) | FS |
| `POST /api/v1/auth/login-sim` | `validateBody(AuthLoginSimSchema)` | Login simulasi Owner / Kitchen (kompatibilitas `hybrid`) | FS |
| `POST /api/v1/auth/switch-role` | `validateBody(AuthSwitchRoleSchema)` | Toggle cepat `OWNER` <-> `KITCHEN` (kompatibilitas `hybrid`) | FS |
| `PUT /api/v1/authentications` | `validateBody` | Rotasi `accessToken` baru memakai `refreshToken` valid | FS |
| `PATCH /api/v1/auth/staff/:id/status` | `requireOwnerRole()`, `validateBody` | Aktifkan/nonaktifkan akun staf + cabut paksa token aktifnya | FS |
| `DELETE /api/v1/authentications` | `validateBody` | Logout & hapus `refreshToken` dari tabel `authentications` | FS |
| `DELETE /api/v1/auth/staff/:id` | `requireOwnerRole()` | Hapus permanen akun staf (melindungi akun `OWNER` terakhir) | FS |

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
| `PATCH /api/v1/orders/:id/schedule-day` | `requireOwnerRole()`, `validateBody` | Ubah porsi / `OFF` tanggal langganan (tervalidasi kepemilikan `orderId`) | FS |
| `DELETE /api/v1/orders/:id` | `requireOwnerRole()` | Hapus pesanan beserta entri `INCOME` terkait agar tidak ada *ghost income* | FS |

### 4.3 Thermal Studio
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/thermal/labels` | `requireOwnerRole()` | Ambil stiker pesanan `CONFIRMED` & kalibrasi | FS |
| `PUT /api/v1/thermal/calibration` | `requireOwnerRole()`, `validateBody` | Simpan offset X/Y & preset `70x50`/`100x75` | FS |

### 4.4 Kitchen Prep (Zero-Finance)
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/kitchen/prep` | `requireRole(['OWNER', 'KITCHEN'])` | Rekap porsi masak Zero-Finance (mengabaikan hari `OFF`, TTL Cache 5s) | FS |

### 4.5 Finance & OCR
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/finance/summary` | `requireOwnerRole()` | Ringkasan arus kas penuh (agregasi seluruh baris DB) & master bahan | FS |
| `GET /api/v1/ingredients/autocomplete` | `requireOwnerRole()` | Autocomplete nama & harga bahan terakhir | FS |
| `POST /api/v1/finance/expenses` | `requireOwnerRole()`, `validateBody` | Catat pengeluaran belanja & update harga bahan | FS |
| `POST /api/v1/finance/ocr-simulate` | `requireOwnerRole()`, `uploadSingleReceipt` | Jembatan OCR nota (`HttpOcrProvider` -> FastAPI AE, fallback simulasi) + arsip WebP <=400KB @1600px | AE -> FS |

### 4.6 Analytics DS (4 Rumus Visual Data Science)
| Method & Path | Middleware & Auth | Deskripsi | Pemilik Kontrak |
|---|---|---|---|
| `GET /api/v1/analytics/overview` | `requireOwnerRole()` | Margin paket, pelanggan loyal, pantauan harga bahan, & 4 grafik DS (`?from=...&to=...&periodDays=7\|30`, TTL Cache 10s) | DS <-> FS |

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

---

## 5. Panduan Payload untuk Frontend (Vani)

### 5.1 Analitik 4 Grafik Data Science — `GET /api/v1/analytics/overview?periodDays=7|30`

Frontend dapat memanggil:
```http
GET /api/v1/analytics/overview?periodDays=30
```
*(Parameter opsional tambahan: `from=YYYY-MM-DD` dan `to=YYYY-MM-DD`; bila tidak dikirim, backend otomatis menghitung rentang 4 minggu terakhir.)*

**Contoh Response Payload (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "range": { "from": "2026-11-01", "to": "2026-11-28" },
    "packageMargins": [
      { "packageName": "Paket Keluarga", "boxesSold": 42, "revenueIdr": 1932000, "estMarginPct": 38.4 },
      { "packageName": "Nasi kotak", "boxesSold": 35, "revenueIdr": 1120000, "estMarginPct": 34.2 },
      { "packageName": "Paket Super Hemat", "boxesSold": 64, "revenueIdr": 1792000, "estMarginPct": 31.8 }
    ],
    "loyalCustomers": [
      { "customerName": "Karina Sunset Garden", "activeDays": 12, "totalBoxes": 48 }
    ],
    "ingredientPriceWatch": [
      { "displayName": "Ayam Fillet", "unit": "kg", "lastUnitPriceIdr": 44000 }
    ],
    "dsCharts": {
      "packageCompositionWeekly": {
        "note": "Menunjukkan popularitas relatif per paket berdasarkan porsi terjual, bukan keuntungan.",
        "weeks": [
          {
            "weekStart": "2026-11-23",
            "weekLabel": "23–28 Nov",
            "totalPortions": 100,
            "packages": [
              { "packageName": "Nasi kotak", "portions": 40, "sharePct": 40.0 },
              { "packageName": "Paket Keluarga", "portions": 35, "sharePct": 35.0 },
              { "packageName": "Paket Super Hemat", "portions": 25, "sharePct": 25.0 }
            ]
          }
        ]
      },
      "dailyProductionLoad": {
        "weekCount": 4,
        "busiestDay": "Rabu",
        "lightestDay": "Sabtu",
        "byDay": [
          { "day": "Senin", "totalPortions": 80, "avgPortions": 20.0 },
          { "day": "Selasa", "totalPortions": 84, "avgPortions": 21.0 },
          { "day": "Rabu", "totalPortions": 96, "avgPortions": 24.0 },
          { "day": "Kamis", "totalPortions": 88, "avgPortions": 22.0 },
          { "day": "Jumat", "totalPortions": 76, "avgPortions": 19.0 },
          { "day": "Sabtu", "totalPortions": 64, "avgPortions": 16.0 }
        ],
        "weeklySeries": [
          {
            "weekStart": "2026-11-23",
            "weekLabel": "23–28 Nov",
            "totalPortions": 122,
            "byDay": { "Senin": 20, "Selasa": 21, "Rabu": 24, "Kamis": 22, "Jumat": 19, "Sabtu": 16 }
          }
        ]
      },
      "weeklyRetention": {
        "weeks": [
          {
            "weekStart": "2026-11-23",
            "weekLabel": "23–28 Nov",
            "lanjut": 2,
            "baru": 1,
            "kembali": 1,
            "aktifTotal": 4,
            "jedaOff": 1,
            "belumLanjut": 1
          }
        ]
      },
      "paymentContribution": {
        "activePeriodDays": 30,
        "anchorDate": "2026-11-28",
        "window7": {
          "days": 7,
          "fromDate": "2026-11-22",
          "toDate": "2026-11-28",
          "customerPayments": {
            "totalIdr": 1713000,
            "slices": [{ "label": "Kam, 26 Nov", "dateRange": "2026-11-26", "amountIdr": 1713000, "sharePct": 100 }]
          },
          "marketExpenses": {
            "totalIdr": 794000,
            "slices": [{ "label": "Kam, 26 Nov", "dateRange": "2026-11-26", "amountIdr": 794000, "sharePct": 100 }]
          }
        },
        "window30": {
          "days": 30,
          "fromDate": "2026-10-30",
          "toDate": "2026-11-28",
          "customerPayments": {
            "totalIdr": 7734000,
            "slices": [{ "label": "Minggu 1 (2–7 Nov)", "dateRange": "2–7 Nov", "amountIdr": 2403000, "sharePct": 31.1 }]
          },
          "marketExpenses": {
            "totalIdr": 2329000,
            "slices": [{ "label": "Minggu 1 (2–7 Nov)", "dateRange": "2–7 Nov", "amountIdr": 685000, "sharePct": 29.4 }]
          }
        }
      }
    },
    "provider": "sqlite-builtin"
  }
}
```

**Pemetaan cepat ke 4 visualisasi Frontend:**
1. **Visual 1 (Stacked Bar 100% Komposisi Paket Mingguan):** `data.dsCharts.packageCompositionWeekly.weeks` (`weekLabel` pada sumbu X, `packages[].sharePct` & `portions` untuk 3 paket).
2. **Visual 2 (Bar/Line Beban Produksi Senin–Sabtu):** `data.dsCharts.dailyProductionLoad.byDay` (`day`, `avgPortions`, `totalPortions`) + sorotan `busiestDay` & `lightestDay`.
3. **Visual 3 (Stacked Bar Retensi Pelanggan Mingguan):** `data.dsCharts.weeklyRetention.weeks` (`lanjut`, `baru`, `kembali`, `jedaOff`, `belumLanjut`).
4. **Visual 4 (Pie/Donut Kontribusi Pemasukan vs Pengeluaran 7/30 Hari):** toggle `7 Hari` membaca `data.dsCharts.paymentContribution.window7`, toggle `30 Hari` membaca `window30` (`customerPayments` & `marketExpenses`).

---

### 5.2 Autentikasi JWT Dual-Token & Manajemen Staf — `/api/v1/authentications` & `/api/v1/auth/staff`

**Akun Seed Default (Development / Demo Lokal):**
- **Owner:** `username: "owner"`, `password: "TrueFreshOwner2026!"` *(dapat diubah lewat env `DEFAULT_OWNER_PASSWORD`)*
- **Staf Dapur:** `username: "dapur"`, `password: "DapurTrueFresh2026!"` *(dapat diubah lewat env `DEFAULT_KITCHEN_PASSWORD`)*
- **Catatan Keamanan Frontend:** Jika `POST /api/v1/authentications` mengembalikan `401` (password salah atau akun dinonaktifkan Owner), tampilkan pesan error langsung kepada pengguna — **jangan** melakukan fallback otomatis ke `/api/v1/auth/login-sim` agar tidak terjadi bypass autentikasi.

**1) Login (`POST /api/v1/authentications`)**
- Request: `{ "username": "owner", "password": "<password-akun>" }`
- Response (`201 Created`):
```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt-access-token>",
    "refreshToken": "<jwt-refresh-token>",
    "user": {
      "id": "usr-owner-simri",
      "username": "owner",
      "fullname": "Simri - Owner UMKM",
      "role": "OWNER",
      "isActive": true
    }
  }
}
```
- Pemakaian di Frontend: kirim header `Authorization: Bearer <accessToken>` pada setiap request.

**2) Refresh Access Token (`PUT /api/v1/authentications`)**
- Request: `{ "refreshToken": "<jwt-refresh-token>" }`
- Response (`200 OK`): `{ "success": true, "data": { "accessToken": "<jwt-access-token-baru>" } }`

**3) Logout (`DELETE /api/v1/authentications`)**
- Request: `{ "refreshToken": "<jwt-refresh-token>" }`
- Response (`200 OK`): `{ "success": true, "data": { "loggedOut": true } }`

**4) Manajemen Staf khusus `OWNER` (`/api/v1/auth/staff`)**
- `GET /api/v1/auth/staff` -> array user `{ id, username, fullname, role, isActive }`.
- `POST /api/v1/auth/staff` -> Request `{ "username": "chef_wayan", "fullname": "Wayan Dapur Pagi", "password": "<min-8-karakter>", "role": "KITCHEN" }`.
- `PATCH /api/v1/auth/staff/:id/status` -> Request `{ "isActive": false }` (langsung mencabut seluruh refresh/access token staf terkait).
- `DELETE /api/v1/auth/staff/:id` -> hapus permanen akun staf (`200 OK`, `{ "deletedId": "..." }`).
