import "./_home/home.css";
import { getHomeTheme } from "@/server/settings";
import { HOME } from "./_home/content";
import { HomeClient } from "./_home/home-client";

// Re-checked every 5 minutes; saving the theme in /admin refreshes it straight away.
export const revalidate = 300;

/** Marketing homepage. Markup and styles come from the approved site preview; HomeClient adds the interactions. */
export default async function Home() {
  const theme = await getHomeTheme();
  return (
    <div className="sc-home" data-home-theme={theme}>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static markup we generate from our own preview */}
      <div id="app" dangerouslySetInnerHTML={{ __html: HOME.app }} />
      <div className="modal" id="modal">
        <div className="box" id="mbox" />
      </div>
      <HomeClient theme={theme} />
    </div>
  );
}
