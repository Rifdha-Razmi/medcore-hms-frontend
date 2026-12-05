import { NextResponse, type NextRequest } from "next/server";
import { ROLE_HOME } from "@/constants/roles";
import { USE_MOCK_API } from "@/constants/api";
import { PUBLIC_ROUTES, ROUTE_ACCESS, SESSION_COOKIE } from "@/constants/routes";
import { Role } from "@/types";

/**
 * Coarse routing guard. It only reads a non-sensitive role hint cookie to route users
 * to the right area — every API call is still authorised by the backend RBAC guard.
 */
export function middleware(req: NextRequest) {
  // Demo (mock) mode keeps a separate session per browser tab (sessionStorage), which a
  // shared cookie cannot describe. The client AuthGate verifies the session and role instead.
  if (USE_MOCK_API) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  const role = req.cookies.get(SESSION_COOKIE)?.value as Role | undefined;
  const validRole = role && Object.values(Role).includes(role) ? role : undefined;
  const isPublic = PUBLIC_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isPublic) {
    if (validRole && pathname === "/login" && !req.nextUrl.searchParams.get("reason")) {
      return NextResponse.redirect(new URL(ROLE_HOME[validRole], req.url));
    }
    return NextResponse.next();
  }

  const rule = ROUTE_ACCESS.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  if (!rule) return NextResponse.next();

  if (!validRole) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (!rule.roles.includes(validRole)) {
    return NextResponse.redirect(new URL(ROLE_HOME[validRole], req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|webp|ico)$).*)",
  ],
};
