"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    installPrompt?: InstallPromptEvent | null;
  }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("installprompt", onChange);
  return () => window.removeEventListener("installprompt", onChange);
};

/** Shown only when the browser can install the app and it isn't installed yet. */
export function InstallAppButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const prompt = React.useSyncExternalStore(
    subscribe,
    () => window.installPrompt ?? null,
    () => null
  );
  if (!prompt) return null;

  const install = async () => {
    // A prompt can be used once; the browser sends a new one if it's dismissed.
    window.installPrompt = null;
    window.dispatchEvent(new Event("installprompt"));
    await prompt.prompt();
  };

  return (
    <Button
      variant="outline"
      size={iconOnly ? "icon" : "default"}
      className={iconOnly ? "mx-auto flex" : "w-full"}
      onClick={install}
      aria-label="Install app"
      title="Install app"
    >
      <Download className="h-4 w-4" />
      {iconOnly ? null : "Install app"}
    </Button>
  );
}
