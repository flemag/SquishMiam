import { auth } from "@/lib/auth";
import { routeGuard } from "@/lib/guards";
import { db } from "@/lib/db";
import { licenseStatus } from "@/lib/licenses";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export default auth(async (req) => {
  const url = new URL(req.url, `http://${req.headers.get("host") || "localhost"}`);
  const pathname = url.pathname;
  const ctx = { hasSession: false, isAdmin: false, licenseOk: false };

  const userId = (req.auth?.user as { id?: string } | undefined)?.id;
  if (userId) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        licenseKeys: { where: { status: "ACTIVE" }, select: { expiresAt: true } },
      },
    });
    if (user) {
      ctx.hasSession = true;
      ctx.isAdmin = user.role === "ADMIN";
      ctx.licenseOk =
        ctx.isAdmin ||
        user.licenseKeys.some(
          (k) => licenseStatus({ status: "ACTIVE", expiresAt: k.expiresAt }, new Date()) === "active"
        );
    }
  }

  const decision = routeGuard(pathname, ctx);
  if (!decision.allow) {
    // Les API répondent en JSON (une redirection HTML corromprait le fetch côté client).
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: ctx.hasSession ? "Accès refusé" : "Non authentifié" },
        { status: ctx.hasSession ? 403 : 401 }
      );
    }
    return NextResponse.redirect(new URL(decision.redirectTo!, req.url));
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/plan/:path*",
    "/recettes/:path*",
    "/courses/:path*",
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/recipes/:path*",
    "/api/plan/:path*",
    "/api/courses/:path*",
  ],
};
