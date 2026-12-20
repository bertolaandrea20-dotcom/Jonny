// Timeline of "Mayor Biscuit": shots timed to the narration words (voice/words.json, frames at 30 fps), the story
// state (ballot pile, paper tower, clock, wheel, limousine) and the camera grammar of the cartoon-3d-short skill:
// hard cuts on big jumps, smootherstep glides, every hold creeps in, 7-frame flip kicks on impacts, small rolls.
// World layout (metres, y up):
//   TOWN (origin): an alpine square. Town hall front at z = +20 (balcony, clock tower), houses round the square, a
//     street running to -z, the river gorge with the unfinished bridge at z = -80, mountains all round.
//   CH (x = +3000): the council chamber (long table, the mayor's huge chair, wall clock, a phone desk).
//   STU (x = -3000): the TV debate studio (two podiums).
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 1685;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const HALL_Z = 20; // town hall front face
export const BAL_Y = 5.2; // balcony floor
/** Biscuit on the balcony lectern */
export const BIS: V3 = [0, BAL_Y + 0.74, 19.0];
export const POLL: V3 = [-10, 0, 8]; // voting counter (kid behind it, +z side)
export const TALLY: V3 = [9, 0, 8]; // counting table with the ballot box
export const COUPLE: V3 = [-3, 0, -4];
export const SOAP: V3 = [6, 0, 6]; // the rival's soapbox
export const BIN: V3 = [-14, 0, -10];
export const ROAD: V3 = [30, 0, -30];
export const GORGE_Z = -80, GORGE_W = 10;
export const CH: V3 = [3000, 0, 0];
export const BIS_CH: V3 = [CH[0], 1.0, 3.55]; // Biscuit on the cushion of the mayor's chair
export const DESK: V3 = [CH[0] + 4.5, 0, 4.5]; // the phone desk
export const BIS_DESK: V3 = [DESK[0] + 0.42, 0.8, DESK[2]];
export const STU: V3 = [-3000, 0, 0];
export const POD_B: V3 = [STU[0] + 1.5, 0, 1]; // Biscuit's podium
export const POD_R: V3 = [STU[0] - 1.5, 0, 1]; // the rival's podium
export const POD_H = 1.1;
export const BIS_STU: V3 = [POD_B[0], POD_H + 0.02, POD_B[2]];
export const WHEEL: V3 = [POD_B[0], POD_H + 0.33, POD_B[2]];

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 75, light: "day" }, // the square cheers
  { id: 2, a: 75, b: 160, light: "day" }, // ... a hamster; by accident
  { id: 3, a: 160, b: 268, light: "day" }, // the boy and his ballot
  { id: 4, a: 268, b: 337, light: "day" }, // four hundred others
  { id: 5, a: 337, b: 412, light: "day", sunAz: 60, sunEl: 40 }, // took office
  { id: 6, a: 412, b: 577, light: "day", sunAz: 60, sunEl: 40 }, // asleep in every meeting
  { id: 7, a: 577, b: 640, light: "day", sunAz: 60, sunEl: 40 }, // nobody approving anything
  { id: 8, a: 640, b: 674, light: "day" }, // nothing got built
  { id: 9, a: 674, b: 715, light: "day" }, // nothing got broken
  { id: 10, a: 715, b: 750, light: "day" }, // nothing got wasted
  { id: 11, a: 750, b: 807, light: "day" }, // taxes fell by half
  { id: 12, a: 807, b: 853, light: "day" }, // the opposition
  { id: 13, a: 853, b: 1057, light: "day", sunAz: 50, sunEl: 45 }, // the debate
  { id: 14, a: 1057, b: 1142, light: "day" }, // re-elected
  { id: 15, a: 1142, b: 1258, light: "day" }, // critics
  { id: 16, a: 1258, b: 1298, light: "day" }, // he's a hamster
  { id: 17, a: 1298, b: 1425, light: "golden" }, // no debt, no traffic, one round mayor
  { id: 18, a: 1425, b: 1530, light: "golden" }, // sunflower seeds
  { id: 19, a: 1530, b: 1600, light: "night", sunAz: 70, sunEl: 30 }, // the capital called
  { id: 20, a: 1600, b: 1642, light: "night" }, // the limousine
  { id: 21, a: 1642, b: TOTAL, light: "night", sunAz: 70, sunEl: 30 }, // does he have a brother
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 5: 8, 8: 6, 11: 6, 13: 8, 14: 8, 17: 10, 19: 10, 20: 6, 21: 6 };
export const FLASH_AT = 160;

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
/** ballot pile on the counting table (0 .. 1), bursting out at f 271 */
export const pileAt = (f: number) => easeOut((f - 271) / 50);
/** paper tower of unapproved files in front of the chair, 0 .. 1 over shot 7 */
export const towerAt = (f: number) => smooth((f - 582) / 52);
/** chamber clock hands (radians): normal, then spinning through months in shot 6c */
export const clockAt = (f: number) => (f < 537 ? 0.4 + 0.0004 * f : 0.4 + 0.2 + 0.0025 * (f - 537) ** 2);
/** hamster wheel turn (radians) */
export const wheelAt = (f: number) => Math.max(0, f - 984) * 0.5;
/** the limousine sliding in along +x, stopping at f 1624 */
export const limoAt = (f: number): V3 => [-3 - 34 * (1 - easeOut((f - 1598) / 26)), 0, 7.5];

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

const BH = at(BIS, [0, 0.3, 0]); // Biscuit's head on the balcony
const S1a = (f: number) => zoom([2.5, 3.0, 18.4], [0, 1.7, 4], pushK(f, 0, 0.0018), { fov: 48, roll: -0.03 });
const S2a = (f: number) => dolly([1.0, 6.3, 16.4], at(BIS, [0, 0.22, 0]), pushK(f, 72, 0.0022, 0.006, 25), { fov: 40, roll: 0.03 });
const S2b = (f: number) => dolly([0.35, 6.45, 17.9], BH, pushK(f, 122, 0.003, 0.007, 25), { fov: 34, roll: -0.04 });
const S3a = (f: number) => dolly([-9.2, 1.32, 5.5], [-10, 1.15, 8.4], pushK(f, 158, 0.0018), { fov: 42 });
const S3b = (f: number) => dolly([-9.93, 1.62, 7.75], [-10, 1.06, 8.08], pushK(f, 214, 0.003, 0.006, 25), { fov: 38, roll: 0.05 });
const S3c = (f: number) => dolly([-9.4, 1.3, 7.0], [-10, 1.38, 8.7], pushK(f, 236, 0.003, 0.006, 25), { fov: 38, roll: -0.04 });
const S4a = (f: number) => dolly([8.2, 1.45, 4.9], [9, 1.15, 8.1], pushK(f, 266, 0.0022, 0.005, 25), { fov: 44 });
const S4b = (f: number) => dolly([6.5, 4.2, 1.0], [9, 0.9, 8.4], pushK(f, 288, 0.0018), { fov: 46, roll: 0.03 });
const S5a = (f: number) => dolly([CH[0] + 0.5, 1.75, -6.4], [CH[0], 1.4, 3.4], pushK(f, 333, 0.0016), { fov: 42 });
const S6a = (f: number) => dolly([CH[0] - 2.3, 1.55, -1.2], [CH[0] - 0.2, 1.15, 3.4], pushK(f, 408, 0.0015), { fov: 44, roll: 0.02 });
const S6b = (f: number) => dolly([CH[0] + 2.1, 1.5, -0.6], [CH[0] + 0.1, 1.2, 3.2], pushK(f, 489, 0.0022), { fov: 44, roll: -0.03 });
const S6c = (f: number) => dolly([CH[0] + 0.3, 2.0, -5.4], [CH[0], 1.9, 4.0], pushK(f, 537, 0.002), { fov: 46 });
const S7a = (f: number) => dolly([CH[0] + 1.6, 1.4, -1.6], [CH[0], 1.5, 3.0], pushK(f, 573, 0.0016), { fov: 46, roll: 0.02 });
const S8a = (f: number) => dolly([4.2, 2.2, -62.5], [-0.5, -1.5, -80], pushK(f, 636, 0.0022), { fov: 50 });
const S9a = (f: number) => dolly([ROAD[0] - 2.6, 1.15, ROAD[2] - 3.4], [ROAD[0], 0.75, ROAD[2]], pushK(f, 670, 0.0025), { fov: 42, roll: -0.03 });
const S10a = (f: number) => dolly([BIN[0] + 1.3, 1.4, BIN[2] - 1.7], [BIN[0], 0.85, BIN[2]], pushK(f, 711, 0.003, 0.006, 25), { fov: 40, roll: 0.03 });
const S11a = (f: number) => dolly([COUPLE[0] + 0.6, 1.55, COUPLE[2] - 3.6], [COUPLE[0], 1.7, COUPLE[2]], pushK(f, 746, 0.0022, 0.005, 25), { fov: 42 });
const S12a = (f: number) => dolly([SOAP[0] - 1.1, 1.35, SOAP[2] - 3.4], [SOAP[0], 2.1, SOAP[2]], pushK(f, 803, 0.0022), { fov: 42, roll: 0.03 });
const S13a = (f: number) => dolly([STU[0] + 0.2, 1.9, -8.6], [STU[0], 1.3, 1], pushK(f, 849, 0.0016), { fov: 48 });
const S13b = (f: number) => dolly([POD_B[0] - 0.25, 1.38, POD_B[2] - 1.25], at(BIS_STU, [0, 0.16, 0]), pushK(f, 880, 0.0025, 0.007, 25), { fov: 38, roll: -0.03 });
const S13c = (f: number) => dolly([POD_B[0] + 0.25, 1.36, POD_B[2] - 1.1], at(BIS_STU, [0.02, 0.16, 0]), pushK(f, 925, 0.0025, 0.005, 25), { fov: 38, roll: 0.03 });
const S13d = (f: number) => dolly([STU[0] - 0.2, 1.7, -8.0], [STU[0], 1.3, 1], pushK(f, 982, 0.0018), { fov: 48, roll: 0.02 });
const S13e = (f: number) => dolly([POD_R[0] + 0.3, 1.62, POD_R[2] - 1.7], [POD_R[0], 1.62, POD_R[2] + 0.2], pushK(f, 1012, 0.003, 0.006, 25), { fov: 38, roll: -0.04 });
const S13f = (f: number) => dolly([WHEEL[0] - 0.2, WHEEL[1] + 0.05, WHEEL[2] - 1.35], WHEEL, pushK(f, 1033, 0.003), { fov: 38, roll: 0.03 });
const S14a = (f: number) => dolly([7, 2.2, 3], [0, 6, 19.5], pushK(f, 1053, 0.0016), { fov: 50 });
const S14b = (f: number) => dolly([0.5, 7.6, 11.4], [0, 8.2, 19.8], pushK(f, 1094, 0.0025, 0.005, 25), { fov: 40, roll: 0.03 });
const S15a = (f: number) => zoom([0.4, 6.4, 18.4], [0, 1.3, 12.3], pushK(f, 1140, 0.0016), { fov: 30, roll: -0.03 });
const S15b = (f: number) => dolly([0.55, 6.32, 17.5], BH, pushK(f, 1193, 0.0022), { fov: 36 });
const S16a = (f: number) => dolly([0.12, 6.42, 18.4], BH, pushK(f, 1256, 0.002, 0.008, 20), { fov: 32, roll: 0.02 });
const S17a = (f: number) => dolly([1.5, 1.6, -18], [0, 2.5, -60], pushK(f, 1294, 0.0016), { fov: 46 });
const S17b = (f: number) => dolly([0.9, 6.4, 16.9], BH, pushK(f, 1378, 0.0025, 0.006, 25), { fov: 38, roll: 0.03 });
const S18a = (f: number) => dolly([1.0, 6.3, 16.4], at(BIS, [0, 0.25, 0]), pushK(f, 1421, 0.0018), { fov: 40, roll: -0.02 });
const S18b = (f: number) => zoom([2.5, 3.0, 18.4], [0, 1.9, 4], pushK(f, 1485, 0.0018), { fov: 48, roll: -0.03 });
const S19a = (f: number) => dolly([DESK[0] + 0.2, 1.25, DESK[2] - 1.7], [DESK[0] + 0.2, 0.95, DESK[2]], pushK(f, 1526, 0.0025, 0.005, 25), { fov: 40 });
const S20a = (f: number) => zoom([6, 1.2, -1.5], [-2.5, 1.0, 7.5], pushK(f, 1596, 0.0016), { fov: 44, roll: 0.03 });
const S21a = (f: number) => dolly([DESK[0] + 0.3, 1.25, DESK[2] - 1.6], [DESK[0] + 0.3, 1.3, DESK[2] + 0.6], pushK(f, 1638, 0.002), { fov: 44 });
const S21b = (f: number) => dolly([BIS_DESK[0] - 0.05, 0.98, BIS_DESK[2] - 0.72], at(BIS_DESK, [0, 0.13, 0]), pushK(f, 1662, 0.003, 0.006, 20), { fov: 36, roll: -0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }],
  2: [{ f: 75, s: S2a }, { f: 122, cut: true, s: S2b }],
  3: [{ f: 158, s: S3a }, { f: 214, cut: true, s: S3b }, { f: 236, cut: true, s: S3c }],
  4: [{ f: 266, s: S4a }, { f: 288, cut: true, s: S4b }],
  5: [{ f: 333, s: S5a }],
  6: [{ f: 408, s: S6a }, { f: 489, cut: true, s: S6b }, { f: 537, cut: true, s: S6c }],
  7: [{ f: 573, s: S7a }],
  8: [{ f: 636, s: S8a }],
  9: [{ f: 670, s: S9a }],
  10: [{ f: 711, s: S10a }],
  11: [{ f: 746, s: S11a }],
  12: [{ f: 803, s: S12a }],
  13: [{ f: 849, s: S13a }, { f: 880, cut: true, s: S13b }, { f: 925, cut: true, s: S13c }, { f: 982, cut: true, s: S13d }, { f: 1012, cut: true, s: S13e }, { f: 1033, cut: true, s: S13f }],
  14: [{ f: 1053, s: S14a }, { f: 1094, cut: true, s: S14b }],
  15: [{ f: 1140, s: S15a }, { f: 1193, cut: true, s: S15b }],
  16: [{ f: 1256, s: S16a }],
  17: [{ f: 1294, s: S17a }, { f: 1378, cut: true, s: S17b }],
  18: [{ f: 1421, s: S18a }, { f: 1485, cut: true, s: S18b }],
  19: [{ f: 1526, s: S19a }],
  20: [{ f: 1596, s: S20a }],
  21: [{ f: 1638, s: S21a }, { f: 1662, cut: true, s: S21b }],
};

/** impact kicks [time s, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[271 / FPS, 0.45], [783 / FPS, 0.35], [893 / FPS, 0.6], [1275 / FPS, 0.35], [1400 / FPS, 0.3], [1624 / FPS, 0.25]];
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
  { f: 0, cInf: 6 }, // crowd
  { f: 75, cInf: 11 }, // Biscuit MS
  { f: 122, cInf: 14 }, // Biscuit CU
  { f: 160, cInf: 10 }, // the boy
  { f: 214, cInf: 13 }, // ballot CU
  { f: 236, cInf: 12 },
  { f: 268, cInf: 9 }, // ballot box
  { f: 288, cInf: 0 },
  { f: 337, cInf: 7 }, // chamber
  { f: 412, cInf: 9 },
  { f: 537, cInf: 5 },
  { f: 577, cInf: 9 },
  { f: 640, cInf: 0 }, // bridge
  { f: 674, cInf: 11 }, // road worker
  { f: 715, cInf: 13 }, // the bin
  { f: 750, cInf: 10 }, // coin
  { f: 807, cInf: 9 }, // rival
  { f: 853, cInf: 0 }, // studio wide
  { f: 880, cInf: 12 },
  { f: 982, cInf: 5 },
  { f: 1012, cInf: 12 },
  { f: 1033, cInf: 13 },
  { f: 1057, cInf: 0 }, // re-elected wide
  { f: 1094, cInf: 9 },
  { f: 1142, cInf: 6 },
  { f: 1193, cInf: 13 },
  { f: 1258, cInf: 15 },
  { f: 1298, cInf: 0 }, // empty street
  { f: 1378, cInf: 12 },
  { f: 1485, cInf: 5 },
  { f: 1530, cInf: 12 }, // phone
  { f: 1600, cInf: 6 },
  { f: 1642, cInf: 10 },
  { f: 1662, cInf: 14 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
