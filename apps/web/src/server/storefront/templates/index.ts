import { atelier } from "./atelier";
import { beauty } from "./beauty";
import { boutique } from "./boutique";
import { food } from "./food";
import { gadgets } from "./gadgets";
import { jewellery, luxe } from "./gallery";
import { pro } from "./pro";
import { resort } from "./resort";
import { starter } from "./starter";
import { streetwear } from "./streetwear";

export const PATCHES: Record<string, (h: string) => string> = {
  starter,
  jewellery,
  luxe,
  atelier,
  boutique,
  resort,
  streetwear,
  beauty,
  gadgets,
  food,
  "pro-fashion": pro,
  "pro-cakes": pro,
};
