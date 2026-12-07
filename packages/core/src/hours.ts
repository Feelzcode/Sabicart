/** weekday: 0 = Monday … 6 = Sunday. Times are "HH:MM" in the store's time zone. */
export interface DayHours {
  weekday: number;
  isOpen: boolean;
  opensAt: string;
  closesAt: string;
}

export interface ClosedRange {
  /** "YYYY-MM-DD", inclusive */
  startsOn: string;
  endsOn: string;
  reason: string;
}

export type OpenState =
  | { open: true; closesAt: string }
  | { open: false; reason: "holiday"; note: string; reopens: { weekday: number; at: string } | null }
  | { open: false; reason: "closed"; reopens: { weekday: number; at: string } | null };

/** Local wall-clock parts for a moment in a given IANA time zone. */
export function localParts(at: Date, timeZone: string): { date: string; weekday: number; time: string } {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday ?? "");
  return { date: `${p.year}-${p.month}-${p.day}`, weekday, time: `${p.hour}:${p.minute}` };
}

export function validateDay(d: DayHours): string | null {
  if (!d.isOpen) return null;
  if (!/^\d{2}:\d{2}$/.test(d.opensAt) || !/^\d{2}:\d{2}$/.test(d.closesAt)) return "Use HH:MM times";
  return d.opensAt < d.closesAt ? null : "Closing time must be after opening time";
}

function nextOpening(
  hours: DayHours[],
  weekday: number,
  time: string,
): { weekday: number; at: string } | null {
  for (let k = 0; k < 8; k++) {
    const d = hours.find((h) => h.weekday === (weekday + k) % 7);
    if (d?.isOpen && (k > 0 || time < d.opensAt)) return { weekday: d.weekday, at: d.opensAt };
  }
  return null;
}

export function openState(hours: DayHours[], closed: ClosedRange[], at: Date, timeZone: string): OpenState {
  const { date, weekday, time } = localParts(at, timeZone);
  const holiday = closed.find((c) => date >= c.startsOn && date <= c.endsOn);
  if (holiday) return { open: false, reason: "holiday", note: holiday.reason, reopens: null };
  const today = hours.find((h) => h.weekday === weekday);
  if (today?.isOpen && time >= today.opensAt && time < today.closesAt)
    return { open: true, closesAt: today.closesAt };
  return { open: false, reason: "closed", reopens: nextOpening(hours, weekday, time) };
}
