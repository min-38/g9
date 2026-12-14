// 개발용 임시 달 높이맵 생성. 실제 LRO 데이터를 고르기 전까지 씀.
// 사용: node scripts/gen-placeholder-heightmap.ts [seed]   (기본 seed 1)
// 결과: public/terrain/moon_heightmap.{png,bin,json}. 형식은 docs/tech/assets.md
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import {
  BIG_CRATER,
  BOUNDARY_PUSH_RADIUS,
  BOUNDARY_RADIUS,
  FLAT_ZONES,
  MAP_SIZE_M,
  RIDGE,
  RIM_HEIGHT,
} from "../packages/shared/src/world.ts";

const seed = Number(process.argv[2] ?? 1) >>> 0;
const N = MAP_SIZE_M + 1;
const HALF = MAP_SIZE_M / 2;

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 격자점 (ix, iz)의 0~1 난수. seed가 같으면 같은 값 */
function lattice(ix: number, iz: number, octave: number): number {
  let h =
    Math.imul(ix, 374761393) +
    Math.imul(iz, 668265263) +
    Math.imul(seed + octave, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const smoothstep = (a: number, b: number, v: number) =>
  smooth(Math.min(Math.max((v - a) / (b - a), 0), 1));

/** 값 노이즈, -1~1 */
function valueNoise(
  x: number,
  z: number,
  scale: number,
  octave: number,
): number {
  const fx = x / scale;
  const fz = z / scale;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = smooth(fx - ix);
  const tz = smooth(fz - iz);
  const a = lattice(ix, iz, octave);
  const b = lattice(ix + 1, iz, octave);
  const c = lattice(ix, iz + 1, octave);
  const d = lattice(ix + 1, iz + 1, octave);
  return (a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz) * 2 - 1;
}

/** 크레이터 단면: 그릇 모양 + 살짝 솟은 테두리 */
function crater(d: number, radius: number, depth: number): number {
  const bowl = d < radius ? -depth * (1 - (d / radius) ** 2) : 0;
  const rim = depth * 0.15 * Math.exp(-(((d - radius) / (radius * 0.25)) ** 2));
  return bowl + rim;
}

// 작은 크레이터: 평탄 구역·큰 크레이터·테두리를 피해서 놓음
const rand = mulberry32(seed);
const smallCraters: { x: number; z: number; r: number }[] = [];
while (smallCraters.length < 30) {
  const x = (rand() * 2 - 1) * 165;
  const z = (rand() * 2 - 1) * 165;
  const r = 3 + rand() * 7;
  const clear = (cx: number, cz: number, cr: number) =>
    Math.hypot(x - cx, z - cz) > cr + r * 1.5 + 8;
  if (Math.hypot(x, z) + r > 168) continue;
  if (!FLAT_ZONES.every((f) => clear(f.x, f.z, f.radius))) continue;
  if (!clear(BIG_CRATER.x, BIG_CRATER.z, BIG_CRATER.radius)) continue;
  smallCraters.push({ x, z, r });
}

function height(x: number, z: number): number {
  let h =
    valueNoise(x, z, 80, 0) * 1.2 +
    valueNoise(x, z, 30, 1) * 0.5 +
    valueNoise(x, z, 10, 2) * 0.15;
  for (const c of smallCraters)
    h += crater(Math.hypot(x - c.x, z - c.z), c.r, c.r * 0.25);
  h += crater(
    Math.hypot(x - BIG_CRATER.x, z - BIG_CRATER.z),
    BIG_CRATER.radius,
    BIG_CRATER.depth,
  );
  // 능선: 동서로 긴 언덕
  h +=
    RIDGE.height *
    Math.exp(-(((x - RIDGE.x) / 35) ** 2) - ((z - RIDGE.z) / 14) ** 2);
  // 평탄 구역: 반지름 안은 0, 바깥 8m에 걸쳐 원래 지형으로
  for (const f of FLAT_ZONES)
    h *= smoothstep(f.radius, f.radius + 8, Math.hypot(x - f.x, z - f.z));
  // 테두리 언덕: 180~200m에서 RIM_HEIGHT까지, 200m 밖은 유지
  const rim = smoothstep(
    BOUNDARY_PUSH_RADIUS,
    BOUNDARY_RADIUS,
    Math.hypot(x, z),
  );
  return h * (1 - rim) + RIM_HEIGHT * rim;
}

const heights = new Float64Array(N * N);
for (let row = 0; row < N; row++) {
  for (let col = 0; col < N; col++)
    heights[row * N + col] = height(col - HALF, row - HALF);
}
let minH = Infinity;
let maxH = -Infinity;
for (const h of heights) {
  minH = Math.min(minH, h);
  maxH = Math.max(maxH, h);
}
const values = new Uint16Array(N * N);
for (let i = 0; i < values.length; i++)
  values[i] = Math.round(((heights[i]! - minH) / (maxH - minH)) * 65535);

// .bin: raw Uint16 little-endian
const bin = Buffer.alloc(N * N * 2);
values.forEach((v, i) => bin.writeUInt16LE(v, i * 2));

// .png: 16bit 회색조. 행마다 필터 0 + big-endian 샘플
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(N, 0);
ihdr.writeUInt32BE(N, 4);
ihdr[8] = 16; // bit depth
ihdr[9] = 0; // grayscale
const raw = Buffer.alloc(N * (1 + N * 2));
for (let row = 0; row < N; row++) {
  const o = row * (1 + N * 2);
  for (let col = 0; col < N; col++)
    raw.writeUInt16BE(values[row * N + col]!, o + 1 + col * 2);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = new URL("../public/terrain/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("moon_heightmap.bin", out), bin);
writeFileSync(new URL("moon_heightmap.png", out), png);
writeFileSync(
  new URL("moon_heightmap.json", out),
  JSON.stringify({ sizeM: MAP_SIZE_M, minH: round(minH), maxH: round(maxH) }) +
    "\n",
);
console.log(`seed ${seed}: minH ${minH.toFixed(2)}m, maxH ${maxH.toFixed(2)}m`);

function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
