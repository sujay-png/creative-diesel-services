"use client";

import * as React from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push/browser";

/** Turns alerts on or off for this phone or computer. */
export function PushToggle() {
  const [state, setState] = React.useState<PushState | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;
    const refresh = () => {
      getPushState()
        .then((s) => mounted && setState(s))
        .catch(() => mounted && setState("unsupported"));
    };
    refresh();
    // They may have changed it in the browser's settings and come back.
    window.addEventListener("focus", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (state === null || state === "unsupported") return null;

  const handleChange = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        setState(await enablePush());
      } else {
        await disablePush();
        setState("off");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const note =
    state === "blocked"
      ? "Blocked. Allow notifications for this site in your browser settings."
      : state === "needs-install"
        ? "Add this site to your Home Screen first, then turn this on there."
        : "Get told when a service is due, even if the app is closed.";

  return (
    <label className="flex items-center gap-3 border-t px-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium">Alerts on this device</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
          {note}
        </span>
      </span>
      <Switch
        checked={state === "on"}
        onCheckedChange={handleChange}
        disabled={busy || state === "blocked" || state === "needs-install"}
        aria-label="Alerts on this device"
      />
    </label>
  );
}
