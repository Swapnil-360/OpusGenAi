import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAINTENANCE_SETTING_ID } from "@/lib/maintenance";

export async function GET() {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await createAdminClient()
    .from("site_settings")
    .select("value")
    .eq("id", MAINTENANCE_SETTING_ID)
    .maybeSingle();

  if (error) {
    console.error("Admin maintenance read error:", error.message);
    return NextResponse.json({ error: "Failed to read maintenance mode" }, { status: 500 });
  }
  return NextResponse.json({ enabled: data?.value === true });
}

export async function PATCH(req: NextRequest) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (typeof body?.enabled !== "boolean") {
    return NextResponse.json({ error: "`enabled` must be a boolean" }, { status: 400 });
  }

  const { error } = await createAdminClient()
    .from("site_settings")
    .upsert({
      id: MAINTENANCE_SETTING_ID,
      value: body.enabled,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    console.error("Admin maintenance update error:", error.message);
    return NextResponse.json({ error: "Failed to save maintenance mode" }, { status: 500 });
  }
  return NextResponse.json({ enabled: body.enabled });
}
