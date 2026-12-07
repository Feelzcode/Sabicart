import { COUNTRIES, type CountryCode } from "./countries";

/** All amounts are integers in minor units (kobo for NGN). */
export type Minor = number;

export function toMinor(major: number, country: CountryCode = "NG"): Minor {
  return Math.round(major * COUNTRIES[country].minorUnits);
}

export function toMajor(minor: Minor, country: CountryCode = "NG"): number {
  return minor / COUNTRIES[country].minorUnits;
}

/** formatMoney(4250000) → "₦42,500". Drops ".00" for whole amounts. */
export function formatMoney(minor: Minor, country: CountryCode = "NG"): string {
  const c = COUNTRIES[country];
  const major = minor / c.minorUnits;
  const whole = Number.isInteger(major);
  const n = major.toLocaleString(c.locale, {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
  return `${c.symbol}${n}`;
}

/** Percentage in basis points (150 = 1.5%), rounded half-up to the nearest minor unit. */
export function percentOf(amount: Minor, basisPoints: number): Minor {
  return Math.round((amount * basisPoints) / 10_000);
}
