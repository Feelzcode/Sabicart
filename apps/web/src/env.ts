import { z } from "zod";

/** Server-side environment, checked once on first use. Optional keys are filled in as each step lands. */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  APP_ROOT_DOMAIN: z.string().min(1).default("localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  DB_DRIVER: z.enum(["neon", "pg"]).default("neon"),
  API_BASE_URL: z.string().optional(),
  AUTH_SECRET: z.string().min(32).optional(),
  ENCRYPTION_KEY: z.string().optional(),
  STORAGE_DRIVER: z.enum(["cloudinary", "r2"]).default("cloudinary"),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
    }
    cached = parsed.data;
  }
  return cached;
}
