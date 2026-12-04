import { describe, expect, it } from "vitest";
import { amountInWords } from "../src/lib/amount-in-words";

describe("amountInWords", () => {
  it("formats reference grand total 9429", () => {
    expect(amountInWords(9429)).toBe(
      "Rupees Nine Thousand Four Hundred Twenty Nine Only"
    );
  });

  it("formats lakhs and crores", () => {
    expect(amountInWords(125000)).toBe(
      "Rupees One Lakh Twenty Five Thousand Only"
    );
    expect(amountInWords(10000000)).toBe("Rupees One Crore Only");
  });

  it("formats paise when present", () => {
    expect(amountInWords(100.5)).toBe("Rupees One Hundred and Fifty Paise Only");
  });

  it("formats zero", () => {
    expect(amountInWords(0)).toBe("Rupees Zero Only");
  });
});
