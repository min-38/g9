// ISS 밖 인공위성: 저궤도 짧은 행렬과 정지궤도의 성긴 점. 출처: docs/tech/external-apis.md '인공위성'
import {
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import {
  isLeo,
  issAt,
  limitSatellites,
  parseTle,
  parseTles,
  type Tle,
} from "@g9/shared";

/** 화면 크기 (px): 저궤도는 ISS(4px)보다 작게, 정지궤도는 더 작고 흐리게 */
const LEO_SIZE = 2;
const LEO_BRIGHT = 0.85;
const GEO_SIZE = 1.6;
const GEO_BRIGHT = 0.55;

const shader = {
  vertexShader: `
    attribute float size;
    attribute float bright;
    uniform float pixelRatio;
    varying float vBright;
    void main() {
      vBright = bright;
      gl_PointSize = size * pixelRatio;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying float vBright;
    void main() {
      if (vBright <= 0.0) discard;
      float a = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(vec3(vBright * a), 1.0);
    }`,
};

interface Sat {
  rec: NonNullable<ReturnType<typeof parseTle>>;
  leo: boolean;
}

/**
 * earthRadius: 하늘에 그린 지구 반지름(m). 궤도도 같은 비율로 키움.
 * 저궤도는 ISS처럼 고도를 altScale배 과장(실제 비율이면 지구 가장자리에 붙음), 정지궤도는 실제 비율(지구 반지름 약 6.6배)
 */
export function createSatellites(
  earthRadius: number,
  altScale: number,
  pixelRatio: number,
) {
  let all: { leo: Tle[]; geo: Tle[] } = { leo: [], geo: [] };
  let sats: Sat[] = [];
  let low: boolean | null = null;
  const geo = new BufferGeometry();
  const mat = new ShaderMaterial({
    ...shader,
    uniforms: { pixelRatio: { value: pixelRatio } },
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  let pos: BufferAttribute;
  let bright: BufferAttribute;

  const build = () => {
    const pick = limitSatellites(all.leo, all.geo, !!low);
    const sat = (t: Tle, leo: boolean) => {
      const rec = parseTle(`${t.l1}\n${t.l2}`);
      return rec ? [{ rec, leo }] : [];
    };
    sats = [
      ...pick.leo.flatMap((t) => sat(t, true)),
      ...pick.geo.flatMap((t) => sat(t, false)),
    ];
    pos = new BufferAttribute(new Float32Array(sats.length * 3), 3);
    bright = new BufferAttribute(new Float32Array(sats.length), 1);
    geo.setAttribute("position", pos);
    geo.setAttribute("bright", bright);
    geo.setAttribute(
      "size",
      new BufferAttribute(
        Float32Array.from(sats, (s) => (s.leo ? LEO_SIZE : GEO_SIZE)),
        1,
      ),
    );
  };
  const o = new Vector3();

  return {
    points,
    /** /api/satellites의 TLE 묶음 */
    setTles(text: string) {
      const tles = parseTles(text);
      all = { leo: tles.filter(isLeo), geo: tles.filter((t) => !isLeo(t)) };
      low = null;
    },
    /** 지구 중심(earthPos) 둘레로 배치. 지구 그림자 안(실제 위치 기준)이면 숨김, 지구 뒤는 깊이로 가려짐 */
    update(now: Date, earthPos: Vector3, lowSpec: boolean) {
      if (low !== lowSpec) {
        low = lowSpec;
        build();
      }
      sats.forEach((s, i) => {
        const v = issAt(s.rec, now);
        if (!v) return bright.setX(i, 0);
        o.set(v.offset.x, v.offset.y, v.offset.z);
        const r = o.length();
        const shown = s.leo ? 1 + (r - 1) * altScale : r;
        o.multiplyScalar((shown / r) * earthRadius).add(earthPos);
        pos.setXYZ(i, o.x, o.y, o.z);
        bright.setX(i, v.lit ? (s.leo ? LEO_BRIGHT : GEO_BRIGHT) : 0);
      });
      if (pos) pos.needsUpdate = true;
      if (bright) bright.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
