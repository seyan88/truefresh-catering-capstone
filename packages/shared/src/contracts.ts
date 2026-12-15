import { z } from 'zod';

export const PACKAGE_NAMES = [
  'Nasi kotak',
  'Paket Super Hemat',
  'Paket Keluarga',
] as const;

export type PackageName = (typeof PACKAGE_NAMES)[number];

export const DEFAULT_PACKAGE_PRICES: Record<PackageName, number> = {
  'Nasi kotak': 32000,
  'Paket Super Hemat': 28000,
  'Paket Keluarga': 46000,
};

export const DELIVERY_SLOTS = ['PAGI', 'SIANG', 'SORE'] as const;
export type DeliverySlot = (typeof DELIVERY_SLOTS)[number];

export const ORDER_STATUSES = ['DRAFT_PENDING_REVIEW', 'CONFIRMED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const USER_ROLES = ['OWNER', 'KITCHEN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TEAM_REVIEWERS = [
  'Sulastian',
  'Vani',
  'Axel',
  'Jihan',
  'Widzar',
  'Ilyasa',
  'Owner UMKM',
] as const;
export type TeamReviewer = (typeof TEAM_REVIEWERS)[number];

export const REVIEW_CATEGORIES = [
  'Bug UI',
  'Tambah Fitur',
  'Perbaikan Alur',
  'Kontrak API',
] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export const REVIEW_STATUSES = ['BARU', 'DIPROSES', 'SELESAI'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const RECEIPT_TYPES = ['printed', 'handwriting'] as const;
export type ReceiptType = (typeof RECEIPT_TYPES)[number];

export const ORDER_RELATED_ROUTES = [
  '/',
  '/orders',
  '/thermal-studio',
  '/kitchen',
  '/finance',
] as const;

export function isOrderRelatedRoute(pathname: string): boolean {
  const normalized = pathname === '' ? '/' : pathname;
  return (ORDER_RELATED_ROUTES as readonly string[]).includes(normalized);
}

// --- Auth Schemas ---
export const AuthLoginSimSchema = z.object({
  role: z.enum(USER_ROLES),
  name: z.string().trim().min(2).max(80),
});

export const AuthSwitchRoleSchema = z.object({
  role: z.enum(USER_ROLES),
});

export const AuthLoginSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(6).max(128),
});

export const AuthRefreshSchema = z.object({
  refreshToken: z.string().trim().min(20).max(2048),
});

export const AuthLogoutSchema = z.object({
  refreshToken: z.string().trim().min(20).max(2048),
});

export const StaffCreateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip.'),
  fullname: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  role: z.enum(USER_ROLES).default('KITCHEN'),
});

export const StaffStatusPatchSchema = z.object({
  isActive: z.boolean(),
});

// --- Order & Schedule Day Schemas ---
export const OrderScheduleDaySchema = z.object({
  id: z.string().optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.number().int().min(0).max(500),
  isOff: z.boolean(),
  daySpecialNote: z.string().trim().max(300).optional().default(''),
});

export const OrderItemInputSchema = z.object({
  id: z.string().optional(),
  packageName: z.enum(PACKAGE_NAMES),
  quantity: z.number().int().min(1).max(500),
  unitPriceIdr: z.number().int().min(0).max(10_000_000).optional(),
  scheduleDays: z.array(OrderScheduleDaySchema).optional().default([]),
});

export const OrderCreateSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(400).optional().default(''),
  mapLink: z.string().trim().max(300).optional().default(''),
  permanentDietaryNote: z.string().trim().max(300).optional().default(''),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deliverySlot: z.enum(DELIVERY_SLOTS).default('PAGI'),
  ongkirIdr: z.number().int().min(0).max(2_000_000).default(0),
  specialNotes: z.string().trim().max(400).optional().default(''),
  periodNote: z.string().trim().max(300).optional().default(''),
  rawWaText: z.string().trim().max(4000).optional().default(''),
  status: z.enum(ORDER_STATUSES).optional().default('DRAFT_PENDING_REVIEW'),
  items: z.array(OrderItemInputSchema).min(1),
});

export const OrderPatchSchema = z.object({
  customerName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(400).optional(),
  mapLink: z.string().trim().max(300).optional(),
  permanentDietaryNote: z.string().trim().max(300).optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  deliverySlot: z.enum(DELIVERY_SLOTS).optional(),
  ongkirIdr: z.number().int().min(0).max(2_000_000).optional(),
  specialNotes: z.string().trim().max(400).optional(),
  periodNote: z.string().trim().max(300).optional(),
  items: z.array(OrderItemInputSchema).min(1).optional(),
});

export const ScheduleDayPatchSchema = z.object({
  orderItemId: z.string().min(1),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.number().int().min(0).max(500),
  isOff: z.boolean(),
  daySpecialNote: z.string().trim().max(300).optional().default(''),
});

export const PullWaDummySchema = z.object({
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const ParseWaOrderSchema = z.object({
  rawText: z.string().trim().min(5).max(4000),
});

export type OrderScheduleDayDTO = z.infer<typeof OrderScheduleDaySchema> & { id: string };
export type OrderItemDTO = {
  id: string;
  packageId: string;
  packageName: PackageName;
  quantity: number;
  unitPriceIdr: number;
  scheduleDays: OrderScheduleDayDTO[];
};

export type OrderDTO = {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  address: string;
  mapLink: string;
  permanentDietaryNote: string;
  status: OrderStatus;
  deliveryDate: string;
  deliverySlot: DeliverySlot;
  ongkirIdr: number;
  totalIdr: number;
  specialNotes: string;
  periodNote: string;
  rawWaText: string;
  isSandbox?: boolean;
  createdAt: string;
  items: OrderItemDTO[];
};

// --- Thermal Schemas ---
export const ThermalCalibrationSchema = z.object({
  offsetXMm: z.number().min(-15).max(15),
  offsetYMm: z.number().min(-15).max(15),
  printerWidthMm: z.number().int().min(40).max(120).default(70),
  printerHeightMm: z.number().int().min(30).max(150).default(50),
});

// --- Kitchen Strict Zero-Finance Schema ---
export const KitchenPrepItemSchema = z.object({
  packageName: z.enum(PACKAGE_NAMES),
  totalBoxes: z.number().int().min(0),
});

export const KitchenSpecialNoteSchema = z.object({
  orderId: z.string(),
  customerName: z.string(),
  packageName: z.enum(PACKAGE_NAMES),
  quantity: z.number().int().min(1),
  permanentDietaryNote: z.string(),
  daySpecialNote: z.string(),
  generalNote: z.string(),
});

export const KitchenPrepResponseSchema = z.object({
  date: z.string(),
  slot: z.enum(DELIVERY_SLOTS),
  totalBoxes: z.number().int().min(0),
  capacityLimit: z.number().int().min(1),
  packageBreakdown: z.array(KitchenPrepItemSchema),
  specialNotesQueue: z.array(KitchenSpecialNoteSchema),
});

export type KitchenPrepResponse = z.infer<typeof KitchenPrepResponseSchema>;

// --- Finance & OCR Schemas ---
export const ExpenseItemInputSchema = z.object({
  ingredientName: z.string().trim().min(1).max(120),
  qty: z.number().positive().max(10_000),
  unit: z.string().trim().min(1).max(30),
  unitPriceIdr: z.number().int().min(0).max(50_000_000),
});

export const ExpenseCreateSchema = z.object({
  receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  merchantName: z.string().trim().min(2).max(140),
  receiptType: z.enum(RECEIPT_TYPES).optional().default('printed'),
  receiptImagePath: z.string().trim().max(300).optional().default(''),
  items: z.array(ExpenseItemInputSchema).min(1),
});

export const OcrSimulatedItemSchema = z.object({
  ingredientName: z.string(),
  qty: z.number(),
  unit: z.string(),
  unitPriceIdr: z.number().int(),
  confidence: z.number().min(0).max(1),
});

export const OcrSimulateResponseSchema = z.object({
  receiptType: z.enum(RECEIPT_TYPES),
  merchantName: z.string(),
  receiptDate: z.string(),
  receiptImagePath: z.string(),
  imageStats: z.object({
    byteSize: z.number().int(),
    widthPx: z.number().int(),
    heightPx: z.number().int(),
  }),
  items: z.array(OcrSimulatedItemSchema),
});

// --- Review & PIN Auth Schemas ---
export const VerifyPinSchema = z.object({
  reviewerName: z.enum(TEAM_REVIEWERS),
  pin: z.string().trim().min(4).max(16),
});

export const ReviewCreateFieldsSchema = z.object({
  pageSlug: z.string().trim().min(1).max(120),
  activeRole: z.enum(USER_ROLES),
  category: z.enum(REVIEW_CATEGORIES),
  comment: z.string().trim().min(5).max(2000),
  viewportWidth: z.coerce.number().int().min(240).max(4096).default(1440),
});

export const ReviewStatusPatchSchema = z.object({
  status: z.enum(REVIEW_STATUSES),
  resolutionNote: z.string().trim().max(500).optional().default(''),
});

// --- API Contract Samples for AE & DS Inspection ---
export const API_CONTRACT_SAMPLES = {
  waParser: {
    endpoint: 'POST /api/v1/orders/parse-wa',
    ownerPath: 'AE (Widzar & Ilyasa) -> FS (Sulastian & Vani)',
    requestSample: {
      rawText:
        'Nama penerima : Karina Sunset Garden\nAlamat : perumahan sunset garden blok b no. 3 pemogan\nNo.Tlp : 081234567890\nOrderan : Paket Keluarga 4 box, tanggal 2026-11-28 pagi\nongkir sesuai jarak : 15000\nCatatan : tanpa sambal terasi',
    },
    responseSample: {
      success: true,
      data: {
        customerName: 'Karina Sunset Garden',
        phone: '081234567890',
        address: 'perumahan sunset garden blok b no. 3 pemogan',
        deliveryDate: '2026-11-28',
        deliverySlot: 'PAGI',
        ongkirIdr: 15000,
        specialNotes: 'tanpa sambal terasi',
        items: [{ packageName: 'Paket Keluarga', quantity: 4, unitPriceIdr: 46000 }],
      },
    },
  },
  ocrReceipt: {
    endpoint: 'POST /api/v1/finance/ocr-simulate',
    ownerPath: 'AE (Widzar & Ilyasa) -> FS (Sulastian & Vani)',
    requestSample: {
      contentType: 'multipart/form-data',
      fields: {
        receiptTypeHint: 'handwriting | printed',
        receiptImage: '<WebP <= 400 KB @ max 1600px>',
      },
    },
    responseSample: {
      success: true,
      data: {
        receiptType: 'handwriting',
        merchantName: 'Pasar Badung — Lapak Ibu Komang',
        receiptDate: '2026-11-28',
        items: [
          { ingredientName: 'Ayam Fillet', qty: 4, unit: 'kg', unitPriceIdr: 44000, confidence: 0.94 },
          { ingredientName: 'Sawi Ijo', qty: 3, unit: 'ikat', unitPriceIdr: 7000, confidence: 0.68 },
        ],
      },
    },
  },
  dsAnalytics: {
    endpoint: 'GET /api/v1/analytics/overview',
    ownerPath: 'DS (Axel & Jihan) <-> FS (Sulastian & Vani)',
    requestSample: { query: '?from=2026-11-01&to=2026-11-28&periodDays=30' },
    responseSample: {
      success: true,
      data: {
        range: { from: '2026-11-01', to: '2026-11-28' },
        packageMargins: [
          { packageName: 'Paket Keluarga', boxesSold: 42, revenueIdr: 1932000, estMarginPct: 38.4 },
          { packageName: 'Nasi kotak', boxesSold: 35, revenueIdr: 1120000, estMarginPct: 34.2 },
          { packageName: 'Paket Super Hemat', boxesSold: 64, revenueIdr: 1792000, estMarginPct: 31.8 },
        ],
        loyalCustomers: [{ customerName: 'Karina Sunset Garden', activeDays: 12, totalBoxes: 48 }],
        ingredientPriceWatch: [
          { displayName: 'Ayam Fillet', unit: 'kg', lastUnitPriceIdr: 44000 },
          { displayName: 'Beras Pulen', unit: 'kg', lastUnitPriceIdr: 15500 },
        ],
        dsCharts: {
          packageCompositionWeekly: {
            note: 'Menunjukkan popularitas relatif per paket berdasarkan porsi terjual, bukan keuntungan.',
            weeks: [
              {
                weekStart: '2026-11-23',
                weekLabel: '23–28 Nov',
                totalPortions: 100,
                packages: [
                  { packageName: 'Nasi kotak', portions: 40, sharePct: 40.0 },
                  { packageName: 'Paket Keluarga', portions: 35, sharePct: 35.0 },
                  { packageName: 'Paket Super Hemat', portions: 25, sharePct: 25.0 },
                ],
              },
            ],
          },
          dailyProductionLoad: {
            weekCount: 4,
            busiestDay: 'Rabu',
            lightestDay: 'Sabtu',
            byDay: [
              { day: 'Senin', totalPortions: 80, avgPortions: 20.0 },
              { day: 'Selasa', totalPortions: 84, avgPortions: 21.0 },
              { day: 'Rabu', totalPortions: 96, avgPortions: 24.0 },
              { day: 'Kamis', totalPortions: 88, avgPortions: 22.0 },
              { day: 'Jumat', totalPortions: 76, avgPortions: 19.0 },
              { day: 'Sabtu', totalPortions: 64, avgPortions: 16.0 },
            ],
            weeklySeries: [
              {
                weekStart: '2026-11-23',
                weekLabel: '23–28 Nov',
                totalPortions: 122,
                byDay: { Senin: 20, Selasa: 21, Rabu: 24, Kamis: 22, Jumat: 19, Sabtu: 16 },
              },
            ],
          },
          weeklyRetention: {
            weeks: [
              {
                weekStart: '2026-11-23',
                weekLabel: '23–28 Nov',
                lanjut: 2,
                baru: 1,
                kembali: 1,
                aktifTotal: 4,
                jedaOff: 1,
                belumLanjut: 1,
              },
            ],
          },
          paymentContribution: {
            activePeriodDays: 30,
            anchorDate: '2026-11-28',
            window7: {
              days: 7,
              fromDate: '2026-11-22',
              toDate: '2026-11-28',
              customerPayments: {
                totalIdr: 1713000,
                slices: [{ label: 'Kam, 26 Nov', dateRange: '2026-11-26', amountIdr: 1713000, sharePct: 100 }],
              },
              marketExpenses: {
                totalIdr: 794000,
                slices: [{ label: 'Kam, 26 Nov', dateRange: '2026-11-26', amountIdr: 794000, sharePct: 100 }],
              },
            },
            window30: {
              days: 30,
              fromDate: '2026-10-30',
              toDate: '2026-11-28',
              customerPayments: {
                totalIdr: 7734000,
                slices: [{ label: 'Minggu 1 (2–7 Nov)', dateRange: '2–7 Nov', amountIdr: 2403000, sharePct: 31.1 }],
              },
              marketExpenses: {
                totalIdr: 2329000,
                slices: [{ label: 'Minggu 1 (2–7 Nov)', dateRange: '2–7 Nov', amountIdr: 685000, sharePct: 29.4 }],
              },
            },
          },
        },
        provider: 'sqlite-builtin',
      },
    },
  },
} as const;
