"use client";

import * as React from "react";

/**
 * Search box that updates results as you type. `query` is the search the
 * server last rendered; `onSearch` navigates to a new one.
 * Results that arrive late never overwrite what is being typed.
 */
export function useLiveSearch(
  query: string,
  onSearch: (q: string) => void,
  { delay = 200, enabled = true }: { delay?: number; enabled?: boolean } = {}
) {
  const [input, setInput] = React.useState(query);
  const requested = React.useRef(query);
  const inFlight = React.useRef(new Set<string>());
  const onSearchRef = React.useRef(onSearch);
  React.useEffect(() => {
    onSearchRef.current = onSearch;
  });

  // Follow outside changes (back button, links), but not our own searches landing.
  React.useEffect(() => {
    if (inFlight.current.delete(query)) return;
    if (query === requested.current) return;
    requested.current = query;
    setInput(query);
  }, [query]);

  const run = React.useCallback((q: string) => {
    if (q === requested.current) return;
    requested.current = q;
    inFlight.current.add(q);
    onSearchRef.current(q);
  }, []);

  React.useEffect(() => {
    if (!enabled) return;
    const t = setTimeout(() => run(input.trim()), delay);
    return () => clearTimeout(t);
  }, [input, delay, enabled, run]);

  return [input, setInput] as const;
}
