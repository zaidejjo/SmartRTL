/**
 * SmartRTL icon generator.
 * Renders at 4x and box-downsamples for smooth anti-aliased icons:
 * rounded-square gradient background + crisp double-headed arrow.
 * No dependencies — PNG encoded by hand (zlib + CRC from node stdlib).
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// ---- drawing -------------------------------------------------------------
// All drawing happens in a supersampled coordinate space (SS x SS).

function draw(size, primary, secondary, arrowColor) {
  const SS = 4; // supersample factor
  const W = size * SS;
  const img = new Float64Array(W * W * 4); // straight RGBA buffer
  const radius = Math.round(W * 0.22);

  const insideRounded = (x, y) => {
    const r = radius;
    // central cross: always inside
    if ((x >= r && x < W - r) || (y >= r && y < W - r)) return true;
    // four corner squares: circle test around the corner center
    const cx = x < r ? r : W - 1 - r;
    const cy = y < r ? r : W - 1 - r;
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    return dx * dx + dy * dy <= r * r;
  };

  // Geometry of the double-headed arrow, in fractions of W.
  const shaftY0 = 0.42;
  const shaftY1 = 0.58;
  const shaftX0 = 0.2;
  const shaftX1 = 0.8;
  const headW = 0.14; // head width along x
  const headH = 0.28; // head height along y

  const inArrow = (x, y) => {
    const fy = y / W;
    const fx = x / W;
    const inShaft = fy >= shaftY0 && fy <= shaftY1 && fx >= shaftX0 && fx <= shaftX1;
    // left head: triangle pointing left, centered at (shaftX0, 0.5)
    const inLeftHead =
      fx >= shaftX0 - headW &&
      fx <= shaftX0 &&
      Math.abs(fy - 0.5) <= (headH / 2) * (1 - (shaftX0 - fx) / headW);
    // right head: triangle pointing right, centered at (shaftX1, 0.5)
    const inRightHead =
      fx >= shaftX1 &&
      fx <= shaftX1 + headW &&
      Math.abs(fy - 0.5) <= (headH / 2) * (1 - (fx - shaftX1) / headW);
    return inShaft || inLeftHead || inRightHead;
  };

  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!insideRounded(x, y)) continue; // leave transparent
      // vertical gradient primary -> secondary
      const t = y / (W - 1);
      img[i] = primary[0] + (secondary[0] - primary[0]) * t;
      img[i + 1] = primary[1] + (secondary[1] - primary[1]) * t;
      img[i + 2] = primary[2] + (secondary[2] - primary[2]) * t;
      img[i + 3] = 255;
      if (inArrow(x, y)) {
        img[i] = arrowColor[0];
        img[i + 1] = arrowColor[1];
        img[i + 2] = arrowColor[2];
        img[i + 3] = 255;
      }
    }
  }

  // box downsample SS x SS -> 1 pixel
  const out = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    out[rowOff] = 0; // filter none
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * W + x * SS + sx) * 4;
          r += img[i];
          g += img[i + 1];
          b += img[i + 2];
          a += img[i + 3];
        }
      }
      const n = SS * SS;
      const o = rowOff + 1 + x * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
      out[o + 3] = Math.round(a / n);
    }
  }
  return out;
}

// ---- PNG encoding ---------------------------------------------------------

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(raw, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- run -------------------------------------------------------------------

const iconsDir = path.resolve('public/icons');
fs.mkdirSync(iconsDir, { recursive: true });

// Indigo 600 -> Indigo 400 gradient, white arrow
const primary = [79, 70, 229];
const secondary = [129, 140, 248];
const arrow = [255, 255, 255];

for (const size of [16, 48, 64, 128]) {
  const png = encodePNG(draw(size, primary, secondary, arrow), size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), png);
  console.log(`icon${size}.png (${size}x${size})`);
}
