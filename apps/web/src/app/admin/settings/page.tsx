import { Card } from "@/components/ui";
import { getHomeTheme, HOME_THEMES } from "@/server/settings";
import { ThemeForm } from "./theme-form";

export default async function SiteSettings() {
  const theme = await getHomeTheme();
  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-extrabold tracking-tight">Site settings</h1>
      <Card>
        <h2 className="text-lg font-bold">Homepage theme</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          The hero stays navy in every option. This changes the sections below it.
        </p>
        <ThemeForm current={theme} options={HOME_THEMES} />
      </Card>
    </div>
  );
}
