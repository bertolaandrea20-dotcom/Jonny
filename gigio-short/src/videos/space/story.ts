// Timeline of "Gigioland": shots timed to the narration words (voice/words.json, frames at 30 fps), the story state
// and the camera grammar of the cartoon-3d-short skill: hard cuts on big jumps, smootherstep glides, every hold creeps
// in, 7-frame flip kicks on impacts, small rolls.
// World layout (metres, y up):
//   TOWN (origin): the square of Gigioland. Town hall front at z = +20 (balcony, clock tower), Gigio's statue on its
//     plinth in the middle of the square, the bakery on the west row of houses (shop front at x = -21.9).
//   CH (x = +3000): the mayor's office (the empty chair).
//   STU (x = -3000): the interrogation room (line-up wall, table, lamp).
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 1988;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const HALL_Z = 20; // town hall front face
export const BAL_Y = 5.2; // balcony floor
/** Gigio on the balcony */
export const GIG: V3 = [0, BAL_Y, 19.0];
/** the statue: plinth top centre; the bronze Gigio stands on it at STATUE_S times life size */
export const PLINTH: V3 = [0, 0, 5];
export const PLINTH_H = 2.0;
export const STATUE_S = 2.6;
export const STATUE: V3 = [PLINTH[0], PLINTH_H, PLINTH[2]];
/** where the sleeping Gigio sits: on the statue's right shoulder (screen right from the south) */
export const NAP: V3 = [STATUE[0] + 0.62, STATUE[1] + 2.95, STATUE[2] - 0.12];
/** the bakery: door on the shop front facing +x */
export const SHOP_X = -21.9;
export const DOOR: V3 = [SHOP_X, 0, 1.2];
export const CH: V3 = [3000, 0, 0];
export const STU: V3 = [-3000, 0, 0];
export const LINE_Z = 2.7; // suspects stand here, the line-up wall is behind them at z = 3.2
export const SUSP = { ennio: [STU[0] - 2.1, 0, LINE_Z] as V3, jack: [STU[0] - 0.7, 0, LINE_Z] as V3, yuri: [STU[0] + 0.7, 0, LINE_Z] as V3, filippo: [STU[0] + 2.1, 0, LINE_Z] as V3 };

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 55, light: "day" }, // Gigioland, one mayor
  { id: 2, a: 55, b: 104, light: "day" }, // three thousand soldiers
  { id: 3, a: 104, b: 150, light: "golden", sunAz: 20, sunEl: 12 }, // a new law every morning
  { id: 4, a: 150, b: 240, light: "day" }, // Monday: no walking forwards
  { id: 5, a: 240, b: 362, light: "day" }, // Filippo walks backwards into the bakery
  { id: 6, a: 362, b: 415, light: "day" }, // ... out with forty
  { id: 7, a: 415, b: 505, light: "day" }, // Tuesday: no Tuesday
  { id: 8, a: 505, b: 583, light: "day" }, // the calendar arrested
  { id: 9, a: 583, b: 690, light: "day" }, // Wednesday: no Gigio
  { id: 10, a: 690, b: 765, light: "day", sunAz: 60, sunEl: 45 }, // the line-up
  { id: 11, a: 765, b: 900, light: "day", sunAz: 60, sunEl: 45 }, // Ennio asleep
  { id: 12, a: 900, b: 1060, light: "day", sunAz: 60, sunEl: 45 }, // Jack
  { id: 13, a: 1060, b: 1140, light: "day", sunAz: 60, sunEl: 45 }, // Yuri
  { id: 14, a: 1140, b: 1290, light: "day", sunAz: 60, sunEl: 45 }, // Filippo's backpack
  { id: 15, a: 1290, b: 1462, light: "day" }, // Marta and the statue
  { id: 16, a: 1462, b: 1522, light: "day" }, // the statue snores
  { id: 17, a: 1522, b: 1688, light: "day" }, // Gigio up there; the town saluting
  { id: 18, a: 1688, b: 1810, light: "day" }, // he wakes, a new decree
  { id: 19, a: 1810, b: 1885, light: "day" }, // arrested
  { id: 20, a: 1885, b: TOTAL, light: "golden" }, // the bronze mayor
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 3: 8, 4: 8, 7: 10, 9: 10, 10: 8, 15: 10, 20: 10 };
export const FLASH_AT = 150;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story state ----------------
const T = (f: number) => f / FPS;
/** Filippo walking backwards along -x to the bakery door (shot 5), then out again (shot 6) */
/** the arrested calendar (shot 8) and the arrested mayor (shot 19) marched off along +x */
export const calAt = (f: number) => -1.5 + 1.1 * (f - 505) / FPS;
export const arrAt = (f: number) => -1.4 + 1.0 * (f - 1810) / FPS;
export const filAt = (f: number): V3 => {
  if (f < 362) return [DOOR[0] + 9.5 - 9.2 * clamp01((f - 236) / 104), 0, DOOR[2]];
  return [DOOR[0] + 0.3 + 2.6 * easeOut((f - 372) / 26), 0, DOOR[2]];
};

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
/** push-in factor since f0 (subject grows ~rate per frame), with a punch for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** a locked-off camera that zooms in (fov x k) instead of travelling: keeps foreground people in front of the lens */
const zoom = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot => ({ pos, look, ...rest, fov: (rest.fov ?? 40) * k });
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const at = (o: V3, d: V3): V3 => [o[0] + d[0], o[1] + d[1], o[2] + d[2]];

const G = at(GIG, [0, 1.25, 0]); // Gigio's head on the balcony
const ST = at(STATUE, [0, 3.75, 0]); // the statue's face
const S1a = (f: number) => dolly([2.6, 4.6, 10.5], [0.1, 6.1, 19], pushK(f, 0, 0.005), { fov: 42, roll: -0.03 });
const S2a = (f: number) => dolly([6.5, 1.3, -9.5], [-1, 0.9, 0], pushK(f, 55, 0.0022), { fov: 46, roll: 0.03 });
const S3a = (f: number) => dolly([0.9, 6.3, 16.3], G, pushK(f, 104, 0.0022, 0.005, 25), { fov: 38, roll: 0.02 });
const S4a = (f: number) => dolly([1.6, 3.2, 12.6], at(GIG, [0, 1.1, 0]), pushK(f, 150, 0.0018), { fov: 40, roll: -0.03 });
const S4b = (f: number) => dolly([0.7, 6.35, 16.6], at(GIG, [0.3, 1.5, 0]), pushK(f, 212, 0.003, 0.008, 20), { fov: 38, roll: 0.03 });
const S5a = (f: number) => { const x = filAt(f)[0]; return dolly([x + 0.6, 1.5, -5.2], [x - 0.3, 1.3, 1.2], pushK(f, 240, 0.0016), { fov: 44, roll: 0.02 }); };
const S5b = (f: number) => dolly([-16.2, 1.6, -3.4], [-21.4, 1.4, 0.6], pushK(f, 300, 0.0022), { fov: 48, roll: -0.02 });
const S6a = (f: number) => dolly([-15.6, 1.7, -3.2], [-20.0, 1.6, 0.9], pushK(f, 362, 0.002, 0.008, 25), { fov: 48, roll: 0.03 });
const S7a = (f: number) => dolly([-1.4, 3.4, 12.8], at(GIG, [0, 1.1, 0]), pushK(f, 415, 0.0018), { fov: 40, roll: 0.03 });
const S7b = (f: number) => dolly([-0.5, 6.35, 16.6], at(GIG, [-0.3, 1.5, 0]), pushK(f, 470, 0.003, 0.008, 20), { fov: 38, roll: -0.03 });
const S8a = (f: number) => { const x = calAt(f); return dolly([x + 1.6, 1.4, -3.6], [x, 1.0, 1.2], pushK(f, 505, 0.0018), { fov: 46, roll: -0.03 }); };
const S9a = (f: number) => zoom([4.2, 1.5, 7.8], [0, 4.6, 19.2], pushK(f, 583, 0.0018), { fov: 50, roll: 0.02 });
const S9b = (f: number) => dolly([CH[0] + 0.3, 1.7, -4.2], [CH[0], 1.4, 3.6], pushK(f, 630, 0.0035, 0.006, 25), { fov: 42 });
const S10a = (f: number) => dolly([STU[0] - 0.2, 1.6, -6.3], [STU[0], 1.3, LINE_Z], pushK(f, 690, 0.0016), { fov: 62 });
const S11a = (f: number) => dolly([SUSP.ennio[0] + 0.25, 1.75, 0.2], at(SUSP.ennio, [0, 1.75, 0]), pushK(f, 765, 0.0022), { fov: 38, roll: 0.03 });
const S11b = (f: number) => dolly([SUSP.ennio[0] + 1.9, 1.5, -2.4], at(SUSP.ennio, [0.3, 1.35, 0]), pushK(f, 838, 0.0022), { fov: 48, roll: -0.03 });
const S12a = (f: number) => dolly([SUSP.jack[0] + 0.2, 1.55, 0.0], at(SUSP.jack, [0, 1.5, 0]), pushK(f, 900, 0.0025, 0.007, 20), { fov: 40, roll: -0.03 });
const S12b = (f: number) => dolly([STU[0] - 0.4, 1.4, -2.6], [STU[0] - 0.7, 1.25, 1.0], pushK(f, 958, 0.0022), { fov: 48, roll: 0.03 });
const S12c = (f: number) => dolly([SUSP.jack[0] - 0.15, 1.55, 0.4], at(SUSP.jack, [0, 1.42, 0]), pushK(f, 1022, 0.003, 0.007, 20), { fov: 40, roll: 0.04 });
const S13a = (f: number) => dolly([SUSP.yuri[0] - 0.2, 1.6, -0.5], at(SUSP.yuri, [0, 1.35, 0]), pushK(f, 1060, 0.0022), { fov: 44, roll: 0.02 });
const S14a = (f: number) => dolly([SUSP.filippo[0] - 0.6, 1.6, -2.3], at(SUSP.filippo, [0, 1.45, 0]), pushK(f, 1140, 0.0018), { fov: 46, roll: -0.03 });
const S14b = (f: number) => dolly([SUSP.filippo[0] - 0.3, 1.8, -1.8], at(SUSP.filippo, [0, 2.0, 0]), pushK(f, 1236, 0.0025, 0.008, 20), { fov: 50, roll: 0.03 });
const S15a = (f: number) => dolly([-6.5, 1.4, -4.5], [-1.5, 1.6, 2.4], pushK(f, 1290, 0.0018), { fov: 44, roll: 0.02 });
const S15b = (f: number) => dolly([-0.4, 0.7, -3.4], at(STATUE, [0, 2.6, 0]), pushK(f, 1376, 0.0028), { fov: 56, roll: -0.04 });
const S16a = (f: number) => dolly([0.4, 4.6, -1.2], ST, pushK(f, 1462, 0.003, 0.008, 25), { fov: 40, roll: 0.03 });
const S17a = (f: number) => dolly([1.6, 5.4, 1.4], at(NAP, [0, 0.55, 0]), pushK(f, 1522, 0.0025), { fov: 40, roll: -0.03 });
const S17b = (f: number) => zoom([0.8, 1.6, -8.5], [0, 3.4, 5], pushK(f, 1608, 0.0016), { fov: 60, roll: 0.02 });
const S18a = (f: number) => dolly([1.5, 5.5, 1.6], at(NAP, [0, 0.6, 0]), pushK(f, 1688, 0.0022), { fov: 40, roll: 0.03 });
const S18b = (f: number) => dolly([1.0, 5.9, 1.8], at(NAP, [0.1, 1.25, 0]), pushK(f, 1748, 0.003, 0.008, 20), { fov: 42, roll: -0.03 });
const S19a = (f: number) => { const x = arrAt(f); return dolly([x + 1.4, 1.3, -3.4], [x, 1.0, 1.4], pushK(f, 1810, 0.0022), { fov: 46, roll: -0.03 }); };
const S20a = (f: number) => dolly([1.5, 1.4, -10], ST, pushK(f, 1885, 0.0016), { fov: 46, roll: 0.02 });
const S20b = (f: number) => dolly([0.3, 4.9, 0.0], ST, pushK(f, 1940, 0.003, 0.006, 25), { fov: 36, roll: -0.02 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }],
  2: [{ f: 55, s: S2a }],
  3: [{ f: 104, s: S3a }],
  4: [{ f: 150, s: S4a }, { f: 212, cut: true, s: S4b }],
  5: [{ f: 240, s: S5a }, { f: 300, cut: true, s: S5b }],
  6: [{ f: 362, s: S6a }],
  7: [{ f: 415, s: S7a }, { f: 470, cut: true, s: S7b }],
  8: [{ f: 505, s: S8a }],
  9: [{ f: 583, s: S9a }, { f: 630, cut: true, s: S9b }],
  10: [{ f: 690, s: S10a }],
  11: [{ f: 765, s: S11a }, { f: 838, cut: true, s: S11b }],
  12: [{ f: 900, s: S12a }, { f: 958, cut: true, s: S12b }, { f: 1022, cut: true, s: S12c }],
  13: [{ f: 1060, s: S13a }],
  14: [{ f: 1140, s: S14a }, { f: 1236, cut: true, s: S14b }],
  15: [{ f: 1290, s: S15a }, { f: 1376, cut: true, s: S15b }],
  16: [{ f: 1462, s: S16a }],
  17: [{ f: 1522, s: S17a }, { f: 1608, cut: true, s: S17b }],
  18: [{ f: 1688, s: S18a }, { f: 1748, cut: true, s: S18b }],
  19: [{ f: 1810, s: S19a }],
  20: [{ f: 1885, s: S20a }, { f: 1940, cut: true, s: S20b }],
};

/** impact kicks [time s, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[218 / FPS, 0.4], [396 / FPS, 0.5], [475 / FPS, 0.4], [535 / FPS, 0.45], [1239 / FPS, 0.6], [1495 / FPS, 0.3], [1775 / FPS, 0.4], [1843 / FPS, 0.5]];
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
  { f: 0, cInf: 0 }, { f: 55, cInf: 6 }, { f: 104, cInf: 12 }, { f: 150, cInf: 8 }, { f: 212, cInf: 13 },
  { f: 240, cInf: 5 }, { f: 300, cInf: 8 }, { f: 362, cInf: 10 }, { f: 415, cInf: 8 }, { f: 470, cInf: 13 },
  { f: 505, cInf: 8 }, { f: 583, cInf: 4 }, { f: 630, cInf: 9 }, { f: 690, cInf: 5 }, { f: 765, cInf: 13 }, { f: 838, cInf: 9 },
  { f: 900, cInf: 13 }, { f: 958, cInf: 8 }, { f: 1022, cInf: 14 }, { f: 1060, cInf: 12 }, { f: 1140, cInf: 9 }, { f: 1236, cInf: 9 },
  { f: 1290, cInf: 8 }, { f: 1376, cInf: 4 }, { f: 1462, cInf: 10 }, { f: 1522, cInf: 12 }, { f: 1608, cInf: 0 }, { f: 1688, cInf: 12 },
  { f: 1748, cInf: 14 }, { f: 1810, cInf: 8 }, { f: 1885, cInf: 4 }, { f: 1940, cInf: 12 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
