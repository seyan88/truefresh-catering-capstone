import 'node:process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

function loadDotEnvIfPresent(): void {
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../.env'),
  ];
  for (const envPath of candidates) {
    if (!existsSync(envPath)) continue;
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
    break;
  }
}

loadDotEnvIfPresent();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3090),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_PATH: z.string().min(1).default('./data/capstone_proto.db'),
  UPLOAD_DIR: z.string().min(1).default('./uploads'),
  TEAM_REVIEW_PIN: z.string().min(4).max(32).default('202606'),
  COOKIE_SECRET: z.string().min(16).default('truefresh-bali-capstone-hmac-secret-2026-oxiox-my-id-secure'),
  ACCESS_TOKEN_KEY: z.string().min(16).optional(),
  REFRESH_TOKEN_KEY: z.string().min(16).optional(),
  ACCESS_TOKEN_TTL_SEC: z.coerce.number().int().min(1).max(86400).optional(),
  REFRESH_TOKEN_TTL_SEC: z.coerce.number().int().min(60).max(2592000).optional(),
  AUTH_MODE: z.enum(['hybrid', 'strict']).optional(),
  DEFAULT_OWNER_PASSWORD: z.string().min(8).optional(),
  DEFAULT_KITCHEN_PASSWORD: z.string().min(8).optional(),
  MAX_UPLOAD_DIR_MB: z.coerce.number().int().min(10).max(5000).default(500),
  PUBLIC_ORIGIN: z.string().default('https://capstone.oxiox.my.id'),
  AI_OCR_SERVICE_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  DS_ANALYTICS_SERVICE_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  GEMINI_API_KEY: z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined)),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.8-flash'),
  GEMINI_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(60000),
  INTEGRATION_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(8000),
  OCR_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(120000),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(): AppEnv {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}
