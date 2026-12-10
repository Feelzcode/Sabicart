import "./_home/home.css";
import { getCatalog } from "@/server/billing";
import { getHomeTheme } from "@/server/settings";
import { HOME } from "./_home/content";
import { HomeClient } from "./_home/home-client";

// Re-checked every 5 minutes; saving the theme in /admin refreshes it straight away.
export const revalidate = 300;

/** Marketing homepage. Markup and styles come from the approved site preview; HomeClient adds the interactions. */
export default async function Home() {
  const theme = await getHomeTheme();
  const cat = await getCatalog();
  const n = (k: number) => `₦${Math.round(k / 100).toLocaleString("en-NG")}`;
  const prices: Record<string, string> = {
    G_M: n(cat.GROWTH.MONTHLY),
    G_Y: n(cat.GROWTH.YEARLY),
    P_M: n(cat.PRO.MONTHLY),
    P_Y: n(cat.PRO.YEARLY),
    SLOTS: n(cat.slots),
    BADGE: n(cat.badge),
    WA: n(cat.wa[0]?.[1] ?? 0),
  };
  const html = HOME.app.replace(/\{\{(\w+)\}\}/g, (m, k: string) => prices[k] ?? m);
  return (
    <div className="sc-home" data-home-theme={theme}>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static markup we generate from our own preview */}
      <div id="app" dangerouslySetInnerHTML={{ __html: html }} />
      <div className="modal" id="modal">
        <div className="box" id="mbox" />
      </div>
      <HomeClient theme={theme} />
    </div>
  );
}
