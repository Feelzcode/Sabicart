/** Lowercase words without accents, ignoring initials and punctuation. "Àṣà-Tolu O." → ["asa", "tolu"] */
function words(name: string): string[] {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1);
}

/**
 * Does a bank account name belong to the person on the profile?
 * Order doesn't matter and short forms count: "Tolu Adebayo" matches "ADEBAYO TOLULOPE".
 * Every profile word must match one account word, and at least two words must be given.
 */
export function namesMatch(profileName: string, accountName: string): boolean {
  const p = words(profileName);
  const a = words(accountName);
  if (p.length < 2 || a.length === 0) return false;
  const used = new Set<number>();
  return p.every((w) => {
    const i = a.findIndex(
      (v, k) => !used.has(k) && (v.startsWith(w) || w.startsWith(v)) && Math.min(v.length, w.length) >= 3,
    );
    if (i < 0) return false;
    used.add(i);
    return true;
  });
}
