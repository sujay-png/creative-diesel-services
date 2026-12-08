import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { cleanSignatureImage, SignatureCleanupError } from "../src/lib/signature-image";

/** Fake phone photo: grey paper with a lighting gradient, a speck, and a blue scrawl. */
async function fakePhoto(withInk = true): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#d9d9d4"/><stop offset="1" stop-color="#b9b9b4"/>
    </linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <circle cx="40" cy="40" r="1" fill="#555"/>
    <polygon points="0,600 0,585 60,600" fill="#333"/>
    ${withInk ? `<path d="M250 380 Q330 200 420 330 T560 300" stroke="#2a2f8a" stroke-width="5" fill="none"/>
    <line x1="300" y1="400" x2="560" y2="350" stroke="#2a2f8a" stroke-width="4"/>` : ""}
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

describe("cleanSignatureImage", () => {
  it("makes the paper transparent, keeps the ink, and crops tight", async () => {
    const res = await cleanSignatureImage(await fakePhoto());
    expect(res.removedBackground).toBe(true);
    // Cropped to the strokes (about 310×200 + margin); the speck and the
    // dark photo-edge shadow in the corners are ignored.
    expect(res.width).toBeLessThan(420);
    expect(res.height).toBeLessThan(300);

    const { data, info } = await sharp(res.png).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    expect(data[3]).toBe(0); // top-left corner is transparent paper

    let solid = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 255) solid++;
    expect(solid).toBeGreaterThan(500); // strokes survived

    // Ink stays blue-ish, not grey.
    const firstSolid = data.findIndex((v, i) => i % 4 === 3 && v === 255) - 3;
    expect(data[firstSolid + 2]).toBeGreaterThan(data[firstSolid]);
  });

  it("rejects a photo with no visible signature", async () => {
    await expect(cleanSignatureImage(await fakePhoto(false))).rejects.toBeInstanceOf(
      SignatureCleanupError
    );
  });

  it("only crops an image that is already transparent", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
      <line x1="100" y1="150" x2="300" y2="160" stroke="#000" stroke-width="6"/></svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const res = await cleanSignatureImage(png);
    expect(res.removedBackground).toBe(false);
    expect(res.width).toBeLessThan(260);
  });
});
