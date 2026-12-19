// Timeline of "The Road Across the Sea": shots timed to the narration words (voice/words.json, frames at 30 fps),
// the bridge-of-ships story state, and the camera grammar of the cartoon-3d-short skill: hard cuts on big jumps,
// smootherstep glides of 18-40 f, every hold creeps in, 7-frame flip kicks on impacts, rolls of ~4 deg.
// World layout (metres, y up, sea level y = 0):
//   the bay: ship road along x from Baiae (x = -262) to Puteoli (x = +262), road surface ROAD_Y; open sea to -z.
//   TERRACE: Baiae hillside above the west end of the road (astrologer, tomb).  LONE: one free ship south of the road.
//   ROME (x = +3000): forum with a temple and the granary.  BATH (x = -3000): an open-air bath courtyard.
export const FPS = 30;
export const TOTAL = 2090;
export const D0 = 0; // build.ts helpers measure from here
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const DECK = 2.2, DIRT = 0.42, PAVE = 0.12;
export const ROAD_Y = DECK + DIRT + PAVE; // 2.74
export const ROAD_HALF = 3.9; // road z half-width
export const SHIP_DX = 4.1, SHIP_X0 = -258, SHIP_N = 127; // hull spacing along x, first hull, hulls per row
export const ROW_Z = 4.6; // hull centres at z = +-ROW_Z (bows point away from the road centre line)
export const TERRACE: V3 = [-300, 8, 46]; // terrace floor centre (y = floor height)
export const LONE: V3 = [30, 0, -230];
export const ROME: V3 = [3000, 0, 0];
export const GRAN: V3 = [3070, 0, -40];
export const BATH: V3 = [-3000, 0, 0];
export const STOP_X = 60; // rest stop on the road
export const TOMB: V3 = [-296.5, TERRACE[1], 50.5];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Road = "none" | "ships" | "build" | "full";
export type ShotDef = { id: number; a: number; b: number; light: Light; road: Road; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 122, light: "day", road: "full" }, // hook: riding the road across the sea
  { id: 2, a: 122, b: 372, light: "golden", road: "none" }, // the astrologer's prophecy (flashback)
  { id: 3, a: 372, b: 470, light: "day", road: "full" }, // Rome: Caligula becomes emperor
  { id: 4, a: 470, b: 656, light: "day", road: "ships" }, // cargo ships slide into two rows
  { id: 5, a: 656, b: 776, light: "day", road: "build" }, // earth shovelled on, paving
  { id: 6, a: 776, b: 886, light: "day", road: "full" }, // rest stop with drinking water
  { id: 7, a: 886, b: 1078, light: "day", road: "full" }, // the ride and the chariot
  { id: 8, a: 1078, b: 1150, light: "day", road: "full" }, // the calm sea
  { id: 9, a: 1150, b: 1262, light: "day", road: "full" }, // smug Caligula, nervous Neptune
  { id: 10, a: 1262, b: 1370, light: "day", road: "full" }, // why a ship floats
  { id: 11, a: 1370, b: 1515, light: "day", road: "full" }, // the bath
  { id: 12, a: 1515, b: 1632, light: "day", road: "full" }, // more dirt, lower ship
  { id: 13, a: 1632, b: 1745, light: "day", road: "full" }, // hundreds of hulls
  { id: 14, a: 1745, b: 1848, light: "day", road: "full" }, // these were the grain ships
  { id: 15, a: 1848, b: 1948, light: "day", road: "full" }, // Rome's empty granary
  { id: 16, a: 1948, b: TOTAL, light: "golden", road: "full" }, // the astrologer's tomb, the road at sunset
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 3: 8, 4: 8, 10: 8, 11: 8, 12: 8, 15: 8, 16: 10 };
export const FLASH_AT = 122;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story state ----------------
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** x of hull k in its row */
export const shipX = (k: number) => SHIP_X0 + k * SHIP_DX;
/** shot 4: arrival (0 = far out, 1 = in place) of hull k of row r; ships near the camera (x ~ 0) arrive first */
export const arrive = (k: number, r: number, t: number) => {
  const x = shipX(k), t0 = 15.75 + 2.4 * hh(k, r + 1) + 1.1 * Math.min(1, Math.abs(x) / 200);
  return easeOut((t - t0) / 2.2);
};
/** road build state per shot: dirt 0..1 (height fraction), paved up to x = pave */
export type RoadState = { ships: boolean; dirt: number; pave: number; slide: boolean };
export const roadState = (id: number, t: number): RoadState => {
  const r = SHOTS[id - 1].road;
  if (r === "none") return { ships: false, dirt: 0, pave: -999, slide: false };
  if (r === "ships") return { ships: true, dirt: 0, pave: -999, slide: true };
  if (r === "build") return { ships: true, dirt: smooth((t - 21.9) / 2.2), pave: -14 + 30 * smooth((t - 23.75) / 1.7), slide: false };
  return { ships: true, dirt: 1, pave: 999, slide: false };
};
/** lone ship sink (m below its rest draft) */
export const loneSink = (id: number, t: number) => (id === 12 ? 0.55 * smooth((t - 51.6) / 1.6) + 0.15 * smooth((t - 50.6) / 0.8) : 0);
/** rider (shot 1 / 7-8) along the road */
export const riderX = (id: number, t: number) => (id === 1 ? -36 + 3.2 * t : id === 7 ? -84 + 3.4 * (t - 29.5) : id === 8 ? -12 + 2.0 * (t - 35.9) : 0);
export const RIDER_Z = -1.3;
/** chariot (shot 7, from "rode back", f 972) heading back toward Baiae (-x) */
export const CHARIOT_T0 = 972 / FPS;
export const chariotX = (t: number) => 26 - 1.7 * (t - CHARIOT_T0);
/** bath water level (above the tub floor) and the bather's sink */
export const BATH_R = 1.35, BATH_RIM = 0.95;
export const bathLevel = (t: number) => 0.72 + 0.26 * smooth((t - 46.2) / 0.6) - 0.06 * smooth((t - 48.4) / 1.2);
export const batherY = (t: number) => -0.12 * smooth((t - 45.95) / 0.55) + 0.16 * smooth((t - 49.75) / 0.35) - 0.05 * smooth((t - 50.2) / 0.5);

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixc = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixc(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor since f0 (subject grows ~rate per frame), with a punch for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

const R = ROAD_Y, [TX, TY, TZ] = TERRACE;
export const ASTRO_AT: V3 = [TX + 1.2, TY, TZ - 1.2];
export const KID_AT: V3 = [TX + 0.4, TY, TZ + 0.1];
export const CAL_ROME: V3 = [ROME[0], 3.0, 21.2]; // top of the temple steps
export const CAL_SMUG: V3 = [4, R, -1.4];
export const NEPTUNE_AT: V3 = [9.5, -0.75, -12.6];
export const STOP_GUARD: V3 = [STOP_X - 1.1, R, -1.9];

const rx1 = (f: number) => riderX(1, T(f)), rx7 = (f: number) => riderX(7, T(f)), cx7 = (f: number) => chariotX(T(f));
const S1a = (f: number) => { const x = rx1(f); return dolly([x + 9.5, R + 1.5, -9.5], [x, R + 1.7, RIDER_Z], pushK(f, 0, 0.0025), { fov: 40, roll: -0.03 }); };
const S1b = (f: number) => { const x = rx1(f); return dolly([x + 34, 21, -52], [x - 12, 1.5, 6], pushK(f, 46, 0.002), { fov: 44 }); };
const S1c = (f: number) => { const x = rx1(f); return dolly([x + 4.6, R + 2.55, -5.0], [x + 0.2, R + 2.45, RIDER_Z], pushK(f, 87, 0.003, 0.006, 30), { fov: 36, roll: 0.035 }); };
const S2a = (f: number) => dolly([TX - 6.8, TY + 1.55, TZ - 6.8], [TX + 1.9, TY + 1.25, TZ - 0.8], pushK(f, 118, 0.002), { fov: 42 });
const S2b = (f: number) => dolly([KID_AT[0] - 2.6, TY + 1.0, KID_AT[2] - 2.7], [KID_AT[0], TY + 0.95, KID_AT[2]], pushK(f, 197, 0.0025, 0.005, 30), { fov: 36, roll: 0.03 });
const S2c = (f: number) => zoom([TX - 2.4, TY + 2.3, TZ + 1.6], [TX + 60, 2, TZ - 30], 46, pushK(f, 296, 0.0018), { roll: -0.02 });
const S3a = (f: number) => dolly([ROME[0] + 5, 5.2, -13], [ROME[0], 4.2, 20], pushK(f, 372, 0.0022), { fov: 44 });
const S3b = (f: number) => dolly([CAL_ROME[0] + 1.6, 4.0, 15.6], [CAL_ROME[0], 4.6, CAL_ROME[2]], pushK(f, 437, 0.002, 0.007, 30), { fov: 36, roll: -0.04 });
const S4a = (f: number) => dolly([-32, 48, -78], [8, 0, 2], pushK(f, 470, 0.0018), { fov: 44 });
const S4b = (f: number) => dolly([13, 3.4, -17], [1, 1.8, -5], pushK(f, 545, 0.0025), { fov: 42, roll: 0.03 });
const S4c = (f: number) => dolly([-120, 26, -10], [30, 0, 0], pushK(f, 597, 0.0015), { fov: 40 });
const S4d = (f: number) => zoom([-262, 13, -8], [150, 0, 0], 30, pushK(f, 611, 0.002));
const S5a = (f: number) => dolly([5.5, 4.9, -10], [0, R + 0.6, 0], pushK(f, 656, 0.0025), { fov: 42 });
const S5b = (f: number) => dolly([7.5, R + 0.9, -2.6], [-1, R + 0.15, 0.4], pushK(f, 716, 0.0025), { fov: 40, roll: -0.035 });
const S5c = (f: number) => dolly([16, 8.5, -11], [0, R, 0], pushK(f, 746, 0.0025), { fov: 42 });
const S6a = (f: number) => dolly([STOP_X + 4.2, R + 1.75, -6.8], [STOP_X - 0.4, R + 1.3, -0.8], pushK(f, 776, 0.0025), { fov: 40 });
const S6b = (f: number) => dolly([STOP_X + 70, 42, -95], [STOP_X, 1.5, 0], pushK(f, 852, 0.0015), { fov: 40 });
const S7a = (f: number) => { const x = rx7(f); return dolly([x + 2.0, R + 1.9, -11.5], [x + 0.6, R + 1.9, RIDER_Z], pushK(f, 886, 0.002), { fov: 40 }); };
const S7b = (f: number) => { const x = rx7(f); return dolly([x + 2.3, R + 2.6, -4.6], [x - 0.1, R + 2.2, RIDER_Z], pushK(f, 924, 0.003, 0.006, 30), { fov: 34, roll: 0.04 }); };
const S7c = (f: number) => { const x = cx7(f); return dolly([x - 10, R + 1.6, -9.5], [x + 2, R + 1.5, 0], pushK(f, 972, 0.0025), { fov: 42 }); };
const S7d = (f: number) => { const x = cx7(f); return dolly([x - 14, R + 6.5, -17], [x + 9, R + 0.8, 0], pushK(f, 1034, 0.002), { fov: 44, roll: -0.03 }); };
const S8a = (f: number) => dolly([-34, 1.3, -58], [24, 2.2, 0], pushK(f, 1078, 0.0016), { fov: 38 });
const S9a = (f: number) => dolly([CAL_SMUG[0] + 2.2, R + 1.75, CAL_SMUG[2] - 4.3], [CAL_SMUG[0], R + 1.75, CAL_SMUG[2]], pushK(f, 1150, 0.0025, 0.005, 30), { fov: 36, roll: 0.04 });
const S9b = (f: number) => dolly([NEPTUNE_AT[0] + 3.5, 1.45, NEPTUNE_AT[2] - 6.8], [NEPTUNE_AT[0], 1.25, NEPTUNE_AT[2]], pushK(f, 1205, 0.003, 0.006, 30), { fov: 38, roll: -0.03 });
const S10a = (f: number) => dolly([LONE[0] + 21, 3.2, LONE[2] - 15], [LONE[0], 2.2, LONE[2]], pushK(f, 1258, 0.002), { fov: 40 });
const S10b = (f: number) => dolly([LONE[0] + 14, 1.2, LONE[2] - 10], [LONE[0] + 1, 0.9, LONE[2]], pushK(f, 1312, 0.002, 0.005, 28), { fov: 40, roll: 0.03 });
const S11a = (f: number) => dolly([BATH[0] + 0.5, 1.75, BATH[2] - 4.6], [BATH[0], 0.95, BATH[2]], pushK(f, 1366, 0.0025), { fov: 40 });
const S11b = (f: number) => dolly([BATH[0] + 1.7, 1.35, BATH[2] - 3.0], [BATH[0] + 0.2, 1.05, BATH[2] - 0.2], pushK(f, 1427, 0.003), { fov: 38, roll: -0.035 });
const S11c = (f: number) => dolly([BATH[0] - 0.3, 1.6, BATH[2] - 3.9], [BATH[0], 1.05, BATH[2]], pushK(f, 1483, 0.002, 0.006, 25), { fov: 38 });
const S12a = (f: number) => dolly([LONE[0] + 17, 4.6, LONE[2] - 12], [LONE[0], 2.6, LONE[2]], pushK(f, 1511, 0.0022), { fov: 40 });
const S12b = (f: number) => dolly([LONE[0] + 13, 1.1, LONE[2] - 9.5], [LONE[0] + 1, 0.9, LONE[2]], pushK(f, 1591, 0.003, 0.006, 28), { fov: 40, roll: 0.035 });
const S13a = (f: number) => dolly([24, 0.9, -13.5], [0, 1.0, -7], pushK(f, 1628, 0.002), { fov: 42 });
const S13b = (f: number) => dolly([-70, 62, -125], [40, 0, 0], pushK(f, 1700, 0.0015), { fov: 42 });
const S14a = (f: number) => dolly([8.5, 3.9, -17.5], [3.8, 2.6, -9], pushK(f, 1741, 0.0025), { fov: 40 });
const S14b = (f: number) => dolly([6.6, 3.4, -13.6], [4.1, 2.9, -9.4], pushK(f, 1780, 0.002, 0.005, 30), { fov: 36, roll: -0.03 });
const S15a = (f: number) => dolly([GRAN[0] + 6.5, 1.85, GRAN[2] - 9.5], [GRAN[0], 1.5, GRAN[2]], pushK(f, 1844, 0.0022), { fov: 42 });
const S15b = (f: number) => dolly([GRAN[0] + 1.3, 0.95, GRAN[2] - 2.9], [GRAN[0] + 0.15, 0.55, GRAN[2] + 0.9], pushK(f, 1917, 0.003, 0.006, 25), { fov: 38, roll: 0.03 });
const S16a = (f: number) => dolly([TOMB[0] - 3.4, TY + 1.5, TOMB[2] - 4.6], [TOMB[0], TY + 1.0, TOMB[2]], pushK(f, 1944, 0.002, 0.004, 40), { fov: 40 });
const S16b = (f: number) => dolly([TX - 12, TY + 16, TZ - 24], [-140, 1, -10], pushK(f, 2025, 0.0012), { fov: 44 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 46, cut: true, s: S1b }, { f: 87, cut: true, s: S1c }],
  2: [{ f: 118, s: S2a }, { f: 197, cut: true, s: S2b }, { f: 296, cut: true, s: S2c }],
  3: [{ f: 368, s: S3a }, { f: 437, cut: true, s: S3b }],
  4: [{ f: 466, s: S4a }, { f: 545, cut: true, s: S4b }, { f: 597, cut: true, s: S4c }, { f: 611, dur: 36, s: S4d }],
  5: [{ f: 656, s: S5a }, { f: 716, cut: true, s: S5b }, { f: 746, dur: 32, s: S5c }],
  6: [{ f: 776, s: S6a }, { f: 852, dur: 34, s: S6b }],
  7: [{ f: 886, s: S7a }, { f: 924, cut: true, s: S7b }, { f: 972, cut: true, s: S7c }, { f: 1034, dur: 30, s: S7d }],
  8: [{ f: 1078, s: S8a }],
  9: [{ f: 1150, s: S9a }, { f: 1205, cut: true, s: S9b }],
  10: [{ f: 1258, s: S10a }, { f: 1312, dur: 28, s: S10b }],
  11: [{ f: 1366, s: S11a }, { f: 1427, cut: true, s: S11b }, { f: 1483, cut: true, s: S11c }],
  12: [{ f: 1511, s: S12a }, { f: 1591, dur: 26, s: S12b }],
  13: [{ f: 1628, s: S13a }, { f: 1700, dur: 40, s: S13b }],
  14: [{ f: 1741, s: S14a }, { f: 1780, cut: true, s: S14b }],
  15: [{ f: 1844, s: S15a }, { f: 1917, cut: true, s: S15b }],
  16: [{ f: 1944, s: S16a }, { f: 2025, dur: 40, s: S16b }],
};

/** impact kicks [time s, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[439 / FPS, 0.8], [1176 / FPS, 0.4], [1400 / FPS, 0.6], [1583 / FPS, 0.5], [1919 / FPS, 0.5]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 12 }, // hook MS of the rider
  { f: 46, cInf: 0 }, // aerial
  { f: 87, cInf: 14 }, // smug CU
  { f: 122, cInf: 9 }, // terrace MS
  { f: 197, cInf: 13 }, // kid CU
  { f: 296, cInf: 0 }, // the empty bay
  { f: 372, cInf: 0 }, // forum wide
  { f: 437, cInf: 12 }, // emperor MS
  { f: 470, cInf: 0 }, // ships
  { f: 656, cInf: 8 }, // workers
  { f: 716, cInf: 13 }, // paving at road level
  { f: 746, dur: 32, cInf: 0 },
  { f: 776, cInf: 10 }, // rest stop
  { f: 852, dur: 34, cInf: 0 },
  { f: 886, cInf: 6 }, // ride side
  { f: 924, cInf: 14 }, // breastplate CU
  { f: 972, cInf: 7 }, // chariot
  { f: 1034, dur: 30, cInf: 0 },
  { f: 1078, cInf: 0 }, // calm sea
  { f: 1150, cInf: 14 }, // smug CU
  { f: 1205, cInf: 12 }, // Neptune
  { f: 1262, cInf: 6 }, // lone ship
  { f: 1370, cInf: 9 }, // bath
  { f: 1427, cInf: 13 },
  { f: 1483, cInf: 9 },
  { f: 1515, cInf: 6 },
  { f: 1632, cInf: 8 }, // under the hulls
  { f: 1700, dur: 40, cInf: 0 },
  { f: 1745, cInf: 8 }, // grain ship
  { f: 1780, cInf: 12 },
  { f: 1848, cInf: 7 }, // granary
  { f: 1917, cInf: 14 },
  { f: 1948, cInf: 10 }, // tomb
  { f: 2025, dur: 40, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
