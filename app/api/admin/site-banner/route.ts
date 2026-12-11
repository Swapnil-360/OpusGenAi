import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ADMIN_EMAILS, type BannerMode } from "@/lib/admin-config";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email?.toLowerCase();
  return !!email && (ADMIN_EMAILS as readonly string[]).includes(email);
}

const VALID_MODES: BannerMode[] = ["normal", "maintenance", "coming_soon", "new_version", "custom"];

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { mode, message, versionLabel } = await req.json();
  if (!VALID_MODES.includes(mode)) {
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: dbError } = await admin
    .from("site_settings")
    .upsert({
      id: "site_banner",
      value: {
        mode,
        message: typeof message === "string" ? message : "",
        versionLabel: typeof versionLabel === "string" ? versionLabel : "",
      },
      updated_at: new Date().toISOString(),
    });

  if (dbError) {
    console.error("Admin site-banner update error:", dbError.message);
    return NextResponse.json({ error: "Failed to save banner" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
