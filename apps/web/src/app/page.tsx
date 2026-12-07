import "./_home/home.css";
import { HOME } from "./_home/content";
import { HomeClient } from "./_home/home-client";

/** Marketing homepage. Markup and styles come from the approved site preview; HomeClient adds the interactions. */
export default function Home() {
  return (
    <div data-theme="light" className="sc-home">
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static markup we generate from our own preview */}
      <div id="app" dangerouslySetInnerHTML={{ __html: HOME.app }} />
      <div className="modal" id="modal">
        <div className="box" id="mbox" />
      </div>
      <HomeClient />
    </div>
  );
}
