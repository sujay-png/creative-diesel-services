import { describe, expect, it } from "vitest";
import { cleanSearch, escapeLike } from "../src/lib/search";

describe("cleanSearch", () => {
  it("removes characters that break a PostgREST or() filter", () => {
    expect(cleanSearch("BOLT HEX (M16X2.0X40X8.8 )")).toBe("BOLT HEX M16X2.0X40X8.8");
    expect(cleanSearch("a,b")).toBe("a b");
    expect(cleanSearch("50%*")).toBe("50");
  });

  it("keeps normal engine and material numbers intact", () => {
    expect(cleanSearch(" N4H23M14845 ")).toBe("N4H23M14845");
    expect(cleanSearch("006002508F1-PB")).toBe("006002508F1-PB");
  });
});

describe("escapeLike", () => {
  it("escapes LIKE wildcards for exact ilike matches", () => {
    expect(escapeLike("A_B%C")).toBe("A\\_B\\%C");
  });
});
