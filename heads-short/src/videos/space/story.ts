// Timeline of "The War of the Heads": shots timed to the narration words (voice/words.json, frames at 30 fps), the
// story state and the camera grammar of the cartoon-3d-short skill: hard cuts on big jumps, smootherstep glides,
// every hold creeps in, 7-frame flip kicks on impacts, small rolls.
// World layout (metres, y up):
//   TOWN (origin): the square. Town hall front at z = +20 (balcony), the street runs south from z = -22.
//     The three armies face the camera from the south: Communists at +x (screen-left), Megaminds centre, Divas at -x.
//   CH (x = +3000): the committee room (long table, chairs, the calendar on the back wall).
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 2048;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const HALL_Z = 20; // town hall front face
export const BAL_Y = 5.2; // balcony floor
/** Luca on the balcony */
export const GIG: V3 = [0, BAL_Y, 19.0];
/** kept for sets.ts (the plinth is not built in this short) */
export const PLINTH: V3 = [0, 0, 5];
export const PLINTH_H = 2.0;
export const SHOP_X = -21.9;
export const DOOR: V3 = [SHOP_X, 0, 1.2];
export const CH: V3 = [3000, 0, 0];
export const STU: V3 = [-3000, 0, 0];
export const LINE_Z = 2.7;
/** the three leaders in front of their armies */
export const LUCA0: V3 = [6, 0, 1];
export const JACK0: V3 = [0, 0, 0.6];
export const SONIA0: V3 = [-6, 0, 1];
/** the giant head's card scale (400-unit prop card x 0.00216 m x HS = 6.9 m) and its centre height above its ground point */
export const HS = 8;
export const HEAD_C = (385 - 200) * 0.00216 * HS;
export const HEAD_R = 182 * 0.00216 * HS;
/** the committee room calendar on the back wall */
export const CAL: V3 = [CH[0] - 1.75, 1.45, CH[2] + 6.85];

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 122, light: "day" }, // three armies, zero brain cells
  { id: 2, a: 122, b: 268, light: "day" }, // Luca and the smelly Communists
  { id: 3, a: 268, b: 404, light: "day" }, // Jack Desi and the Megaminds
  { id: 4, a: 404, b: 510, light: "day" }, // Sonia ... on ponies
  { id: 5, a: 510, b: 575, light: "day" }, // war declared
  { id: 6, a: 575, b: 762, light: "day" }, // two foreheads merge; four hundred
  { id: 7, a: 762, b: 898, light: "day" }, // the giant head rolls: I'm hungry
  { id: 8, a: 898, b: 1052, light: "day" }, // Luca nationalizes gravity; the committee
  { id: 9, a: 1052, b: 1168, light: "day", sunAz: 60, sunEl: 45 }, // Thursdays ... it was Monday
  { id: 10, a: 1168, b: 1294, light: "day" }, // everything froze
  { id: 11, a: 1294, b: 1417, light: "day" }, // the smell can't fall either
  { id: 12, a: 1417, b: 1616, light: "night" }, // ponies up onto the head: the nightclub
  { id: 13, a: 1616, b: 1738, light: "day", sunAz: 60, sunEl: 45 }, // Thursday: unanimous
  { id: 14, a: 1738, b: 1812, light: "day" }, // the head falls on Luca
  { id: 15, a: 1812, b: 1912, light: "day" }, // flat, but fine
  { id: 16, a: 1912, b: TOTAL, light: "day" }, // he smelled of perfume
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 5: 8, 8: 8, 10: 8, 12: 10, 13: 10, 14: 8, 16: 12 };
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
const T = (f: number) => f / FPS;
/** the rolling giant head (shot 7): along -x across the square at z = 7, stops by 852 */
export const rollX = (f: number) => 26 - 30 * easeOut((f - 762) / 92);
/** the falling head (shot 14): hangs at 16 m, drops from 1754, lands at 1781 */
export const fallY = (f: number) => f < 1754 ? 16 : Math.max(0, 16 * (1 - ((f - 1754) / 27) ** 2));
/** the club: the head floats with its ground point at CLUB_Y; ponies climb the air up to its crown */
export const CLUB: V3 = [0, 2.4, 9];
export const CROWN_Y = CLUB[1] + (385 - 30) * 0.00216 * HS;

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

const C = CH[0];
const S1a = (f: number) => dolly([0.5, 4.6, -12], [0, 1.4, 5], pushK(f, 0, 0.0018), { fov: 50, roll: -0.02 });
const S1b = (f: number) => dolly([0.2, 1.45, -6.6], [0, 1.25, 1.0], pushK(f, 72, 0.0022, 0.007, 20), { fov: 56, roll: 0.03 });
const S2a = (f: number) => dolly([LUCA0[0] + 0.35, 1.45, -1.6], at(LUCA0, [0, 1.45, 0]), pushK(f, 122, 0.0022), { fov: 42, roll: -0.03 });
const S2b = (f: number) => dolly([7.4, 1.7, -3.4], [7.2, 1.35, 5], pushK(f, 210, 0.0025, 0.007, 25), { fov: 50, roll: 0.03 });
const S3a = (f: number) => dolly([JACK0[0] + 0.3, 1.35, -2.4], at(JACK0, [0, 1.35, 0]), pushK(f, 268, 0.0022), { fov: 44, roll: 0.03 });
const S3b = (f: number) => dolly([0.4, 1.4, -3.6], [0, 1.1, 5], pushK(f, 332, 0.0025, 0.006, 25), { fov: 52, roll: -0.03 });
const S4a = (f: number) => dolly([SONIA0[0] - 0.2, 1.45, -0.9], at(SONIA0, [0, 1.42, 0]), pushK(f, 404, 0.0025), { fov: 40, roll: -0.03 });
const S4b = (f: number) => dolly([-6.5, 2.2, -7.5], [-6.5, 1.1, 4], pushK(f, 474, 0.002, 0.008, 20), { fov: 54, roll: 0.03 });
const S5a = (f: number) => dolly([0, 3.6, -13], [0, 1.3, 4], pushK(f, 510, 0.0022, 0.006, 25), { fov: 52, roll: 0.02 });
const S6a = (f: number) => dolly([0.1, 1.2, -2.6], [0, 1.05, 2], pushK(f, 575, 0.0018), { fov: 48, roll: 0.02 });
const S6b = (f: number) => dolly([0.5, 2.4, -12], [0, 3.6, 6], pushK(f, 712, 0.002, 0.006, 25), { fov: 54, roll: -0.03 });
const S7a = (f: number) => dolly([1, 1.6, -11], [rollX(Math.min(f, 852)) * 0.6, 3.4, 7], pushK(f, 762, 0.0016), { fov: 58, roll: 0.02 });
const S7b = (f: number) => dolly([-2.6, 3.0, -6.5], [-3.6, 5.2, 7], pushK(f, 860, 0.0028, 0.006, 20), { fov: 56, roll: -0.03 });
const S8a = (f: number) => dolly([0.8, 6.35, 16.2], at(GIG, [0, 1.35, 0]), pushK(f, 898, 0.0025, 0.007, 20), { fov: 40, roll: 0.03 });
const S8b = (f: number) => dolly([C - 0.3, 1.8, -6.4], [C, 1.15, 1.5], pushK(f, 966, 0.0016), { fov: 52, roll: -0.02 });
const S9a = (f: number) => dolly([C - 0.4, 1.7, 0.2], [CAL[0] + 0.3, 1.8, CAL[2]], pushK(f, 1052, 0.0018), { fov: 48, roll: 0.02 });
const S9b = (f: number) => dolly([CAL[0] - 0.1, 2.05, CAL[2] - 2.3], [CAL[0], 2.0, CAL[2]], pushK(f, 1130, 0.003, 0.008, 20), { fov: 42, roll: -0.04 });
const S10a = (f: number) => dolly([1.2, 1.3, -14], [0, 4.2, 8], pushK(f, 1168, 0.0018), { fov: 58, roll: -0.02 });
const S10b = (f: number) => dolly([-2.5, 4.6, 2.5], [-4, 6.4, 14], pushK(f, 1272, 0.003, 0.006, 20), { fov: 46, roll: 0.03 });
const S11a = (f: number) => dolly([7.4, 1.6, -3.0], [7.2, 1.6, 5], pushK(f, 1294, 0.002), { fov: 52, roll: 0.02 });
const S12a = (f: number) => dolly([1, 5.5, -9], [0, 7.2, 9], pushK(f, 1417, 0.0018), { fov: 56, roll: -0.02 });
const S12b = (f: number) => dolly([0.8, CROWN_Y + 1.4, CLUB[2] - 6], [0, CROWN_Y + 0.9, CLUB[2]], pushK(f, 1504, 0.0022), { fov: 50, roll: 0.03 });
const S12c = (f: number) => dolly([1.6, 1.3, -1.4], [-0.6, 1.25, 5], pushK(f, 1550, 0.0022), { fov: 52, roll: -0.03 });
const S13a = (f: number) => dolly([CAL[0] - 0.1, 2.05, CAL[2] - 2.4], [CAL[0], 2.0, CAL[2]], pushK(f, 1616, 0.0025), { fov: 42, roll: 0.03 });
const S13b = (f: number) => dolly([C - 0.3, 1.9, -6.8], [C, 1.3, 1.0], pushK(f, 1646, 0.002, 0.007, 25), { fov: 60, roll: -0.02 });
const S14a = (f: number) => dolly([0.4, 0.75, -3.2], [0, 2.6, 2], pushK(f, 1738, 0.002), { fov: 60, roll: 0.03 });
const S15a = (f: number) => dolly([0.3, 0.9, -2.2], [0, 0.35, 2], pushK(f, 1812, 0.0022, 0.007, 20), { fov: 50, roll: -0.03 });
const S16a = (f: number) => dolly([0.4, 2.0, -5.5], [0, 0.5, 2], pushK(f, 1912, 0.0018), { fov: 54, roll: 0.02 });
const S16b = (f: number) => dolly([0.2, 0.85, -1.6], [0, 0.4, 2], pushK(f, 1978, 0.0025, 0.007, 25), { fov: 48, roll: -0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 72, cut: true, s: S1b }],
  2: [{ f: 122, s: S2a }, { f: 210, cut: true, s: S2b }],
  3: [{ f: 268, s: S3a }, { f: 332, cut: true, s: S3b }],
  4: [{ f: 404, s: S4a }, { f: 474, cut: true, s: S4b }],
  5: [{ f: 510, s: S5a }],
  6: [{ f: 575, s: S6a }, { f: 712, cut: true, s: S6b }],
  7: [{ f: 762, s: S7a }, { f: 860, cut: true, s: S7b }],
  8: [{ f: 898, s: S8a }, { f: 966, cut: true, s: S8b }],
  9: [{ f: 1052, s: S9a }, { f: 1130, cut: true, s: S9b }],
  10: [{ f: 1168, s: S10a }, { f: 1272, cut: true, s: S10b }],
  11: [{ f: 1294, s: S11a }],
  12: [{ f: 1417, s: S12a }, { f: 1504, cut: true, s: S12b }, { f: 1550, cut: true, s: S12c }],
  13: [{ f: 1616, s: S13a }, { f: 1646, cut: true, s: S13b }],
  14: [{ f: 1738, s: S14a }],
  15: [{ f: 1812, s: S15a }],
  16: [{ f: 1912, s: S16a }, { f: 1978, cut: true, s: S16b }],
};

/** impact kicks [time s, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[246, 0.4], [485, 0.5], [535, 0.5], [678, 0.4], [731, 0.6], [940, 0.4], [1145, 0.5], [1372, 0.5], [1708, 0.5], [1781, 1.0], [1872, 0.4], [1986, 0.3]].map(([f, g]) => [f / FPS, g] as [number, number]);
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
  { f: 0, cInf: 0 }, { f: 72, cInf: 8 }, { f: 122, cInf: 13 }, { f: 210, cInf: 8 }, { f: 268, cInf: 13 }, { f: 332, cInf: 8 },
  { f: 404, cInf: 13 }, { f: 474, cInf: 5 }, { f: 510, cInf: 3 }, { f: 575, cInf: 10 }, { f: 712, cInf: 2 }, { f: 762, cInf: 2 }, { f: 860, cInf: 6 },
  { f: 898, cInf: 12 }, { f: 966, cInf: 6 }, { f: 1052, cInf: 6 }, { f: 1130, cInf: 12 }, { f: 1168, cInf: 0 }, { f: 1272, cInf: 6 },
  { f: 1294, cInf: 8 }, { f: 1417, cInf: 0 }, { f: 1504, cInf: 6 }, { f: 1550, cInf: 8 }, { f: 1616, cInf: 12 }, { f: 1646, cInf: 6 },
  { f: 1738, cInf: 4 }, { f: 1812, cInf: 10 }, { f: 1912, cInf: 5 }, { f: 1978, cInf: 12 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
