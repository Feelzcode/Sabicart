"use server";

import { namesMatch } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/env";
import { encrypt } from "@/server/crypto";
import { getDb } from "@/server/db";
import { planOfOwner } from "@/server/payments";
import { checkSecretKey, paystackEnabled, resolveAccount } from "@/server/paystack";
import { getPrimaryStore, requireUser } from "@/server/session";

/** With a Paystack test key, or on a SabiCart admin's own (test) store, the payout name doesn't have to match. */
const testMode = () => Boolean(env().PAYSTACK_SECRET_KEY?.startsWith("sk_test_"));

async function mine() {
  const user = await requireUser("/dashboard/settings/payments");
  const store = await getPrimaryStore(user.id);
  if (!store) throw new Error("No store");
  const { isAdminUser } = await import("@/server/plan");
  const relaxed = testMode() || (await isAdminUser(store.ownerId));
  return { user, store, relaxed };
}

/** Free Paystack account-name lookup for the bank forms. */
export async function lookupBank(bankCode: string, accountNumber: string) {
  const { user, relaxed } = await mine();
  if (!/^\d{10}$/.test(accountNumber)) return { ok: false as const, error: "Account numbers have 10 digits" };
  if (!paystackEnabled()) return { ok: true as const, accountName: "", match: true };
  try {
    const { accountName } = await resolveAccount(accountNumber, bankCode);
    return {
      ok: true as const,
      accountName,
      match: relaxed || namesMatch(`${user.firstName} ${user.lastName}`, accountName),
    };
  } catch {
    if (relaxed) return { ok: true as const, accountName: "Test account (not checked)", match: true };
    return { ok: false as const, error: "We couldn't find this account. Check the number and bank." };
  }
}

const Bank = z.object({
  code: z.string().max(20),
  name: z.string().max(80),
  accountNumber: z.string().regex(/^\d{10}$/, "Account numbers have 10 digits"),
});
const Input = z.object({
  online: z.boolean(),
  route: z.enum(["SABI_PAY", "OWN_PAYSTACK"]),
  payout: Bank.nullable(),
  publicKey: z.string().trim().max(120).optional().default(""),
  secretKey: z.string().trim().max(200).optional().default(""),
  transfer: z.boolean(),
  same: z.boolean(),
  transferBank: Bank.nullable(),
  first: z.enum(["ONLINE", "TRANSFER"]),
});
export type PaymentsInput = z.input<typeof Input>;

export async function savePayments(raw: PaymentsInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user, store, relaxed } = await mine();
  const p = Input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the details" };
  const d = p.data;
  if (!d.online && !d.transfer) return { ok: false, error: "Turn on at least one way for buyers to pay." };
  const db = getDb();
  const ps = await db.paymentSettings.findUnique({ where: { storeId: store.id } });
  const plan = await planOfOwner(store.ownerId);
  const data: Record<string, unknown> = {
    onlineEnabled: d.online,
    transferEnabled: d.transfer,
    showFirst: d.first,
  };

  if (d.online && d.route === "OWN_PAYSTACK") {
    if (plan !== "PRO") return { ok: false, error: "Your own Paystack account is on the Pro Brand plan." };
    if (!/^pk_(live|test)_/.test(d.publicKey))
      return { ok: false, error: "Your public key starts with pk_live_ or pk_test_" };
    if (d.secretKey) {
      if (!/^sk_(live|test)_/.test(d.secretKey))
        return { ok: false, error: "Your secret key starts with sk_live_ or sk_test_" };
      if (!(await checkSecretKey(d.secretKey)))
        return { ok: false, error: "Paystack didn't accept that secret key" };
      data.paystackSecretEnc = encrypt(d.secretKey);
      data.keysVerifiedAt = new Date();
    } else if (!ps?.paystackSecretEnc) return { ok: false, error: "Add your Paystack secret key" };
    data.paystackPublicKey = d.publicKey;
    data.mode = "OWN_PAYSTACK";
  } else if (d.online) {
    if (!d.payout) return { ok: false, error: "Add the bank account we should pay you into" };
    let accountName = ps?.accountName ?? "";
    let verified = Boolean(ps?.bankVerifiedAt);
    const changed = ps?.bankCode !== d.payout.code || ps?.accountNumber !== d.payout.accountNumber;
    if (changed && paystackEnabled()) {
      try {
        accountName = (await resolveAccount(d.payout.accountNumber, d.payout.code)).accountName;
      } catch {
        if (!relaxed)
          return { ok: false, error: "We couldn't find the payout account. Check the number and bank." };
        accountName = `${store.name} (test)`;
      }
      verified = relaxed || namesMatch(`${user.firstName} ${user.lastName}`, accountName);
      if (!verified)
        return {
          ok: false,
          error: `The payout account is in the name ${accountName}. It must match your name.`,
        };
    }
    data.mode = "SABI_PAY";
    data.bankCode = d.payout.code;
    data.bankName = d.payout.name;
    data.accountNumber = d.payout.accountNumber;
    data.accountName = accountName;
    if (changed) {
      data.bankVerifiedAt = verified ? new Date() : null;
      data.subaccountCode = null; // a new Paystack subaccount is made for the new account on the next sale
    }
  } else data.mode = "MANUAL";

  if (d.transfer) {
    if (d.same && d.online && d.route === "SABI_PAY" && d.payout)
      data.manualBank = {
        bankName: d.payout.name,
        accountNumber: d.payout.accountNumber,
        accountName: (data.accountName as string) || ps?.accountName || "",
      };
    else if (
      d.transferBank &&
      !d.transferBank.code &&
      (ps?.manualBank as { accountNumber?: string } | null)?.accountNumber === d.transferBank.accountNumber
    ) {
      // Unchanged account from before: keep it as it is.
    } else if (d.transferBank) {
      let accountName = "";
      if (paystackEnabled())
        try {
          accountName = (await resolveAccount(d.transferBank.accountNumber, d.transferBank.code)).accountName;
        } catch {
          if (!relaxed)
            return { ok: false, error: "We couldn't find the transfer account. Check the number and bank." };
        }
      data.manualBank = {
        bankName: d.transferBank.name,
        accountNumber: d.transferBank.accountNumber,
        accountName: accountName || store.name,
      };
    } else return { ok: false, error: "Add the account buyers should transfer to" };
  }

  await db.paymentSettings.upsert({
    where: { storeId: store.id },
    create: { storeId: store.id, ...data },
    update: data,
  });
  revalidatePath("/dashboard/settings/payments");
  revalidatePath("/dashboard");
  return { ok: true };
}
