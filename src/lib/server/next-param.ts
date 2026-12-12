/** Normalise a `?next=` redirect target to a same-site path. */
export function safeNextParam(v: string | string[] | undefined): string {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/account";
}
