import { z } from 'zod';

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  MINIO_ENDPOINT: z.string().min(1).default('localhost'),
  MINIO_PORT: z.coerce.number().int().positive().default(9000),
  MINIO_ACCESS_KEY: z.string().min(1).default('garage'),
  MINIO_SECRET_KEY: z.string().min(1).default('garage-dev-secret'),
  MINIO_BUCKET: z.string().min(1).default('garage-pro'),
  SMTP_HOST: z.string().min(1).default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  BOOTSTRAP_ADMIN_FULL_NAME: z.string().min(1).optional(),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(8).optional(),
  OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().positive().default(10),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(1000),
  JWT_ACCESS_SECRET: z.string().min(32).default('garage-pro-development-access-secret-change'),
  JWT_REFRESH_SECRET: z.string().min(32).default('garage-pro-development-refresh-secret-change'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  JWT_REMEMBER_TTL_SECONDS: z.coerce.number().int().positive().default(2592000),
  PASSWORD_RESET_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  GOOGLE_AUTH_ENABLED: z.enum(['true', 'false']).default('false'),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/google/callback'),
  FACEBOOK_AUTH_ENABLED: z.enum(['true', 'false']).default('false'),
  FACEBOOK_CLIENT_ID: z.string().default(''),
  FACEBOOK_CLIENT_SECRET: z.string().default(''),
  FACEBOOK_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/facebook/callback'),
  SMTP_FROM: z.string().default('Garage Pro <no-reply@garagepro.local>'),
  STORAGE_PROVIDER: z.enum(['local', 'minio']).default('minio'),
});

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnv(environment: Record<string, unknown>): Environment {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${result.error.message}`);
  }
  return result.data;
}
