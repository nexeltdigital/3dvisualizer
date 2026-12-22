import { NextRequest, NextResponse } from "next/server";
import { config as settings } from "./lib/db";
import { DEFAULT } from "./lib/permissions";
export async function proxy(req: NextRequest) {
  const r = NextResponse.next(),
    path = req.nextUrl.pathname;
  const match =
    path.match(/^\/embed\/([a-z0-9-]+)\/3d(?:\/[a-z0-9-]+)?\/?$/) ||
    path.match(/^\/embed\/v\/([a-z0-9-]+)$/);
  const allow =
    path === "/embed/visualizer" || match
      ? (await settings(match?.[1] || DEFAULT)).origins
      : [];
  r.headers.set(
    "Content-Security-Policy",
    "frame-ancestors 'self' " + allow.join(" "),
  );
  r.headers.set("Referrer-Policy", "no-referrer");
  r.headers.set("X-Content-Type-Options", "nosniff");
  return r;
}
export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/login",
    "/user/:path*",
    "/company/:path*",
    "/app/:path*",
    "/super-admin/:path*",
    "/invite/:path*",
    "/embed/:path*",
    "/visualizer",
    "/v/:path*",
  ],
};
