import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import { z } from 'zod';

const rootEnv = path.resolve(process.cwd(), '../.env');
const localEnv = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}
if (fs.existsSync(localEnv)) {
  dotenv.config({ path: localEnv, override: true });
}

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(1).default('lifeos-dev-access-secret-change-in-production'),
  JWT_REFRESH_SECRET: z.string().min(1).default('lifeos-dev-refresh-secret-change-in-production'),
  PORT: z.coerce.number().int().positive().default(8000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  APP_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default('./uploads'),
  NODE_ENV: z.string().default('development'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;

export const allowedOrigins = env.CLIENT_URL.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const appUrl = (env.APP_URL ?? allowedOrigins[0] ?? 'http://localhost:5173').replace(/\/$/, '');

export const cookiesSecure =
  env.NODE_ENV === 'production' || appUrl.startsWith('https://');

export const uploadDir = (() => {
  const dir = path.isAbsolute(env.UPLOAD_DIR)
    ? env.UPLOAD_DIR
    : path.basename(process.cwd()) === 'server'
      ? path.resolve(process.cwd(), '..', env.UPLOAD_DIR)
      : path.resolve(process.cwd(), env.UPLOAD_DIR);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
})();
