# Kamar Layanan Data Science Eksternal (`services/data-science`)

**Penanggung Jawab:** **Axel & Jihan (Data Science)**

Kamar ini disediakan khusus bagi tim Data Science apabila pemodelan margin paket menu, segmentasi pelanggan loyal, maupun *demand forecasting* bahan baku dikerjakan dengan **Python** (FastAPI + Pandas + scikit-learn / Jupyter notebook).

> **Catatan:** Inti web & API memakai TypeScript demi keamanan skema DTO, namun di kamar `services/data-science/` ini kalian **bebas 100% memakai Python**. Jika lebih memilih query SQL langsung di Node.js/TypeScript, kalian cukup mengedit `apps/api/src/integrations/data-science/analytics.provider.ts`.

---

## Kontrak Endpoint yang Diharapkan Backend Express (`HttpAnalyticsProvider`)

Saat `.env` diisi `DS_ANALYTICS_SERVICE_URL=http://127.0.0.1:8002`, backend Express v5 akan mengambil data dari:

### `GET /analytics/overview?from=YYYY-MM-DD&to=YYYY-MM-DD`

**Response Body (`200 OK` JSON):**
```json
{
  "range": { "from": "2026-01-01", "to": "2099-12-31" },
  "packageMargins": [
    {
      "packageName": "Paket Keluarga",
      "boxesSold": 120,
      "revenueIdr": 6600000,
      "estMarginPct": 38.4
    }
  ],
  "loyalCustomers": [
    {
      "customerName": "Ibu Sari Dewi",
      "activeDays": 18,
      "totalBoxes": 95
    }
  ],
  "ingredientPriceWatch": [
    {
      "displayName": "Ayam Fillet",
      "unit": "kg",
      "lastUnitPriceIdr": 44000
    }
  ]
}
```

Jika server Python kalian sedang mati saat rekan lain testing UI, backend Express otomatis fallback ke `SqliteAnalyticsProvider` bawaan.
