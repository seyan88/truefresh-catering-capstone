# Kamar Layanan Data Science Eksternal (`services/data-science`)

**Penanggung Jawab:** **Axel & Jihan (Data Science)**

Kamar ini disediakan khusus bagi tim Data Science apabila pemodelan margin paket menu, segmentasi pelanggan loyal, maupun *demand forecasting* bahan baku dikerjakan dengan **Python** (FastAPI + Pandas + scikit-learn / Jupyter notebook).

> **Catatan:** Inti web & API memakai TypeScript demi keamanan skema DTO, namun di kamar `services/data-science/` ini kalian **bebas 100% memakai Python**. Jika lebih memilih query SQL langsung di Node.js/TypeScript, kalian cukup mengedit `apps/api/src/integrations/data-science/analytics.provider.ts`.

---

## Kontrak Endpoint yang Diharapkan Backend Express (`HttpAnalyticsProvider`)

Saat `.env` diisi `DS_ANALYTICS_SERVICE_URL=http://127.0.0.1:8002`, backend Express v5 akan mengambil data dari:

### `GET /analytics/overview?from=YYYY-MM-DD&to=YYYY-MM-DD&periodDays=7|30`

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
        { "day": "Senin", "totalPortions": 80, "avgPortions": 20.0 }
      ],
      "weeklySeries": []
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
        "customerPayments": { "totalIdr": 1713000, "slices": [] },
        "marketExpenses": { "totalIdr": 794000, "slices": [] }
      },
      "window30": {
        "days": 30,
        "fromDate": "2026-10-30",
        "toDate": "2026-11-28",
        "customerPayments": { "totalIdr": 7734000, "slices": [] },
        "marketExpenses": { "totalIdr": 2329000, "slices": [] }
      }
    }
  }
}
```

Jika server Python kalian sedang mati (atau belum menyertakan objek `dsCharts`), backend Express otomatis fallback/melengkapi dari `SqliteAnalyticsProvider` bawaan.
