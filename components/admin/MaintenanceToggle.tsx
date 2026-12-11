"use client";

import { useEffect, useState } from "react";
import { Loader2, Wrench } from "lucide-react";
import { toast } from "sonner";

export function MaintenanceToggle() {
  // null = not loaded yet (or load failed): the switch stays disabled rather
  // than showing a state that might be wrong.
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/maintenance", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setEnabled((await res.json()).enabled);
      })
      .catch(() => toast.error("Could not load maintenance mode status."));
  }, []);

  async function toggle() {
    const next = !enabled;
    if (next && !window.confirm("Turn maintenance mode ON? All visitors except admins will see the maintenance page.")) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (!res.ok) throw new Error();
      setEnabled(next);
      toast.success(next ? "Maintenance mode is ON." : "Maintenance mode is OFF. Site is live.");
    } catch {
      toast.error("Maintenance mode was not changed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-8 flex items-center justify-between gap-4 p-5 rounded-2xl"
      style={{
        background: enabled ? "rgba(251,191,36,0.08)" : "rgba(255,255,255,0.03)",
        border: `1px solid ${enabled ? "rgba(251,191,36,0.35)" : "rgba(255,255,255,0.08)"}`,
      }}>
      <div className="flex items-start gap-3">
        <Wrench className="w-4 h-4 mt-0.5 shrink-0" style={{ color: enabled ? "#fbbf24" : "rgba(255,255,255,0.5)" }} />
        <div>
          <p id="maintenance-label" className="text-sm font-bold text-white">Maintenance mode</p>
          <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.55)" }}>
            {enabled === null
              ? "Checking status…"
              : enabled
                ? "ON. Visitors see the maintenance page. Admins can still use the whole site."
                : "OFF. The site is live for everyone."}
          </p>
        </div>
      </div>
      <button type="button" role="switch" aria-checked={enabled === true} aria-labelledby="maintenance-label"
        onClick={toggle} disabled={enabled === null || saving}
        className="relative w-12 h-7 rounded-full shrink-0 transition-colors disabled:opacity-50 disabled:cursor-wait"
        style={{ background: enabled ? "#d97706" : "rgba(255,255,255,0.15)" }}>
        <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-white flex items-center justify-center transition-transform"
          style={{ transform: enabled ? "translateX(20px)" : "none" }}>
          {saving && <Loader2 className="w-3 h-3 animate-spin text-black" />}
        </span>
      </button>
    </div>
  );
}
