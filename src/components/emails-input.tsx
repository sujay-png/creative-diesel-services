"use client";

import * as React from "react";
import { RecipientInput } from "@/components/quotations/recipient-input";
import { cleanRecipients, normalizeEmail, splitEmails } from "@/lib/recipients";

const parse = (value: string) => {
  const { valid, invalid } = cleanRecipients(splitEmails(value), normalizeEmail);
  return { emails: valid, draft: invalid.join(", ") };
};

/** Several emails as tags, kept as one "a@x.com, b@y.com" value. */
export function EmailsInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  /** Includes text not yet added, so saving never drops what was typed. */
  onChange: (value: string) => void;
}) {
  const [state, setState] = React.useState(() => parse(value));
  const latest = React.useRef(state);
  const emitted = React.useRef(value);

  // Replaced from outside, such as when another customer is picked.
  React.useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    latest.current = parse(value);
    setState(latest.current);
  }, [value]);

  const update = (change: Partial<typeof state>) => {
    latest.current = { ...latest.current, ...change };
    setState(latest.current);
    const { emails, draft } = latest.current;
    emitted.current = [...emails, draft].filter((v) => v.trim()).join(", ");
    onChange(emitted.current);
  };

  return (
    <RecipientInput
      id={id}
      label="Email"
      placeholder={state.emails.length > 0 ? "Add another" : "Enter email"}
      inputMode="email"
      values={state.emails}
      onValuesChange={(emails) => update({ emails })}
      draft={state.draft}
      onDraftChange={(draft) => update({ draft })}
      normalize={normalizeEmail}
    />
  );
}
