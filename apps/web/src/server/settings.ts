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

import type { TemplateRules } from "@/lib/templates";

/** Template on/off and free/paid choices made in /admin/templates. */
export async function getTemplateRules(): Promise<TemplateRules> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "templates" } });
    return (row?.value as TemplateRules | undefined) ?? {};
  } catch {
    return {};
  }
}

export async function setTemplateRules(rules: TemplateRules, userId: string): Promise<void> {
  await getDb().siteSetting.upsert({
    where: { key: "templates" },
    update: { value: rules, updatedById: userId },
    create: { key: "templates", value: rules, updatedById: userId },
  });
}

/** Store subdomains (<store>.kobacart.com) as a second link for sellers. Off until *.kobacart.com works. */
export async function getSubdomainsOn(): Promise<boolean> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "stores.subdomains" } });
    return row?.value === true;
  } catch {
    return false;
  }
}

export async function setSubdomainsOn(on: boolean, userId: string) {
  await getDb().siteSetting.upsert({
    where: { key: "stores.subdomains" },
    update: { value: on, updatedById: userId },
    create: { key: "stores.subdomains", value: on, updatedById: userId },
  });
}

import { DEFAULT_PRICE_FLOOR } from "@sabicart/core";

/** Lowest price a buyer can pay per currency, in minor units. Set in /admin/settings. */
export async function getPriceFloors(): Promise<Record<string, number>> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "pricing.floor" } });
    const v = (row?.value ?? {}) as Record<string, unknown>;
    const out: Record<string, number> = { ...DEFAULT_PRICE_FLOOR };
    for (const k of Object.keys(DEFAULT_PRICE_FLOOR)) {
      const n = v[k];
      if (typeof n === "number" && Number.isInteger(n) && n >= 0) out[k] = n;
    }
    return out;
  } catch {
    return { ...DEFAULT_PRICE_FLOOR };
  }
}

export async function setPriceFloors(floors: Record<string, number>, userId: string) {
  await getDb().siteSetting.upsert({
    where: { key: "pricing.floor" },
    update: { value: floors, updatedById: userId },
    create: { key: "pricing.floor", value: floors, updatedById: userId },
  });
}
