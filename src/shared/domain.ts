import { getDomain, getHostname, parse } from "tldts";

/** Registrable domain, treating hosts such as github.io as separate sites. */
export function siteOf(hostname: string): string {
  return getDomain(hostname, { allowPrivateDomains: true }) ?? hostname;
}

export function hostOf(url: string): string | null {
  return /^(https?|wss?):/i.test(url) ? getHostname(url) : null;
}

export function isLocalHost(hostname: string): boolean {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return true;
  const { isIp } = parse(hostname);
  if (!isIp) return false;
  return /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1|\[?f[cde])/i.test(hostname);
}

/** Only real, public websites are counted in the Overview. */
export function isCountable(hostname: string): boolean {
  const { isIp, domain, isIcann } = parse(hostname);
  return !isIp && domain !== null && isIcann === true;
}

export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
