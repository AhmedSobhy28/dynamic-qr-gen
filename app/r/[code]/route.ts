import { NextResponse } from "next/server";
import { storeConfigured, redis, isCode, cleanDestination, selfHostSet } from "@/lib/store";

export const dynamic = "force-dynamic";

// One round trip: read the destination, count the scan, and only then answer.
// Reading and counting separately could count a scan for a link that was
// deleted in between, which recreated a counter-only record.
const REDIRECT_SCRIPT = `
local d = redis.call('HMGET', KEYS[1], 'url', 'disabled')
if (not d[1]) then return nil end
if d[2] == '1' then return nil end
redis.call('HINCRBY', KEYS[1], 'scans', 1)
return d[1]
`;

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const home = new URL("/", req.url);
  if (!storeConfigured || !isCode(code)) return NextResponse.redirect(new URL("/?gone=1", home), 302);

  try {
    const stored = (await redis(["EVAL", REDIRECT_SCRIPT, 1, `qr:${code}`, "0"])) as string | null;
    // Re-checked on every redirect, so a link saved under older rules cannot
    // point at a private address after a rule change.
    const destination = stored ? cleanDestination(stored, selfHostSet(req.headers.get("host") || home.host)) : null;
    if (!destination) {
      return new NextResponse("This QR link does not exist, was deleted, or points somewhere that is not allowed.", {
        status: 404,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new NextResponse(null, {
      status: 302,
      headers: { Location: destination, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch {
    return new NextResponse("Temporarily unavailable.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
