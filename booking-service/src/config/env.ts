import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3002),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL wajib diisi')
    .startsWith('postgresql://', 'DATABASE_URL harus berupa koneksi PostgreSQL'),
  DIRECT_URL: z
    .string()
    .min(1, 'DIRECT_URL wajib diisi untuk operasi Prisma CLI')
    .startsWith('postgresql://', 'DIRECT_URL harus berupa koneksi PostgreSQL')
    .optional(),
  DESTINATION_SERVICE_URL: z
    .string()
    .url('DESTINATION_SERVICE_URL harus berupa URL yang valid')
    .transform((url) => url.replace(/\/+$/, '')),
  HTTP_CLIENT_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  CORS_ORIGIN: z.string().min(1).default('*')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
  throw new Error(`Konfigurasi environment tidak valid -> ${issues}`);
}

export const env = parsed.data;
export type Env = typeof env;
