import { COUNTRIES } from "@sabicart/core";
import { Card } from "@/components/ui";
import { subdomainUrl } from "@/lib/store-url";
import { getHomeTheme, getPriceFloors, getSubdomainsOn, HOME_THEMES } from "@/server/settings";
import { PriceFloorForm } from "./price-floor";
import { SubdomainSwitch } from "./subdomain-switch";
import { ThemeForm } from "./theme-form";

export default async function SiteSettings() {
  const [theme, subOn, floors] = await Promise.all([getHomeTheme(), getSubdomainsOn(), getPriceFloors()]);
  const floorRows = Object.entries(floors).map(([currency, minor]) => {
    const c = Object.values(COUNTRIES).find((x) => x.currency === currency);
    return { currency, symbol: c?.symbol ?? currency, major: minor / (c?.minorUnits ?? 100) };
  });
  const example = subdomainUrl("ada")?.replace(/^https?:\/\//, "") ?? null;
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
      <Card>
        <h2 className="text-lg font-bold">Store subdomains</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Every store always has www.kobacart.com/s/store-name. Turn this on to also give sellers a short link
          like ada.kobacart.com. Only switch it on after *.kobacart.com is connected in Vercel (Domains), or
          the short links won’t open. Both links keep working either way.
        </p>
        <SubdomainSwitch on={subOn} example={example} />
      </Card>
      <Card>
        <h2 className="text-lg font-bold">Lowest product price</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Sellers can’t set a price below this, and checkout refuses any item that would cost less, after
          choices and extras. One amount per currency.
        </p>
        <PriceFloorForm rows={floorRows} />
      </Card>
    </div>
  );
}
