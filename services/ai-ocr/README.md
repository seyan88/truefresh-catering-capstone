# Kamar Layanan AI / OCR Eksternal (`services/ai-ocr`)

**Penanggung Jawab:** **Widzar & Ilyasa (AI Engineering)**

Kamar ini disediakan khusus bagi tim AI Engineering apabila kalian mengerjakan model OCR / NLP menggunakan **Python** (misal FastAPI + PaddleOCR / EasyOCR / TrOCR / Gemini Vision) atau bahasa lain di luar Node.js. Dengan menaruh kode di folder ini, environment Python (`venv`, `requirements.txt`, bobot model, skrip eksperimen) terisolasi bersih dan tidak menimbulkan konflik dengan workspace JavaScript/TypeScript.

> **Catatan:** Inti aplikasi web (`apps/web` & `apps/api`) memakai TypeScript agar kontrak JSON klien–server aman di CI, tetapi kalian **100% bebas memakai Python** di kamar `services/ai-ocr/` ini. Jika justru memakai Node.js/TypeScript, langsung saja isi kelas di `apps/api/src/integrations/ai-ocr/ocr.provider.ts`.

---

## Kontrak Endpoint yang Diharapkan Backend Express (`HttpOcrProvider`)

Ketika `.env` diisi `AI_OCR_SERVICE_URL=http://127.0.0.1:8001`, backend Express v5 otomatis memanggil endpoint berikut:

### `POST /extract-receipt`

**Request Body (JSON dari Express):**
```json
{
  "receiptType": "handwriting",
  "originalFilename": "nota-pasar.jpg",
  "publicPath": "/uploads/receipts/rcpt-123.webp",
  "imageBase64": "<base64-encoded-original-image-atau-null>"
}
```

**Response Body yang Wajib Dikembalikan (`200 OK` JSON):**
```json
{
  "receiptType": "handwriting",
  "merchantName": "Pasar Badung - Lapak Ibu Komang",
  "receiptDate": "2026-11-29",
  "items": [
    {
      "ingredientName": "Ayam Fillet",
      "qty": 4,
      "unit": "kg",
      "unitPriceIdr": 44000,
      "confidence": 0.93
    }
  ]
}
```

Pastikan `items` selalu berupa array object dengan 5 key (`ingredientName`, `qty`, `unit`, `unitPriceIdr`, `confidence` 0..1). Jika server Python kalian belum dinyalakan saat pengembangan, Express otomatis fallback aman ke `SimulatedOcrProvider` sehingga UI tidak pernah rusak.
