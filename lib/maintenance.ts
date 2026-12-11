// Global maintenance mode: a single boolean row in public.site_settings
// (publicly readable, written only by the admin API's service-role client).
// Edge-safe — imported by middleware.ts.

export const MAINTENANCE_SETTING_ID = "maintenance_mode";

// Stay reachable during maintenance. Everything an admin needs to sign in and
// switch it off, plus machine endpoints that must not see an outage.
const EXEMPT_PATHS = [
  "/adminopusgenai",
  "/api/admin",
  "/api/webhooks", // payment webhooks must never be dropped
  "/login",
  "/auth", // OAuth callback and sign-out
  "/mfa-challenge",
  "/forgot-password",
  "/reset-password",
  "/robots.txt",
  "/sitemap.xml",
  "/monitoring", // Sentry tunnel
];

export function isMaintenanceExempt(path: string): boolean {
  return EXEMPT_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Read fresh on every request so the toggle applies immediately. */
export async function isMaintenanceOn(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  try {
    const res = await fetch(
      `${url}/rest/v1/site_settings?select=value&id=eq.${MAINTENANCE_SETTING_ID}`,
      {
        headers: { apikey: key!, authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!res.ok) return false;
    const rows = (await res.json()) as { value: unknown }[];
    return rows[0]?.value === true;
  } catch {
    // Fail open: a settings read hiccup must not take the whole site down.
    return false;
  }
}

export const MAINTENANCE_MESSAGE =
  "Our website is temporarily unavailable. We're working to restore service.";

// Self-contained so it renders without the app bundle.
export const MAINTENANCE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>We'll Be Back Soon | OpusGen AI</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:radial-gradient(60rem 40rem at 50% -10%,rgba(220,38,38,.22),transparent 70%),#0a0202;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;text-align:center}
  main{width:100%;max-width:520px;padding:clamp(32px,7vw,56px) clamp(22px,6vw,48px);border:1px solid rgba(255,255,255,.09);border-radius:28px;background:linear-gradient(160deg,rgba(255,255,255,.055),rgba(255,255,255,.015));box-shadow:0 30px 90px rgba(0,0,0,.55)}
  img{display:block;margin:0 auto 32px;width:160px;max-width:60%;height:auto}
  h1{font-size:clamp(28px,7vw,40px);line-height:1.15;letter-spacing:-.03em;font-weight:800;text-wrap:balance}
  p{margin-top:16px;font-size:16px;line-height:1.65;color:rgba(255,255,255,.68);text-wrap:pretty}
  .bar{margin:32px auto 0;width:120px;height:3px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
  .bar::after{content:"";display:block;width:40%;height:100%;border-radius:99px;background:#ef4444;animation:slide 1.8s ease-in-out infinite}
  @keyframes slide{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
  @media (prefers-reduced-motion:reduce){.bar::after{animation:none;width:100%}}
</style>
</head>
<body>
  <main>
    <img src="/logo/OpusGen%20Ai(Orange).png" alt="OpusGen AI">
    <h1>We'll Be Back Soon</h1>
    <p>${MAINTENANCE_MESSAGE}</p>
    <div class="bar" aria-hidden="true"></div>
  </main>
</body>
</html>`;
