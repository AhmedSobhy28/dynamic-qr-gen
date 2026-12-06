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
const PRIVATE_NAME = /^(localhost|[^.]*\.local|[^.]*\.internal|[^.]*\.localhost)$/i;

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (PRIVATE_NAME.test(host)) return true;
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  // A bare IPv6 literal is never a useful public QR destination.
  return host.includes(':');
}

// Only http(s) destinations, never pointing back at this app.
export function cleanDestination(raw: unknown, selfHost: string): string | null {
  if (typeof raw !== "string") return null;
  let v = raw.trim();
  if (v.length === 0 || v.length > 2000) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    if (!u.hostname.includes(".")) return null;
    if (isPrivateHost(u.hostname)) return null;
    if (u.host.toLowerCase() === selfHost.toLowerCase()) return null;
    return u.toString();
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
