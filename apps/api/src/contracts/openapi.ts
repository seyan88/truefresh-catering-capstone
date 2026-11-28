import { API_CONTRACT_SAMPLES } from '@truefresh/shared';

export function buildOpenApiSpec(publicOrigin: string): Record<string, unknown> {
  return {
    openapi: '3.1.0',
    info: {
      title: 'True Fresh Catering Bali API',
      version: '1.0.0',
      description:
        'Kontrak API resmi backend Express.js v5 untuk operasional harian True Fresh Catering Bali (Antrean WA, Stiker Thermal 70x50/100x75mm, Dapur Zero-Finance, Keuangan & OCR Struk, Analitik DS, dan Review Hub Tim).',
    },
    servers: [
      { url: publicOrigin, description: 'Production Server (Cloudflare Tunnel)' },
      { url: 'http://127.0.0.1:3090', description: 'Local Development Server' },
    ],
    tags: [
      { name: 'Health & Auth', description: 'Probe kesehatan server, OpenAPI docs, dan simulasi RBAC Owner/Dapur' },
      { name: 'Orders & WA Parser', description: 'Antrean pesanan, parser template WA, dan impor Excel (AE -> FS)' },
      { name: 'Thermal Studio', description: 'Ekstrak label thermal per tanggal/sesi dan simpan kalibrasi printer' },
      { name: 'Kitchen Prep (Zero-Finance)', description: 'Rekap porsi dapur dan alergi tanpa field nominal rupiah' },
      { name: 'Finance & OCR', description: 'Buku kas masuk/keluar, autocomplete bahan, dan OCR struk (AE -> FS)' },
      { name: 'Analytics DS', description: 'Agregat margin paket, pelanggan loyal, dan pantauan harga bahan (DS <-> FS)' },
      { name: 'Team Review Hub', description: 'Sistem review internal tim berbasis PIN dan kompresi WebP' },
    ],
    components: {
      securitySchemes: {
        RoleHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'x-tf-role',
          description: 'Header simulasi peran aktif (OWNER atau KITCHEN).',
        },
        RoleCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'tf_role',
          description: 'Signed HMAC HttpOnly cookie untuk peran aktif OWNER/KITCHEN.',
        },
        ReviewerPinCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'tf_reviewer',
          description: 'Signed HMAC HttpOnly cookie yang diterbitkan setelah verifikasi PIN tim.',
        },
      },
      schemas: {
        SuccessEnvelope: {
          type: 'object',
          properties: {
            success: { type: 'boolean', const: true },
            data: {},
          },
          required: ['success', 'data'],
        },
        ErrorEnvelope: {
          type: 'object',
          properties: {
            success: { type: 'boolean', const: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'ERR_VAL_001' },
                message: { type: 'string' },
                requestId: { type: 'string' },
                details: {},
              },
              required: ['code', 'message'],
            },
          },
          required: ['success', 'error'],
        },
        OrderDTO: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            customerId: { type: 'string' },
            customerName: { type: 'string' },
            phone: { type: 'string' },
            address: { type: 'string' },
            status: { type: 'string', enum: ['DRAFT_PENDING_REVIEW', 'CONFIRMED'] },
            deliveryDate: { type: 'string', example: '2026-11-29' },
            deliverySlot: { type: 'string', enum: ['PAGI', 'SIANG', 'SORE'] },
            ongkirIdr: { type: 'integer' },
            totalIdr: { type: 'integer' },
            items: { type: 'array', items: { type: 'object' } },
          },
        },
        KitchenPrepResponse: {
          type: 'object',
          description: 'Strictly zero financial fields.',
          properties: {
            date: { type: 'string' },
            slot: { type: 'string', enum: ['PAGI', 'SIANG', 'SORE'] },
            totalBoxes: { type: 'integer' },
            capacityLimit: { type: 'integer' },
            packageBreakdown: { type: 'array', items: { type: 'object' } },
            specialNotesQueue: { type: 'array', items: { type: 'object' } },
          },
        },
        ExpenseCreate: {
          type: 'object',
          required: ['receiptDate', 'merchantName', 'items'],
          properties: {
            receiptDate: { type: 'string', example: '2026-11-29' },
            merchantName: { type: 'string', example: 'Pasar Badung - Lapak Ibu Komang' },
            receiptType: { type: 'string', enum: ['printed', 'handwriting'] },
            items: { type: 'array', items: { type: 'object' } },
          },
        },
        OcrSimulateResponse: {
          type: 'object',
          example: API_CONTRACT_SAMPLES.ocrReceipt.responseSample.data,
        },
        AnalyticsOverview: {
          type: 'object',
          example: API_CONTRACT_SAMPLES.dsAnalytics.responseSample.data,
        },
        ReviewThread: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            pageSlug: { type: 'string' },
            reviewerName: { type: 'string' },
            category: { type: 'string' },
            comment: { type: 'string' },
            status: { type: 'string', enum: ['BARU', 'DIPROSES', 'SELESAI'] },
          },
        },
      },
    },
    paths: {
      '/healthz': {
        get: {
          tags: ['Health & Auth'],
          summary: 'Liveness probe server Express',
          responses: { '200': { description: 'Server hidup dan merespons.' } },
        },
      },
      '/readyz': {
        get: {
          tags: ['Health & Auth'],
          summary: 'Readiness probe SQLite WAL',
          responses: { '200': { description: 'Database SQLite WAL siap.' }, '503': { description: 'Database belum siap.' } },
        },
      },
      '/api/v1/openapi.json': {
        get: {
          tags: ['Health & Auth'],
          summary: 'Dokumen kontrak OpenAPI 3.1.0 dalam format JSON',
          responses: { '200': { description: 'Spesifikasi OpenAPI JSON.' } },
        },
      },
      '/api/v1/docs': {
        get: {
          tags: ['Health & Auth'],
          summary: 'API Contract Explorer interaktif (HTML Zero-CDN)',
          responses: { '200': { description: 'Halaman dokumentasi API.' } },
        },
      },
      '/api/v1/auth/me': {
        get: {
          tags: ['Health & Auth'],
          summary: 'Cek peran aktif dan profil sesi',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Profil sesi aktif.' } },
        },
      },
      '/api/v1/auth/login-sim': {
        post: {
          tags: ['Health & Auth'],
          summary: 'Simulasi login Owner atau Tim Dapur',
          responses: { '200': { description: 'Cookie peran tf_role diterbitkan.' } },
        },
      },
      '/api/v1/auth/switch-role': {
        post: {
          tags: ['Health & Auth'],
          summary: 'Ganti peran aktif OWNER <-> KITCHEN',
          responses: { '200': { description: 'Cookie peran diperbarui.' } },
        },
      },
      '/api/v1/orders': {
        get: {
          tags: ['Orders & WA Parser'],
          summary: 'Daftar pesanan (RBAC: OWNER)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Daftar pesanan lengkap.' }, '403': { description: 'ERR_RBAC_001 jika KITCHEN.' } },
        },
        post: {
          tags: ['Orders & WA Parser'],
          summary: 'Buat pesanan baru manual/parse WA (RBAC: OWNER)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '201': { description: 'Pesanan tersimpan di SQLite.' } },
        },
      },
      '/api/v1/orders/pull-wa-dummy': {
        post: {
          tags: ['Orders & WA Parser'],
          summary: 'Tarik batch chat WA simulasi per tanggal WITA',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Daftar chat dummy tanggal terpilih.' } },
        },
      },
      '/api/v1/orders/parse-wa': {
        post: {
          tags: ['Orders & WA Parser'],
          summary: 'Ekstrak chat WhatsApp menjadi payload order terstruktur',
          description: `Owner kontrak: ${API_CONTRACT_SAMPLES.waParser.ownerPath}`,
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': { example: API_CONTRACT_SAMPLES.waParser.requestSample },
            },
          },
          responses: {
            '200': {
              description: 'Hasil ekstraksi WA siap simpan.',
              content: { 'application/json': { example: API_CONTRACT_SAMPLES.waParser.responseSample } },
            },
          },
        },
      },
      '/api/v1/orders/import-excel-preview': {
        post: {
          tags: ['Orders & WA Parser'],
          summary: 'Pratinjau workbook pesanan.xlsx beserta cell comments',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Baris Excel terurai.' } },
        },
      },
      '/api/v1/orders/{id}': {
        patch: {
          tags: ['Orders & WA Parser'],
          summary: 'Ubah rincian pelanggan, paket, ongkir, atau catatan pesanan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Pesanan diperbarui.' }, '404': { description: 'Pesanan tidak ditemukan.' } },
        },
        delete: {
          tags: ['Orders & WA Parser'],
          summary: 'Hapus pesanan dari database',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Pesanan terhapus.' } },
        },
      },
      '/api/v1/orders/{id}/schedule-day': {
        patch: {
          tags: ['Orders & WA Parser'],
          summary: 'Atur porsi harian atau status OFF pada matriks langganan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Jadwal harian tersimpan.' } },
        },
      },
      '/api/v1/orders/{id}/approve': {
        post: {
          tags: ['Orders & WA Parser'],
          summary: 'Setujui pesanan menjadi CONFIRMED dan catat pemasukan kas otomatis',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Status menjadi CONFIRMED dan kas tersinkron.' } },
        },
      },
      '/api/v1/thermal/labels': {
        get: {
          tags: ['Thermal Studio'],
          summary: 'Ambil label stiker thermal pesanan CONFIRMED beserta kalibrasi',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Daftar label dan profil printer.' } },
        },
      },
      '/api/v1/thermal/calibration': {
        put: {
          tags: ['Thermal Studio'],
          summary: 'Simpan kalibrasi offset X/Y dan ukuran kertas 70x50 atau 100x75 mm',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Kalibrasi printer tersimpan.' } },
        },
      },
      '/api/v1/kitchen/prep': {
        get: {
          tags: ['Kitchen Prep (Zero-Finance)'],
          summary: 'Rekap jumlah box dan catatan alergi per sesi masak (OWNER & KITCHEN)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Data produksi dapur tanpa field keuangan.' } },
        },
      },
      '/api/v1/finance/summary': {
        get: {
          tags: ['Finance & OCR'],
          summary: 'Ringkasan kas masuk, belanja bahan, margin, dan autocomplete bahan (RBAC: OWNER)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Ringkasan kas terpadu.' }, '403': { description: 'ERR_RBAC_001 jika KITCHEN.' } },
        },
      },
      '/api/v1/ingredients/autocomplete': {
        get: {
          tags: ['Finance & OCR'],
          summary: 'Pencarian cepat riwayat nama bahan baku dan harga terakhir',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Daftar bahan cocok.' } },
        },
      },
      '/api/v1/finance/ocr-simulate': {
        post: {
          tags: ['Finance & OCR'],
          summary: 'Simulasi ekstraksi OCR struk tercetak/tulisan tangan + kompresi WebP <=400KB',
          description: `Owner kontrak: ${API_CONTRACT_SAMPLES.ocrReceipt.ownerPath}`,
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Item hasil ekstraksi OCR.' } },
        },
      },
      '/api/v1/finance/expenses': {
        post: {
          tags: ['Finance & OCR'],
          summary: 'Simpan nota belanja bahan ke buku kas dan perbarui master bahan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '201': { description: 'Pengeluaran tersimpan.' } },
        },
      },
      '/api/v1/analytics/overview': {
        get: {
          tags: ['Analytics DS'],
          summary: 'Metrik kontribusi paket, pelanggan loyal, dan harga bahan (Cache + Singleflight)',
          description: `Owner kontrak: ${API_CONTRACT_SAMPLES.dsAnalytics.ownerPath}`,
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: { '200': { description: 'Snapshot analitik rentang tanggal.' } },
        },
      },
      '/api/v1/review-auth/session': {
        get: {
          tags: ['Team Review Hub'],
          summary: 'Cek status sesi reviewer tim berdasarkan cookie tf_reviewer',
          responses: { '200': { description: 'Status verifikasi PIN tim.' } },
        },
      },
      '/api/v1/review-auth/verify-pin': {
        post: {
          tags: ['Team Review Hub'],
          summary: 'Verifikasi PIN reviewer tim (rate limit 5 percobaan salah / 1 menit)',
          responses: { '200': { description: 'Sesi reviewer terbuka.' }, '429': { description: 'ERR_PIN_002 lockout.' } },
        },
      },
      '/api/v1/reviews': {
        get: {
          tags: ['Team Review Hub'],
          summary: 'Daftar tiket revisi UI/UX tim beserta lampiran WebP',
          responses: { '200': { description: 'Daftar thread review.' } },
        },
        post: {
          tags: ['Team Review Hub'],
          summary: 'Buat tiket revisi baru + unggah maks 2 screenshot WebP <=150KB',
          security: [{ ReviewerPinCookie: [] }],
          responses: { '201': { description: 'Tiket revisi tercatat.' }, '401': { description: 'ERR_PIN_001 belum verifikasi PIN.' } },
        },
      },
      '/api/v1/reviews/summary': {
        get: {
          tags: ['Team Review Hub'],
          summary: 'Ringkasan jumlah tiket per status dan per halaman',
          responses: { '200': { description: 'Agregat tiket review.' } },
        },
      },
      '/api/v1/reviews/{id}/status': {
        patch: {
          tags: ['Team Review Hub'],
          summary: 'Perbarui status tiket revisi (BARU -> DIPROSES -> SELESAI)',
          security: [{ ReviewerPinCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Status tiket diperbarui.' } },
        },
      },
      '/uploads/{bucket}/{filename}': {
        get: {
          tags: ['Team Review Hub'],
          summary: 'Akses aman lampiran gambar WebP tersanitasi',
          parameters: [
            { name: 'bucket', in: 'path', required: true, schema: { type: 'string', enum: ['reviews', 'receipts'] } },
            { name: 'filename', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Berkas WebP.' }, '404': { description: 'Tidak ditemukan.' } },
        },
      },
    },
  };
}

export function renderApiDocsHtml(): string {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>True Fresh Catering — Express v5 API Contract Docs</title>
  <style>
    :root { --bg:#f7f4ec; --card:#fffdf8; --ink:#192822; --muted:#52665e; --line:#ded8c8; --green:#195944; --amber:#b86b15; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; }
    header { background:#161c26; color:#f4f1ea; padding:24px 20px; border-bottom:3px solid #f59e0b; }
    .wrap { max-width:1040px; margin:0 auto; padding:20px; }
    h1 { margin:0 0 6px; font-size:24px; }
    .sub { margin:0; font-size:13px; color:#cbd5e1; }
    .toolbar { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0; }
    .pill { border:1px solid var(--line); background:var(--card); color:var(--ink); padding:6px 12px; border-radius:999px; font-size:12px; font-weight:700; cursor:pointer; }
    .pill.active { background:var(--green); color:#fff; border-color:var(--green); }
    .ep { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:14px 16px; margin-bottom:12px; }
    .ep-head { display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
    .method { font-family:monospace; font-size:11px; font-weight:800; padding:3px 8px; border-radius:6px; color:#fff; }
    .GET { background:#0f766e; } .POST { background:#1d4ed8; } .PATCH { background:#b45309; } .PUT { background:#7c3aed; } .DELETE { background:#b91c1c; }
    .path { font-family:monospace; font-size:13px; font-weight:700; }
    .tag { margin-left:auto; font-size:11px; color:var(--muted); background:#eee9dc; padding:2px 8px; border-radius:999px; }
    .desc { margin:6px 0 0; font-size:13px; color:var(--muted); }
    pre { background:#161c26; color:#e2e8f0; padding:10px 12px; border-radius:10px; font-size:11px; overflow:auto; margin:10px 0 0; }
    a.raw { color:#fbbf24; font-weight:700; text-decoration:none; margin-left:12px; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1>True Fresh Catering Bali — Express v5 API Contract</h1>
      <p class="sub">OpenAPI 3.1.0 Explorer (Zero-CDN) <a class="raw" href="/api/v1/openapi.json" target="_blank">Unduh /api/v1/openapi.json</a></p>
    </div>
  </header>
  <main class="wrap">
    <div id="filters" class="toolbar"></div>
    <div id="list">Memuat kontrak OpenAPI...</div>
  </main>
  <script>
    (async function () {
      const res = await fetch('/api/v1/openapi.json');
      const spec = await res.json();
      const filtersEl = document.getElementById('filters');
      const listEl = document.getElementById('list');
      const entries = [];
      for (const [path, ops] of Object.entries(spec.paths || {})) {
        for (const [method, op] of Object.entries(ops)) {
          entries.push({ path, method: method.toUpperCase(), op });
        }
      }
      const tags = ['SEMUA', ...Array.from(new Set(entries.map((e) => (e.op.tags && e.op.tags[0]) || 'Umum')))];
      let activeTag = 'SEMUA';
      function render() {
        filtersEl.innerHTML = '';
        tags.forEach((t) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pill' + (activeTag === t ? ' active' : '');
          btn.textContent = t;
          btn.onclick = () => { activeTag = t; render(); };
          filtersEl.appendChild(btn);
        });
        const visible = activeTag === 'SEMUA' ? entries : entries.filter((e) => (e.op.tags && e.op.tags[0]) === activeTag);
        listEl.innerHTML = visible.map((e) => {
          const tag = (e.op.tags && e.op.tags[0]) || 'Umum';
          const curlCmd = 'curl -s -X ' + e.method + ' -H "x-tf-role: OWNER" "' + window.location.origin + e.path + '"';
          return '<section class="ep">'
            + '<div class="ep-head"><span class="method ' + e.method + '">' + e.method + '</span><span class="path">' + e.path + '</span><span class="tag">' + tag + '</span></div>'
            + '<p class="desc">' + (e.op.summary || '') + (e.op.description ? ' (' + e.op.description + ')' : '') + '</p>'
            + '<pre>' + curlCmd + '</pre>'
            + '</section>';
        }).join('');
      }
      render();
    })();
  </script>
</body>
</html>`;
}
