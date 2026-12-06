// Guessed addresses are not published on the hosted demo: the local part is
// masked to its first letter ("a****@example.co"), PLAN.md section 6.

export function shouldMaskEmails(env: Record<string, string | undefined> = process.env): boolean {
  return env.HOSTED === "1" || env.HOSTED === "true" || env.NODE_ENV === "production";
}

export function maskAddress(address: string): string {
  const at = address.lastIndexOf("@");
  if (at < 1) return "****";
  return `${address[0]}****${address.slice(at)}`;
}
