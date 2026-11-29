# Kamar Adapter Data Science (`apps/api/src/integrations/data-science/`)

**Penanggung Jawab:** **Axel & Jihan (Data Science)**

Folder ini adalah kamar resmi di backend Express untuk pemodelan analitik **Tab Analitik DS (`GET /api/v1/analytics/overview`)**—mencakup margin keuntungan per paket menu, segmen pelanggan loyal, dan pantauan fluktuasi harga bahan baku.

---

## Dua Cara Implementasi (Bebas Pilih Python atau TypeScript)

### Opsi A — Tim DS Memakai Python (FastAPI / Pandas / scikit-learn)
1. Simpan seluruh skrip, model, notebook, dan `requirements.txt` kalian di kamar **`services/data-science/`** (baca panduan lengkap di `services/data-science/README.md`).
2. Jalankan service Python DS (misalnya di `http://127.0.0.1:8002`) dan set `.env` di root:
   ```env
   DS_ANALYTICS_SERVICE_URL=http://127.0.0.1:8002
   ```
3. **`HttpAnalyticsProvider`** di `analytics.provider.ts` otomatis mengambil hasil hitungan JSON dari service Python kalian (dibungkus cache `TtlSingleflightCache` 10 detik) dan otomatis fallback ke query SQLite bawaan bila service Python offline.

### Opsi B — Tim DS Langsung Memakai SQL / TypeScript
1. Edit atau buat subclass baru dari **`BaseAnalyticsProvider`** pada `analytics.provider.ts`.
2. Seluruh skema tabel SQLite dapat dilihat pada `apps/api/src/db/database.ts`.

---

## Kenapa Adapter Ini Memakai TypeScript?

Supaya kontrak output JSON (`packageMargins`, `loyalCustomers`, `ingredientPriceWatch`) selalu terjaga konsisten oleh `npm run typecheck` ketika halaman `AnalyticsPage.tsx` di Frontend membacanya.
