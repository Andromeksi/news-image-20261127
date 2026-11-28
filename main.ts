// THE WORLD TODAY — Friday, 27 November 2026.
// A one-image summary of 27 November 2026's world news, drawn entirely in code
// (Node 22 standard library only, no network, no randomness): one hero story
// (Strait of Hormuz shut) plus five stories from five regions, a numbers box,
// and an ALSO TODAY strip with six more stories of the day — 12 stories in all.
// Deterministic: running this twice writes byte-identical entry.png.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { drawText, drawTextCentered } from './font.ts';

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER: [number, number, number] = [246, 241, 229];
const INK: [number, number, number] = [16, 28, 46];
const NAVY: [number, number, number] = [13, 27, 46];
const GOLD: [number, number, number] = [217, 164, 65];
const RED: [number, number, number] = [179, 38, 30];
const WHITE: [number, number, number] = [255, 255, 255];
const SKY: [number, number, number] = [207, 227, 238];
const SEA: [number, number, number] = [15, 76, 92];
const DARK: [number, number, number] = [28, 39, 51];
const GRAY: [number, number, number] = [51, 57, 63];
const ORANGE: [number, number, number] = [249, 115, 22];
const YELLOW: [number, number, number] = [251, 191, 36];
const TAN: [number, number, number] = [232, 217, 160];
const GREEN: [number, number, number] = [31, 107, 58];
const LEAF: [number, number, number] = [46, 125, 50];

// ---- pixel buffer ----
const buf = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function put(x: number, y: number, r: number, g: number, b: number): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = r;
  buf[i + 1] = g;
  buf[i + 2] = b;
}

function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
      put(xx, yy, c[0], c[1], c[2]);
    }
  }
}

function frame(x: number, y: number, w: number, h: number, t: number, c: [number, number, number]): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function fillCircle(cx: number, cy: number, r: number, c: [number, number, number]): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let xx = cx - dx; xx <= cx + dx; xx++) {
      put(xx, cy + dy, c[0], c[1], c[2]);
    }
  }
}

function edge(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
}

function fillTriangle(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
  c: [number, number, number],
): void {
  const minX = Math.max(0, Math.min(x0, x1, x2));
  const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2));
  const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = edge(x0, y0, x1, y1, x2, y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w0 = edge(x1, y1, x2, y2, x, y);
      const w1 = edge(x2, y2, x0, y0, x, y);
      const w2 = edge(x0, y0, x1, y1, x, y);
      if ((d > 0 && w0 >= 0 && w1 >= 0 && w2 >= 0) || (d < 0 && w0 <= 0 && w1 <= 0 && w2 <= 0)) {
        put(x, y, c[0], c[1], c[2]);
      }
    }
  }
}

function drawLine(
  x0: number, y0: number, x1: number, y1: number, t: number, c: [number, number, number],
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    fillCircle(x, y, Math.max(1, Math.floor(t / 2)), c);
  }
}

// ---- PNG encoder (filter 0 scanlines, zlib level 9) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- scene helpers ----
function explosion(cx: number, cy: number, r: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x2 = Math.round(cx + Math.cos(a) * r);
    const y2 = Math.round(cy + Math.sin(a) * r);
    const x3 = Math.round(cx + Math.cos(a + 0.5) * r * 0.55);
    const y3 = Math.round(cy + Math.sin(a + 0.5) * r * 0.55);
    fillTriangle(cx, cy, x2, y2, x3, y3, ORANGE);
  }
  fillCircle(cx, cy, Math.round(r * 0.62), YELLOW);
  fillCircle(cx, cy, Math.round(r * 0.32), WHITE);
}

function mine(cx: number, cy: number, r: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    drawLine(
      Math.round(cx + Math.cos(a) * r * 0.7), Math.round(cy + Math.sin(a) * r * 0.7),
      Math.round(cx + Math.cos(a) * r * 1.5), Math.round(cy + Math.sin(a) * r * 1.5),
      2, INK,
    );
  }
  fillCircle(cx, cy, r, INK);
}

function pine(cx: number, baseY: number, h: number, c: [number, number, number]): void {
  const w = Math.round(h * 0.55);
  fillTriangle(cx - w, baseY, cx + w, baseY, cx, baseY - h, c);
  fillRect(cx - 3, baseY, 6, 12, [122, 82, 42]);
}

// ---- layout ----
function masthead(): void {
  fillRect(0, 0, W, 128, NAVY);
  drawTextCentered(put, 512, 26, 'THE WORLD TODAY', 7, WHITE);
  fillRect(312, 88, 400, 3, GOLD);
  drawTextCentered(put, 512, 100, 'FRIDAY, 27 NOVEMBER 2026', 3, GOLD);
}

function hero(): void {
  const x = 24;
  const y = 138;
  const w = 976;
  const h = 340;
  fillRect(x, y, w, h, WHITE);
  frame(x, y, w, h, 3, INK);
  // scene: sky + sea
  const sx = x + 3;
  const sy = y + 3;
  const sw = w - 6;
  fillRect(sx, sy, sw, 96, SKY); // sky y 141..237
  fillRect(sx, sy + 96, sw, 78, SEA); // sea y 237..315
  fillRect(sx, sy + 94, sw, 2, WHITE); // horizon
  // sun + clouds
  fillCircle(880, 184, 26, GOLD);
  fillRect(120, 168, 90, 14, WHITE);
  fillRect(150, 184, 120, 12, WHITE);
  fillRect(700, 160, 70, 12, WHITE);
  // tanker: hull, bow, deck, bridge, funnel
  fillRect(300, 272, 400, 32, DARK);
  fillTriangle(700, 272, 742, 288, 700, 304, DARK);
  fillRect(300, 264, 400, 8, [90, 104, 116]);
  fillRect(610, 230, 52, 34, [226, 232, 238]);
  fillRect(616, 236, 10, 8, NAVY);
  fillRect(632, 236, 10, 8, NAVY);
  fillRect(648, 236, 8, 8, NAVY);
  fillRect(556, 244, 34, 20, RED);
  fillRect(556, 244, 34, 5, INK);
  // explosion + smoke above the tanker
  fillCircle(792, 194, 12, [160, 165, 170]);
  fillCircle(812, 182, 15, [160, 165, 170]);
  explosion(792, 220, 30);
  // sea mines
  mine(180, 296, 10);
  mine(252, 304, 9);
  // stat chips
  const chips: [string, number][] = [
    ['17 TANKERS HIT THIS MONTH', 300],
    ['BRENT $94.61, +3.5%', 280],
    ['2 TANKERS MINED OFF OMAN', 308],
  ];
  let cx = 40;
  const cy = 326;
  for (const [label, cw] of chips) {
    fillRect(cx, cy, cw, 32, WHITE);
    frame(cx, cy, cw, 32, 2, NAVY);
    drawTextCentered(put, cx + cw / 2, cy + 9, label, 2, NAVY);
    cx += cw + 16;
  }
  // headline + facts
  drawTextCentered(put, 512, 372, 'STRAIT OF HORMUZ SHUT', 5, INK);
  drawTextCentered(put, 512, 418, 'IRAN KEEPS THE STRAIT CLOSED', 2, INK);
  drawTextCentered(put, 512, 438, 'US DISABLES BLOCKADE-RUNNER PACIFIC ARCHER', 2, INK);
  drawTextCentered(put, 512, 458, 'NORSE ATLANTIC HALTS ALL FLIGHTS', 2, INK);
}

function panel(
  x: number, y: number, w: number, h: number,
  header: string, headerColor: [number, number, number],
  icon: (ix: number, iy: number, iw: number, ih: number) => void,
  lines: string[],
): void {
  fillRect(x, y, w, h, WHITE);
  frame(x, y, w, h, 2, INK);
  fillRect(x + 2, y + 2, w - 4, 34, headerColor);
  drawTextCentered(put, x + w / 2, y + 8, header, 3, WHITE);
  icon(x + 8, y + 44, w - 16, 60);
  let ly = y + 116;
  for (const line of lines) {
    drawText(put, x + 10, ly, line, 2, INK);
    ly += 19;
  }
}

function iconUkraine(ix: number, iy: number, iw: number, ih: number): void {
  fillRect(ix, iy, iw, ih, [188, 215, 234]);
  fillRect(ix, iy + ih - 12, iw, 12, TAN);
  drawLine(ix + 30, iy + 6, ix + iw - 70, iy + ih - 22, 5, RED);
  fillRect(ix + iw - 78, iy + ih - 30, 30, 8, DARK);
  fillRect(ix + iw - 70, iy + ih - 36, 14, 6, DARK);
  explosion(ix + iw - 62, iy + ih - 26, 12);
}

function iconNZ(ix: number, iy: number, iw: number, ih: number): void {
  fillRect(ix, iy, iw, ih, [222, 236, 222]);
  fillCircle(ix + iw / 2, iy + 34, 26, GREEN);
  fillRect(ix + 48, iy + 34, iw - 96, ih - 34, GREEN);
  for (let i = 0; i < 5; i++) {
    fillRect(ix + 62 + i * 38, iy + 40, 8, ih - 40, [222, 236, 222]);
  }
  fillRect(ix + 40, iy + ih - 8, iw - 80, 8, DARK);
}

function iconCanada(ix: number, iy: number, iw: number, ih: number): void {
  fillRect(ix, iy, iw, ih, WHITE);
  const cx = ix + iw / 2;
  drawLine(cx, iy + 8, cx, iy + ih - 14, 4, INK);
  drawLine(cx - 52, iy + 16, cx + 52, iy + 16, 4, INK);
  drawLine(cx - 52, iy + 16, cx - 52, iy + 34, 2, INK);
  drawLine(cx + 52, iy + 16, cx + 52, iy + 34, 2, INK);
  fillTriangle(cx - 66, iy + 34, cx - 38, iy + 34, cx - 52, iy + 52, RED);
  fillTriangle(cx + 38, iy + 34, cx + 66, iy + 34, cx + 52, iy + 52, RED);
  fillRect(cx - 26, iy + ih - 14, 52, 8, INK);
}

function iconKenya(ix: number, iy: number, iw: number, ih: number): void {
  fillRect(ix, iy, iw, ih, [238, 228, 196]);
  fillCircle(ix + iw - 34, iy + 16, 11, GOLD);
  pine(ix + 60, iy + ih - 6, 44, LEAF);
  pine(ix + 150, iy + ih - 6, 54, GREEN);
  pine(ix + 240, iy + ih - 6, 40, LEAF);
}

function iconTaiwan(ix: number, iy: number, iw: number, ih: number): void {
  fillRect(ix, iy, iw, ih, [200, 224, 238]);
  fillCircle(ix + iw / 2, iy + ih / 2 + 4, 30, GREEN);
  fillRect(ix + iw / 2 - 46, iy + ih / 2 - 2, 92, 12, GREEN);
  fillTriangle(ix + 40, iy + 14, ix + 52, iy + 14, ix + 46, iy + 24, DARK);
  fillTriangle(ix + iw - 52, iy + 20, ix + iw - 40, iy + 20, ix + iw - 46, iy + 30, DARK);
  fillTriangle(ix + iw / 2 + 66, iy + ih - 26, ix + iw / 2 + 78, iy + ih - 26, ix + iw / 2 + 72, iy + ih - 16, DARK);
}

function grid(): void {
  drawText(put, 24, 488, 'AROUND THE WORLD', 2, RED);
  fillRect(24, 506, 976, 3, RED);
  const cols = [24, 355, 686];
  const rows = [516, 700];
  const w = 314;
  const h = 176;
  panel(cols[0], rows[0], w, h, 'UKRAINE', [43, 94, 167], iconUkraine, [
    'LASER DOWNS JET DRONE',
    'FIRST SUCH KILL: KYIV',
    'ZELENSKYY WARNS GRID HIT',
  ]);
  panel(cols[1], rows[0], w, h, 'NEW ZEALAND', [31, 107, 58], iconNZ, [
    'HUNG PARLIAMENT',
    'COALITION 65 OF 130 SEATS',
    '7-SEAT PARTY IS KINGMAKER',
  ]);
  panel(cols[2], rows[0], w, h, 'CANADA', [163, 31, 31], iconCanada, [
    'BILL 21 UPHELD',
    'COURT BACKS QUEBEC BAN',
    'TEACHERS, POLICE BARRED',
  ]);
  panel(cols[0], rows[1], w, h, 'KENYA', [122, 74, 33], iconKenya, [
    'CULT LEADER CONVICTED',
    'MANSLAUGHTER: 123 DEAD',
    'SHAKAHOLA FOREST CASE',
  ]);
  panel(cols[1], rows[1], w, h, 'TAIWAN', [14, 116, 144], iconTaiwan, [
    'WARPLANES CIRCLE TAIWAN',
    '30 CHINESE JETS OFF ISLE',
    'LOCAL VOTE ON SATURDAY',
  ]);
  // sixth cell: the day in numbers
  const x = cols[2];
  const y = rows[1];
  fillRect(x, y, w, h, WHITE);
  frame(x, y, w, h, 2, INK);
  fillRect(x + 2, y + 2, w - 4, 34, GRAY);
  drawTextCentered(put, x + w / 2, y + 8, 'BY THE NUMBERS', 3, WHITE);
  const nums = [
    '17 - TANKERS HIT IN NOV',
    '$94.61 - BRENT CRUDE',
    '65 OF 130 - NZ SEATS',
    '123 - SHAKAHOLA DEAD',
    '30 - WARPLANES OFF TAIWAN',
  ];
  let ly = y + 50;
  for (const line of nums) {
    drawText(put, x + 12, ly, line, 2, INK);
    ly += 22;
  }
}

function alsoToday(): void {
  drawText(put, 24, 884, 'ALSO TODAY', 2, RED);
  fillRect(24, 902, 976, 3, RED);
  const lines = [
    'FRANCE IN RECESSION - ECONOMY SHRINKS FOR A SECOND STRAIGHT QUARTER',
    'SPAIN VOTES SUNDAY - SNAP ELECTION AS HOUSING CRISIS TOPS DEBATE',
    'US STORM BLACKOUT - THANKSGIVING STORM CUTS POWER TO HUNDREDS OF THOUSANDS',
    'BLACK FRIDAY - SHOPPERS HUNT DEALS AS INFLATION RUNS AT 3.8%',
    'INDONESIA MINE - SEARCH ENDS AFTER BOGOR GOLD-MINE FLOOD; 13 DEAD',
    'MALININ RECORD - US SKATER SETS SHORT-PROGRAM WORLD RECORD, 114.81, IN TOKYO',
  ];
  let ly = 910;
  for (const line of lines) {
    fillRect(24, ly + 3, 8, 8, GOLD);
    drawText(put, 40, ly, line, 2, INK);
    ly += 19;
  }
}

masthead();
hero();
grid();
alsoToday();

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`entry.png ${png.length} bytes`);
