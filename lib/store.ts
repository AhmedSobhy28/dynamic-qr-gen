import { createHash, randomBytes, timingSafeEqual } from "crypto";

// Tiny Upstash Redis REST client (no extra dependencies).
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const storeConfigured = Boolean(URL_ && TOKEN);

export async function redis(cmd: (string | number)[]): Promise<unknown> {
  if (!URL_ || !TOKEN) throw new Error("STORE_MISSING");
  const res = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("STORE_ERROR");
  const data = await res.json();
  if (data.error) throw new Error("STORE_ERROR");
  return data.result;
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function newCode(len = 8) {
  const b = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[b[i] % ALPHABET.length];
  return s;
}
export const newKey = () => randomBytes(18).toString("base64url");
export const hashKey = (k: string) => createHash("sha256").update(k).digest("hex");
export function keyMatches(key: string, hash: string) {
  const a = Buffer.from(hashKey(key));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const isCode = (c: string) => /^[a-z2-9]{8}$/.test(c);

// A destination has to be a public site. Loopback, private, link-local and
// CGNAT addresses are refused so a changeable QR can never be aimed at an
// internal host (a router page, a NAS, a cloud metadata endpoint).
const BLOCKED_SUFFIX =
  /(^|\.)(localhost|local|localdomain|internal|intranet|corp|home|lan|home\.arpa|invalid|test|example)$/i;

const BLOCKED_CIDRS: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
];

const ipToInt = (ip: string) => ip.split('.').reduce((n, part) => ((n << 8) | Number(part)) >>> 0, 0);

const inCidr = (ip: number, base: string, bits: number) => {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return ((ip & mask) >>> 0) === ((ipToInt(base) & mask) >>> 0);
};

export function isPrivateHost(rawHost: string) {
  // Trailing dots and surrounding brackets are normalised first: "localhost."
  // resolves exactly like "localhost".
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (host.includes(':')) return true; // every IPv6 literal
  if (BLOCKED_SUFFIX.test(host)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const ip = ipToInt(host);
    return BLOCKED_CIDRS.some(([base, bits]) => inCidr(ip, base, bits));
  }
  return false;
}

// Hosts that belong to this app itself. Extra names (the Vercel aliases and a
// custom domain) can be listed in SELF_HOSTS, comma separated.
export function selfHostSet(requestHost: string) {
  const names = (process.env.SELF_HOSTS || '')
    .split(',')
    .map((name) => name.trim().toLowerCase().replace(/\.+$/, ''))
    .filter(Boolean);
  names.push(requestHost.toLowerCase().replace(/\.+$/, ''));
  return new Set(names);
}

// Only http(s) destinations, never pointing back at this app.
export function cleanDestination(raw: unknown, selfHost: string | Set<string>): string | null {
  if (typeof raw !== "string") return null;
  let v = raw.trim();
  if (v.length === 0 || v.length > 2000) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    // Only the web ports: a short link is not a port scanner.
    if (u.port && u.port !== "80" && u.port !== "443") return null;

    // Canonicalise before checking, so "localhost." cannot slip past.
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
    if (!host.includes(".")) return null;
    u.hostname = host;

    if (isPrivateHost(host)) return null;

    const selfHosts = typeof selfHost === "string" ? selfHostSet(selfHost) : selfHost;
    if (selfHosts.has(host)) return null;

    const out = u.toString();
    return out.length <= 2048 ? out : null;
  } catch {
    return null;
  }
}

// Short-lived counter for rate limiting. Key is a hash of the caller address, kept ~1 minute, never the address itself.
export async function rateLimited(ip: string, bucket: string, max: number) {
  const k = `rl:${bucket}:${createHash("sha256").update(ip).digest("hex").slice(0, 24)}`;
  const n = Number(await redis(["INCR", k]));
  if (n === 1) await redis(["EXPIRE", k, 60]);
  return n > max;
}
export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
