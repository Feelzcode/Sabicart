import "server-only";
import { env } from "@/env";

/** PAYSTACK_API_BASE is only for local testing against a fake Paystack. */
const BASE = process.env.PAYSTACK_API_BASE || "https://api.paystack.co";

async function call<T>(path: string, secret = env().PAYSTACK_SECRET_KEY): Promise<T> {
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not set");
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${secret}` }, cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !json.status || json.data === undefined)
    throw new PaystackError(json.message ?? `Paystack error ${res.status}`, res.status);
  return json.data;
}

export class PaystackError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const paystackEnabled = () => Boolean(env().PAYSTACK_SECRET_KEY);

export interface Bank {
  name: string;
  code: string;
}

const COUNTRY_NAME: Record<string, string> = { NG: "nigeria", GH: "ghana", KE: "kenya", ZA: "south africa" };

/** Banks for a country, from Paystack (cached for a day). */
export async function listBanks(country: string): Promise<Bank[]> {
  const c = COUNTRY_NAME[country];
  if (!c || !paystackEnabled()) return [];
  const res = await fetch(`${BASE}/bank?country=${encodeURIComponent(c)}&perPage=200`, {
    headers: { Authorization: `Bearer ${env().PAYSTACK_SECRET_KEY}` },
    next: { revalidate: 86_400 },
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { name: string; code: string; active?: boolean }[];
  };
  return (json.data ?? []).filter((b) => b.active !== false).map((b) => ({ name: b.name, code: b.code }));
}

/** Free account-name lookup (Nigeria and Ghana). */
export async function resolveAccount(
  accountNumber: string,
  bankCode: string,
): Promise<{ accountName: string }> {
  const d = await call<{ account_name: string }>(
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
  );
  return { accountName: d.account_name };
}

/** Test keys often can't look up real bank accounts, so account checks are relaxed in test mode. */
export const paystackTestMode = () => Boolean(env().PAYSTACK_SECRET_KEY?.startsWith("sk_test_"));

/**
 * Why an account lookup failed, in words a seller can act on. The real Paystack reason is
 * logged so it can be checked later.
 */
export function lookupFailure(e: unknown): string {
  const status = e instanceof PaystackError ? e.status : 0;
  const msg = e instanceof Error ? e.message : String(e);
  console.error("[paystack] account lookup failed", status, msg);
  if (status === 429) return "Too many account checks right now. Please wait a minute and try again.";
  if (status >= 500 || status === 0)
    return "We couldn't reach the bank to check this account. Please try again.";
  return "We couldn't find this account. Check the number and bank.";
}

/** Checks a seller's own secret key works, without moving money. */
export async function checkSecretKey(secret: string): Promise<boolean> {
  try {
    await call<unknown>("/transaction?perPage=1", secret);
    return true;
  } catch {
    return false;
  }
}

/** POST to Paystack with a given secret key (KobaCart's or a seller's own). */
export async function paystackPost<T>(
  path: string,
  body: unknown,
  secret = env().PAYSTACK_SECRET_KEY,
): Promise<T> {
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY is not set");
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !json.status || json.data === undefined)
    throw new PaystackError(json.message ?? `Paystack error ${res.status}`, res.status);
  return json.data;
}

export type PaystackTxn = {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  fees?: number;
  paid_at?: string;
};

/** Asks Paystack directly whether a payment went through. */
export const verifyTransaction = (reference: string, secret?: string) =>
  call<PaystackTxn>(`/transaction/verify/${encodeURIComponent(reference)}`, secret);
