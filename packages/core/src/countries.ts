export type CountryCode = "NG" | "GH" | "KE" | "ZA" | "CI" | "GB" | "US" | "CA";

export interface Country {
  code: CountryCode;
  name: string;
  currency: string;
  symbol: string;
  dialCode: string;
  /** Minor units per major unit (kobo per naira). XOF has none. */
  minorUnits: number;
  /** Card payments through Paystack are available. */
  paystack: boolean;
  locale: string;
}

export const COUNTRIES: Record<CountryCode, Country> = {
  NG: {
    code: "NG",
    name: "Nigeria",
    currency: "NGN",
    symbol: "₦",
    dialCode: "+234",
    minorUnits: 100,
    paystack: true,
    locale: "en-NG",
  },
  GH: {
    code: "GH",
    name: "Ghana",
    currency: "GHS",
    symbol: "GH₵",
    dialCode: "+233",
    minorUnits: 100,
    paystack: true,
    locale: "en-GH",
  },
  KE: {
    code: "KE",
    name: "Kenya",
    currency: "KES",
    symbol: "KSh",
    dialCode: "+254",
    minorUnits: 100,
    paystack: true,
    locale: "en-KE",
  },
  ZA: {
    code: "ZA",
    name: "South Africa",
    currency: "ZAR",
    symbol: "R",
    dialCode: "+27",
    minorUnits: 100,
    paystack: true,
    locale: "en-ZA",
  },
  CI: {
    code: "CI",
    name: "Côte d'Ivoire",
    currency: "XOF",
    symbol: "CFA",
    dialCode: "+225",
    minorUnits: 1,
    paystack: true,
    locale: "fr-CI",
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    currency: "GBP",
    symbol: "£",
    dialCode: "+44",
    minorUnits: 100,
    paystack: false,
    locale: "en-GB",
  },
  US: {
    code: "US",
    name: "United States",
    currency: "USD",
    symbol: "$",
    dialCode: "+1",
    minorUnits: 100,
    paystack: false,
    locale: "en-US",
  },
  CA: {
    code: "CA",
    name: "Canada",
    currency: "CAD",
    symbol: "CA$",
    dialCode: "+1",
    minorUnits: 100,
    paystack: false,
    locale: "en-CA",
  },
};

export function getCountry(code: string): Country {
  const c = COUNTRIES[code as CountryCode];
  if (!c) throw new Error(`Unsupported country: ${code}`);
  return c;
}

/** Normalises a local phone number to E.164, e.g. ("NG", "0801 234 5678") → "+2348012345678". */
export function toE164(country: CountryCode, input: string): string {
  const { dialCode } = COUNTRIES[country];
  let digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return `+${digits.slice(1).replace(/\D/g, "")}`;
  const dial = dialCode.slice(1);
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith(dial) && digits.length > dial.length + 6) return `+${digits}`;
  digits = digits.replace(/^0+/, "");
  return `+${dial}${digits}`;
}
