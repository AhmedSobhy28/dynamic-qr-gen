import { NextResponse } from "next/server";
import { storeConfigured, redis, isCode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const home = new URL("/", req.url);
  if (!storeConfigured || !isCode(code)) return NextResponse.redirect(new URL("/?gone=1", home), 302);
  try {
    const dest = (await redis(["HGET", `qr:${code}`, "url"])) as string | null;
    if (!dest) return new NextResponse("This QR link does not exist or was deleted.", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
    await redis(["HINCRBY", `qr:${code}`, "scans", 1]);
    return new NextResponse(null, { status: 302, headers: { Location: dest, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch {
    return new NextResponse("Temporarily unavailable.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
