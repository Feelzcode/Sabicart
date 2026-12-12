"use server";

import {
  COUNTRIES,
  type CountryCode,
  namesMatch,
  PLANS,
  slugify,
  toE164,
  toMinor,
  validateStoreSlug,
} from "@sabicart/core";
import { z } from "zod";
import { POLICY_VERSION } from "@/lib/legal";
import { storeUrl } from "@/lib/store-url";
import { TEMPLATES, tierOf } from "@/lib/templates";
import { getDb } from "@/server/db";
import {
  type Bank,
  listBanks,
  lookupFailure,
  paystackEnabled,
  paystackTestMode,
  resolveAccount,
} from "@/server/paystack";
import { getCurrentUser, getPrimaryStore } from "@/server/session";
import { getTemplateRules } from "@/server/settings";

async function me() {
  const u = await getCurrentUser();
  if (!u) throw new Error("Please log in again");
  return u;
}

export async function checkSlug(raw: string): Promise<{ ok: boolean; slug: string; error?: string }> {
  await me();
  const slug = slugify(raw);
  const bad = validateStoreSlug(slug);
  if (bad) return { ok: false, slug, error: bad };
  const taken = await getDb().store.findUnique({ where: { slug }, select: { id: true } });
  return taken
    ? { ok: false, slug, error: "That link is taken. Try adding your city or a word." }
    : { ok: true, slug };
}

export async function banksFor(country: string): Promise<{ banks: Bank[]; lookup: boolean }> {
  await me();
  const banks = await listBanks(country).catch(() => []);
  return { banks, lookup: paystackEnabled() && (country === "NG" || country === "GH") && banks.length > 0 };
}

/** Free Paystack account-name lookup, then the name must match the seller's own name. */
export async function lookupAccount(input: {
  bankCode: string;
  accountNumber: string;
  firstName: string;
  lastName: string;
}): Promise<{ ok: true; accountName: string; match: boolean } | { ok: false; error: string }> {
  await me();
  if (!/^\d{10}$/.test(input.accountNumber)) return { ok: false, error: "Account numbers have 10 digits" };
  try {
    const { accountName } = await resolveAccount(input.accountNumber, input.bankCode);
    return { ok: true, accountName, match: namesMatch(`${input.firstName} ${input.lastName}`, accountName) };
  } catch (e) {
    // Same as Payments: while KobaCart runs on Paystack test keys, real accounts can't always be looked up.
    if (paystackTestMode()) return { ok: true, accountName: "Test account (not checked)", match: true };
    return { ok: false, error: lookupFailure(e) };
  }
}

const schema = z.object({
  policy: z.literal(true, { message: "Agree to the seller policies to create your store" }),
  firstName: z.string().trim().min(1, "Enter your first name").max(60),
  lastName: z.string().trim().min(1, "Enter your last name").max(60),
  country: z.enum(Object.keys(COUNTRIES) as [CountryCode, ...CountryCode[]]),
  whatsapp: z.string().trim().min(6, "Enter your WhatsApp number").max(20),
  storeName: z.string().trim().min(2, "Enter your store name").max(60),
  slug: z.string(),
  category: z.enum(["FASHION", "FOOD", "BEAUTY", "GADGETS", "OTHER"]),
  templateId: z.string().refine((t) => TEMPLATES.some((x) => x.id === t), "Pick a template"),
  zones: z
    .array(z.object({ name: z.string().trim().min(1).max(60), fee: z.number().min(0).max(1_000_000) }))
    .max(PLANS.STARTER.maxDeliveryZones ?? 3),
  pickup: z.boolean(),
  pickupAddress: z.string().trim().max(200).optional(),
  freeDeliveryMin: z.number().min(0).max(100_000_000).nullable(),
  payMode: z.enum(["SABI_PAY", "MANUAL", "OWN_PAYSTACK"]),
  bank: z
    .object({ code: z.string(), name: z.string(), accountNumber: z.string(), accountName: z.string() })
    .optional(),
  publicKey: z.string().optional(),
  secretKey: z.string().optional(),
});
export type OnboardingInput = z.infer<typeof schema>;

export async function createStore(
  input: OnboardingInput,
): Promise<{ ok: true; slug: string; url: string } | { ok: false; error: string }> {
  const user = await me();
  if (await getPrimaryStore(user.id))
    return { ok: false, error: "You already have a store. Open your dashboard." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details" };
  const d = parsed.data;
  const slugCheck = await checkSlug(d.slug || d.storeName);
  if (!slugCheck.ok) return { ok: false, error: slugCheck.error ?? "Pick another store link" };
  const country = COUNTRIES[d.country];
  const { planFor } = await import("@/server/plan");
  if (tierOf(d.templateId, await getTemplateRules()) !== "free" && (await planFor(user.id)) === "STARTER")
    return { ok: false, error: "That template needs a Growth or Pro plan. Pick another for now." };
  if (!d.zones.length && !d.pickup)
    return { ok: false, error: "Add at least one delivery area or store pickup" };

  if (d.payMode === "OWN_PAYSTACK")
    return {
      ok: false,
      error: "Your own Paystack account is on the Pro plan. Start with KobaCart Pay or bank transfer.",
    };
  // Payment details
  let bankVerified = false;
  const ownSecret: string | null = null;
  if (d.bank) {
    if (!/^\d{6,20}$/.test(d.bank.accountNumber)) return { ok: false, error: "Check the account number" };
    if (paystackEnabled() && (d.country === "NG" || d.country === "GH")) {
      const r = await lookupAccount({
        bankCode: d.bank.code,
        accountNumber: d.bank.accountNumber,
        firstName: d.firstName,
        lastName: d.lastName,
      });
      if (!r.ok) return { ok: false, error: r.error };
      if (d.payMode === "SABI_PAY" && !r.match)
        return { ok: false, error: "The bank account name must match your name" };
      d.bank.accountName = r.accountName;
      bankVerified = r.match;
    }
  }
  if (d.payMode === "SABI_PAY" && !d.bank)
    return { ok: false, error: "Add the bank account we should pay you into" };
  if (d.payMode === "SABI_PAY" && !country.paystack)
    return { ok: false, error: "KobaCart Pay isn't available in your country yet" };

  const db = getDb();
  const prefix = (d.storeName.replace(/[^A-Za-z]/g, "").slice(0, 2) || "SC").toUpperCase();
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        firstName: d.firstName,
        lastName: d.lastName,
        phone: toE164(d.country, d.whatsapp),
        phoneCountry: d.country,
        policyAcceptedAt: new Date(),
        policyVersion: POLICY_VERSION,
      },
    });
    await tx.store.create({
      data: {
        ownerId: user.id,
        name: d.storeName,
        slug: slugCheck.slug,
        category: d.category,
        templateId: d.templateId,
        country: d.country,
        currency: country.currency,
        whatsapp: toE164(d.country, d.whatsapp),
        supportEmail: user.email,
        address: d.pickup ? d.pickupAddress || null : null,
        orderPrefix: prefix,
        freeDeliveryMin: d.freeDeliveryMin === null ? null : toMinor(d.freeDeliveryMin, d.country),
        members: { create: { userId: user.id, role: "OWNER" } },
        zones: {
          create: [
            ...d.zones.map((z, i) => ({ name: z.name, fee: toMinor(z.fee, d.country), position: i })),
            ...(d.pickup
              ? [
                  {
                    name: "Store pickup",
                    fee: 0,
                    isPickup: true,
                    method: "PICKUP" as const,
                    position: d.zones.length,
                  },
                ]
              : []),
          ],
        },
        hours: {
          create: Array.from({ length: 7 }, (_, weekday) => ({
            weekday,
            isOpen: weekday < 6,
            opensAt: weekday === 5 ? "10:00" : "09:00",
            closesAt: "18:00",
          })),
        },
        paymentSetting: {
          create: {
            mode: d.payMode,
            onlineEnabled: d.payMode === "SABI_PAY",
            transferEnabled: d.payMode === "MANUAL",
            bankCode: d.bank?.code ?? null,
            bankName: d.bank?.name ?? null,
            accountNumber: d.bank?.accountNumber ?? null,
            accountName: d.bank?.accountName ?? null,
            bankVerifiedAt: bankVerified ? new Date() : null,
            paystackPublicKey: d.payMode === "OWN_PAYSTACK" ? d.publicKey || null : null,
            paystackSecretEnc: ownSecret,
            keysVerifiedAt: ownSecret ? new Date() : null,
            manualBank:
              d.payMode === "MANUAL" && d.bank
                ? {
                    bankName: d.bank.name,
                    accountNumber: d.bank.accountNumber,
                    accountName: d.bank.accountName,
                  }
                : undefined,
          },
        },
        bioPage: { create: {} },
      },
    });
  });
  return { ok: true, slug: slugCheck.slug, url: storeUrl(slugCheck.slug) };
}
