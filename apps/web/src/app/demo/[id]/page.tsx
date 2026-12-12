import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, PRO_DEMOS, TEMPLATES } from "@/lib/templates";
import { DemoViewer } from "./viewer";

export const dynamicParams = false;
export function generateStaticParams() {
  return [...TEMPLATES.map((t) => ({ id: t.id })), ...PRO_DEMOS.map((t) => ({ id: t.id }))];
}

const others = (id: string) =>
  [
    ...TEMPLATES.map((x) => ({ id: x.id, name: x.name })),
    ...PRO_DEMOS.map((x) => ({ id: x.id, name: x.name })),
  ].filter((x) => x.id !== id);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = TEMPLATES.find((x) => x.id === id) ?? PRO_DEMOS.find((x) => x.id === id);
  return { title: t ? `${t.name} · KobaCart template demo` : "Template demo" };
}

export default async function Demo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pro = PRO_DEMOS.find((x) => x.id === id);
  if (pro)
    return (
      <DemoViewer
        id={pro.id}
        name={pro.name}
        sub={`${pro.kind} · ${pro.look} template · ${pro.previewOnly ? "preview only" : "Pro: included in Pro, ₦8,500 on Growth"}`}
        others={others(id)}
        views={[
          { label: "Storefront", src: `/pro/${pro.k}/index.html` },
          { label: "Product page", src: `/pro/showcase/index.html#${pro.i}` },
          { label: "Share cards", src: `/pro/share/index.html#${pro.i}`, desktop: true },
        ]}
        locked={pro.previewOnly ? "Preview only" : "Coming soon"}
      />
    );
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) notFound();
  const kind =
    t.category === "ANY"
      ? "Any shop"
      : (CATEGORIES.find((c) => c.id === t.category)?.label.split(" ")[0] ?? "");
  return <DemoViewer id={t.id} name={t.name} sub={`${kind} · ${t.look} template`} others={others(id)} />;
}
