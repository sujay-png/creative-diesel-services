import type SharpType from "sharp";

/**
 * sharp is a native module. Load it only when a signature is processed, so a
 * missing/broken native binary can never take down other pages or actions.
 */
async function loadSharp(): Promise<typeof SharpType> {
  const mod = await import("sharp");
  return (mod.default ?? mod) as typeof SharpType;
}

export interface CleanedSignature {
  png: Buffer;
  width: number;
  height: number;
  /** False when the upload was already transparent and was only cropped. */
  removedBackground: boolean;
}

export class SignatureCleanupError extends Error {}

const MAX_SIDE = 1600; // plenty for a ~90×36pt slot on the PDF

/**
 * Turn a phone photo/scan of a signature into a tight, transparent PNG:
 * 1. Estimate the paper colour locally (heavy blur), so shadows and uneven
 *    lighting don't leave grey patches.
 * 2. Pixels much darker than their local paper become ink; alpha ramps
 *    smoothly between "paper" and "ink" so strokes keep soft edges.
 * 3. All ink gets one clean colour (the average of the darkest strokes).
 * 4. Erase dust specks (tiny isolated blobs), then crop to the ink with a small margin.
 * Uploads that are already transparent are only cropped.
 */
export async function cleanSignatureImage(input: Buffer): Promise<CleanedSignature> {
  const sharp = await loadSharp();
  const base = sharp(input)
    .rotate() // respect phone EXIF orientation
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true });

  const { data, info } = await base
    .clone()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const n = width * height;

  let translucent = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 250) translucent++;
  const alreadyTransparent = translucent > n * 0.05;

  const out = Buffer.from(data); // RGBA we will edit

  if (!alreadyTransparent) {
    const lum = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      lum[i] = Math.round(0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]);
    }

    // Local paper brightness: thin ink strokes vanish under a wide blur.
    const sigma = Math.max(8, Math.round(Math.max(width, height) / 30));
    const bg = await sharp(Buffer.from(lum), { raw: { width, height, channels: 1 } })
      .blur(sigma)
      .raw()
      .toBuffer();

    const diff = new Uint8Array(n);
    const hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) {
      const d = Math.max(0, bg[i] - lum[i]);
      diff[i] = d;
      hist[d]++;
    }

    // Ink contrast = 99.5th percentile of "darker than paper".
    let acc = 0;
    let contrast = 0;
    for (let d = 255; d >= 0; d--) {
      acc += hist[d];
      if (acc >= n * 0.005) {
        contrast = d;
        break;
      }
    }
    if (contrast < 25) {
      throw new SignatureCleanupError(
        "Couldn't find a clear signature in this image. Use a darker pen or a brighter, sharper photo."
      );
    }

    const lo = contrast * 0.2; // at or below: paper (transparent)
    const hi = contrast * 0.55; // at or above: solid ink

    // One clean ink colour from the strongest strokes.
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < n; i++) {
      if (diff[i] >= hi) {
        const o = i * 4;
        r += data[o];
        g += data[o + 1];
        b += data[o + 2];
        count++;
      }
    }
    const ink = count
      ? [Math.round(r / count), Math.round(g / count), Math.round(b / count)]
      : [20, 20, 60];
    // Deepen slightly: photographed ink is usually washed out.
    const inkR = Math.round(ink[0] * 0.8);
    const inkG = Math.round(ink[1] * 0.8);
    const inkB = Math.round(ink[2] * 0.8);

    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const t = (diff[i] - lo) / (hi - lo);
      const a = t <= 0 ? 0 : t >= 1 ? 255 : Math.round(t * 255);
      out[o] = inkR;
      out[o + 1] = inkG;
      out[o + 2] = inkB;
      out[o + 3] = a;
    }
  }

  despeckle(out, width, height);
  const box = inkBounds(out, width, height);
  if (!box) {
    throw new SignatureCleanupError("The image looks empty. Please upload a photo of the signature.");
  }

  const png = await sharp(out, { raw: { width, height, channels: 4 } })
    .extract(box)
    .png({ compressionLevel: 9 })
    .toBuffer();

  return { png, width: box.width, height: box.height, removedBackground: !alreadyTransparent };
}

/**
 * Erase blobs (8-connected, any visible alpha) that are tiny compared with the
 * whole signature: dust, paper grain, pen dots far smaller than any stroke.
 * Keeps real dots such as an i-dot or a full stop, which are much larger.
 * Also erases smallish blobs touching the image edge: photo borders, shadows,
 * the table under the paper. (A signature cut off by the edge is large, so it stays.)
 */
function despeckle(rgba: Buffer, width: number, height: number) {
  const n = width * height;
  const label = new Int32Array(n).fill(-1);
  const areas: number[] = [];
  const onEdge: boolean[] = [];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || rgba[start * 4 + 3] < 64) continue;
    const id = areas.length;
    let area = 0;
    let edge = false;
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      area++;
      const x = p % width;
      const y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const q = ny * width + nx;
          if (label[q] === -1 && rgba[q * 4 + 3] >= 64) {
            label[q] = id;
            stack.push(q);
          }
        }
      }
    }
    areas.push(area);
    onEdge.push(edge);
  }
  const total = areas.reduce((s, a) => s + a, 0);
  const minArea = Math.max(12, total * 0.003);
  const minEdgeArea = total * 0.15;
  for (let i = 0; i < n; i++) {
    const id = label[i];
    if (id === -1) {
      rgba[i * 4 + 3] = 0; // faint haze below the blob threshold
    } else if (areas[id] < minArea || (onEdge[id] && areas[id] < minEdgeArea)) {
      rgba[i * 4 + 3] = 0;
    }
  }
}

/** Bounding box of visible pixels plus a 4% margin. */
function inkBounds(rgba: Buffer, width: number, height: number) {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;

  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04) + 2;
  const left = Math.max(0, x0 - pad);
  const top = Math.max(0, y0 - pad);
  return {
    left,
    top,
    width: Math.min(width, x1 + pad + 1) - left,
    height: Math.min(height, y1 + pad + 1) - top,
  };
}
