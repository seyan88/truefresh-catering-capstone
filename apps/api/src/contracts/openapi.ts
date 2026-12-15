import { API_CONTRACT_SAMPLES } from '@truefresh/shared';

const ORDER_SAMPLE = {
  id: 'ord-karina',
  customerId: 'cust-karina',
  customerName: 'Karina Sunset Garden',
  phone: '081236110002',
  address: 'Perumahan Sunset Garden Blok B No. 3, Pemogan',
  mapLink: 'https://maps.google.com/?q=-8.7012,115.1955',
  permanentDietaryNote: 'tanpa sambal terasi',
  status: 'CONFIRMED',
  deliveryDate: '2026-11-29',
  deliverySlot: 'PAGI',
  ongkirIdr: 15000,
  totalIdr: 199000,
  specialNotes: 'Antar ke pos satpam blok B',
  periodNote: 'Langganan 5 hari kerja',
  rawWaText:
    'Nama penerima : Karina Sunset Garden\nAlamat : Perumahan Sunset Garden Blok B No. 3\nOrderan : Paket Keluarga 4 box, ongkir 15000',
  createdAt: '2026-11-29 01:00:00',
  items: [
    {
      id: 'item-karina-1',
      packageId: 'pkg-3',
      packageName: 'Paket Keluarga',
      quantity: 4,
      unitPriceIdr: 46000,
      scheduleDays: [
        {
          id: 'day-karina-1',
          serviceDate: '2026-11-29',
          quantity: 4,
          isOff: false,
          daySpecialNote: 'Tanpa terasi',
        },
      ],
    },
  ],
};

const ERR_VAL_SAMPLE = {
  success: false,
  error: {
    code: 'ERR_VAL_001',
    message: 'Data permintaan tidak valid.',
    requestId: 'a1b2c3d4-0001-4000-8000-000000000001',
    details: [{ path: ['items'], message: 'Array must contain at least 1 element(s)' }],
  },
};

const ERR_RBAC_SAMPLE = {
  success: false,
  error: {
    code: 'ERR_RBAC_001',
    message: 'Akses ditolak: peran KITCHEN dilarang membaca atau mengubah data finansial/admin.',
    requestId: 'a1b2c3d4-0002-4000-8000-000000000002',
  },
};

const ERR_PIN_SAMPLE = {
  success: false,
  error: {
    code: 'ERR_PIN_001',
    message: 'Verifikasi nama tim & PIN terlebih dahulu sebelum memperbarui atau mengirim revisi.',
    requestId: 'a1b2c3d4-0003-4000-8000-000000000003',
  },
};

const ERR_NOT_FOUND_SAMPLE = {
  success: false,
  error: {
    code: 'ERR_VAL_001',
    message: 'Data yang diminta tidak ditemukan.',
    requestId: 'a1b2c3d4-0004-4000-8000-000000000004',
  },
};

const ERR_DUPLICATE_SAMPLE = {
  success: false,
  error: {
    code: 'ERR_DUPLICATE_001',
    message: 'Pesanan identik baru saja dibuat dalam 30 detik terakhir. Permintaan ganda dicegah.',
    requestId: 'a1b2c3d4-0006-4000-8000-000000000006',
  },
};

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
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT Access Token (HS256, RFC 7519) dari POST /api/v1/authentications.',
        },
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
          example: ORDER_SAMPLE,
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
          'x-rbac': 'PUBLIC',
          summary: 'Liveness probe server Express v5',
          responses: {
            '200': {
              description: 'Server hidup dan merespons.',
              content: {
                'application/json': {
                  example: {
                    status: 'ok',
                    service: 'truefresh-capstone-api',
                    engine: 'express@5',
                    time: '2026-11-29T06:40:00.000Z',
                  },
                },
              },
            },
          },
        },
      },
      '/readyz': {
        get: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Readiness probe koneksi SQLite WAL',
          responses: {
            '200': {
              description: 'Database SQLite WAL siap melayani request.',
              content: { 'application/json': { example: { status: 'ready', sqliteWal: true } } },
            },
            '503': {
              description: 'Database tidak siap.',
              content: { 'application/json': { example: { status: 'not_ready' } } },
            },
          },
        },
      },
      '/api/v1/openapi.json': {
        get: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Dokumen kontrak OpenAPI 3.1.0 dalam format JSON',
          responses: {
            '200': {
              description: 'Spesifikasi lengkap OpenAPI 3.1.0.',
              content: {
                'application/json': {
                  example: {
                    openapi: '3.1.0',
                    info: { title: 'True Fresh Catering Bali API', version: '1.0.0' },
                    paths: { '/api/v1/orders': '...', '/api/v1/kitchen/prep': '...' },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/docs': {
        get: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'API Contract Explorer interaktif (HTML Zero-CDN)',
          responses: {
            '200': {
              description: 'Halaman HTML dokumentasi interaktif OpenAPI.',
              content: { 'text/html': { example: '<!doctype html><html>...</html>' } },
            },
          },
        },
      },
      '/api/v1/authentications': {
        post: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Login kredensial username & password untuk memperoleh JWT Access + Refresh Token',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { username: 'owner', password: '<password-akun>' },
              },
            },
          },
          responses: {
            '201': {
              description: 'Autentikasi sukses; accessToken & refreshToken diterbitkan.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                      refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                      user: {
                        id: 'usr-owner-simri',
                        username: 'owner',
                        fullname: 'Simri - Owner UMKM',
                        role: 'OWNER',
                        isActive: true,
                      },
                    },
                  },
                },
              },
            },
            '401': {
              description: 'Username/password salah atau akun sudah dinonaktifkan.',
              content: {
                'application/json': {
                  example: {
                    success: false,
                    error: { code: 'ERR_AUTH_001', message: 'Kredensial username atau password tidak valid.' },
                  },
                },
              },
            },
          },
        },
        put: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Perbarui JWT Access Token memakai Refresh Token valid yang tersimpan di tabel authentications',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Access token baru berhasil diterbitkan.',
              content: {
                'application/json': {
                  example: { success: true, data: { accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' } },
                },
              },
            },
          },
        },
        delete: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Logout & hapus Refresh Token dari tabel authentications',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Refresh token dihapus dan sesi dicabut.',
              content: {
                'application/json': {
                  example: { success: true, data: { loggedOut: true } },
                },
              },
            },
          },
        },
      },
      '/api/v1/auth/staff': {
        get: {
          tags: ['Health & Auth'],
          'x-rbac': 'OWNER',
          summary: 'Daftar seluruh akun staf (tanpa password hash)',
          security: [{ BearerAuth: [] }, { RoleHeader: [] }, { RoleCookie: [] }],
          responses: {
            '200': {
              description: 'Daftar staf terdaftar.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: [
                      { id: 'usr-owner-simri', username: 'owner', fullname: 'Simri - Owner UMKM', role: 'OWNER', isActive: true },
                      { id: 'usr-kitchen-tim', username: 'dapur', fullname: 'Tim Masak Dapur', role: 'KITCHEN', isActive: true },
                    ],
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ['Health & Auth'],
          'x-rbac': 'OWNER',
          summary: 'Buat akun staf baru (khusus OWNER; nonaktifkan self-register publik)',
          security: [{ BearerAuth: [] }, { RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { username: 'chef_wayan', fullname: 'Wayan Dapur Pagi', password: '<password-minimal-8-karakter>', role: 'KITCHEN' },
              },
            },
          },
          responses: {
            '201': {
              description: 'Akun staf berhasil dibuat.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: { id: 'usr-a1b2c3d4', username: 'chef_wayan', fullname: 'Wayan Dapur Pagi', role: 'KITCHEN', isActive: true },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/auth/staff/{id}/status': {
        patch: {
          tags: ['Health & Auth'],
          'x-rbac': 'OWNER',
          summary: 'Aktifkan/nonaktifkan akun staf & cabut paksa seluruh token aktifnya',
          security: [{ BearerAuth: [] }, { RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'usr-kitchen-tim' }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { isActive: false },
              },
            },
          },
          responses: {
            '200': {
              description: 'Status akun staf diperbarui & refresh token dicabut bila nonaktif.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: { id: 'usr-kitchen-tim', username: 'dapur', fullname: 'Tim Masak Dapur', role: 'KITCHEN', isActive: false },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/auth/staff/{id}': {
        delete: {
          tags: ['Health & Auth'],
          'x-rbac': 'OWNER',
          summary: 'Hapus permanen akun staf (melindungi akun OWNER terakhir)',
          security: [{ BearerAuth: [] }, { RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'usr-kitchen-tim' }],
          responses: {
            '200': {
              description: 'Akun staf terhapus permanen beserta tokennya.',
              content: {
                'application/json': {
                  example: { success: true, data: { deletedId: 'usr-kitchen-tim' } },
                },
              },
            },
          },
        },
      },
      '/api/v1/auth/me': {
        get: {
          tags: ['Health & Auth'],
          'x-rbac': 'OWNER | KITCHEN',
          summary: 'Cek peran aktif dan profil sesi saat ini',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: {
            '200': {
              description: 'Profil sesi aktif.',
              content: {
                'application/json': {
                  example: { success: true, data: { role: 'OWNER', name: 'Simri - Owner UMKM' } },
                },
              },
            },
          },
        },
      },
      '/api/v1/auth/login-sim': {
        post: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Simulasi login Owner atau Tim Dapur (menerbitkan HttpOnly cookie tf_role)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { role: 'OWNER', name: 'Simri - Owner UMKM' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Cookie peran tf_role diterbitkan.',
              content: {
                'application/json': {
                  example: { success: true, data: { role: 'OWNER', name: 'Simri - Owner UMKM' } },
                },
              },
            },
            '400': {
              description: 'Payload login tidak valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/auth/switch-role': {
        post: {
          tags: ['Health & Auth'],
          'x-rbac': 'PUBLIC',
          summary: 'Ganti peran aktif OWNER <-> KITCHEN secara instan',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { role: 'KITCHEN' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Cookie peran diperbarui.',
              content: {
                'application/json': {
                  example: { success: true, data: { role: 'KITCHEN' } },
                },
              },
            },
            '400': {
              description: 'Peran tidak valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders': {
        get: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Daftar pesanan lengkap dengan filter status & tanggal',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            {
              name: 'status',
              in: 'query',
              required: false,
              description: 'Filter status: DRAFT_PENDING_REVIEW atau CONFIRMED',
              schema: { type: 'string', enum: ['DRAFT_PENDING_REVIEW', 'CONFIRMED'] },
              example: 'CONFIRMED',
            },
            {
              name: 'date',
              in: 'query',
              required: false,
              description: 'Filter tanggal kirim YYYY-MM-DD',
              schema: { type: 'string' },
              example: '2026-11-29',
            },
          ],
          responses: {
            '200': {
              description: 'Daftar pesanan tersimpan di SQLite.',
              content: {
                'application/json': {
                  example: { success: true, data: [ORDER_SAMPLE] },
                },
              },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
          },
        },
        post: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Buat pesanan baru (Idempotency-Key + Anti Race Condition & Fingerprint Dedup)',
          description: 'Mendukung header opsional Idempotency-Key agar retry/double-click aman tanpa membuat pesanan ganda.',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: false,
              description: 'Kunci unik opsional per aksi submit agar klik ganda mengembalikan order yang sama (HTTP 200 X-Idempotent-Replay).',
              schema: { type: 'string' },
              example: 'ord-req-20261129-001',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  customerName: 'Putu Mahendra',
                  phone: '081234567899',
                  address: 'Jl. Puputan Renon No. 12, Denpasar (samping bank)',
                  mapLink: '',
                  permanentDietaryNote: 'tanpa kacang',
                  deliveryDate: '2026-11-29',
                  deliverySlot: 'SIANG',
                  ongkirIdr: 18000,
                  specialNotes: 'Sambal dipisah',
                  status: 'DRAFT_PENDING_REVIEW',
                  items: [
                    { packageName: 'Paket Keluarga', quantity: 2 },
                    { packageName: 'Nasi kotak', quantity: 3 },
                  ],
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Pesanan berhasil disimpan.',
              content: { 'application/json': { example: { success: true, data: ORDER_SAMPLE } } },
            },
            '200': {
              description: 'Replay idempoten (header X-Idempotent-Replay: true) — pesanan tidak diduplikasi.',
              content: { 'application/json': { example: { success: true, data: ORDER_SAMPLE } } },
            },
            '400': {
              description: 'Validasi skema pesanan gagal.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
            '409': {
              description: 'Pesanan identik dalam jendela 30 detik ditolak oleh anti-duplikat fingerprint lock.',
              content: { 'application/json': { example: ERR_DUPLICATE_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/pull-wa-dummy': {
        post: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Tarik batch chat WA simulasi sementara untuk tanggal WITA tertentu',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { targetDate: '2026-11-29' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Daftar chat dummy siap review (ephemeral, belum masuk DB permanen).',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      targetDate: '2026-11-29',
                      pulledCount: 4,
                      orders: [ORDER_SAMPLE],
                    },
                  },
                },
              },
            },
            '400': {
              description: 'Format tanggal bukan YYYY-MM-DD.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/parse-wa': {
        post: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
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
              description: 'Hasil ekstraksi WA siap dimasukkan ke form tambah pesanan.',
              content: { 'application/json': { example: API_CONTRACT_SAMPLES.waParser.responseSample } },
            },
            '400': {
              description: 'Teks WA kosong atau di bawah 5 karakter.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/import-excel-preview': {
        post: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Pratinjau workbook pesanan.xlsx beserta cell comments (atau fallback sample bawaan)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: false,
            content: {
              'multipart/form-data': {
                example: {
                  file: '<Binary file pesanan.xlsx (opsional; kosongkan untuk memakai sample bawaan server)>',
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Baris Excel dan komentar sel berhasil diekstrak.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      sheetName: 'Rekap Pesanan',
                      commentCount: 3,
                      rows: [
                        {
                          rowNumber: 2,
                          customerName: 'Karina Sunset Garden',
                          packageName: 'Paket Keluarga',
                          quantity: 4,
                          deliverySlot: 'PAGI',
                          cellComment: 'Sambal jangan pedas',
                        },
                      ],
                    },
                  },
                },
              },
            },
            '400': {
              description: 'File Excel rusak atau tidak valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/{id}': {
        patch: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Ubah rincian pelanggan, daftar paket, ongkir, atau catatan pesanan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'ord-karina' }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  deliverySlot: 'SIANG',
                  ongkirIdr: 20000,
                  specialNotes: 'Titip di resepsionis lobby',
                  items: [
                    { packageName: 'Paket Keluarga', quantity: 3 },
                    { packageName: 'Nasi kotak', quantity: 2 },
                  ],
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Pesanan berhasil diperbarui.',
              content: { 'application/json': { example: { success: true, data: ORDER_SAMPLE } } },
            },
            '404': {
              description: 'Pesanan tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
        },
        delete: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Hapus pesanan secara permanen dari SQLite',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'ord-karina' }],
          responses: {
            '200': {
              description: 'Pesanan berhasil dihapus.',
              content: { 'application/json': { example: { success: true, data: { deletedId: 'ord-karina' } } } },
            },
            '404': {
              description: 'Pesanan tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/{id}/schedule-day': {
        patch: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Atur porsi harian atau toggle OFF pada matriks langganan multi-hari',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'ord-karina' }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  orderItemId: 'item-karina-1',
                  serviceDate: '2026-11-30',
                  quantity: 3,
                  isOff: false,
                  daySpecialNote: 'Ganti sayur bening Sawi Ijo',
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Jadwal tanggal tersimpan.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      orderItemId: 'item-karina-1',
                      serviceDate: '2026-11-30',
                      quantity: 3,
                      isOff: false,
                      daySpecialNote: 'Ganti sayur bening Sawi Ijo',
                    },
                  },
                },
              },
            },
            '404': {
              description: 'Item pesanan tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/orders/{id}/approve': {
        post: {
          tags: ['Orders & WA Parser'],
          'x-rbac': 'OWNER',
          summary: 'Setujui pesanan ke CONFIRMED & catat kas atomik (Mutex + UNIQUE constraint anti ganda)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'ord-karina' }],
          requestBody: {
            required: false,
            content: { 'application/json': { example: {} } },
          },
          responses: {
            '200': {
              description: 'Pesanan menjadi CONFIRMED dan masuk buku kas.',
              content: { 'application/json': { example: { success: true, data: ORDER_SAMPLE } } },
            },
            '404': {
              description: 'Pesanan tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/thermal/labels': {
        get: {
          tags: ['Thermal Studio'],
          'x-rbac': 'OWNER',
          summary: 'Ambil daftar label stiker thermal pesanan CONFIRMED & profil kalibrasi printer',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            { name: 'date', in: 'query', required: false, schema: { type: 'string' }, example: '2026-11-29' },
            {
              name: 'slot',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['PAGI', 'SIANG', 'SORE'] },
              example: 'PAGI',
            },
          ],
          responses: {
            '200': {
              description: 'Profil kalibrasi & stiker aktif tanggal/sesi terpilih.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      date: '2026-11-29',
                      calibration: {
                        printerName: 'Thermal Sticker Bali 70x50mm',
                        printerWidthMm: 70,
                        printerHeightMm: 50,
                        offsetXMm: 0,
                        offsetYMm: 0,
                      },
                      labels: [
                        {
                          orderId: 'ord-karina',
                          customerName: 'Karina Sunset Garden',
                          phone: '081236110002',
                          address: 'Perumahan Sunset Garden Blok B No. 3, Pemogan',
                          deliverySlot: 'PAGI',
                          packageName: 'Paket Keluarga',
                          quantity: 4,
                          serviceDate: '2026-11-29',
                          permanentDietaryNote: 'tanpa sambal terasi',
                          daySpecialNote: 'Antar ke pos satpam',
                          generalNote: '',
                        },
                      ],
                    },
                  },
                },
              },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/thermal/calibration': {
        put: {
          tags: ['Thermal Studio'],
          'x-rbac': 'OWNER',
          summary: 'Simpan kalibrasi offset X/Y (-15..+15 mm) dan ukuran kertas 70x50 atau 100x75 mm',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  offsetXMm: 1.5,
                  offsetYMm: -0.5,
                  printerWidthMm: 70,
                  printerHeightMm: 50,
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Kalibrasi printer tersimpan.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: { offsetXMm: 1.5, offsetYMm: -0.5, printerWidthMm: 70, printerHeightMm: 50 },
                  },
                },
              },
            },
            '400': {
              description: 'Offset di luar batas -15..+15 mm atau ukuran kertas tidak valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/kitchen/prep': {
        get: {
          tags: ['Kitchen Prep (Zero-Finance)'],
          'x-rbac': 'OWNER | KITCHEN',
          summary: 'Rekap jumlah box dan catatan alergi per sesi masak (Strictly Zero Rupiah)',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            { name: 'date', in: 'query', required: false, schema: { type: 'string' }, example: '2026-11-29' },
            {
              name: 'slot',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['PAGI', 'SIANG', 'SORE'] },
              example: 'PAGI',
            },
          ],
          responses: {
            '200': {
              description: 'Data produksi dapur tervalidasi tanpa satu pun field finansial.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      date: '2026-11-29',
                      slot: 'PAGI',
                      totalBoxes: 14,
                      capacityLimit: 40,
                      packageBreakdown: [
                        { packageName: 'Nasi kotak', totalBoxes: 5 },
                        { packageName: 'Paket Super Hemat', totalBoxes: 3 },
                        { packageName: 'Paket Keluarga', totalBoxes: 6 },
                      ],
                      specialNotesQueue: [
                        {
                          orderId: 'ord-genia',
                          customerName: 'Genia',
                          packageName: 'Paket Super Hemat',
                          quantity: 3,
                          permanentDietaryNote: 'no seafood',
                          daySpecialNote: 'Tanpa sayuran keras',
                          generalNote: '',
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/finance/summary': {
        get: {
          tags: ['Finance & OCR'],
          'x-rbac': 'OWNER',
          summary: 'Ringkasan kas masuk, pengeluaran belanja, margin bersih, dan daftar master bahan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          responses: {
            '200': {
              description: 'Ringkasan arus kas & riwayat harga bahan.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      totalIncomeIdr: 1591000,
                      totalExpenseIdr: 856000,
                      netMarginIdr: 735000,
                      entries: [
                        {
                          id: 'fin-1',
                          entryType: 'EXPENSE',
                          orderId: null,
                          receiptType: 'handwriting',
                          receiptImagePath: '/uploads/receipts/demo-1.webp',
                          title: 'Pasar Badung - Lapak Ibu Komang',
                          amountIdr: 197000,
                          entryDate: '2026-11-29',
                        },
                      ],
                      ingredients: [
                        {
                          id: 'ing-1',
                          displayName: 'Ayam Fillet',
                          defaultUnit: 'kg',
                          lastUnitPriceIdr: 44000,
                        },
                      ],
                    },
                  },
                },
              },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/ingredients/autocomplete': {
        get: {
          tags: ['Finance & OCR'],
          'x-rbac': 'OWNER',
          summary: 'Pencarian cepat autocomplete nama bahan baku & harga beli terakhir',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            { name: 'q', in: 'query', required: false, schema: { type: 'string' }, example: 'ayam' },
          ],
          responses: {
            '200': {
              description: 'Maksimal 12 bahan yang cocok.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: [
                      {
                        id: 'ing-1',
                        displayName: 'Ayam Fillet',
                        defaultUnit: 'kg',
                        lastUnitPriceIdr: 44000,
                      },
                    ],
                  },
                },
              },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/finance/ocr-simulate': {
        post: {
          tags: ['Finance & OCR'],
          'x-rbac': 'OWNER',
          summary: 'Simulasi ekstraksi OCR nota pasar (JSON atau multipart foto WebP <=400KB @1600px)',
          description: `Owner kontrak: ${API_CONTRACT_SAMPLES.ocrReceipt.ownerPath}`,
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { receiptTypeHint: 'handwriting' },
              },
              'multipart/form-data': {
                example: {
                  receiptTypeHint: 'handwriting',
                  receiptImage: '<Foto struk PNG/JPG/WebP, dikompresi ke WebP <= 400KB>',
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Daftar item bahan terdeteksi beserta confidence score OCR.',
              content: { 'application/json': { example: API_CONTRACT_SAMPLES.ocrReceipt.responseSample } },
            },
            '400': {
              description: 'Berkas foto bukan PNG/JPEG/WebP valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/finance/expenses': {
        post: {
          tags: ['Finance & OCR'],
          'x-rbac': 'OWNER',
          summary: 'Simpan nota belanja bahan ke buku kas & perbarui autocomplete bahan',
          security: [{ RoleHeader: [] }, { RoleCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  receiptDate: '2026-11-29',
                  merchantName: 'Pasar Badung - Lapak Ibu Komang',
                  receiptType: 'handwriting',
                  receiptImagePath: '',
                  items: [
                    { ingredientName: 'Ayam Fillet', qty: 4, unit: 'kg', unitPriceIdr: 44000 },
                    { ingredientName: 'Sawi Ijo', qty: 3, unit: 'ikat', unitPriceIdr: 7000 },
                  ],
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Pengeluaran tercatat & cache analitik diperbarui.',
              content: {
                'application/json': {
                  example: { success: true, data: { id: 'fin-a1b2c3d4', totalIdr: 197000 } },
                },
              },
            },
            '400': {
              description: 'Isian nota belanja tidak valid.',
              content: { 'application/json': { example: ERR_VAL_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/analytics/overview': {
        get: {
          tags: ['Analytics DS'],
          'x-rbac': 'OWNER',
          summary: 'Metrik margin paket, pelanggan loyal, pantauan harga bahan, & 4 grafik rumus DS (Cache + Singleflight)',
          description: `Owner kontrak: ${API_CONTRACT_SAMPLES.dsAnalytics.ownerPath}`,
          security: [{ BearerAuth: [] }, { RoleHeader: [] }, { RoleCookie: [] }],
          parameters: [
            { name: 'from', in: 'query', required: false, schema: { type: 'string' }, example: '2026-11-01' },
            { name: 'to', in: 'query', required: false, schema: { type: 'string' }, example: '2026-11-30' },
            {
              name: 'periodDays',
              in: 'query',
              required: false,
              schema: { type: 'integer', enum: [7, 30] },
              example: 30,
              description: 'Jendela utama pie chart kontribusi pembayaran/pengeluaran: 7 hari atau 30 hari.',
            },
          ],
          responses: {
            '200': {
              description: 'Snapshot analitik rentang tanggal terpilih.',
              content: { 'application/json': { example: API_CONTRACT_SAMPLES.dsAnalytics.responseSample } },
            },
            '403': {
              description: 'ERR_RBAC_001 jika diakses oleh KITCHEN.',
              content: { 'application/json': { example: ERR_RBAC_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/review-auth/session': {
        get: {
          tags: ['Team Review Hub'],
          'x-rbac': 'PUBLIC',
          summary: 'Cek status verifikasi PIN reviewer tim dari cookie tf_reviewer',
          responses: {
            '200': {
              description: 'Status unlock sesi tim.',
              content: {
                'application/json': {
                  example: { success: true, data: { unlocked: true, reviewerName: 'Vani' } },
                },
              },
            },
          },
        },
      },
      '/api/v1/review-auth/verify-pin': {
        post: {
          tags: ['Team Review Hub'],
          'x-rbac': 'PUBLIC',
          summary: 'Verifikasi PIN tim untuk membuka sesi review (lockout 5x salah / menit)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { reviewerName: 'Vani', pin: '202606' },
              },
            },
          },
          responses: {
            '200': {
              description: 'PIN valid dan cookie tf_reviewer diterbitkan.',
              content: {
                'application/json': {
                  example: { success: true, data: { unlocked: true, reviewerName: 'Vani' } },
                },
              },
            },
            '401': {
              description: 'PIN salah.',
              content: { 'application/json': { example: ERR_PIN_SAMPLE } },
            },
            '429': {
              description: 'Terlalu banyak percobaan PIN salah dalam 1 menit.',
              content: {
                'application/json': {
                  example: {
                    success: false,
                    error: {
                      code: 'ERR_PIN_002',
                      message: 'Terlalu banyak percobaan PIN salah. Tunggu 1 menit.',
                      requestId: 'a1b2c3d4-0005-4000-8000-000000000005',
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/reviews': {
        get: {
          tags: ['Team Review Hub'],
          'x-rbac': 'PUBLIC',
          summary: 'Daftar tiket revisi UI/UX tim beserta lampiran screenshot WebP',
          parameters: [
            { name: 'pageSlug', in: 'query', required: false, schema: { type: 'string' }, example: '/orders' },
            { name: 'status', in: 'query', required: false, schema: { type: 'string' }, example: 'BARU' },
          ],
          responses: {
            '200': {
              description: 'Daftar tiket review terbaru.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: [
                      {
                        id: 'rev-101',
                        pageSlug: '/orders',
                        activeRole: 'OWNER',
                        reviewerName: 'Vani',
                        category: 'Bug UI',
                        comment: 'Tombol cetak thermal 70x50 sudah sesuai kebutuhan dapur.',
                        status: 'SELESAI',
                        resolutionNote: 'Terverifikasi di printer thermal.',
                        viewportWidth: 1440,
                        createdAt: '2026-11-29 01:10:00',
                        attachments: [
                          {
                            id: 'att-101',
                            slotKind: 'before',
                            filePath: '/uploads/reviews/sample-before.webp',
                            byteSize: 42150,
                            widthPx: 1280,
                            heightPx: 720,
                          },
                        ],
                      },
                    ],
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ['Team Review Hub'],
          'x-rbac': 'TEAM_PIN',
          summary: 'Kirim tiket revisi baru + unggah maks 2 screenshot WebP (<=150KB @1280px)',
          security: [{ ReviewerPinCookie: [] }],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                example: {
                  pageSlug: '/orders',
                  activeRole: 'OWNER',
                  category: 'Tambah Fitur',
                  comment: 'Tolong perjelas badge status Belum Disetujui pada daftar pesanan.',
                  viewportWidth: 1440,
                  beforeImage: '<PNG/JPG/WebP screenshot before>',
                  afterImage: '<PNG/JPG/WebP screenshot after (opsional)>',
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Tiket revisi & gambar terkompresi berhasil disimpan.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      id: 'rev-ab12cd34',
                      pageSlug: '/orders',
                      activeRole: 'OWNER',
                      reviewerName: 'Vani',
                      category: 'Tambah Fitur',
                      comment: 'Tolong perjelas badge status Belum Disetujui pada daftar pesanan.',
                      status: 'BARU',
                      viewportWidth: 1440,
                      attachments: [
                        {
                          slotKind: 'before',
                          filePath: '/uploads/reviews/f1e2d3c4.webp',
                          byteSize: 38420,
                          widthPx: 1280,
                          heightPx: 800,
                        },
                      ],
                    },
                  },
                },
              },
            },
            '401': {
              description: 'Belum verifikasi PIN reviewer.',
              content: { 'application/json': { example: ERR_PIN_SAMPLE } },
            },
          },
        },
      },
      '/api/v1/reviews/summary': {
        get: {
          tags: ['Team Review Hub'],
          'x-rbac': 'PUBLIC',
          summary: 'Ringkasan jumlah tiket review berdasarkan status dan halaman',
          responses: {
            '200': {
              description: 'Statistik tiket review.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: {
                      byStatus: { BARU: 1, DIPROSES: 0, SELESAI: 2 },
                      byPage: { '/orders': 2, '/thermal-studio': 1 },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/v1/reviews/{id}/status': {
        patch: {
          tags: ['Team Review Hub'],
          'x-rbac': 'TEAM_PIN',
          summary: 'Perbarui status tiket revisi (BARU -> DIPROSES -> SELESAI)',
          security: [{ ReviewerPinCookie: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'rev-101' }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { status: 'SELESAI', resolutionNote: 'Sudah diperbaiki di build terbaru.' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Status tiket diperbarui.',
              content: {
                'application/json': {
                  example: {
                    success: true,
                    data: { id: 'rev-101', status: 'SELESAI', resolutionNote: 'Sudah diperbaiki di build terbaru.' },
                  },
                },
              },
            },
            '401': {
              description: 'Belum verifikasi PIN reviewer.',
              content: { 'application/json': { example: ERR_PIN_SAMPLE } },
            },
            '404': {
              description: 'Tiket revisi tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
        },
      },
      '/uploads/{bucket}/{filename}': {
        get: {
          tags: ['Team Review Hub'],
          'x-rbac': 'PUBLIC',
          summary: 'Akses aman lampiran gambar WebP tersanitasi (reviews / receipts)',
          parameters: [
            {
              name: 'bucket',
              in: 'path',
              required: true,
              schema: { type: 'string', enum: ['reviews', 'receipts'] },
              example: 'reviews',
            },
            {
              name: 'filename',
              in: 'path',
              required: true,
              schema: { type: 'string' },
              example: 'f1e2d3c4.webp',
            },
          ],
          responses: {
            '200': {
              description: 'Berkas biner image/webp dengan Content-Security-Policy strict.',
              content: { 'application/json': { example: { note: 'Binary stream (Content-Type: image/webp)' } } },
            },
            '404': {
              description: 'Berkas tidak ditemukan.',
              content: { 'application/json': { example: ERR_NOT_FOUND_SAMPLE } },
            },
          },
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
    :root { --bg:#f7f4ec; --card:#fffdf8; --panel:#f1ece0; --ink:#192822; --muted:#4f645b; --line:#dad2be; --green:#195944; --amber:#b86b15; --codebg:#141a24; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; }
    header { background:#161c26; color:#f4f1ea; padding:24px 20px; border-bottom:3px solid #f59e0b; }
    .wrap { max-width:1180px; margin:0 auto; padding:20px; }
    h1 { margin:0 0 6px; font-size:24px; }
    .sub { margin:0; font-size:13px; color:#cbd5e1; }
    .sub a.raw { color:#fbbf24; font-weight:700; text-decoration:none; margin-left:10px; }
    .meta-strip { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; margin-bottom:16px; }
    .meta-box { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 14px; font-size:12px; }
    .meta-box strong { display:block; font-size:11px; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); margin-bottom:4px; }
    .controls { display:flex; flex-direction:column; gap:10px; margin:14px 0 18px; }
    .controls-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .search { flex:1 1 260px; max-width:360px; padding:8px 12px; border-radius:10px; border:1px solid var(--line); background:var(--card); color:var(--ink); font-size:13px; }
    .toolbar { display:flex; flex-wrap:wrap; gap:6px; }
    .pill { border:1px solid var(--line); background:var(--card); color:var(--ink); padding:6px 12px; border-radius:999px; font-size:12px; font-weight:700; cursor:pointer; }
    .pill.active { background:var(--green); color:#fff; border-color:var(--green); }
    .method-filters { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
    .m-pill { border:1px solid var(--line); background:var(--card); color:var(--ink); padding:5px 11px; border-radius:8px; font-family:monospace; font-size:11px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; }
    .m-pill.active[data-method-filter="SEMUA"] { background:#161c26; color:#fff; border-color:#161c26; }
    .m-pill.active[data-method-filter="GET"] { background:#0f766e; color:#fff; border-color:#0f766e; }
    .m-pill.active[data-method-filter="POST"] { background:#1d4ed8; color:#fff; border-color:#1d4ed8; }
    .m-pill.active[data-method-filter="PUT"] { background:#7c3aed; color:#fff; border-color:#7c3aed; }
    .m-pill.active[data-method-filter="PATCH"] { background:#b45309; color:#fff; border-color:#b45309; }
    .m-pill.active[data-method-filter="DELETE"] { background:#b91c1c; color:#fff; border-color:#b91c1c; }
    .mode-btn { border:1px solid var(--green); background:#edf7f2; color:var(--green); padding:6px 12px; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer; }
    .mode-btn.active { background:var(--green); color:#fff; }
    .feature-group { background:rgba(255,253,248,0.72); border:1px solid var(--line); border-radius:18px; padding:16px; margin-bottom:22px; }
    .feature-head { display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:10px; border-bottom:2px solid var(--line); padding-bottom:12px; margin-bottom:12px; }
    .feature-title { margin:0; font-size:18px; font-weight:800; color:var(--ink); }
    .feature-desc { margin:2px 0 0; font-size:12px; color:var(--muted); }
    .feature-badges { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
    .m-chip { font-family:monospace; font-size:11px; font-weight:800; padding:2px 8px; border-radius:999px; color:#fff; }
    .f-count { font-size:11px; font-weight:800; padding:2px 10px; border-radius:999px; background:var(--panel); border:1px solid var(--line); color:var(--ink); }
    .method-subhead { display:flex; align-items:center; gap:8px; margin:14px 0 8px; font-size:11px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; color:var(--muted); }
    .method-subhead::after { content:""; flex:1; height:1px; background:var(--line); }
    .ep { background:var(--card); border:1px solid var(--line); border-left-width:5px; border-radius:14px; padding:14px 16px; margin-bottom:12px; }
    .ep-GET { border-left-color:#0f766e; } .ep-POST { border-left-color:#1d4ed8; } .ep-PUT { border-left-color:#7c3aed; } .ep-PATCH { border-left-color:#b45309; } .ep-DELETE { border-left-color:#b91c1c; }
    .ep-head { display:flex; flex-wrap:wrap; align-items:center; gap:8px; cursor:pointer; user-select:none; }
    .chev { font-family:monospace; font-size:12px; font-weight:800; color:var(--muted); margin-left:4px; }
    .ep.collapsed .ep-body { display:none; }
    .method { font-family:monospace; font-size:11px; font-weight:800; padding:4px 9px; border-radius:6px; color:#fff; min-width:58px; text-align:center; }
    .GET { background:#0f766e; } .POST { background:#1d4ed8; } .PATCH { background:#b45309; } .PUT { background:#7c3aed; } .DELETE { background:#b91c1c; }
    .path { font-family:monospace; font-size:14px; font-weight:800; color:var(--ink); }
    .rbac { font-size:11px; font-weight:800; padding:2px 9px; border-radius:999px; border:1px solid transparent; }
    .rbac-PUBLIC { background:#e2e8f0; color:#1e293b; }
    .rbac-OWNER { background:#dcfce7; color:#166534; border-color:#86efac; }
    .rbac-KITCHEN { background:#fef3c7; color:#92400e; border-color:#fcd34d; }
    .rbac-PIN { background:#ede9fe; color:#5b21b6; border-color:#c4b5fd; }
    .tag { margin-left:auto; font-size:11px; font-weight:700; color:var(--muted); background:var(--panel); padding:3px 10px; border-radius:999px; }
    .desc { margin:8px 0 0; font-size:13px; color:var(--muted); }
    .params { margin-top:8px; display:flex; flex-wrap:wrap; gap:6px; }
    .param-chip { font-family:monospace; font-size:11px; background:var(--panel); border:1px solid var(--line); border-radius:8px; padding:3px 8px; }
    .io-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:12px; margin-top:12px; }
    .io-card { background:var(--codebg); color:#e2e8f0; border-radius:12px; overflow:hidden; border:1px solid #263142; display:flex; flex-direction:column; }
    .io-bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; background:#1c2432; padding:8px 12px; font-size:11px; border-bottom:1px solid #2a3548; }
    .io-title { font-weight:800; letter-spacing:.03em; color:#f8fafc; }
    .ctype { font-family:monospace; color:#93c5fd; font-size:11px; }
    .tabs { display:flex; flex-wrap:wrap; gap:4px; }
    .tab { border:1px solid #38465c; background:#141a24; color:#cbd5e1; border-radius:6px; padding:2px 8px; font-family:monospace; font-size:11px; font-weight:700; cursor:pointer; }
    .tab.ok.active { background:#0f766e; color:#fff; border-color:#14b8a6; }
    .tab.err.active { background:#b91c1c; color:#fff; border-color:#f87171; }
    .copy-btn { border:1px solid #3c4b62; background:#232d3f; color:#e2e8f0; border-radius:6px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer; }
    .copy-btn:hover { background:#31405a; }
    pre.json { margin:0; padding:12px; font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:12px; line-height:1.45; overflow:auto; max-height:310px; white-space:pre; }
    .jk { color:#93c5fd; } .js { color:#86efac; } .jn { color:#fcd34d; } .jb { color:#f9a8d4; }
    .curl-box { margin-top:10px; background:#0f141c; color:#e2e8f0; border:1px solid #253042; border-radius:10px; padding:9px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .curl-box code { font-family:monospace; font-size:11px; overflow:auto; white-space:nowrap; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1>True Fresh Catering Bali — Express v5 API Contract</h1>
      <p class="sub">
        OpenAPI 3.1.0 Explorer (Zero-CDN) · Dikelompokkan per Fitur &amp; Diurutkan GET → POST → PUT → PATCH → DELETE
        <a class="raw" href="/api/v1/openapi.json" target="_blank">Unduh /api/v1/openapi.json</a>
      </p>
    </div>
  </header>
  <main class="wrap">
    <section class="meta-strip">
      <div class="meta-box">
        <strong>Format Envelope Sukses</strong>
        <code>{"success": true, "data": ...}</code>
      </div>
      <div class="meta-box">
        <strong>Format Envelope Error</strong>
        <code>{"success": false, "error": {"code", "message", "requestId"}}</code>
      </div>
      <div class="meta-box">
        <strong>Kontrol Middleware &amp; RBAC</strong>
        <span><code>x-tf-role: OWNER | KITCHEN</code> · Cookie HMAC <code>tf_role</code> &amp; <code>tf_reviewer</code></span>
      </div>
    </section>

    <div class="controls">
      <div class="controls-row">
        <input id="search" class="search" type="search" placeholder="Cari path, method, fitur, atau deskripsi..." />
        <div id="filters" class="toolbar"></div>
      </div>
      <div class="controls-row">
        <div id="method-filters" class="method-filters"></div>
        <button id="toggle-compact" type="button" class="mode-btn">Mode Ringkas</button>
      </div>
    </div>
    <div id="list">Memuat kontrak OpenAPI...</div>
  </main>

  <script>
    (async function () {
      var res = await fetch('/api/v1/openapi.json');
      var spec = await res.json();
      var filtersEl = document.getElementById('filters');
      var methodFiltersEl = document.getElementById('method-filters');
      var toggleCompactBtn = document.getElementById('toggle-compact');
      var listEl = document.getElementById('list');
      var searchEl = document.getElementById('search');

      var METHOD_ORDER = { GET: 1, POST: 2, PUT: 3, PATCH: 4, DELETE: 5 };
      var METHOD_LABELS = {
        GET: 'GET — Baca Data',
        POST: 'POST — Buat / Eksekusi Aksi',
        PUT: 'PUT — Simpan / Ganti Konfigurasi',
        PATCH: 'PATCH — Ubah Sebagian Field',
        DELETE: 'DELETE — Hapus Data'
      };
      var ALL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

      var tagMeta = {};
      (spec.tags || []).forEach(function (t) {
        tagMeta[t.name] = t.description || '';
      });

      var entries = [];
      var paths = spec.paths || {};
      Object.keys(paths).forEach(function (path) {
        var ops = paths[path] || {};
        Object.keys(ops).forEach(function (method) {
          entries.push({ path: path, method: method.toUpperCase(), op: ops[method] || {} });
        });
      });

      var tagSet = ['SEMUA'];
      (spec.tags || []).forEach(function (t) {
        if (tagSet.indexOf(t.name) === -1) tagSet.push(t.name);
      });
      entries.forEach(function (e) {
        var t = (e.op.tags && e.op.tags[0]) || 'Umum';
        if (tagSet.indexOf(t) === -1) tagSet.push(t);
      });

      var activeTag = 'SEMUA';
      var activeMethod = 'SEMUA';
      var activeQuery = '';
      var isCompactMode = false;

      function esc(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function highlightLineVal(val) {
        var comma = '';
        if (val.slice(-1) === ',') {
          comma = ',';
          val = val.slice(0, -1);
        }
        if (val === 'true' || val === 'false' || val === 'null') {
          return '<span class="jb">' + esc(val) + '</span>' + comma;
        }
        if (val.charAt(0) === '"' && val.slice(-1) === '"') {
          return '<span class="js">' + esc(val) + '</span>' + comma;
        }
        if (val !== '' && !isNaN(Number(val))) {
          return '<span class="jn">' + esc(val) + '</span>' + comma;
        }
        return esc(val) + comma;
      }

      function highlightJson(obj) {
        var nl = String.fromCharCode(10);
        var raw = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
        return raw.split(nl).map(function (line) {
          var trimmed = line.replace(/^ +/, '');
          var indent = line.slice(0, line.length - trimmed.length);
          if (trimmed.charAt(0) === '"') {
            var sep = trimmed.indexOf('": ');
            if (sep > 0) {
              var keyPart = trimmed.slice(0, sep + 1);
              var valPart = trimmed.slice(sep + 3);
              return indent + '<span class="jk">' + esc(keyPart) + '</span>: ' + highlightLineVal(valPart);
            }
          }
          return indent + highlightLineVal(trimmed);
        }).join(nl);
      }

      function getRequestInfo(entry) {
        var rb = entry.op.requestBody;
        if (rb && rb.content) {
          if (rb.content['application/json'] && rb.content['application/json'].example !== undefined) {
            return {
              label: 'application/json',
              json: rb.content['application/json'].example,
              mode: 'json',
            };
          }
          if (rb.content['multipart/form-data'] && rb.content['multipart/form-data'].example !== undefined) {
            return {
              label: 'multipart/form-data',
              json: rb.content['multipart/form-data'].example,
              mode: 'multipart',
            };
          }
        }
        var paramsObj = {};
        (entry.op.parameters || []).forEach(function (p) {
          paramsObj[p.in + ':' + p.name] = p.example !== undefined ? p.example : '<string>';
        });
        if (Object.keys(paramsObj).length > 0) {
          return {
            label: 'Query / Path Parameters',
            json: paramsObj,
            mode: 'params',
          };
        }
        return {
          label: 'Tanpa Request Body',
          json: {
            headers: entry.op['x-rbac'] === 'OWNER' || entry.op['x-rbac'] === 'OWNER | KITCHEN'
              ? { 'x-tf-role': entry.op['x-rbac'] === 'OWNER' ? 'OWNER' : 'KITCHEN' }
              : {},
            body: null,
          },
          mode: 'none',
        };
      }

      function getResponsesList(entry) {
        var out = [];
        var resps = entry.op.responses || {};
        Object.keys(resps).forEach(function (code) {
          var r = resps[code] || {};
          var ex = { note: r.description || '' };
          if (r.content && r.content['application/json'] && r.content['application/json'].example !== undefined) {
            ex = r.content['application/json'].example;
          } else if (r.content && r.content['text/html'] && r.content['text/html'].example !== undefined) {
            ex = { contentType: 'text/html; charset=utf-8', html: r.content['text/html'].example };
          }
          out.push({ code: code, desc: r.description || '', example: ex });
        });
        return out;
      }

      function buildCurl(entry, reqInfo) {
        var p = entry.path;
        var qParts = [];
        (entry.op.parameters || []).forEach(function (param) {
          var ex = param.example !== undefined ? String(param.example) : 'value';
          if (param.in === 'path') {
            p = p.replace('{' + param.name + '}', encodeURIComponent(ex));
          } else if (param.in === 'query') {
            qParts.push(encodeURIComponent(param.name) + '=' + encodeURIComponent(ex));
          }
        });
        var fullUrl = window.location.origin + p + (qParts.length ? '?' + qParts.join('&') : '');
        var cmd = 'curl -s -X ' + entry.method;
        var rbac = entry.op['x-rbac'] || 'PUBLIC';
        if (rbac === 'OWNER') cmd += ' -H "x-tf-role: OWNER"';
        else if (rbac === 'OWNER | KITCHEN') cmd += ' -H "x-tf-role: KITCHEN"';
        else if (rbac === 'TEAM_PIN') cmd += ' -b "tf_reviewer=<signed_cookie>"';

        if (reqInfo.mode === 'json') {
          var sq = String.fromCharCode(39);
          cmd += ' -H "Content-Type: application/json" -d ' + sq + JSON.stringify(reqInfo.json) + sq;
        } else if (reqInfo.mode === 'multipart') {
          Object.keys(reqInfo.json).forEach(function (k) {
            var v = String(reqInfo.json[k]);
            if (v.indexOf('<') === 0) cmd += ' -F "' + k + '=@sample.webp"';
            else cmd += ' -F "' + k + '=' + v.split('"').join('') + '"';
          });
        }
        return cmd + ' "' + fullUrl + '"';
      }

      function copyText(btn, text) {
        navigator.clipboard.writeText(text).then(function () {
          var old = btn.textContent;
          btn.textContent = 'Tersalin!';
          setTimeout(function () { btn.textContent = old; }, 1200);
        });
      }

      function buildCard(entry, globalIdx) {
        var card = document.createElement('section');
        card.className = 'ep ep-' + entry.method + (isCompactMode ? ' collapsed' : '');
        card.setAttribute('data-testid', 'api-card-' + globalIdx);
        card.setAttribute('data-method', entry.method);

        var rbac = entry.op['x-rbac'] || 'PUBLIC';
        var rbacCls = rbac === 'OWNER' ? 'rbac-OWNER' : rbac === 'OWNER | KITCHEN' ? 'rbac-KITCHEN' : rbac === 'TEAM_PIN' ? 'rbac-PIN' : 'rbac-PUBLIC';
        var tag = (entry.op.tags && entry.op.tags[0]) || 'Umum';
        var paramsHtml = (entry.op.parameters || []).map(function (p) {
          return '<span class="param-chip">' + esc(p.in) + ': <b>' + esc(p.name) + '</b> = ' + esc(p.example || '-') + '</span>';
        }).join('');

        var reqInfo = getRequestInfo(entry);
        var respList = getResponsesList(entry);
        var activeRespIdx = 0;
        var curlCmd = buildCurl(entry, reqInfo);

        card.innerHTML = ''
          + '<div class="ep-head">'
          +   '<span class="method ' + esc(entry.method) + '">' + esc(entry.method) + '</span>'
          +   '<span class="path">' + esc(entry.path) + '</span>'
          +   '<span class="rbac ' + rbacCls + '">RBAC: ' + esc(rbac) + '</span>'
          +   '<span class="tag">' + esc(tag) + '</span>'
          +   '<span class="chev" data-chevron>' + (isCompactMode ? '[+]' : '[-]') + '</span>'
          + '</div>'
          + '<p class="desc">' + esc(entry.op.summary || '') + (entry.op.description ? ' — ' + esc(entry.op.description) : '') + '</p>'
          + '<div class="ep-body">'
          +   (paramsHtml ? '<div class="params">' + paramsHtml + '</div>' : '')
          +   '<div class="io-grid">'
          +     '<div class="io-card">'
          +       '<div class="io-bar">'
          +         '<span class="io-title">Format Request</span>'
          +         '<span class="ctype">' + esc(reqInfo.label) + '</span>'
          +         '<button type="button" class="copy-btn" data-copy-req>Salin JSON</button>'
          +       '</div>'
          +       '<pre class="json" data-req-pre>' + highlightJson(reqInfo.json) + '</pre>'
          +     '</div>'
          +     '<div class="io-card">'
          +       '<div class="io-bar">'
          +         '<span class="io-title">Format Response</span>'
          +         '<div class="tabs" data-resp-tabs></div>'
          +         '<button type="button" class="copy-btn" data-copy-resp>Salin JSON</button>'
          +       '</div>'
          +       '<pre class="json" data-resp-pre></pre>'
          +     '</div>'
          +   '</div>'
          +   '<div class="curl-box">'
          +     '<code>' + esc(curlCmd) + '</code>'
          +     '<button type="button" class="copy-btn" data-copy-curl>Salin cURL</button>'
          +   '</div>'
          + '</div>';

        var chevEl = card.querySelector('[data-chevron]');
        card.querySelector('.ep-head').onclick = function () {
          var nextCollapsed = !card.classList.contains('collapsed');
          if (nextCollapsed) card.classList.add('collapsed');
          else card.classList.remove('collapsed');
          chevEl.textContent = nextCollapsed ? '[+]' : '[-]';
        };

        var tabsWrap = card.querySelector('[data-resp-tabs]');
        var respPre = card.querySelector('[data-resp-pre]');

        function renderActiveResp() {
          var cur = respList[activeRespIdx] || { code: '200', example: {} };
          respPre.innerHTML = highlightJson(cur.example);
          tabsWrap.innerHTML = '';
          respList.forEach(function (r, rIdx) {
            var tb = document.createElement('button');
            tb.type = 'button';
            var isOk = String(r.code).indexOf('2') === 0;
            tb.className = 'tab ' + (isOk ? 'ok' : 'err') + (rIdx === activeRespIdx ? ' active' : '');
            tb.textContent = r.code;
            tb.title = r.desc;
            tb.onclick = function () { activeRespIdx = rIdx; renderActiveResp(); };
            tabsWrap.appendChild(tb);
          });
        }
        renderActiveResp();

        card.querySelector('[data-copy-req]').onclick = function () {
          copyText(this, JSON.stringify(reqInfo.json, null, 2));
        };
        card.querySelector('[data-copy-resp]').onclick = function () {
          var cur = respList[activeRespIdx] || { example: {} };
          copyText(this, JSON.stringify(cur.example, null, 2));
        };
        card.querySelector('[data-copy-curl]').onclick = function () {
          copyText(this, curlCmd);
        };

        return card;
      }

      function matchesQuery(e, q) {
        if (!q) return true;
        var hay = (e.method + ' ' + e.path + ' ' + (e.op.summary || '') + ' ' + (e.op.description || '')).toLowerCase();
        return hay.indexOf(q) !== -1;
      }

      function render() {
        var q = activeQuery.trim().toLowerCase();

        filtersEl.innerHTML = '';
        tagSet.forEach(function (t) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pill' + (activeTag === t ? ' active' : '');
          btn.textContent = t === 'SEMUA' ? 'Semua Fitur' : t;
          btn.onclick = function () { activeTag = t; render(); };
          filtersEl.appendChild(btn);
        });

        var tagScoped = entries.filter(function (e) {
          var tagMatch = activeTag === 'SEMUA' || ((e.op.tags && e.op.tags[0]) === activeTag);
          return tagMatch && matchesQuery(e, q);
        });

        methodFiltersEl.innerHTML = '';
        ['SEMUA'].concat(ALL_METHODS).forEach(function (m) {
          var cnt = m === 'SEMUA'
            ? tagScoped.length
            : tagScoped.filter(function (e) { return e.method === m; }).length;
          var mb = document.createElement('button');
          mb.type = 'button';
          mb.setAttribute('data-method-filter', m);
          mb.className = 'm-pill' + (activeMethod === m ? ' active' : '');
          mb.textContent = (m === 'SEMUA' ? 'Semua Method' : m) + ' (' + cnt + ')';
          mb.onclick = function () { activeMethod = m; render(); };
          methodFiltersEl.appendChild(mb);
        });

        toggleCompactBtn.textContent = isCompactMode ? 'Buka Semua JSON' : 'Mode Ringkas';
        if (isCompactMode) toggleCompactBtn.classList.add('active');
        else toggleCompactBtn.classList.remove('active');

        listEl.innerHTML = '';
        var globalIdx = 0;
        var orderedTags = tagSet.filter(function (t) {
          return t !== 'SEMUA' && (activeTag === 'SEMUA' || t === activeTag);
        });

        orderedTags.forEach(function (featureTag, fIdx) {
          var groupEntries = tagScoped.filter(function (e) {
            var t = (e.op.tags && e.op.tags[0]) || 'Umum';
            var methodOk = activeMethod === 'SEMUA' || e.method === activeMethod;
            return t === featureTag && methodOk;
          });
          if (groupEntries.length === 0) return;

          groupEntries.sort(function (a, b) {
            var ma = METHOD_ORDER[a.method] || 99;
            var mb = METHOD_ORDER[b.method] || 99;
            if (ma !== mb) return ma - mb;
            return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
          });

          var groupSection = document.createElement('section');
          groupSection.className = 'feature-group';
          groupSection.setAttribute('data-testid', 'feature-group-' + fIdx);

          var countsHtml = ALL_METHODS.map(function (m) {
            var c = groupEntries.filter(function (e) { return e.method === m; }).length;
            if (c === 0) return '';
            return '<span class="m-chip ' + m + '">' + c + ' ' + m + '</span>';
          }).join('');

          var headDiv = document.createElement('div');
          headDiv.className = 'feature-head';
          headDiv.innerHTML = ''
            + '<div>'
            +   '<h2 class="feature-title">' + (fIdx + 1) + '. ' + esc(featureTag) + '</h2>'
            +   (tagMeta[featureTag] ? '<p class="feature-desc">' + esc(tagMeta[featureTag]) + '</p>' : '')
            + '</div>'
            + '<div class="feature-badges">'
            +   countsHtml
            +   '<span class="f-count">' + groupEntries.length + ' Endpoint</span>'
            + '</div>';
          groupSection.appendChild(headDiv);

          var lastMethod = '';
          groupEntries.forEach(function (entry) {
            if (entry.method !== lastMethod) {
              lastMethod = entry.method;
              var sub = document.createElement('div');
              sub.className = 'method-subhead';
              sub.textContent = METHOD_LABELS[entry.method] || entry.method;
              groupSection.appendChild(sub);
            }
            groupSection.appendChild(buildCard(entry, globalIdx));
            globalIdx += 1;
          });

          listEl.appendChild(groupSection);
        });

        if (globalIdx === 0) {
          var empty = document.createElement('div');
          empty.className = 'meta-box';
          empty.textContent = 'Tidak ada endpoint yang cocok dengan filter aktif.';
          listEl.appendChild(empty);
        }
      }

      toggleCompactBtn.onclick = function () {
        isCompactMode = !isCompactMode;
        render();
      };

      searchEl.addEventListener('input', function () {
        activeQuery = searchEl.value;
        render();
      });

      render();
    })();
  </script>
</body>
</html>`;
}
