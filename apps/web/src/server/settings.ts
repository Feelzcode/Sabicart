import "server-only";
import { getDb } from "./db";

export type HomeTheme = "light" | "dark" | "system";
export const HOME_THEMES: { id: HomeTheme; label: string; hint: string }[] = [
  { id: "light", label: "Light", hint: "Navy hero, light page below. The approved design." },
  { id: "dark", label: "Dark", hint: "Dark all the way down." },
  {
    id: "system",
    label: "Follow the visitor's device",
    hint: "Light or dark depending on each visitor's phone or laptop setting.",
  },
];

/** Homepage theme set in /admin. Falls back to light if the database can't be reached. */
export async function getHomeTheme(): Promise<HomeTheme> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "home.theme" } });
    const v = row?.value;
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

export async function setHomeTheme(theme: HomeTheme, userId: string): Promise<void> {
  await getDb().siteSetting.upsert({
    where: { key: "home.theme" },
    update: { value: theme, updatedById: userId },
    create: { key: "home.theme", value: theme, updatedById: userId },
  });
}
