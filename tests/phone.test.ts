import { describe, expect, it } from "vitest";
import { normalizeIndianPhone } from "../src/lib/phone";

describe("normalizeIndianPhone", () => {
  it("normalizes valid Indian mobile numbers to +91XXXXXXXXXX", () => {
    expect(normalizeIndianPhone("9742294148")).toBe("+919742294148");
    expect(normalizeIndianPhone("09742294148")).toBe("+919742294148");
    expect(normalizeIndianPhone("919742294148")).toBe("+919742294148");
    expect(normalizeIndianPhone("+91 97422 94148")).toBe("+919742294148");
  });

  it("rejects invalid numbers", () => {
    expect(normalizeIndianPhone("12345")).toBeNull();
    expect(normalizeIndianPhone("5123456789")).toBeNull();
    expect(normalizeIndianPhone("")).toBeNull();
  });
});
