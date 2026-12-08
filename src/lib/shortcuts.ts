/** True when the key event comes from a field the user is typing in. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable
  );
}

/** Focus and select an element found by CSS selector. Returns true if found. */
export function focusSelector(selector: string): boolean {
  const el = document.querySelector<HTMLInputElement>(selector);
  if (!el) return false;
  el.focus();
  el.select?.();
  return true;
}

export const SHORTCUTS: { group: string; items: { keys: string; label: string }[] }[] = [
  {
    group: "Anywhere",
    items: [
      { keys: "F2", label: "New quotation" },
      { keys: "F3", label: "Add customer" },
      { keys: "F4", label: "Add product" },
      { keys: "Alt+1 … Alt+4", label: "Customers / Service / Quotations / Products" },
      { keys: "/", label: "Focus the page search box" },
      { keys: "?", label: "Show this list" },
    ],
  },
  {
    group: "Quotation form",
    items: [
      { keys: "Ctrl+E", label: "Jump to Engine Serial No." },
      { keys: "Enter (in Engine No.)", label: "Fill customer details" },
      { keys: "Ctrl+I", label: "Add a line item" },
      { keys: "Enter (in Material No.)", label: "Fill product, then go to Qty" },
      { keys: "Enter (in Qty)", label: "Next line (adds one if last)" },
      { keys: "Ctrl+Enter / Ctrl+S", label: "Save quotation" },
    ],
  },
  {
    group: "Quotation details",
    items: [
      { keys: "Ctrl+P", label: "Print (opens the PDF)" },
      { keys: "Ctrl+Shift+S", label: "Send quotation" },
      { keys: "Ctrl+Shift+E", label: "Edit quotation" },
    ],
  },
];
