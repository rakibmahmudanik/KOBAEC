import { inflateSync } from "zlib";

/**
 * Validation for drawn signatures.
 *
 * The pad posts a PNG data URL, which is client-supplied text and therefore
 * untrusted: the string shape, media type, decoded size, PNG magic bytes and
 * header are all checked server-side before anything is stored.
 *
 * The important check is whether anyone actually signed. An empty pad still
 * serialises to a perfectly valid PNG — a fully transparent one — and it is
 * not even small: a blank 1600x320 canvas compresses to about 2 KB, larger
 * than some real signatures. So size proves nothing, and the only honest
 * answer comes from counting non-transparent pixels.
 *
 * That means decoding the image. zlib is built into Node and canvas always
 * emits 8-bit RGBA, so the decode is a short, dependency-free path: inflate
 * the IDAT stream, reverse the per-scanline filters, count opaque pixels.
 */

/** 256 KB decoded. A drawn signature is a few KB; this only stops abuse. */
export const MAX_SIGNATURE_BYTES = 256 * 1024;

/** Guards against a decompression bomb: 4000x4000 RGBA is plenty for a mark. */
const MAX_PIXELS = 16_000_000;

/** Below this a stray tap or dust speck would count as a signature. */
const MIN_INK_PIXELS = 150;

/** Ignore near-transparent antialiasing fringe when counting ink. */
const ALPHA_THRESHOLD = 32;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const UNREADABLE = "That signature could not be read. Clear it and sign again.";
const EMPTY = "Please sign in the box above";

export type SignatureCheck =
  | { ok: true; dataUrl: string; bytes: number; inkPixels: number }
  | { ok: false; error: string };

export function validateSignature(raw: unknown): SignatureCheck {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: EMPTY };
  }

  const value = raw.trim();
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return { ok: false, error: UNREADABLE };

  let png: Buffer;
  try {
    png = Buffer.from(match[1], "base64");
  } catch {
    return { ok: false, error: UNREADABLE };
  }

  if (png.length > MAX_SIGNATURE_BYTES) {
    return { ok: false, error: "That signature image is too large. Clear it and sign again." };
  }
  if (png.length < 8 || !png.subarray(0, 8).equals(PNG_MAGIC)) {
    return { ok: false, error: UNREADABLE };
  }

  let ink: number;
  try {
    ink = countInkPixels(png);
  } catch {
    return { ok: false, error: UNREADABLE };
  }

  if (ink < MIN_INK_PIXELS) return { ok: false, error: EMPTY };

  return { ok: true, dataUrl: value, bytes: png.length, inkPixels: ink };
}

/** Counts pixels whose alpha clears the threshold. Throws on anything odd. */
function countInkPixels(png: Buffer): number {
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Buffer[] = [];

  let offset = 8;
  while (offset + 8 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data.readUInt8(8);
      colorType = data.readUInt8(9);
      interlace = data.readUInt8(12);
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }

    offset += 12 + length;
  }

  // canvas.toDataURL always emits 8-bit RGBA, non-interlaced. Anything else
  // did not come from the pad, so it is rejected rather than guessed at.
  if (colorType !== 6 || bitDepth !== 8 || interlace !== 0) {
    throw new Error("unsupported PNG format");
  }
  if (width <= 0 || height <= 0 || width * height > MAX_PIXELS) {
    throw new Error("implausible dimensions");
  }
  if (idat.length === 0) throw new Error("no image data");

  const raw = inflateSync(Buffer.concat(idat));

  const channels = 4;
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error("truncated image data");

  let ink = 0;
  // Previous scanline, needed by the Up/Average/Paeth filters.
  let prior = Buffer.alloc(stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(
      raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride),
    );

    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0; // left
      const b = prior[i]; // above
      const c = i >= channels ? prior[i - channels] : 0; // upper-left

      switch (filter) {
        case 0:
          break;
        case 1:
          line[i] = (line[i] + a) & 0xff;
          break;
        case 2:
          line[i] = (line[i] + b) & 0xff;
          break;
        case 3:
          line[i] = (line[i] + ((a + b) >> 1)) & 0xff;
          break;
        case 4:
          line[i] = (line[i] + paeth(a, b, c)) & 0xff;
          break;
        default:
          throw new Error("unknown scanline filter");
      }
    }

    for (let x = 3; x < stride; x += channels) {
      if (line[x] > ALPHA_THRESHOLD) ink++;
    }

    prior = line;
  }

  return ink;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}
