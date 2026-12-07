import "server-only";
import { env } from "@/env";

const BASE = "https://api.paystack.co";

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

/** Checks a seller's own secret key works, without moving money. */
export async function checkSecretKey(secret: string): Promise<boolean> {
  try {
    await call<unknown>("/transaction?perPage=1", secret);
    return true;
  } catch {
    return false;
  }
}
