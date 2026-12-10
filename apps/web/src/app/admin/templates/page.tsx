import { TEMPLATES, tierOf } from "@/lib/templates";
import { getDb } from "@/server/db";
import { getTemplateRules } from "@/server/settings";
import { PageTitle } from "../ui";
import { TemplateCard } from "./template-card";

export default async function Templates() {
  const [rules, uses] = await Promise.all([
    getTemplateRules(),
    getDb().store.groupBy({ by: ["templateId"], _count: true }),
  ]);
  return (
    <>
      <PageTitle>Templates</PageTitle>
      <p className="mb-4 max-w-3xl text-muted">
        Templates are built and tested by the KobaCart team. Here you choose which ones sellers can pick and
        their tier. Every plan: free for all. Growth: included in Growth, Starter can buy it. Pro Luxury:
        included in Pro, Growth can buy it. Prices are set in Prices &amp; switches. Stores already using a
        template keep it if you switch it off.
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {TEMPLATES.map((t) => (
          <TemplateCard
            key={t.id}
            id={t.id}
            name={t.name}
            look={t.look}
            uses={uses.find((u) => u.templateId === t.id)?._count ?? 0}
            on={rules[t.id]?.on !== false}
            tier={tierOf(t.id, rules)}
          />
        ))}
      </div>
    </>
  );
}
