import { ImageResponse } from "next/og";
import { SaathiMark } from "../mark";

const SIZES = new Set([192, 512]);

/** The app icon for the manifest, as a PNG: 192 or 512 pixels square. */
export async function GET(_request: Request, ctx: RouteContext<"/app-icon/[size]">) {
  const size = Number((await ctx.params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  return new ImageResponse(<SaathiMark size={size} />, { width: size, height: size });
}
