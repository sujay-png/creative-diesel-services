import type { Customer } from "@/lib/types";

type Matchable = Pick<
  Customer,
  "name" | "engine_serial_no" | "site_location" | "contact_number" | "contact_person"
>;

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Lower is better; -1 means no match. Engine no. always beats name, name beats the rest. */
function score(c: Matchable, q: string): number {
  const engine = norm(c.engine_serial_no);
  if (engine === q) return 0;
  if (engine.startsWith(q)) return 1;
  if (engine.includes(q)) return 2;
  const name = norm(c.name);
  if (name.startsWith(q)) return 3;
  if (name.includes(q)) return 4;
  if (
    norm(c.site_location).includes(q) ||
    norm(c.contact_number).includes(q) ||
    norm(c.contact_person).includes(q)
  ) {
    return 5;
  }
  return -1;
}

/** Best matches first; an empty query returns the list as it is. */
export function matchCustomers<T extends Matchable>(
  customers: T[],
  query: string,
  limit = Infinity
): T[] {
  const q = norm(query);
  if (!q) return customers.slice(0, limit);
  return customers
    .map((c) => ({ c, s: score(c, q) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s) // stable: keeps name order within a rank
    .slice(0, limit)
    .map((x) => x.c);
}

export function findByEngineNo<T extends Matchable>(
  customers: T[],
  engineNo: string
): T | null {
  const q = norm(engineNo);
  return q ? customers.find((c) => norm(c.engine_serial_no) === q) ?? null : null;
}
