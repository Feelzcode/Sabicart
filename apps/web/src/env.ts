import { z } from "zod";

/** Server-side environment, checked once on first use. Optional keys switch features on as they're added. */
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
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  PAYSTACK_PUBLIC_KEY: z.string().optional(),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("SabiCart <onboarding@resend.dev>"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** Comma-separated emails that can open /admin. */
  ADMIN_EMAILS: z.string().default(""),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    // Empty strings from dashboards count as "not set".
    const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
    }
    cached = parsed.data;
  }
  return cached;
}

/** AUTH_SECRET is required in production; a fixed value keeps local development simple. */
export function authSecret(): string {
  const s = env().AUTH_SECRET;
  if (s) return s;
  if (env().NODE_ENV === "production") throw new Error("AUTH_SECRET is not set");
  return "dev-only-secret-not-for-production-use-000";
}

export const googleEnabled = () => Boolean(env().GOOGLE_CLIENT_ID && env().GOOGLE_CLIENT_SECRET);
