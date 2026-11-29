# Kamar Frontend (`apps/web`) — Ruang Kerja Fullstack #2 (Vani)

Folder ini adalah ruang kerja khusus **Frontend React 19** milik **Vani (Fullstack #2)**. Kamu bisa mengubah tampilan, halaman, komponen, styling, validasi form, serta state UI di dalam `apps/web/` dengan aman **tanpa perlu menyentuh backend Express (`apps/api/`) atau database SQLite**.

---

## Kenapa Memakai TypeScript (`.tsx` / `.ts`), Bukan `.jsx` Seperti Modul Dicoding?

1. **React 19 Tidak Lagi Memakai `PropTypes`:** Sesuai penjelasan di modul React modern Dicoding, sejak React v19 pemeriksaan properti runtime (`React.propTypes`) dihapus dan digantikan validasi tipe statis menggunakan **TypeScript** atau skema validasi seperti **Zod**.
2. **Kontrak Tunggal Klien–Server (`packages/shared`):** Proyek ini menghubungkan 4 divisi sekaligus (Fullstack Frontend, Fullstack Backend, AI Engineering, dan Data Science). Dengan `.tsx`, jika ada perubahan nama field JSON dari Backend/AI, VS Code langsung memberi garis merah saat mengetik dan `npm run typecheck` di CI GitHub menolaknya sebelum aplikasi sempat error di browser pelanggan.
3. **100% Sama dengan React `.jsx` Dicoding:** Semua konsep yang sudah dipelajari di Dicoding (`useState`, `useEffect`, `props`, JSX, React Router, Tailwind, `fetch`) bekerja sama persis di `.tsx`. Kamu tidak perlu menghafal ulang cara kerja React.

### Cheat Sheet 1 Menit: `.jsx` -> `.tsx`

| Konsep | Di Modul `.jsx` | Di Proyek `.tsx` Ini |
|---|---|---|
| Ekstensi file komponen React (ada tag HTML/JSX) | `OrdersPage.jsx` | `OrdersPage.tsx` |
| Ekstensi file helper/logic murni (tanpa tag JSX) | `apiClient.js` | `apiClient.ts` |
| Props komponen | `function Badge({ label }) { ... }` | `function Badge({ label }: { label: string }) { ... }` |
| State array/object | `useState([])` | `useState<OrderRow[]>([])` |

---

## Peta Folder di Dalam `apps/web/src/`

- `pages/` — Halaman utama tiap menu (`OverviewPage.tsx`, `OrdersPage.tsx`, `ThermalStudioPage.tsx`, `KitchenPage.tsx`, `FinancePage.tsx`, `AnalyticsPage.tsx`, `ReviewHubPage.tsx`, `LoginPage.tsx`).
- `components/` — Komponen UI reusable (`AppShell.tsx`, `ThermalPrintModal.tsx`, `ThermalStickerCard.tsx`, `BeforeAfterSlider.tsx`, `FloatingReviewDrawer.tsx`, dll.).
- `services/` — Kelas OOP pemanggil API (`BaseApiService` & `OrderApiService`) yang otomatis menyuntikkan header `x-tf-role` dan `Idempotency-Key` anti-duplikat pesanan.
- `stores/` — Global client state memakai Zustand (`useUiStore.ts`).
- `styles/` — Token desain OKLCH, font lokal self-hosted, dan CSS printer/login (`tokens.css`, `login-craft.css`).
- `lib/` — Utilitas klien (`apiClient.ts`, `imageCompressor.ts`, `thermalPdf.ts`, `waFormParser.ts`, dll.).

## Pembagian Tugas dengan Fullstack #1 (Sulastian)

- **Ruang Lingkup Kamu (Vani):** Perbaikan/penyempurnaan halaman UI, responsivitas desktop/tablet/HP (`1440px`, `768px`, `390px`), UX modal/tabel, pengalaman cetak thermal, aksesibilitas form, dan integrasi tampilan endpoint baru lewat `services/`.
- **Ruang Lingkup Sulastian (Tidak Perlu Kamu Sentuh Kecuali Koordinasi):** Backend `apps/api/src/` (`core`, `db`, `middleware`, `order/finance.service.ts`, proteksi anti-race-condition, OpenAPI), konfigurasi `Dockerfile`, dan pipeline CI/CD server.

## Cara Menjalankan Khusus Frontend

Dari root repositori, nyalakan backend & frontend dalam mode development (*hot reload*):

```bash
# Terminal 1 (Backend Express port 3090)
npm run dev:api

# Terminal 2 (Frontend Vite port 5173 — proxy otomatis ke 3090)
npm run dev:web
```

Buka `http://127.0.0.1:5173`. Sebelum membuat Pull Request ke `main`, selalu jalankan:

```bash
npm run build && npm run typecheck && npm run test
```
