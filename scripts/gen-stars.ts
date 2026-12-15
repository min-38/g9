// 예일 밝은 별 목록(BSC5)을 하늘용 이진 파일로. 출처: docs/tech/external-apis.md '출처 표기'
// 받기: curl -O http://tdc-www.harvard.edu/catalogs/ybsc5.gz (CDS V/50 catalog와 같은 고정 폭 형식)
// 실행: node scripts/gen-stars.ts ybsc5.gz
// 출력 public/sky/stars.bin: 별마다 Float32 5개 [x, y, z(J2000 적도 단위 벡터), V 등급, B-V 색지수]
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/gen-stars.ts ybsc5.gz");
const raw = readFileSync(src);
const text = (src.endsWith(".gz") ? gunzipSync(raw) : raw).toString("latin1");
/** 1부터 세는 바이트 위치(포함) */
const col = (line: string, a: number, b: number) => line.slice(a - 1, b).trim();
const DEG = Math.PI / 180;
const out: number[] = [];
for (const line of text.split(/\r?\n/)) {
  const rah = col(line, 76, 77);
  const vmag = col(line, 103, 107);
  if (!rah || !vmag) continue; // 위치나 등급이 없는 항목(신성 등) 제외
  const ra =
    (Number(rah) +
      Number(col(line, 78, 79)) / 60 +
      Number(col(line, 80, 83)) / 3600) *
    15 *
    DEG;
  const sign = col(line, 84, 84) === "-" ? -1 : 1;
  const dec =
    sign *
    (Number(col(line, 85, 86)) +
      Number(col(line, 87, 88)) / 60 +
      Number(col(line, 89, 90)) / 3600) *
    DEG;
  const bv = col(line, 110, 114);
  out.push(
    Math.cos(dec) * Math.cos(ra),
    Math.cos(dec) * Math.sin(ra),
    Math.sin(dec),
    Number(vmag),
    bv ? Number(bv) : 0.6,
  );
}
if (out.some((v) => !Number.isFinite(v))) throw new Error("bad value");
writeFileSync("public/sky/stars.bin", new Float32Array(out));
console.log(`stars: ${out.length / 5}`);
