import { NextResponse } from "next/server";
import { storeConfigured, redis, isCode, keyMatches, cleanDestination, rateLimited, clientIp } from "@/lib/store";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ code: string }> };

async function load(req: Request, ctx: Ctx) {
  if (!storeConfigured) return { err: NextResponse.json({ error: "Dynamic links are not set up on this deployment." }, { status: 503 }) };
  const { code } = await ctx.params;
  if (!isCode(code)) return { err: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  if (await rateLimited(clientIp(req), "manage", 60)) return { err: NextResponse.json({ error: "Too many requests." }, { status: 429 }) };
  const key = req.headers.get("x-edit-key") || "";
  const arr = (await redis(["HGETALL", `qr:${code}`])) as string[];
  if (!arr || arr.length === 0) return { err: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  const rec: Record<string, string> = {};
  for (let i = 0; i < arr.length; i += 2) rec[arr[i]] = arr[i + 1];
  if (!key || !keyMatches(key, rec.keyhash || "")) return { err: NextResponse.json({ error: "Wrong edit key." }, { status: 403 }) };
  return { code, rec };
}

export async function GET(req: Request, ctx: Ctx) {
  try {
    const r = await load(req, ctx);
    if (r.err) return r.err;
    const { code, rec } = r;
    return NextResponse.json({ code, url: rec!.url, title: rec!.title, created: Number(rec!.created), scans: Number(rec!.scans) });
  } catch { return NextResponse.json({ error: "Storage is unavailable right now." }, { status: 502 }); }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const r = await load(req, ctx);
    if (r.err) return r.err;
    const body = await req.json().catch(() => ({}));
    const dest = cleanDestination(body?.url, (req.headers.get("host") || new URL(req.url).host));
    if (!dest) return NextResponse.json({ error: "Enter a valid http(s) link." }, { status: 400 });
    await redis(["HSET", `qr:${r.code}`, "url", dest]);
    return NextResponse.json({ ok: true, url: dest });
  } catch { return NextResponse.json({ error: "Storage is unavailable right now." }, { status: 502 }); }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const r = await load(req, ctx);
    if (r.err) return r.err;
    await redis(["DEL", `qr:${r.code}`]);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Storage is unavailable right now." }, { status: 502 }); }
}
