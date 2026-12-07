import { notFound } from "next/navigation";
import { getDb } from "@/server/db";

/** Storefront entry. Step 4 replaces this with the real templates. */
export default async function StorePage({ params }: { params: Promise<{ host: string; path?: string[] }> }) {
  const { host } = await params;
  const key = decodeURIComponent(host).toLowerCase();
  const db = getDb();
  const store = await db.store.findFirst({
    where: { OR: [{ slug: key }, { domains: { some: { hostname: key } } }], status: "ACTIVE" },
    select: { name: true, whatsapp: true },
  });
  if (!store) notFound();
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas p-6 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-navy text-2xl font-extrabold text-white">
          {store.name.slice(0, 1)}
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{store.name}</h1>
        <p className="mt-2 text-muted">New products are coming soon.</p>
        {store.whatsapp ? (
          <a
            href={`https://wa.me/${store.whatsapp.replace(/\D/g, "")}`}
            className="mt-5 inline-flex h-12 items-center rounded-button bg-emerald px-6 font-bold text-white"
          >
            Chat on WhatsApp
          </a>
        ) : null}
        <p className="mt-10 text-xs text-muted">Powered by SabiCart</p>
      </div>
    </main>
  );
}
