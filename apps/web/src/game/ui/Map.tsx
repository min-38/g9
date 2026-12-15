"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Maximize2, Navigation, X } from "lucide-react";
import {
  AIRLOCK,
  BIG_CRATER,
  BOUNDARY_RADIUS,
  CORRIDOR_SIZE,
  HUB,
  LIBRARY,
  LOUNGE,
  MAP_PLACES,
  MAP_SIZE_M,
  mapDistance,
  mapEdge,
  mapHeading,
  type MapPlace,
  type MapPlaceId,
} from "@g9/shared";
import { t } from "@/i18n";
import { closePanel, myPose, togglePanel, ui, type UIState } from "./store";
import { ICON } from "./icons";
import css from "./hud.module.css";

// 기지 지도(G9-52). docs/specs/g9-52-base-map.md, 시안 @design/G9-HUD/G9-52-MAP-REVIEW.md
// 지도는 논리 크기 W x H로 그리고 캔버스 크기에 맞춰 늘림. 북쪽(-Z)이 위, 동쪽(+X)이 오른쪽

type Mode = "mini" | "base" | "moon";
type Pose = { x: number; z: number; yaw: number };

const W = 480;
const H = 232;
/** 기지 주변 보기: 클럽(동쪽 70m)과 착륙장(남쪽 36m)이 함께 들어오게 가운데를 동쪽으로 옮김 */
const BASE_VIEW = { x: 26, z: 6, scale: 2.9 };
const MOON_VIEW = { x: 0, z: 0, scale: 0.5 };
const MINI_SCALE = 3.4;

const C = {
  ink: "#081923",
  faint: "#1a3c49",
  mid: "#356575",
  module: "#10303d",
  pale: "#abc5cc",
  teal: "#88dfdf",
  amber: "#f1b37a",
};

/** 지명 위치(점 기준 dx, dy, 정렬) */
const BASE_LABELS: Partial<
  Record<MapPlaceId, [number, number, CanvasTextAlign]>
> = {
  hub: [-7, -15, "right"],
  library: [7, -10, "left"],
  landing: [-7, -10, "right"],
  probe: [8, 12, "left"],
  club: [7, -8, "left"],
};
const MOON_LABELS: Partial<
  Record<MapPlaceId, [number, number, CanvasTextAlign]>
> = {
  hub: [-10, -13, "right"],
  club: [8, -8, "left"],
  crater: [-8, 13, "right"],
  ridge: [7, -8, "left"],
};
const MINI_NAMES = new Set<MapPlaceId>(["hub", "landing", "club"]);

const placeOf = (id: MapPlaceId) => MAP_PLACES.find((p) => p.id === id)!;
const placeName = (p: MapPlace, mode: Mode) =>
  t(p.id === "hub" && mode === "moon" ? "place_base" : `place_${p.id}`);
const meters = (n: number) => t("meters", { n });

function view(mode: Mode, pose: Pose) {
  const v =
    mode === "mini"
      ? { x: pose.x, z: pose.z, scale: MINI_SCALE }
      : mode === "moon"
        ? MOON_VIEW
        : BASE_VIEW;
  return {
    scale: v.scale,
    project: (p: { x: number; z: number }): [number, number] => [
      W / 2 + (p.x - v.x) * v.scale,
      H / 2 + (p.z - v.z) * v.scale,
    ],
  };
}

const edgePad = (mode: Mode) => (mode === "mini" ? 20 : 14);

/** 기지 주변 보기에서 내가 범위 밖인지 */
export function offBaseView(pose: Pose) {
  const [x, y] = view("base", pose).project(pose);
  return mapEdge(x, y, W, H, edgePad("base")).outside;
}

function drawMap(
  canvas: HTMLCanvasElement,
  mode: Mode,
  pose: Pose,
  target: MapPlaceId | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { scale, project } = view(mode, pose);
  const mini = mode === "mini";
  const font = getComputedStyle(canvas).fontFamily;
  const r = canvas.width / W;
  ctx.setTransform(r, 0, 0, r, 0, 0);
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, H);

  const line = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
  ) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  const circle = (
    x: number,
    y: number,
    rad: number,
    color: string,
    fill = false,
  ) => {
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  };
  const arrow = (
    x: number,
    y: number,
    angle: number,
    color: string,
    size: number,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.fillStyle = color;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const label = (
    text: string,
    x: number,
    y: number,
    color: string,
    align: CanvasTextAlign = "left",
  ) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.ink;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // 격자와 월드 경계
  const [baseX, baseY] = project(HUB);
  const [meX, meY] = project(pose);
  const grid = mode === "moon" ? 50 : 10;
  const half = MAP_SIZE_M / 2;
  for (let c = -half; c <= half; c += grid) {
    const [x, y] = project({ x: c, z: c });
    line(x, 0, x, H, C.faint);
    line(0, y, W, y, C.faint);
  }
  circle(baseX, baseY, BOUNDARY_RADIUS * scale, C.mid);

  if (mode === "moon") {
    const [cx, cy] = project(BIG_CRATER);
    circle(cx, cy, BIG_CRATER.radius * scale, C.mid);
  } else {
    [10, 20, 30].forEach((m) => circle(meX, meY, m * scale, C.faint));
    // 통로, 돔, 에어록
    ctx.lineWidth = CORRIDOR_SIZE * scale;
    [LOUNGE, LIBRARY, AIRLOCK].forEach((p) => {
      const [x, y] = project(p);
      line(baseX, baseY, x, y, C.mid);
    });
    ctx.lineWidth = 1;
    for (const d of [LOUNGE, HUB, LIBRARY]) {
      const [x, y] = project(d);
      circle(x, y, d.radius * scale, C.module, true);
      circle(x, y, d.radius * scale, C.mid);
    }
    const [ax, ay] = project(AIRLOCK);
    const aw = AIRLOCK.width * scale;
    const ad = AIRLOCK.depth * scale;
    ctx.fillStyle = C.module;
    ctx.strokeStyle = C.mid;
    ctx.fillRect(ax - aw / 2, ay - ad / 2, aw, ad);
    ctx.strokeRect(ax - aw / 2, ay - ad / 2, aw, ad);
  }

  // 목적지 점선: 내 실제 위치에서 목적지 실제 좌표까지
  if (target) {
    const [tx, ty] = project(placeOf(target));
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = mini ? 2 : 1.5;
    line(meX, meY, tx, ty, C.amber);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }

  ctx.font = `${mini ? "650 18px" : "600 13px"} ${font}`;
  for (const p of MAP_PLACES) {
    const selected = target === p.id;
    if (!selected && !(mode === "moon" ? p.moon : p.base)) continue;
    const [x, y] = project(p);
    const e = mapEdge(x, y, W, H, edgePad(mode));
    if (e.outside) {
      if (selected) arrow(e.x, e.y, e.angle, C.amber, mini ? 1.65 : 1.1);
      continue;
    }
    if (selected) circle(x, y, mini ? 11 : 8.5, C.amber);
    circle(x, y, selected ? 4.5 : 3.5, selected ? C.amber : C.teal, true);
    const at = (mode === "moon" ? MOON_LABELS : BASE_LABELS)[p.id] ?? [
      8,
      -8,
      "left",
    ];
    if (mini && !MINI_NAMES.has(p.id) && !selected) continue;
    const [dx, dy, align] = at;
    const ly = Math.min(H - 16, Math.max(16, y + dy));
    const a = x + dx < 90 ? "left" : x + dx > W - 95 ? "right" : align;
    label(placeName(p, mode), x + dx, ly, selected ? C.amber : C.pale, a);
  }

  // 내 위치: 화살표가 바라보는 방향. 범위 밖이면 가장자리에서 내 쪽을 가리킴
  const own = mapEdge(meX, meY, W, H, edgePad(mode));
  arrow(
    own.x,
    own.y,
    own.outside ? own.angle : mapHeading(pose.yaw),
    C.teal,
    mini ? 1.75 : 1.25,
  );

  // 북쪽 표시와 축척
  ctx.font = `${mini ? "650 18px" : "600 12px"} ${font}`;
  label(t("mapNorth"), 21, 20, C.teal);
  line(26, 44, 26, 31, C.teal);
  line(26, 31, 22, 36, C.teal);
  line(26, 31, 30, 36, C.teal);
  const bar = mode === "moon" ? 100 : 10;
  const x1 = 19 + bar * scale;
  line(19, 200, x1, 200, C.pale);
  line(19, 197, 19, 203, C.pale);
  line(x1, 197, x1, 203, C.pale);
  label(meters(bar), 19, 213, C.pale);
}

/** 매 화면마다 myPose를 읽어 위치·방향이 바뀌었을 때만 다시 그림 */
function MapCanvas({
  mode,
  target,
  label,
}: {
  mode: Mode;
  target: MapPlaceId | null;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = "";
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const c = ref.current;
      if (!c) return;
      // 화면에 보이는 크기(HUD 배율 포함) 기준이라 키워도 흐려지지 않음
      const w = Math.round(c.getBoundingClientRect().width * devicePixelRatio);
      const key = `${w} ${myPose.x.toFixed(2)} ${myPose.z.toFixed(2)} ${myPose.yaw.toFixed(3)}`;
      if (!w || key === last) return;
      last = key;
      if (c.width !== w) {
        c.width = w;
        c.height = Math.round((w * H) / W);
      }
      drawMap(c, mode, myPose, target);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [mode, target]);
  return label ? (
    <canvas ref={ref} className={css.mapCanvas} role="img" aria-label={label} />
  ) : (
    <canvas ref={ref} className={css.mapCanvas} aria-hidden />
  );
}

/** 거리·범위 밖 안내용 위치. 0.2초마다, 0.2m 넘게 움직였을 때만 다시 그림 */
function usePose(): Pose {
  const [pose, setPose] = useState<Pose>(() => ({ ...myPose }));
  useEffect(() => {
    const id = setInterval(
      () =>
        setPose((p) =>
          Math.abs(p.x - myPose.x) < 0.2 && Math.abs(p.z - myPose.z) < 0.2
            ? p
            : { ...myPose },
        ),
      200,
    );
    return () => clearInterval(id);
  }, []);
  return pose;
}

function pickPlace(id: MapPlaceId) {
  const next = ui.get().mapTarget === id ? null : id;
  // 기지 주변에 없는 장소는 달 지도로
  ui.set(
    next && !placeOf(next).base
      ? { mapTarget: next, mapView: "moon" }
      : { mapTarget: next },
  );
}

/** 우상단 채널 정보 아래 미니맵. 누르면 상세 지도 */
export function MiniMap({ s }: { s: UIState }) {
  const pose = usePose();
  const target = s.mapTarget ? placeOf(s.mapTarget) : null;
  return (
    <button
      className={`${css.box} ${css.mini}`}
      aria-pressed={s.panel?.kind === "map"}
      onClick={(e) => togglePanel({ kind: "map" }, e.currentTarget)}
    >
      <span className={css.row} style={{ fontWeight: 700 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <MapIcon size={ICON - 1} aria-hidden />
          {t("baseMap")}
        </span>
        <Maximize2 size={ICON - 2} aria-hidden />
      </span>
      <MapCanvas mode="mini" target={s.mapTarget} />
      <span className={`${css.row} ${css.sub}`}>
        <span className={css.num}>
          {target &&
            `${placeName(target, "base")} ${meters(mapDistance(pose, target))}`}
        </span>
        <span>{t("mapNorthUp")}</span>
      </span>
    </button>
  );
}

/** 상세 지도: 범위 전환, 장소 목록(키보드로 읽고 고름), 거리와 선택 해제 */
export function MapPanel({ s }: { s: UIState }) {
  const pose = usePose();
  const list = useRef<HTMLDivElement>(null);
  const target = s.mapTarget ? placeOf(s.mapTarget) : null;
  const off = s.mapView === "base" && offBaseView(pose);
  const clear = () => {
    const id = s.mapTarget;
    ui.set({ mapTarget: null });
    list.current?.querySelector<HTMLElement>(`[data-place="${id}"]`)?.focus();
  };
  return (
    <section
      className={`${css.panel} ${css.center} ${css.mapPanel}`}
      role="dialog"
      aria-label={t("baseMap")}
    >
      <div className={css.panelHead}>
        <h2>{t("baseMap")}</h2>
        <button
          className={css.icon}
          aria-label={t("close")}
          onClick={closePanel}
        >
          <X size={ICON + 2} />
        </button>
      </div>
      <div className={css.panelBody}>
        <div className={css.mapTabs}>
          {(["base", "moon"] as const).map((v) => (
            <button
              key={v}
              className={css.choice}
              aria-pressed={s.mapView === v}
              onClick={() => ui.set({ mapView: v })}
            >
              {t(v === "base" ? "mapBase" : "mapMoon")}
            </button>
          ))}
          <span className={css.mapYou}>
            <Navigation size={ICON - 2} aria-hidden />
            {t("mapYou")}
          </span>
        </div>
        <MapCanvas mode={s.mapView} target={s.mapTarget} label={t("mapAlt")} />
        {off && (
          <p className={css.mapNote} role="status">
            {t("mapOffscreen")}
          </p>
        )}
        <div
          ref={list}
          className={css.places}
          role="group"
          aria-label={t("mapPlaces")}
        >
          {MAP_PLACES.map((p) => (
            <button
              key={p.id}
              data-place={p.id}
              className={css.choice}
              aria-pressed={s.mapTarget === p.id}
              onClick={() => pickPlace(p.id)}
            >
              {placeName(p, "base")}
              <small className={css.num}>{meters(mapDistance(pose, p))}</small>
            </button>
          ))}
        </div>
      </div>
      <div className={css.mapFoot}>
        <span role="status" className={css.num}>
          {target
            ? t("mapLine", {
                place: placeName(target, "base"),
                d: meters(mapDistance(pose, target)),
              })
            : t("mapPick")}
        </span>
        {target && (
          <button className={css.pbtn} onClick={clear}>
            {t("mapClear")}
          </button>
        )}
      </div>
    </section>
  );
}
