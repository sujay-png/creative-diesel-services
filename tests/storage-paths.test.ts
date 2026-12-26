import { describe, expect, it } from "vitest";
import { ownSignaturePath, quotationPdfPath } from "../src/lib/storage-paths";

const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";

describe("storage paths stay inside the user's own folder", () => {
  it("keeps the same quotation number apart for different users", () => {
    expect(quotationPdfPath(A, "CDSC:003/26-27")).toBe(`${A}/CDSC_003_26-27.pdf`);
    expect(quotationPdfPath(A, "CDSC:003/26-27")).not.toBe(quotationPdfPath(B, "CDSC:003/26-27"));
  });
  it("allows only the user's own signature", () => {
    const at = (id: number, signature_path: string | null) =>
      ownSignaturePath({ id, user_id: B, signature_path });
    expect(at(2, `${B}/signature.png`)).toBe(`${B}/signature.png`);
    expect(at(2, `${A}/signature.png`)).toBeNull();
    expect(at(2, `${B}/../${A}/signature.png`)).toBeNull();
    expect(at(2, "signature.png")).toBeNull();
    expect(at(1, "signature.png")).toBe("signature.png");
    expect(at(2, null)).toBeNull();
  });
});
