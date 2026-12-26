"use client";

import { Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Live search box: spinner while results load, X to clear. */
export function SearchInput({
  value,
  onValueChange,
  placeholder,
  pending = false,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  pending?: boolean;
  className?: string;
}) {
  const Icon = pending ? Loader2 : Search;
  return (
    <div className={cn("relative", className)}>
      <Icon
        className={cn(
          "pointer-events-none absolute left-2.5 top-1/2 -mt-2 h-4 w-4 text-muted-foreground",
          pending && "animate-spin"
        )}
      />
      <Input
        placeholder={placeholder}
        aria-label={placeholder}
        data-page-search
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault(); // already searched while typing
          if (e.key === "Escape" && value) onValueChange("");
        }}
        className="px-8"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onValueChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
