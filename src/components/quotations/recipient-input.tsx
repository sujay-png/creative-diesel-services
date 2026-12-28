"use client";

import * as React from "react";
import { X } from "lucide-react";
import { MAX_RECIPIENTS } from "@/lib/recipients";

interface RecipientInputProps {
  id: string;
  label: string;
  placeholder: string;
  inputMode: "tel" | "email";
  values: string[];
  onValuesChange: (values: string[]) => void;
  /** Text not yet added; kept by the parent so Send can include it. */
  draft: string;
  onDraftChange: (draft: string) => void;
  normalize: (value: string) => string | null;
}

/** Several numbers or emails as removable tags. Enter, comma or paste adds. */
export function RecipientInput({
  id,
  label,
  placeholder,
  inputMode,
  values,
  onValuesChange,
  draft,
  onDraftChange,
  normalize,
}: RecipientInputProps) {
  const [error, setError] = React.useState("");

  const add = (text: string) => {
    const parts = text.split(/[,;\n]+/).filter((p) => p.trim());
    if (parts.length === 0) return;
    const next = [...values];
    const bad: string[] = [];
    for (const part of parts) {
      const ok = normalize(part);
      if (!ok) bad.push(part.trim());
      else if (!next.includes(ok)) next.push(ok);
    }
    if (next.length > MAX_RECIPIENTS) {
      setError(`You can add up to ${MAX_RECIPIENTS}.`);
      return;
    }
    onValuesChange(next);
    onDraftChange(bad.join(", "));
    setError(bad.length > 0 ? `Not valid: ${bad.join(", ")}` : "");
  };

  return (
    <div className="space-y-1">
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-input p-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
        {values.map((v) => (
          <span
            key={v}
            className="inline-flex max-w-full items-center gap-1 rounded-md bg-secondary py-0.5 pl-2 pr-1 text-xs text-secondary-foreground"
          >
            <span className="truncate">{v}</span>
            <button
              type="button"
              aria-label={`Remove ${v}`}
              onClick={() => onValuesChange(values.filter((x) => x !== v))}
              className="rounded p-0.5 hover:bg-foreground/10"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          aria-label={label}
          aria-invalid={Boolean(error)}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          placeholder={placeholder}
          value={draft}
          onChange={(e) => {
            setError("");
            onDraftChange(e.target.value);
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[,;\n]/.test(text)) {
              e.preventDefault();
              add(`${draft}${text}`);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "," || e.key === ";") {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && values.length > 0) {
              onValuesChange(values.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
          className="min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
