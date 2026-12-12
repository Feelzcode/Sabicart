"use client";

import { COUNTRIES, type CountryCode, slugify } from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { useEffect, useMemo, useState, useTransition } from "react";
import { LogoMark, Wordmark } from "@/components/logo";
import { Button, btn, Field, Input, Select } from "@/components/ui";
import {
  CATEGORIES,
  type Category,
  type TemplateRules,
  templatesFor,
  templateThumb,
  tierOf,
} from "@/lib/templates";
import { banksFor, checkSlug, createStore, lookupAccount, type OnboardingInput } from "./actions";

type PayMode = OnboardingInput["payMode"];
const STEPS = ["You", "Store", "Delivery", "Payments"];
type Zone = { id: number; name: string; fee: string };
let zid = 0;
const newZone = (name = "", fee = ""): Zone => ({ id: ++zid, name, fee });
const defaultZones = (country: string): Zone[] =>
  country === "NG" ? [newZone("Lagos Mainland", "2500"), newZone("Lekki / Island", "4000")] : [newZone()];

export function OnboardingForm({
  firstName,
  lastName,
  linkPattern,
  templateRules = {},
  paidTemplatesOk = false,
}: {
  firstName: string;
  lastName: string;
  linkPattern: string;
  templateRules?: TemplateRules;
  paidTemplatesOk?: boolean;
}) {
  const [linkBefore = "", linkAfter = ""] = linkPattern.replace(/^https?:\/\//, "").split("{slug}");
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [done, setDone] = useState<{ slug: string; url: string } | null>(null);

  // Step 1
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [country, setCountry] = useState<CountryCode>("NG");
  const [wa, setWa] = useState("");
  const c = COUNTRIES[country];
  // Step 2
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugState, setSlugState] = useState<{ ok: boolean; error?: string } | null>(null);
  const [category, setCategory] = useState<Category>("FASHION");
  const [tpl, setTpl] = useState("atelier");
  // Step 3
  const [zones, setZones] = useState<Zone[]>(() => defaultZones("NG"));
  const [pickup, setPickup] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [freeOn, setFreeOn] = useState(false);
  const [freeMin, setFreeMin] = useState("50000");
  // Step 4
  const [payMode, setPayMode] = useState<PayMode>("SABI_PAY");
  const [banks, setBanks] = useState<{ name: string; code: string }[]>([]);
  const [canLookup, setCanLookup] = useState(false);
  const [bankCode, setBankCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [acct, setAcct] = useState("");
  const [acctName, setAcctName] = useState("");
  const [look, setLook] = useState<{ state: "idle" | "busy" | "ok" | "bad" | "err"; msg?: string }>({
    state: "idle",
  });
  const [pk, setPk] = useState("");
  const [policy, setPolicy] = useState(false);
  const [sk, setSk] = useState("");

  // Store name typed on the homepage
  useEffect(() => {
    try {
      const n = localStorage.getItem("sc_store_name");
      if (n) setStoreName(n);
    } catch {}
  }, []);
  useEffect(() => {
    if (!slugEdited) setSlug(slugify(storeName));
  }, [storeName, slugEdited]);
  useEffect(() => {
    if (slug.length < 3) return setSlugState(null);
    const t = setTimeout(() => checkSlug(slug).then(setSlugState), 450);
    return () => clearTimeout(t);
  }, [slug]);
  useEffect(() => {
    // A free template picked on the demo page comes first.
    let picked: string | null = null;
    try {
      picked = localStorage.getItem("sc_tpl");
    } catch {}
    const list = templatesFor(category, templateRules);
    setTpl(
      list.find((t) => t.id === picked && tierOf(t.id, templateRules) === "free")?.id ??
        list.find((t) => tierOf(t.id, templateRules) === "free")?.id ??
        "starter",
    );
  }, [category, templateRules]);
  useEffect(() => {
    setZones(defaultZones(country));
    setBanks([]);
    setBankCode("");
    setLook({ state: "idle" });
    if (!COUNTRIES[country].paystack) setPayMode("MANUAL");
    banksFor(country).then((r) => {
      setBanks(r.banks);
      setCanLookup(r.lookup);
    });
  }, [country]);
  // Free account-name lookup once bank + 10 digits are in.
  useEffect(() => {
    if (!canLookup || !bankCode || acct.length !== 10 || payMode === "OWN_PAYSTACK") return;
    setLook({ state: "busy" });
    lookupAccount({ bankCode, accountNumber: acct, firstName: first, lastName: last }).then((r) => {
      if (!r.ok) return setLook({ state: "err", msg: r.error });
      setAcctName(r.accountName);
      setLook({ state: r.match ? "ok" : "bad" });
    });
  }, [bankCode, acct, canLookup, first, last, payMode]);

  const zonesValid = zones.every((z) => z.name.trim() && z.fee !== "");
  const bankReady =
    payMode === "OWN_PAYSTACK"
      ? !sk || /^sk_(live|test)_/.test(sk)
      : payMode === "MANUAL" && !bankCode && !acct
        ? true
        : canLookup
          ? payMode === "SABI_PAY"
            ? look.state === "ok"
            : look.state === "ok" || look.state === "bad"
          : (bankCode || bankName) && acct.length >= 6 && acctName.trim().length > 2;

  const canNext = [
    first.trim() && last.trim() && wa.replace(/\D/g, "").length >= 7,
    storeName.trim().length >= 2 && slugState?.ok && tpl,
    (zones.length > 0 || pickup) && zonesValid && (!pickup || pickupAddress.trim()),
    bankReady && policy,
  ][step];

  function submit() {
    setErr("");
    const bank =
      payMode !== "OWN_PAYSTACK" && acct
        ? {
            code: bankCode,
            name: banks.find((b) => b.code === bankCode)?.name ?? bankName,
            accountNumber: acct,
            accountName: acctName,
          }
        : undefined;
    start(async () => {
      const r = await createStore({
        firstName: first,
        lastName: last,
        country,
        whatsapp: wa,
        storeName,
        slug,
        category,
        templateId: tpl,
        zones: zones.map((z) => ({ name: z.name, fee: Number(z.fee) || 0 })),
        pickup,
        pickupAddress,
        freeDeliveryMin: freeOn ? Number(freeMin) || 0 : null,
        payMode,
        bank,
        publicKey: pk || undefined,
        secretKey: sk || undefined,
        policy: true,
      });
      if (r.ok) setDone({ slug: r.slug, url: r.url });
      else setErr(r.error);
    });
  }

  if (done) return <Success storeName={storeName} url={done.url} />;

  return (
    <main className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-5 py-3">
          <span className="flex items-center gap-2 font-extrabold">
            <LogoMark /> <Wordmark className="hidden sm:inline-block" />
          </span>
          <ol className="flex flex-1 items-center gap-2">
            {STEPS.map((s, i) => (
              <li key={s} className="flex flex-1 flex-col gap-1">
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-colors duration-500",
                    i <= step ? "bg-emerald" : "bg-line",
                  )}
                />
                <span
                  className={cn(
                    "hidden text-xs font-semibold sm:block",
                    i === step ? "text-ink" : "text-muted",
                  )}
                >
                  {s}
                </span>
              </li>
            ))}
          </ol>
          <span className="text-sm font-semibold text-muted">
            {step + 1}/{STEPS.length}
          </span>
        </div>
      </header>

      <div key={step} className="mx-auto max-w-3xl animate-[fadeUp_.4s_var(--ease-out)_both] px-5 pb-32 pt-8">
        {step === 0 && (
          <section className="grid gap-5">
            <Title t="Let's set up your store" d="Takes about 3 minutes. You can change everything later." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="fn">
                <Input
                  id="fn"
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                  autoComplete="given-name"
                />
              </Field>
              <Field label="Last name" htmlFor="ln" hint="Must match the name on your bank account.">
                <Input
                  id="ln"
                  value={last}
                  onChange={(e) => setLast(e.target.value)}
                  autoComplete="family-name"
                />
              </Field>
            </div>
            <Field
              label="Where do you sell from?"
              htmlFor="ct"
              hint={`Prices in ${c.currency} (${c.symbol}). ${c.paystack ? "Card, transfer and USSD payments available." : "Buyers pay by bank transfer or WhatsApp for now."}`}
            >
              <div className="relative">
                {/* biome-ignore lint/performance/noImgElement: tiny static flag */}
                <img
                  src={`/flags/${country.toLowerCase()}.svg`}
                  alt=""
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-6 -translate-y-1/2 rounded-sm object-cover"
                />
                <Select
                  id="ct"
                  value={country}
                  onChange={(e) => setCountry(e.target.value as CountryCode)}
                  className="pl-12"
                >
                  {Object.values(COUNTRIES).map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.name} · {x.currency}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
            <Field label="WhatsApp number" htmlFor="wa" hint="Buyers can message you from your store.">
              <div className="flex">
                <span className="grid place-items-center rounded-l-button border-[1.5px] border-r-0 border-line bg-sub px-3 font-semibold text-muted">
                  {c.dialCode}
                </span>
                <Input
                  id="wa"
                  inputMode="tel"
                  value={wa}
                  onChange={(e) => setWa(e.target.value)}
                  placeholder="801 234 5678"
                  className="rounded-l-none"
                  autoComplete="tel-national"
                />
              </div>
            </Field>
          </section>
        )}

        {step === 1 && (
          <section className="grid gap-5">
            <Title t="Name your store" d="Pick a look. You can customise colours and sections later." />
            <Field label="Store name" htmlFor="sn">
              <Input
                id="sn"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Àṣà Atelier"
                autoFocus
              />
            </Field>
            <Field
              label="Store link"
              htmlFor="sl"
              error={slugState && !slugState.ok ? slugState.error : undefined}
              hint={slugState?.ok ? "✓ Available" : undefined}
            >
              <div className="flex">
                {linkBefore ? (
                  <span
                    title={linkBefore}
                    className="grid place-items-center whitespace-nowrap rounded-l-button border-[1.5px] border-r-0 border-line bg-sub px-3 text-sm font-semibold text-muted"
                  >
                    <span className="hidden sm:inline">{linkBefore}</span>
                    <span className="sm:hidden">…/s/</span>
                  </span>
                ) : null}
                <Input
                  id="sl"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(slugify(e.target.value));
                  }}
                  className={cn(linkBefore && "rounded-l-none", linkAfter && "rounded-r-none")}
                />
                {linkAfter ? (
                  <span className="grid place-items-center whitespace-nowrap rounded-r-button border-[1.5px] border-l-0 border-line bg-sub px-3 text-sm font-semibold text-muted">
                    {linkAfter}
                  </span>
                ) : null}
              </div>
            </Field>
            <Field label="What do you sell?">
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setCategory(x.id)}
                    aria-pressed={category === x.id}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold transition hover:border-slate-400 aria-pressed:border-navy aria-pressed:bg-navy-select"
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Template">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {templatesFor(category, templateRules).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTpl(t.id)}
                    aria-pressed={tpl === t.id}
                    disabled={!paidTemplatesOk && tierOf(t.id, templateRules) !== "free"}
                    className="group relative overflow-hidden disabled:cursor-not-allowed disabled:opacity-60 rounded-card border border-line bg-surface text-left transition duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)] aria-pressed:border-navy aria-pressed:bg-navy-select"
                  >
                    {/* biome-ignore lint/performance/noImgElement: static preview screenshot */}
                    <img
                      src={templateThumb(t.id, "desk")}
                      alt=""
                      className="aspect-[16/10] w-full object-cover object-top"
                    />
                    {!paidTemplatesOk && tierOf(t.id, templateRules) !== "free" ? (
                      <span className="absolute left-2 top-2 rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold text-white">
                        {tierOf(t.id, templateRules) === "pro" ? "Pro Luxury" : "Growth"}
                      </span>
                    ) : null}
                    <span className="block p-3">
                      <b className="block text-sm">{t.look}</b>
                      <small className="text-xs text-muted">{t.description}</small>
                    </span>
                  </button>
                ))}
              </div>
            </Field>
          </section>
        )}

        {step === 2 && (
          <section className="grid gap-5">
            <Title
              t="Where do you deliver?"
              d="Buyers pick one at checkout, and the fee is added for them."
            />
            <div className="grid gap-3">
              {zones.map((z, i) => (
                <div key={z.id} className="grid grid-cols-[minmax(0,1fr)_130px_40px] items-center gap-2">
                  <Input
                    aria-label="Area name"
                    placeholder="e.g. Lagos Mainland"
                    value={z.name}
                    onChange={(e) =>
                      setZones(zones.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))
                    }
                  />
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                      {c.symbol}
                    </span>
                    <Input
                      aria-label="Delivery fee"
                      inputMode="decimal"
                      value={z.fee}
                      onChange={(e) =>
                        setZones(
                          zones.map((x, k) =>
                            k === i ? { ...x, fee: e.target.value.replace(/[^\d.]/g, "") } : x,
                          ),
                        )
                      }
                      className="pl-11"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label="Remove area"
                    onClick={() => setZones(zones.filter((_, k) => k !== i))}
                    className="grid size-10 place-items-center rounded-full text-muted hover:bg-sub"
                  >
                    ✕
                  </button>
                </div>
              ))}
              {zones.length < 3 ? (
                <button
                  type="button"
                  onClick={() => setZones([...zones, newZone()])}
                  className={cn(btn.ghost, "justify-self-start")}
                >
                  + Add area
                </button>
              ) : (
                <p className="text-sm text-muted">
                  Free plan: up to 3 delivery areas. Growth gives you unlimited.
                </p>
              )}
            </div>
            <Toggle
              on={pickup}
              set={setPickup}
              label="Buyers can pick up from me"
              hint="Free for the buyer. They see your opening hours."
            />
            {pickup && (
              <Field label="Pickup address" htmlFor="pa">
                <Input
                  id="pa"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Shop address buyers come to"
                />
              </Field>
            )}
            <Toggle
              on={freeOn}
              set={setFreeOn}
              label="Free delivery on bigger orders"
              hint="Encourages buyers to add one more item."
            />
            {freeOn && (
              <Field label="Free delivery on orders from" htmlFor="fm">
                <div className="relative max-w-60">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                    {c.symbol}
                  </span>
                  <Input
                    id="fm"
                    inputMode="decimal"
                    value={freeMin}
                    onChange={(e) => setFreeMin(e.target.value.replace(/[^\d.]/g, ""))}
                    className="pl-11"
                  />
                </div>
              </Field>
            )}
          </section>
        )}

        {step === 3 && (
          <section className="grid gap-5">
            <Title
              t="How do you want to get paid?"
              d="Pick one to start. In Payments you can turn on both, and Pro sellers can connect their own Paystack."
            />
            <div className="grid gap-3">
              {(
                [
                  [
                    "SABI_PAY",
                    "KobaCart Pay",
                    "Buyers pay by card, transfer or USSD. We pay into your bank automatically. Small fee per sale.",
                    c.paystack,
                  ],
                  [
                    "MANUAL",
                    "Direct bank transfer",
                    "Buyers transfer to your account and can attach a receipt. You confirm each payment.",
                    true,
                  ],
                ] as const
              )
                .filter((o) => o[3])
                .map(([k, t, d]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPayMode(k)}
                    aria-pressed={payMode === k}
                    className="flex gap-3 rounded-card border border-line bg-surface p-4 text-left transition hover:border-slate-400 aria-pressed:border-navy aria-pressed:bg-navy-select"
                  >
                    <span
                      className={cn(
                        "mt-0.5 size-5 flex-none rounded-full border-2 transition-all",
                        payMode === k ? "border-[6px] border-emerald-deep" : "border-slate-300",
                      )}
                    />
                    <span>
                      <b className="block">{t}</b>
                      <small className="text-sm text-muted">{d}</small>
                    </span>
                  </button>
                ))}
            </div>

            {payMode !== "OWN_PAYSTACK" ? (
              <div className="grid gap-4 rounded-card border border-line bg-surface p-4">
                <b>
                  {payMode === "SABI_PAY" ? "Where should we send your money?" : "Account buyers transfer to"}
                  {payMode === "MANUAL" ? <span className="font-normal text-muted"> (optional)</span> : null}
                </b>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bank" htmlFor="bk">
                    {banks.length ? (
                      <Select id="bk" value={bankCode} onChange={(e) => setBankCode(e.target.value)}>
                        <option value="">Choose your bank</option>
                        {banks.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <Input
                        id="bk"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Bank name"
                      />
                    )}
                  </Field>
                  <Field label="Account number" htmlFor="ac">
                    <Input
                      id="ac"
                      inputMode="numeric"
                      value={acct}
                      onChange={(e) => setAcct(e.target.value.replace(/\D/g, "").slice(0, 20))}
                      placeholder={canLookup ? "10 digits" : "Account number"}
                    />
                  </Field>
                </div>
                {canLookup ? (
                  <div>
                    <div
                      className={cn(
                        "flex min-h-12 items-center justify-between rounded-button border-[1.5px] px-3.5 text-sm",
                        look.state === "ok"
                          ? "border-emerald/50 bg-emerald/10 font-bold"
                          : look.state === "bad"
                            ? "border-red-300 bg-red-50 font-bold"
                            : look.state === "err"
                              ? "border-red-300 bg-red-50 text-red-700"
                              : "border-line bg-sub text-muted",
                      )}
                    >
                      {look.state === "busy"
                        ? "Checking account…"
                        : look.state === "ok" || look.state === "bad"
                          ? acctName
                          : look.state === "err"
                            ? look.msg
                            : "Account name shows here"}
                      {look.state === "ok" ? (
                        <span className="grid size-6 place-items-center rounded-full bg-emerald-deep text-xs text-white">
                          ✓
                        </span>
                      ) : null}
                    </div>
                    {look.state === "ok" ? (
                      <p className="mt-1.5 text-[13px] font-semibold text-emerald-deep">
                        ✓ Matches your name, {first} {last}
                      </p>
                    ) : null}
                    {look.state === "bad" ? (
                      <p className="mt-1.5 text-[13px] font-semibold text-red-700">
                        ✕ Doesn't match your name, {first} {last}.{" "}
                        {payMode === "SABI_PAY"
                          ? "Use an account in your own name, or go back and correct your name."
                          : "Buyers will see this name when they transfer."}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <Field label="Account name" htmlFor="an">
                    <Input
                      id="an"
                      value={acctName}
                      onChange={(e) => setAcctName(e.target.value)}
                      placeholder="Name on the account"
                    />
                  </Field>
                )}
              </div>
            ) : (
              <div className="grid gap-4 rounded-card border border-line bg-surface p-4">
                <p className="text-sm text-muted">
                  Find your keys in Paystack → Settings → API Keys &amp; Webhooks. You can also add them later
                  in Payments.
                </p>
                <Field label="Public key" htmlFor="pk">
                  <Input
                    id="pk"
                    value={pk}
                    onChange={(e) => setPk(e.target.value.trim())}
                    placeholder="pk_live_…"
                    autoComplete="off"
                  />
                </Field>
                <Field label="Secret key" htmlFor="sk" hint="Stored encrypted. We never show it again.">
                  <Input
                    id="sk"
                    type="password"
                    value={sk}
                    onChange={(e) => setSk(e.target.value.trim())}
                    placeholder="sk_live_…"
                    autoComplete="off"
                  />
                </Field>
              </div>
            )}
            <label className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 text-sm">
              <input
                id="obpol"
                type="checkbox"
                className="mt-0.5 size-4"
                checked={policy}
                onChange={(e) => setPolicy(e.target.checked)}
              />
              <span>
                I agree to the{" "}
                <a
                  href="/legal#seller"
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-emerald-deep underline"
                >
                  KobaCart seller policies
                </a>{" "}
                and{" "}
                <a
                  href="/legal"
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-emerald-deep underline"
                >
                  privacy policy
                </a>
                .
              </span>
            </label>
            {err ? (
              <p className="rounded-button bg-red-50 p-3 text-sm font-semibold text-red-700">{err}</p>
            ) : null}
          </section>
        )}
      </div>

      <footer className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl gap-3 px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {step > 0 ? (
            <Button variant="ghost" type="button" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : null}
          <Button
            type="button"
            className="flex-1"
            disabled={!canNext || pending}
            onClick={() => (step < 3 ? setStep(step + 1) : submit())}
          >
            {step < 3 ? "Continue" : pending ? "Creating your store…" : "Create my store"}
          </Button>
        </div>
      </footer>
    </main>
  );
}

function Title({ t, d }: { t: string; d: string }) {
  return (
    <div>
      <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-3xl">{t}</h1>
      <p className="mt-1.5 text-muted">{d}</p>
    </div>
  );
}

function Toggle({
  on,
  set,
  label,
  hint,
}: {
  on: boolean;
  set: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => set(!on)}
      className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 text-left"
    >
      <span
        className={cn(
          "relative h-7 w-12 flex-none rounded-full transition-colors",
          on ? "bg-emerald" : "bg-slate-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-6 rounded-full bg-white shadow transition-all duration-300 ease-[var(--ease-spring)]",
            on ? "left-[22px]" : "left-0.5",
          )}
        />
      </span>
      <span>
        <b className="block text-[15px]">{label}</b>
        <small className="text-sm text-muted">{hint}</small>
      </span>
    </button>
  );
}

function Success({ storeName, url }: { storeName: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const share = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(`Shop ${storeName} here: ${url}`)}`,
    [storeName, url],
  );
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-5 py-10">
      <div className="w-full max-w-md animate-[fadeUp_.5s_var(--ease-out)_both] text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald text-3xl text-white">
          ✓
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">{storeName} is live!</h1>
        <p className="mt-2 text-muted">
          Add your first products, then share your link on WhatsApp and Instagram.
        </p>
        <div className="mt-6 flex items-center gap-2 rounded-button border border-line bg-surface p-1.5 pl-4 text-left">
          <span className="flex-1 truncate font-mono text-sm font-semibold">
            {url.replace(/^https?:\/\//, "")}
          </span>
          <Button
            type="button"
            className="h-10 px-4 text-sm"
            onClick={() => {
              navigator.clipboard?.writeText(url);
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <div className="mt-4 grid gap-3">
          <a href="/dashboard" className={btn.primary}>
            Go to my dashboard
          </a>
          <a href={share} target="_blank" rel="noopener" className={btn.ghost}>
            Share on WhatsApp
          </a>
          <a href={url} target="_blank" rel="noopener" className="text-sm font-bold text-emerald-deep">
            View my store →
          </a>
        </div>
      </div>
    </main>
  );
}
