import * as React from "react";
import { cn } from "@/lib/utils";

/** Small keyboard-key hint, e.g. <Kbd>F2</Kbd>. Hidden on touch-sized screens. */
export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "pointer-events-none hidden select-none items-center rounded border border-current/25 px-1.5 font-mono text-[10px] font-medium leading-4 opacity-70 md:inline-flex",
        className
      )}
      {...props}
    />
  );
}
