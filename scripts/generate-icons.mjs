import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure-Node anti-aliased Gentleman Seal PNG icon generator (zero native deps).
const OUT_DIR = path.resolve('public');
fs.mkdirSync(OUT_DIR, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Signed Distance Field helpers in normalized [-1, 1] or [0, 128] space
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdEllipse(px, py, cx, cy, rx, ry) {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  const d = Math.hypot(dx, dy);
  if (d === 0) return -Math.min(rx, ry);
  return (d - 1) * Math.min(rx, ry);
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdSegment(px, py, ax, ay, bx, by, r) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const len2 = bax * bax + bay * bay;
  const h = len2 > 0 ? clamp01((pax * bax + pay * bay) / len2) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function sdRoundBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function mixColor(dst, r, g, b, a) {
  const inv = 1 - a;
  dst[0] = dst[0] * inv + r * a;
  dst[1] = dst[1] * inv + g * a;
  dst[2] = dst[2] * inv + b * a;
}

function renderSample(x, y) {
  // Normalized 0..128 coordinate system
  // Background: soft Apple glacier gradient (#F7F9FC -> #DCE5F2)
  const bgT = clamp01((x * 0.35 + y * 0.65) / 128);
  const col = [
    247 * (1 - bgT) + 220 * bgT,
    249 * (1 - bgT) + 230 * bgT,
    252 * (1 - bgT) + 244 * bgT,
  ];

  // Subtle ambient shadow under the seal
  const shadowD = sdEllipse(x, y, 64, 114, 34, 6);
  const shadowA = (1 - smoothstep(-2, 7, shadowD)) * 0.14;
  mixColor(col, 90, 105, 130, shadowA);

  // Flippers (behind / sides of chubby body)
  const leftFlipper = sdEllipse(x * 0.96 + y * 0.25, y * 0.96 - x * 0.25, 42, 81, 8.5, 13.5);
  const rightFlipper = sdEllipse(x * 0.96 - y * 0.25, y * 0.96 + x * 0.25, 81, 113, 8.5, 13.5);
  const flipperD = Math.min(leftFlipper, rightFlipper);
  if (flipperD < 1.5) {
    const cov = 1 - smoothstep(-0.7, 0.7, flipperD);
    mixColor(col, 241, 234, 224, cov);
    const edge = 1 - smoothstep(0, 1.3, Math.abs(flipperD));
    mixColor(col, 214, 203, 189, edge * 0.65);
  }

  // Flipper claws
  const claws = [
    sdSegment(x, y, 19, 96, 21, 100.5, 0.8),
    sdSegment(x, y, 22.2, 97, 24.2, 101.2, 0.8),
    sdSegment(x, y, 109, 96, 107, 100.5, 0.8),
    sdSegment(x, y, 105.8, 97, 103.8, 101.2, 0.8),
  ];
  for (const cd of claws) {
    if (cd < 1) mixColor(col, 120, 126, 136, 1 - smoothstep(-0.6, 0.6, cd));
  }

  // Chubby mochi-egg body (cream/ivory #FCF8F2 with warm lower shading)
  const bodyR = 40 + 4.5 * smoothstep(38, 105, y);
  const bodyD = sdEllipse(x, y, 64, 76, bodyR, 41);
  if (bodyD < 1.5) {
    const cov = 1 - smoothstep(-0.7, 0.7, bodyD);
    const shade = clamp01(Math.hypot((x - 56) / 48, (y - 56) / 48));
    const br = 254 * (1 - shade) + 236 * shade;
    const bg = 250 * (1 - shade) + 227 * shade;
    const bb = 244 * (1 - shade) + 215 * shade;
    mixColor(col, br, bg, bb, cov);
    const border = 1 - smoothstep(0, 1.2, Math.abs(bodyD));
    mixColor(col, 218, 207, 194, border * 0.55);
  }

  // Soft rosy warmth around muzzle cheeks (subtle like plush fabric)
  const cheekD = Math.min(sdEllipse(x, y, 47, 66, 8, 5), sdEllipse(x, y, 81, 66, 8, 5));
  if (cheekD < 4) {
    mixColor(col, 242, 185, 178, (1 - smoothstep(-3, 4, cheekD)) * 0.25);
  }

  // Slouchy dark grey knit hat (multiple folded puffy lobes)
  const hatBase = sdRoundBox(x, y, 64, 37.5, 29, 8.5, 7.5);
  const hatCrownL = sdEllipse(x, y, 52, 27, 19, 11);
  const hatCrownR = sdEllipse(x, y, 76, 28, 18, 10.5);
  const hatBrimL = sdEllipse(x, y, 42, 41, 13, 6.2);
  const hatBrimR = sdEllipse(x, y, 85, 40.5, 13.5, 6.2);
  const hatD = Math.min(hatBase, hatCrownL, hatCrownR, hatBrimL, hatBrimR);
  if (hatD < 1.5) {
    const cov = 1 - smoothstep(-0.7, 0.7, hatD);
    const ht = clamp01((y - 16) / 30);
    const hr = 114 * (1 - ht) + 74 * ht;
    const hg = 120 * (1 - ht) + 79 * ht;
    const hb = 129 * (1 - ht) + 88 * ht;
    mixColor(col, hr, hg, hb, cov);

    // Knit crease lines
    const crease1 = sdSegment(x, y, 39, 41, 89, 40, 1.1);
    const crease2 = sdSegment(x, y, 46, 29, 77, 27, 1.0);
    const creaseA = Math.max(
      1 - smoothstep(-0.5, 0.6, crease1),
      (1 - smoothstep(-0.5, 0.6, crease2)) * 0.75
    );
    mixColor(col, 56, 60, 68, creaseA * cov * 0.85);
  }

  // Grey mottled omega muzzle pads (two plump ovals + dark nose bridge)
  const padL = sdEllipse(x, y, 56, 65.5, 10.2, 7.6);
  const padR = sdEllipse(x, y, 72, 65.5, 10.2, 7.6);
  const muzzleD = Math.min(padL, padR);
  if (muzzleD < 1.2) {
    const cov = 1 - smoothstep(-0.6, 0.6, muzzleD);
    const mt = clamp01((y - 58) / 15);
    const mr = 158 * (1 - mt) + 114 * mt;
    const mg = 165 * (1 - mt) + 122 * mt;
    const mb = 176 * (1 - mt) + 134 * mt;
    mixColor(col, mr, mg, mb, cov);

    // Center divider shadow of omega mouth
    const cleft = sdSegment(x, y, 64, 62, 64, 72, 0.9);
    mixColor(col, 72, 77, 86, (1 - smoothstep(-0.4, 0.8, cleft)) * cov * 0.65);

    // Subtle grey whisker speckles
    const dots = [
      [51.5, 63.5], [55.5, 66.2], [51, 68.5],
      [76.5, 63.5], [72.5, 66.2], [77, 68.5],
    ];
    for (const [dx, dy] of dots) {
      const dd = sdCircle(x, y, dx, dy, 1.05);
      if (dd < 0.8) {
        mixColor(col, 65, 70, 78, (1 - smoothstep(-0.5, 0.5, dd)) * cov);
      }
    }
  }

  // Nose bridge at top center of muzzle
  const noseD = sdEllipse(x, y, 64, 59, 4.4, 2.7);
  if (noseD < 0.8) {
    mixColor(col, 58, 63, 72, 1 - smoothstep(-0.5, 0.5, noseD));
  }

  // Sleepy squinted eyes (- -)
  const leftEye = sdSegment(x, y, 43.5, 52.8, 53.5, 53.5, 1.35);
  const rightEye = sdSegment(x, y, 73.5, 53.5, 83.2, 52.8, 1.35);
  for (const ed of [leftEye, rightEye]) {
    if (ed < 0.8) {
      mixColor(col, 32, 35, 40, 1 - smoothstep(-0.5, 0.5, ed));
    }
  }

  // Distinct black-rimmed monocle around viewer's right eye
  const monoR = Math.abs(sdCircle(x, y, 78.2, 53.6, 9.2)) - 1.65;
  if (monoR < 0.9) {
    mixColor(col, 26, 28, 32, 1 - smoothstep(-0.55, 0.55, monoR));
  }
  // Subtle monocle glass glint
  const glint = sdSegment(x, y, 73.5, 47.6, 78.5, 46.8, 0.65);
  if (glint < 0.7) {
    mixColor(col, 255, 255, 255, (1 - smoothstep(-0.4, 0.4, glint)) * 0.55);
  }

  return col;
}

function generateIcon(size, filename) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = 128 / size;
  // 2x2 supersampling for crisp anti-aliased edges
  const offsets = [0.25, 0.75];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const s = renderSample((px + ox) * scale, (py + oy) * scale);
          r += s[0];
          g += s[1];
          b += s[2];
        }
      }
      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(r / 4);
      rgba[idx + 1] = Math.round(g / 4);
      rgba[idx + 2] = Math.round(b / 4);
      rgba[idx + 3] = 255;
    }
  }

  const png = encodePNG(size, size, rgba);
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${size}x${size})`);
}

generateIcon(180, 'apple-touch-icon.png');
generateIcon(192, 'icon-192.png');
generateIcon(512, 'icon-512.png');
