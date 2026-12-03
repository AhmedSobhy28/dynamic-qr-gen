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
