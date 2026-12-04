import { describe, expect, it } from "vitest";
import { getIndianFy, formatDateIST } from "../src/lib/fy";

describe("Indian FY", () => {
  it("computes Apr–Mar FY correctly", () => {
    expect(getIndianFy("2026-11-07")).toBe("26-27");
    expect(getIndianFy("2027-02-01")).toBe("26-27");
    expect(getIndianFy("2027-03-31")).toBe("26-27");
    expect(getIndianFy("2027-04-01")).toBe("27-28");
  });

  it("formats date in dd-MMM-yyyy", () => {
    expect(formatDateIST("2026-11-07")).toBe("07-Nov-2026");
  });
});
