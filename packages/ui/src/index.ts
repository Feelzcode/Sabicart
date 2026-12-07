/** Same values as tokens.css, for places that need them in code (emails, OG images, charts). */
export const tokens = {
  canvas: "#F8FAFC",
  surface: "#FFFFFF",
  ink: "#0F172A",
  muted: "#64748B",
  line: "#E2E8F0",
  emerald: "#10B981",
  emeraldHover: "#059669",
  emeraldDeep: "#047857",
  navy: "#0A1628",
  navySelect: "#EAF0F8",
  navySoft: "#C9D6E8",
} as const;

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
