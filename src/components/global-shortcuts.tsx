"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { SHORTCUTS, focusSelector, isTypingTarget } from "@/lib/shortcuts";

const TAB_ROUTES = ["/customers", "/service", "/quotations", "/products"];

/**
 * App-wide keyboard shortcuts, mounted once in the dashboard shell.
 * Page-specific shortcuts (quotation form, details) live in those components.
 */
export function GlobalShortcuts() {
  const router = useRouter();
  const [helpOpen, setHelpOpen] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const typing = isTypingTarget(e.target);

      if (e.key === "F2") {
        e.preventDefault();
        router.push("/quotations/new");
        return;
      }
      if (e.key === "F3") {
        e.preventDefault(); // instead of the browser's "find next"
        router.push("/customers?new=1");
        return;
      }
      if (e.key === "F4") {
        e.preventDefault();
        router.push("/products?new=1");
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-4]$/.test(e.code)) {
        e.preventDefault();
        router.push(TAB_ROUTES[Number(e.code.slice(5)) - 1]);
        return;
      }
      if (typing) return;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        if (focusSelector("[data-page-search]")) e.preventDefault();
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Press ? anywhere to open this list.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {SHORTCUTS.map((group) => (
            <div key={group.group} className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group.group}
              </p>
              {group.items.map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <span>{item.label}</span>
                  <Kbd className="inline-flex shrink-0">{item.keys}</Kbd>
                </div>
              ))}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
