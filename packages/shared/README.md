# Kontrak Skema Bersama (`packages/shared`)

Folder ini menyimpan skema validasi **Zod** dan tipe **TypeScript** tunggal (`src/contracts.ts`) yang dipakai serentak oleh:
- **Backend Express (`apps/api`)** untuk memvalidasi setiap request yang masuk dan bentuk JSON yang keluar.
- **Frontend React (`apps/web`)** untuk memberi *autocomplete* di editor dan mencegah ketidaksesuaian nama properti API.

## Kenapa Memakai TypeScript + Zod di Sini?

Karena semua perubahan di UI, Backend, maupun hasil integrasi AI/DS harus berbicara dengan "bahasa" JSON yang sama. Dengan kontrak terpusat di sini, satu kali ubah skema di `contracts.ts` langsung menjaga Frontend dan Backend tetap selaras lewat `npm run typecheck`.

**Pengelola utama:** Fullstack #1 (Sulastian) — silakan berkoordinasi sebelum mengubah struktur field yang sudah live agar tidak memengaruhi halaman Frontend milik Vani maupun endpoint integrasi AI/DS.
