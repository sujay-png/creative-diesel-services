"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { findByEngineNo, matchCustomers } from "@/lib/customer-match";
import { cn } from "@/lib/utils";
import type { Customer } from "@/lib/types";

const MAX_SHOWN = 8;

interface EngineSearchInputProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Every customer, already in the browser, so matching is instant. */
  customers: Customer[];
  loading: boolean;
  /** Engine no. whose customer is filled in; no suggestions while it is unchanged. */
  linkedEngineNo: string | null;
  onSelect: (customer: Customer, how: "picked" | "blur") => void;
  /** Enter with nothing suggested. */
  onEnterWithoutMatch: (value: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/** Engine no. field that shows matching customers while typing (engine no., name, site or phone). */
export function EngineSearchInput({
  value,
  onValueChange,
  customers,
  loading,
  linkedEngineNo,
  onSelect,
  onEnterWithoutMatch,
  inputRef,
}: EngineSearchInputProps) {
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  const typed = value.trim();
  const isLinked =
    Boolean(linkedEngineNo) && typed.toUpperCase() === linkedEngineNo?.toUpperCase();
  const matches = React.useMemo(
    () => (isLinked ? [] : matchCustomers(customers, typed, MAX_SHOWN)),
    [customers, typed, isLinked]
  );
  const showList = open && !isLinked && (matches.length > 0 || typed !== "");
  const activeIndex = Math.min(active, Math.max(0, matches.length - 1));

  React.useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, showList]);

  const pick = (c: Customer) => {
    setOpen(false);
    onSelect(c, "picked");
  };

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        role="combobox"
        aria-label="Engine Serial No."
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && matches.length > 0 ? `${listId}-${activeIndex}` : undefined
        }
        autoComplete="off"
        placeholder="Search engine no. or name"
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            if (matches.length === 0) return;
            e.preventDefault();
            if (!showList) {
              setOpen(true);
              return;
            }
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((activeIndex + step + matches.length) % matches.length);
          } else if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            // An empty box suggests everyone; Enter there shouldn't pick someone.
            if (showList && typed && matches[activeIndex]) pick(matches[activeIndex]);
            else if (typed) onEnterWithoutMatch(typed);
          }
        }}
        onBlur={() => {
          setOpen(false);
          if (isLinked) return;
          const exact = findByEngineNo(customers, typed);
          if (exact) onSelect(exact, "blur");
        }}
        className="font-mono"
        required
      />

      {showList && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Matching customers"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {matches.map((c, i) => (
            <div
              key={c.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus so blur doesn't run first
                pick(c);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "cursor-pointer rounded-sm px-2 py-1.5",
                i === activeIndex && "bg-accent text-accent-foreground"
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-medium">{c.name}</span>
                <span className="shrink-0 font-mono text-xs">{c.engine_serial_no}</span>
              </div>
              {(c.site_location || c.engine_model) && (
                <div className="truncate text-xs text-muted-foreground">
                  {[c.site_location, c.engine_model].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
          ))}
          {matches.length === 0 && (
            <p className="px-2 py-2 text-xs text-muted-foreground">
              {loading
                ? "Loading customers..."
                : "No customer matches. You can still fill in the details below."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
