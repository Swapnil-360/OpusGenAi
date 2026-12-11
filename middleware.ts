import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_EMAILS } from "@/lib/admin-config";
import {
  MAINTENANCE_HTML,
  MAINTENANCE_MESSAGE,
  isMaintenanceExempt,
  isMaintenanceOn,
} from "@/lib/maintenance";

function maintenanceResponse(path: string) {
  const headers = { "Retry-After": "1800", "Cache-Control": "no-store" };
  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: MAINTENANCE_MESSAGE }, { status: 503, headers });
  }
  return new NextResponse(MAINTENANCE_HTML, {
    status: 503,
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
  });
}

const PROTECTED_PATHS = [
  "/generate",
  "/studio",
  "/history",
  "/account",
  "/templates",
  "/tools",
];

const ADMIN_PATHS = ["/adminopusgenai", "/api/admin"];

const AUTH_PATHS = ["/login", "/signup"];

const MFA_CHALLENGE_PATH = "/mfa-challenge";

export async function middleware(request: NextRequest) {
  const underMaintenance =
    !isMaintenanceExempt(request.nextUrl.pathname) && (await isMaintenanceOn());

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirects build a fresh NextResponse, which would otherwise drop any
  // refreshed session cookies that getUser() just wrote onto supabaseResponse.
  function redirect(url: URL) {
    const res = NextResponse.redirect(url);
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => res.cookies.set(cookie));
    return res;
  }

  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  const isAdminPath = ADMIN_PATHS.some((p) => pathname.startsWith(p));
  const isAuthPage = AUTH_PATHS.includes(pathname);

  const isDev = process.env.NODE_ENV === "development";

  const email = user?.email?.toLowerCase();
  const isAdmin =
    !!email && (ADMIN_EMAILS as readonly string[]).includes(email);

  // Admins keep the whole site during maintenance, so they can verify a fix
  // before switching it off.
  if (underMaintenance && !isAdmin) {
    const res = maintenanceResponse(pathname);
    // Keep any session cookies getUser() just refreshed.
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => res.cookies.set(cookie));
    return res;
  }

  // Admin routes are never bypassed in dev, and require the verified session
  // email (not a client-supplied one) to be on the server-only allowlist.
  if (isAdminPath) {
    if (!isAdmin) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const url = request.nextUrl.clone();
      url.pathname = user ? "/generate" : "/login";
      if (!user) url.searchParams.set("redirectTo", pathname);
      return redirect(url);
    }
    return supabaseResponse;
  }

  if (isProtected && !user && !isDev) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectTo", pathname);
    return redirect(url);
  }

  if (isAuthPage && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/generate";
    url.searchParams.delete("redirectTo");
    return redirect(url);
  }

  // Step-up auth: a user who has enrolled a verified TOTP factor but hasn't
  // completed the challenge yet sits at aal1 while a verified factor demands
  // aal2 (nextLevel). Gate protected routes behind /mfa-challenge until they do.
  if (user && !isDev) {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const needsStepUp =
      !!aal && aal.nextLevel === "aal2" && aal.currentLevel !== aal.nextLevel;

    if (needsStepUp && isProtected && pathname !== MFA_CHALLENGE_PATH) {
      const url = request.nextUrl.clone();
      url.pathname = MFA_CHALLENGE_PATH;
      url.searchParams.set("redirectTo", pathname);
      return redirect(url);
    }

    if (!needsStepUp && pathname === MFA_CHALLENGE_PATH) {
      const url = request.nextUrl.clone();
      url.pathname =
        request.nextUrl.searchParams.get("redirectTo") || "/generate";
      url.searchParams.delete("redirectTo");
      return redirect(url);
    }
  } else if (!user && pathname === MFA_CHALLENGE_PATH && !isDev) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|tools/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
