# Kamar Adapter AI/OCR (`apps/api/src/integrations/ai-ocr/`)

**Penanggung Jawab:** **Widzar & Ilyasa (AI Engineering)**

Folder ini adalah jembatan resmi agar fitur **Scan Nota Belanja (`POST /api/v1/finance/ocr-simulate`)** dan **Parser Order Chat WA (`POST /api/v1/orders/parse-wa`)** bisa dikerjakan tanpa menyentuh database SQLite maupun kode Frontend React.

---

## Dua Cara Implementasi (Bebas Pilih Python atau TypeScript)

### Opsi A — Tim AI Memakai Python (FastAPI / PaddleOCR / EasyOCR / VLM)
1. Tulis seluruh kode Python kalian di kamar terpisah **`services/ai-ocr/`** (lihat kontrak lengkap di `services/ai-ocr/README.md`) supaya workspace Node.js tetap bersih.
2. Jalankan server Python kalian di port misalnya `http://127.0.0.1:8001`.
3. Isi variabel `.env` di root proyek:
   ```env
   AI_OCR_SERVICE_URL=http://127.0.0.1:8001
   ```
4. Backend Express akan otomatis memakai **`HttpOcrProvider`** (di `ocr.provider.ts`) untuk meneruskan gambar struk ke endpoint Python kalian, dan otomatis *fallback* aman jika server Python sedang dimatikan.

### Opsi B — Tim AI Langsung Memakai Node.js / TypeScript
1. Buat kelas baru yang mewarisi **`BaseOcrProvider`** di file ini (misal `CustomAiOcrProvider extends BaseOcrProvider`).
2. Daftarkan di fungsi factory `createOcrProvider(env)` di `ocr.provider.ts`.
3. Untuk logika parser teks order WhatsApp, lihat juga `apps/api/src/services/waParser.ts`.

---

## Kenapa Adapter Ini Memakai TypeScript?

Karena `apps/api` dikompilasi dengan TypeScript Strict, tipe `OcrExtractionInput` dan `OcrExtractionOutput` di `ocr.provider.ts` menjamin keluaran OCR selalu cocok 100% dengan tabel koreksi UI Frontend (`ingredientName`, `qty`, `unit`, `unitPriceIdr`, `confidence`) tanpa berisiko membuat halaman Keuangan crash saat parsing struk.
