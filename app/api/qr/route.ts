import { NextResponse } from "next/server";
import { storeConfigured, redis, newCode, newKey, hashKey, cleanDestination, rateLimited, clientIp } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!storeConfigured) return NextResponse.json({ error: "Dynamic links are not set up on this deployment." }, { status: 503 });
  try {
    if (await rateLimited(clientIp(req), "create", 10)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    const body = await req.json().catch(() => ({}));
    const host = (req.headers.get("host") || new URL(req.url).host);
    const dest = cleanDestination(body?.url, host);
    if (!dest) return NextResponse.json({ error: "Enter a valid http(s) link." }, { status: 400 });
    const title = typeof body?.title === "string" ? body.title.slice(0, 80) : "";
    const code = newCode();
    const key = newKey();
    const ok = await redis(["HSETNX", `qr:${code}`, "url", dest]);
    if (Number(ok) !== 1) return NextResponse.json({ error: "Please try again." }, { status: 409 });
    await redis(["HSET", `qr:${code}`, "title", title, "created", Date.now(), "scans", 0, "keyhash", hashKey(key)]);
    return NextResponse.json({ code, key, url: dest }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Storage is unavailable right now." }, { status: 502 });
  }
}
