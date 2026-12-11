import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, TEMPLATES } from "@/lib/templates";
import { DemoViewer } from "./viewer";

export const dynamicParams = false;
export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = TEMPLATES.find((x) => x.id === id);
  return { title: t ? `${t.name} · KobaCart template demo` : "Template demo" };
}

export default async function Demo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) notFound();
  const kind =
    t.category === "ANY"
      ? "Any shop"
      : (CATEGORIES.find((c) => c.id === t.category)?.label.split(" ")[0] ?? "");
  return (
    <DemoViewer
      id={t.id}
      name={t.name}
      sub={`${kind} · ${t.look} template`}
      others={TEMPLATES.filter((x) => x.id !== t.id).map((x) => ({ id: x.id, name: x.name }))}
    />
  );
}
