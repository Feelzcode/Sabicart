"use client";

import { useState, useTransition } from "react";
import { btn, Field, Input, Select } from "@/components/ui";
import { makeDemoStore } from "../actions";

export function DemoForm(p: { email: string; kits: [string, string][]; templates: [string, string][] }) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<{ url?: string; id?: string; mine?: boolean; error?: string } | null>(null);
  return (
    <details className="mb-4 rounded-card border border-line bg-surface p-4">
      <summary className="cursor-pointer font-bold">+ Create a demo store</summary>
      <p className="mt-1 text-sm text-muted">
        A ready store with sample products and photos, for demos and testing links on WhatsApp, Instagram,
        Facebook and TikTok. Checkout shows a demo bank account, so nobody pays real money.
      </p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            setRes(null);
            const r = await makeDemoStore({
              email: String(f.get("email")),
              storeName: String(f.get("name")),
              kit: String(f.get("kit")),
              templateId: String(f.get("tpl")),
            });
            setRes(r.ok ? { url: r.url, id: r.id, mine: r.mine } : { error: r.error });
          });
        }}
      >
        <Field
          label="Owner email"
          hint="Keep your own email to manage it straight from here"
          htmlFor="demail"
        >
          <Input id="demail" name="email" type="email" defaultValue={p.email} required />
        </Field>
        <Field label="Store name" htmlFor="dname">
          <Input id="dname" name="name" defaultValue="Kemi Fashion" required />
        </Field>
        <Field label="Sample products" htmlFor="dkit">
          <Select id="dkit" name="kit" defaultValue="fashion">
            {p.kits.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Template" hint="Leave as default to match the products" htmlFor="dtpl">
          <Select id="dtpl" name="tpl" defaultValue="">
            <option value="">Default for these products</option>
            {p.templates.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <button type="submit" className={btn.primary} disabled={pending}>
            {pending ? "Creating…" : "Create demo store"}
          </button>
          {res?.url ? (
            <p className="mt-3 text-sm font-semibold text-emerald-deep">
              ✓ Ready:{" "}
              <a className="underline" href={res.url} target="_blank" rel="noopener">
                {res.url}
              </a>
              {res.id && res.mine ? (
                <>
                  {" · "}
                  <a className="underline" href={`/dashboard/switch?store=${res.id}&to=/dashboard/products`}>
                    Manage products
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {res?.error ? <p className="mt-3 text-sm font-semibold text-red-700">{res.error}</p> : null}
        </div>
      </form>
    </details>
  );
}
