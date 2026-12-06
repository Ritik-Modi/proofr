// Email address helpers used by the guardrails.

/** Trimmed, lower-cased address. */
export function normalizeAddress(address: string): string {
  return address.trim().toLowerCase();
}

/** One plain address: local@domain.tld, no spaces, commas, angle brackets or display names. */
export function isValidAddress(address: string): boolean {
  return /^[^\s@<>,;"]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(address.trim());
}

/** Domain part, lower-cased, without a trailing dot. */
export function domainOf(address: string): string {
  const at = address.lastIndexOf("@");
  return at < 0 ? "" : normalizeAddress(address.slice(at + 1)).replace(/\.+$/, "");
}

/** "a.b+tag@x.com" -> "a.b@x.com", so a +tag can't slip past an exact-match block. */
export function withoutPlusTag(address: string): string {
  const a = normalizeAddress(address);
  const at = a.lastIndexOf("@");
  if (at < 0) return a;
  return `${a.slice(0, at).split("+")[0]}${a.slice(at)}`;
}

/** Bare domain from a stored value that may be a URL or have "www.": "https://www.x.com/" -> "x.com". */
export function bareDomain(value: string): string {
  return normalizeAddress(value)
    .replace(/^[a-z]+:\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/^www\./, "")
    .replace(/\.+$/, "");
}
