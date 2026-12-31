// Timeline of "Princess Matilde: The Hundred Attempts": shots timed to the narration words (voice/words.json, frames
// at 30 fps), the story state and the camera grammar of the cartoon-3d-short skill: hard cuts on big jumps,
// smootherstep glides, every hold creeps in, 7-frame flip kicks on impacts, small rolls.
// World layout (metres, y up; the camera mostly looks +z, so screen-right is world -x):
//   the meadow (z < 13.4), the moat (z 14..18) with the drawbridge at x = 0, Matilde's pink castle behind it
//   (curtain wall front at z = CW = 20, gate at x = 0, her tall tower at x = -8 with the balcony facing the meadow).
//   WRONG (x = -3000): the grey wrong castle with its balcony.
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 1830;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const CW = 20;
/** Matilde's tower (centre) and the spot where she stands on its balcony */
export const TOWER: V3 = [-8, 0, 23];
export const BAL: V3 = [-8, 9, 18.55];
/** the gate door: hinge at the screen-right jamb, the door spans +x */
export const DOOR_HINGE: V3 = [-1.8, 0, CW + 0.5];
export const doorOpen = (f: number) => f < 1486 ? 0 : 1.75 * smooth((f - 1486) / 14);
export const WRONG: V3 = [-3000, 0, 0];
/** the wrong castle balcony floor point */
export const WBAL: V3 = [WRONG[0], 5.2, WRONG[2] + 9.0];
export const M0: V3 = [0, 0, 6];
export const G0: V3 = [0.5, 0, 5];
export const SER: V3 = [-6.6, 0, 11.6];
export const CAT: V3 = [4, 0, 4];
export const HOLE: V3 = [5.3, 0, 12.7];
export const TABLE: V3 = [0, 0, 8];
export const ARCH: V3 = [0, 0, 8.8];
export const LECT: V3 = [2.0, 0, 7.4];
/** the dragon peeking over the wall (shot 5) */
export const DPEEK: V3 = [11.5, 5.6, 23.0];

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 128, light: "day" }, // Matilde, the most beautiful
  { id: 2, a: 128, b: 200, light: "day" }, // the magnificent castle
  { id: 3, a: 200, b: 288, light: "day" }, // Sir Gigio, his heart
  { id: 4, a: 288, b: 428, light: "day" }, // the plans: all terrible
  { id: 5, a: 428, b: 560, light: "day" }, // attempt one: serenade; the dragon wakes
  { id: 6, a: 560, b: 640, light: "day" }, // the noise complaint
  { id: 7, a: 640, b: 842, light: "day" }, // attempt two: the white horse (a cow, painted, in the rain)
  { id: 8, a: 842, b: 1009, light: "day" }, // attempt twelve: catapult; wrong castle
  { id: 9, a: 1009, b: 1125, light: "day" }, // attempt forty: the poem; the dragon eats it
  { id: 10, a: 1125, b: 1222, light: "day" }, // the review: two stars
  { id: 11, a: 1222, b: 1368, light: "day" }, // attempt ninety-nine: the tunnel fills with moat
  { id: 12, a: 1368, b: 1485, light: "day" }, // attempt one hundred: knocks
  { id: 13, a: 1485, b: 1555, light: "day" }, // Matilde said yes
  { id: 14, a: 1555, b: 1680, light: "day" }, // not to Gigio: the bet with the dragon
  { id: 15, a: 1680, b: TOTAL, light: "day" }, // the wedding: the dragon's speech
];
export const XFADE: Record<number, number> = { 5: 8, 7: 8, 9: 8, 11: 8, 12: 10, 15: 12 };
export const FLASH_AT = 128;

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
/** the catapult arm 0 cocked .. 1 fired (fires on "catapulted") */
export const catArm = (f: number) => smooth((f - 887) / 5);
/** Gigio in flight across the sky (shot 8b): from screen-left high to past the tower, screen-right */
export const flight = (f: number): V3 => { const u = clamp01((f - 900) / 62); return [6 - 16 * u, 5.0 + 4 * Math.sin(Math.PI * u) + 4 * u, -1 + 17 * u]; };
/** the geyser height (shot 11b) */
export const geyser = (f: number) => clamp01((f - 1326) / 14);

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


const S1a = (f: number) => dolly([0.3, 1.55, 3.0], [0, 1.45, 6], pushK(f, 0, 0.0022), { fov: 42, roll: -0.03 });
const S1b = (f: number) => dolly([0.12, 1.66, 4.75], [0, 1.6, 6], pushK(f, 63, 0.0025, 0.006, 20), { fov: 38, roll: 0.03 });
const S2a = (f: number) => { const u = smooth((f - 128) / 72); return dolly([0.6, 1.2 + 2.2 * u, -15], [0, 7 + 2 * u, 20], pushK(f, 128, 0.0016, 0.005, 18), { fov: 54, roll: 0.02 - 0.03 * u }); };
const S3a = (f: number) => dolly([0.9, 1.5, 2.0], [0.5, 1.42, 5], pushK(f, 200, 0.0022, 0.006, 20), { fov: 42, roll: 0.03 });
const S4a = (f: number) => dolly([0.2, 1.35, 1.3], [0.1, 1.15, 5], pushK(f, 288, 0.002), { fov: 50, roll: -0.03 });
const S4b = (f: number) => dolly([-0.35, 0.95, 3.4], [-0.3, 0.85, 4.85], pushK(f, 390, 0.003, 0.008, 18), { fov: 42, roll: 0.04 });
const S5a = (f: number) => dolly([-5.0, 1.3, 4.4], [-7.4, 5.2, 17], pushK(f, 428, 0.0018), { fov: 62, roll: 0.03 });
const S5b = (f: number) => dolly([10.4, 6.6, 13.0], [11.5, 7.8, 23], pushK(f, 508, 0.0025, 0.008, 20), { fov: 40, roll: -0.03 });
const S6a = (f: number) => dolly([0.1, 1.8, -1.4], [-0.1, 1.65, 6.6], pushK(f, 560, 0.0022, 0.006, 20), { fov: 50, roll: 0.02 });
const S7a = (f: number) => dolly([-3.6, 1.7, 1.0], [-7, 5.0, 15], pushK(f, 640, 0.0018), { fov: 54, roll: -0.02 });
const S7b = (f: number) => dolly([-6.6, 1.5, 4.4], [-6.7, 1.3, 11.4], pushK(f, 712, 0.0024, 0.007, 20), { fov: 52, roll: 0.03 });
const S8a = (f: number) => dolly([3.6, 1.7, -3.2], [4.0, 1.9, 4], pushK(f, 842, 0.0018), { fov: 52, roll: 0.02 });
const S8b = (f: number) => dolly([0.5, 4.6, -7], [-2, 8.0, 18], pushK(f, 900, 0.0016), { fov: 60, roll: -0.03 });
const S8c = (f: number) => dolly([WRONG[0] + 0.4, 6.1, WRONG[2] + 3.6], [WRONG[0], 6.1, WRONG[2] + 9.0], pushK(f, 965, 0.0025, 0.008, 18), { fov: 50, roll: 0.04 });
const S9a = (f: number) => dolly([0.7, 1.5, 3.0], [0.3, 1.4, 6], pushK(f, 1009, 0.0022), { fov: 42, roll: -0.03 });
const S9b = (f: number) => dolly([-0.5, 1.8, 0.6], [0.9, 1.6, 6.6], pushK(f, 1075, 0.0022, 0.006, 18), { fov: 52, roll: 0.03 });
const S10a = (f: number) => dolly([2.0, 2.0, 1.6], [2.2, 1.75, 7], pushK(f, 1125, 0.0022), { fov: 48, roll: -0.02 });
const S10b = (f: number) => dolly([2.25, 1.0, 4.3], [2.2, 0.92, 7], pushK(f, 1186, 0.003, 0.008, 18), { fov: 44, roll: 0.04 });
const S11a = (f: number) => dolly([3.9, 1.6, 8.6], [4.9, 0.95, 13], pushK(f, 1222, 0.0022), { fov: 50, roll: 0.02 });
const S11b = (f: number) => dolly([3.4, 2.2, 4.6], [5.0, 3.6, 13], pushK(f, 1320, 0.0018, 0.006, 18), { fov: 58, roll: -0.03 });
const S12a = (f: number) => dolly([0.9, 1.6, 7.6], [0, 1.9, 20], pushK(f, 1368, 0.0018), { fov: 46, roll: 0.02 });
const S12b = (f: number) => dolly([4.4, 1.55, 17.0], [0, 1.6, 20.1], pushK(f, 1415, 0.0022, 0.006, 20), { fov: 44, roll: -0.03 });
const S13a = (f: number) => dolly([0.45, 1.6, 13.2], [0.45, 1.5, 20.0], pushK(f, 1485, 0.0022, 0.006, 20), { fov: 46, roll: 0.03 });
const S14a = (f: number) => dolly([1.25, 1.68, 16.9], [0.95, 1.62, 18.6], pushK(f, 1555, 0.0025, 0.008, 18), { fov: 40, roll: -0.04 });
const S14b = (f: number) => dolly([0.0, 1.8, 1.8], [-0.1, 1.3, 8.4], pushK(f, 1610, 0.0022, 0.006, 20), { fov: 52, roll: 0.03 });
const S15a = (f: number) => dolly([0.1, 1.8, 0.4], [0, 1.9, 8.5], pushK(f, 1680, 0.0018), { fov: 52, roll: -0.02 });
const S15b = (f: number) => dolly([1.5, 2.1, 3.8], [2.0, 1.95, 7.8], pushK(f, 1726, 0.0022, 0.006, 20), { fov: 46, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 63, cut: true, s: S1b }],
  2: [{ f: 128, s: S2a }],
  3: [{ f: 200, s: S3a }],
  4: [{ f: 288, s: S4a }, { f: 390, cut: true, s: S4b }],
  5: [{ f: 428, s: S5a }, { f: 508, cut: true, s: S5b }],
  6: [{ f: 560, s: S6a }],
  7: [{ f: 640, s: S7a }, { f: 712, cut: true, s: S7b }],
  8: [{ f: 842, s: S8a }, { f: 900, cut: true, s: S8b }, { f: 965, cut: true, s: S8c }],
  9: [{ f: 1009, s: S9a }, { f: 1075, cut: true, s: S9b }],
  10: [{ f: 1125, s: S10a }, { f: 1186, cut: true, s: S10b }],
  11: [{ f: 1222, s: S11a }, { f: 1320, cut: true, s: S11b }],
  12: [{ f: 1368, s: S12a }, { f: 1415, cut: true, s: S12b }],
  13: [{ f: 1485, s: S13a }],
  14: [{ f: 1555, s: S14a }, { f: 1610, cut: true, s: S14b }],
  15: [{ f: 1680, s: S15a }, { f: 1726, cut: true, s: S15b }],
};

/** impact kicks [frame, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[182, 0.3], [260, 0.3], [403, 0.4], [531, 0.5], [611, 0.6], [731, 0.5], [889, 0.6], [966, 1.0], [1092, 0.6], [1190, 0.5],
  [1328, 0.8], [1441, 0.3], [1452, 0.3], [1460, 0.35], [1527, 0.3], [1574, 0.4], [1637, 0.5], [1763, 0.3]].map(([f, g]) => [f / FPS, g] as [number, number]);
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
  { f: 0, cInf: 10 }, { f: 63, cInf: 14 }, { f: 128, cInf: 0 }, { f: 200, cInf: 12 }, { f: 288, cInf: 10 }, { f: 390, cInf: 12 },
  { f: 428, cInf: 2 }, { f: 508, cInf: 6 }, { f: 560, cInf: 8 }, { f: 640, cInf: 2 }, { f: 712, cInf: 9 }, { f: 842, cInf: 6 }, { f: 900, cInf: 0 },
  { f: 965, cInf: 8 }, { f: 1009, cInf: 12 }, { f: 1075, cInf: 8 }, { f: 1125, cInf: 9 }, { f: 1186, cInf: 12 }, { f: 1222, cInf: 8 }, { f: 1320, cInf: 4 },
  { f: 1368, cInf: 3 }, { f: 1415, cInf: 8 }, { f: 1485, cInf: 8 }, { f: 1555, cInf: 14 }, { f: 1610, cInf: 8 }, { f: 1680, cInf: 5 }, { f: 1726, cInf: 10 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
