import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { NotificationBell } from "@/components/notifications/notification-bell";
import type { NotificationItem } from "@/lib/types";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  // Local JWT check (no Auth round trip); middleware already guards these routes.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims;

  if (!user) {
    redirect("/login");
  }

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <DashboardShell
      userEmail={typeof user.email === "string" ? user.email : null}
      settingsTrigger={<SettingsDialog />}
      notificationBell={
        <NotificationBell
          initialNotifications={(notifications ?? []) as NotificationItem[]}
        />
      }
    >
      {children}
    </DashboardShell>
  );
}
