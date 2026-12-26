import { describe, expect, it } from "vitest";
import { findByEngineNo, matchCustomers } from "../src/lib/customer-match";

const c = (name: string, engine_serial_no: string, site_location = "") => ({
  name,
  engine_serial_no,
  site_location,
  contact_number: null,
  contact_person: null,
});
const list = [
  c("Anand", "X-N4H23", "Udupi"),
  c("Girish Kumar", "N4H23M14845", "Belthangady"),
  c("N4 Traders", "Z999"),
  c("Ravi", "N4H23"),
];

describe("matchCustomers", () => {
  it("matches a partial engine no., best match first", () => {
    expect(matchCustomers(list, "n4h23").map((x) => x.name)).toEqual([
      "Ravi",
      "Girish Kumar",
      "Anand",
    ]);
  });
  it("puts engine matches before name matches", () => {
    expect(matchCustomers(list, "N4").at(-1)?.name).toBe("N4 Traders");
  });
  it("finds by name and site, and returns everyone when cleared", () => {
    expect(matchCustomers(list, "giri")).toHaveLength(1);
    expect(matchCustomers(list, "udupi")[0].name).toBe("Anand");
    expect(matchCustomers(list, "  ")).toHaveLength(4);
    expect(matchCustomers(list, "nope")).toHaveLength(0);
  });
});

describe("findByEngineNo", () => {
  it("needs the whole number, ignoring case and spaces", () => {
    expect(findByEngineNo(list, " n4h23m14845 ")?.name).toBe("Girish Kumar");
    expect(findByEngineNo(list, "N4H23M")).toBeNull();
    expect(findByEngineNo(list, "")).toBeNull();
  });
});
