"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Users,
  Wrench,
  FileText,
  Package,
  Settings,
  LogOut,
  Menu,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { GlobalShortcuts } from "@/components/global-shortcuts";
import { InstallAppButton } from "@/components/install-app-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { disablePush } from "@/lib/push/browser";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const NAV_ITEMS = [
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/service", label: "Service", icon: Wrench },
  { href: "/quotations", label: "Quotations", icon: FileText },
  { href: "/products", label: "Products", icon: Package },
] as const;

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/customers")) return "Customers";
  if (pathname.startsWith("/service")) return "Service Schedule";
  if (pathname === "/quotations/new") return "New Quotation";
  if (pathname.match(/^\/quotations\/[^/]+\/edit$/)) return "Edit Quotation";
  if (pathname.match(/^\/quotations\/[^/]+$/)) return "Quotation Details";
  if (pathname.startsWith("/quotations")) return "Quotations";
  if (pathname === "/products/import") return "Import Products";
  if (pathname.startsWith("/products")) return "Products";
  return "Dashboard";
}

interface DashboardShellProps {
  children: React.ReactNode;
  userEmail?: string | null;
  notificationBell?: React.ReactNode;
  settingsTrigger?: React.ReactNode;
}

export function DashboardShell({
  children,
  userEmail,
  notificationBell,
  settingsTrigger,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const pageTitle = getPageTitle(pathname);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      // While still signed in, so the next person here doesn't get these alerts.
      await disablePush();
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex flex-1 flex-col gap-1 px-2 py-3">
      {NAV_ITEMS.map((item) => {
        const active = pathname.startsWith(item.href);
        const Icon = item.icon;
        const linkEl = (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-sidebar-foreground hover:bg-accent hover:text-accent-foreground",
              collapsed && !isMobile && "justify-center px-2"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>{item.label}</span>}
          </Link>
        );

        if (collapsed && !isMobile) {
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        }
        return linkEl;
      })}
    </nav>
  );

  const renderFooter = (isMobile = false) => (
    <div className="border-t border-sidebar-border p-2 space-y-1">
      <InstallAppButton iconOnly={collapsed && !isMobile} />
      {(!collapsed || isMobile) && userEmail ? (
        <div className="truncate px-3 py-1 text-xs text-muted-foreground">
          {userEmail}
        </div>
      ) : null}
      <div
        className={cn(
          "flex items-center gap-1",
          collapsed && !isMobile ? "flex-col" : "justify-between px-1"
        )}
      >
        {settingsTrigger ?? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => toast.info("Settings dialog coming soon")}
          >
            <Settings className="h-4 w-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          onClick={handleLogout}
          disabled={loggingOut}
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            "hidden md:fixed md:inset-y-0 md:left-0 z-30 md:flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200",
            collapsed ? "w-16" : "w-60"
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-3">
            {!collapsed && (
              <Link
                href="/customers"
                className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground"
              >
                Creative Diesel
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(collapsed && "mx-auto")}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
          </div>
          {renderNavLinks(false)}
          {renderFooter(false)}
        </aside>

        {/* Main area */}
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col transition-all duration-200",
            collapsed ? "md:pl-16" : "md:pl-60"
          )}
        >
          {/* Top bar */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-2 min-w-0">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    aria-label="Open navigation menu"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-64 p-0 flex flex-col bg-sidebar">
                  <SheetHeader className="h-14 justify-center border-b border-sidebar-border px-4">
                    <SheetTitle className="text-left text-sm font-semibold">
                      Creative Diesel
                    </SheetTitle>
                  </SheetHeader>
                  {renderNavLinks(true)}
                  {renderFooter(true)}
                </SheetContent>
              </Sheet>
              <h1 className="truncate text-base font-semibold md:text-lg">
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              {notificationBell ?? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Notifications"
                  onClick={() => toast.info("No unread notifications")}
                >
                  <Bell className="h-4 w-4" />
                </Button>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 md:p-6 min-w-0">{children}</main>
        </div>
        <GlobalShortcuts />
      </div>
    </TooltipProvider>
  );
}
