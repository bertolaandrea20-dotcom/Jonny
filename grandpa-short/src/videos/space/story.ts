// Timeline of "Grandpa's Rocket": shots timed to the narration words (voice/words.json, frames at 30 fps), the story
// state (the soda-bottle rocket, the flying house) and the camera grammar of the cartoon-3d-short skill.
// World layout (metres, y up):
//   HOME (origin): Grandpa's house (front at z = +9.5, porch), the garage at x = -8, the front lawn, the neighbour's
//     pool behind the fence at x = +10, the church at (-46, -30).
//   CHI (x = -3000): inside the church.   KIT (x = +3000): the kitchen.   MOON (x = +6000): the Moon.
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 1711;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

// ---------------- places ----------------
export const HOUSE: V3 = [0, 0, 14];
export const PORCH_Y = 0.35;
export const GMA_PORCH: V3 = [1.9, PORCH_Y, 8.4];
export const GRANDPA_PORCH: V3 = [-1.4, PORCH_Y, 8.5];
export const GARAGE: V3 = [-8, 0, 11.5];
export const RK_G: V3 = [-7.6, 0, 10.2]; // rocket parked in the garage
export const LAUNCH: V3 = [-6, 0, 1];
export const CAT: V3 = [-4.9, 0, 1.4];
export const FENCE_X = 10;
export const L2: V3 = [8.6, 0, 0.5];
export const POOL: V3 = [14.5, 0, 0];
export const CHURCH: V3 = [-46, 0, -34];
export const ROOF_HOLE: V3 = [-44, 9.1, -36];
export const CHI: V3 = [-3000, 0, 0];
export const KIT: V3 = [3000, 0, 0];
export const MOON: V3 = [6000, 0, 0];
export const RK_H = 1.0; // top of the bottle bundle (the deck chair sits on it)

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 125, light: "day" }, // Grandpa decides
  { id: 2, a: 125, b: 190, light: "day" }, // be back for dinner
  { id: 3, a: 190, b: 352, light: "day", sunAz: 150, sunEl: 40 }, // the garage rocket
  { id: 4, a: 352, b: 470, light: "day" }, // attempt one: the cat
  { id: 5, a: 470, b: 578, light: "day" }, // the cat was fine
  { id: 6, a: 578, b: 735, light: "day" }, // attempt two: the pool party
  { id: 7, a: 735, b: 805, light: "day" }, // attempt three: the church roof
  { id: 8, a: 805, b: 929, light: "day", sunAz: 60, sunEl: 50 }, // the wedding, the best man
  { id: 9, a: 929, b: 1051, light: "day" }, // four, five and six
  { id: 10, a: 1051, b: 1146, light: "day" }, // bones of glue
  { id: 11, a: 1146, b: 1275, light: "golden" }, // shake every bottle; it worked
  { id: 12, a: 1275, b: 1467, light: "space", sunAz: 120, sunEl: 25 }, // the Moon, slippers, calling home
  { id: 13, a: 1467, b: 1582, light: "day", sunAz: 60, sunEl: 45 }, // Grandma on the phone, the gas
  { id: 14, a: 1582, b: 1626, light: "space", sunAz: 120, sunEl: 25 }, // he had not
  { id: 15, a: 1626, b: TOTAL, light: "golden" }, // the house takes off
];
export const XFADE: Record<number, number> = { 3: 8, 7: 8, 8: 6, 10: 6, 11: 10, 12: 10, 13: 8, 14: 8, 15: 8 };
export const FLASH_AT = 125;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story state ----------------
/** the soda rocket: position of its base, tilt (rad about z), roll, visible, fizz 0..1 (spray strength), shake */
export type Rk = { p: V3; tilt: number; show: boolean; fizz: number; shake: number; rider: boolean };
const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const rocketAt = (id: number, f: number): Rk => {
  if (id === 3) return { p: RK_G, tilt: 0, show: true, fizz: 0, shake: 0, rider: f >= 322 };
  if (id === 4) {
    const u = clamp01((f - 388) / 50), h = 1.0 * Math.sin(Math.PI * Math.min(1, u * 1.05));
    return { p: [LAUNCH[0] + 1.1 * u, Math.max(0, h), LAUNCH[2] + 0.4 * u], tilt: -0.25 * u, show: true, fizz: f >= 382 && f < 430 ? 1 : 0, shake: f >= 376 && f < 388 ? 1 : 0, rider: true };
  }
  if (id === 6) {
    const u = clamp01((f - 605) / 55), p = lerp3(L2, [POOL[0] + 0.2, 0, POOL[2]], u);
    return { p: [p[0], 3.2 * Math.sin(Math.PI * u), p[2]], tilt: -0.6 * u, show: f < 662, fizz: f >= 600 && f < 655 ? 1 : 0, shake: f < 605 ? 1 : 0, rider: true };
  }
  if (id === 7) {
    const u = clamp01((f - 740) / 54), a: V3 = [ROOF_HOLE[0] + 6, ROOF_HOLE[1] + 14, ROOF_HOLE[2] + 6], b = ROOF_HOLE;
    return { p: lerp3(a, b, u * u), tilt: 2.74, show: f < 796, fizz: 1, shake: 0, rider: true };
  }
  if (id === 11) {
    const up = f < 1242 ? 0 : 0.5 * 40 * ((f - 1242) / FPS) ** 2;
    return { p: [LAUNCH[0], up, LAUNCH[2]], tilt: 0, show: up < 60, fizz: f >= 1242 ? 1 : 0, shake: f >= 1178 && f < 1242 ? 1 : 0, rider: true };
  }
  if (id === 5) return { p: [CAT[0] - 1.7, 0.62, CAT[2] + 1.5], tilt: 1.35, show: true, fizz: 0, shake: 0, rider: false };
  if (id === 8) {
    const y = f < 828 ? Math.max(0, 7.5 - 0.5 * 18 * ((f - 805) / FPS) ** 2) : 0;
    const land = f >= 828 || y <= 0;
    return { p: [CHI[0] - 1.6, land ? 0.35 : y, 5.0], tilt: land ? 0.35 : 2.9, show: f < 860, fizz: 0, shake: 0, rider: land };
  }
  if (id === 9) return { p: LAUNCH, tilt: 0, show: true, fizz: 0, shake: f >= 940 && f < 975 ? 1 : 0, rider: false };
  if (id === 12 || id === 14) return { p: [MOON[0] + 1.7, 0.45, MOON[2] + 1.6], tilt: 2.5, show: true, fizz: 0, shake: 0, rider: false };
  return { p: RK_G, tilt: 0, show: false, fizz: 0, shake: 0, rider: false };
};
/** the house lifting off from f 1640 */
export const houseLift = (f: number) => (f < 1640 ? 0 : 0.5 * 6 * ((f - 1640) / FPS) ** 2 + 0.2 * Math.sin(f * 1.3) * 0);
/** the cat squash 0 (normal) .. 1 (pancake) */
export const catSquash = (f: number) => (f < 442 ? 0 : f < 494 ? 1 : 1 - smooth((f - 494) / 6));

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
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const zoom = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot => ({ pos, look, ...rest, fov: (rest.fov ?? 40) * k });
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const at = (o: V3, d: V3): V3 => [o[0] + d[0], o[1] + d[1], o[2] + d[2]];

const GP1: V3 = [-4.2, 0, 6.2]; // Grandpa on the lawn in shot 1
export const GRANDPA1 = GP1;
const S1a = (f: number) => dolly([-1.5, 0.9, -1.5], [-4.6, 3.2, 8], pushK(f, 0, 0.0015), { fov: 50, roll: 0.03 });
const S1b = (f: number) => dolly(at(GP1, [1.0, 1.25, -2.0]), at(GP1, [0, 1.55, 0]), pushK(f, 95, 0.003, 0.007, 25), { fov: 40, roll: -0.04 });
const S2a = (f: number) => dolly(at(GMA_PORCH, [0.5, 1.0, -2.6]), at(GMA_PORCH, [0, 1.0, 0]), pushK(f, 125, 0.0025, 0.006, 25), { fov: 40 });
const S3a = (f: number) => dolly([-6.4, 1.45, 6.6], [-7.9, 1.2, 10.6], pushK(f, 186, 0.0018), { fov: 46 });
const S3b = (f: number) => dolly(at(RK_G, [0.75, 0.6, -1.8]), at(RK_G, [0.1, 0.55, 0]), pushK(f, 251, 0.002), { fov: 40, roll: 0.05 });
const S3c = (f: number) => dolly(at(RK_G, [0.6, 1.5, -2.7]), at(RK_G, [0, 1.4, 0]), pushK(f, 320, 0.003, 0.006, 25), { fov: 40, roll: -0.03 });
const S4a = (f: number) => dolly(at(LAUNCH, [3.6, 1.2, -4.6]), at(LAUNCH, [0.5, 1.2, 0]), pushK(f, 350, 0.0016), { fov: 44 });
const S4b = (f: number) => dolly(at(CAT, [1.1, 0.8, -3.4]), at(CAT, [0, 0.7, 0]), pushK(f, 428, 0.003), { fov: 46, roll: 0.04 });
const S5a = (f: number) => dolly(at(CAT, [0.2, 0.32, -1.1]), at(CAT, [0, 0.22, 0]), pushK(f, 470, 0.003, 0.006, 25), { fov: 40 });
const S5b = (f: number) => dolly(at(CAT, [0.2, 1.25, -1.7]), at(CAT, [0.4, 1.05, 0.9]), pushK(f, 527, 0.003, 0.007, 25), { fov: 42, roll: -0.04 });
const S6a = (f: number) => dolly([4.0, 1.5, -3.0], [11, 2.2, 1.2], pushK(f, 576, 0.0015), { fov: 50 });
const S6b = (f: number) => dolly([POOL[0] - 1.5, 1.7, -3.7], at(POOL, [0, 0.9, 0.8]), pushK(f, 642, 0.0018), { fov: 50 });
const S6c = (f: number) => dolly([POOL[0] + 0.6, 0.75, -3.2], at(POOL, [0.2, 0.6, 0.2]), pushK(f, 700, 0.003, 0.006, 25), { fov: 40, roll: 0.03 });
const S7a = (f: number) => zoom([-27, 2.5, -22], [-44, 8.8, -36], pushK(f, 731, 0.0018), { fov: 46, roll: -0.02 });
const S8a = (f: number) => dolly([CHI[0] + 0.6, 1.7, -8], [CHI[0], 1.6, 6], pushK(f, 801, 0.0016), { fov: 44 });
const S8b = (f: number) => dolly([CHI[0] + 0.5, 1.6, 3.5], [CHI[0] + 0.55, 1.45, 7.3], pushK(f, 860, 0.0025, 0.006, 25), { fov: 52, roll: 0.03 });
const S9a = (f: number) => zoom([-1.2, 1.5, -3.4], at(LAUNCH, [0, 1.6, 0]), pushK(f, 925, 0.002), { fov: 50 });
const S9b = (f: number) => dolly(at(GMA_PORCH, [0.3, 1.0, -1.8]), at(GMA_PORCH, [0, 1.0, 0]), pushK(f, 996, 0.003, 0.006, 25), { fov: 38, roll: -0.03 });
const S10a = (f: number) => dolly([0.2, 1.55, 4.3], [0.2, 1.35, 8.3], pushK(f, 1047, 0.0022), { fov: 46 });
const S10b = (f: number) => dolly([-0.67, 2.06, 7.05], [-0.67, 2.06, 8.3], pushK(f, 1108, 0.0025, 0.006, 25), { fov: 40, roll: 0.03 });
const S11a = (f: number) => dolly(at(LAUNCH, [1.8, 1.4, -2.8]), at(LAUNCH, [0, 1.35, 0]), pushK(f, 1144, 0.0025), { fov: 42 });
const S11b = (f: number) => { const y = rocketAt(11, f).p[1]; return zoom(at(LAUNCH, [4.6, 0.5, -4.4]), at(LAUNCH, [0, 1.6 + Math.min(y, 40) * 0.95, 0]), 1, { fov: 42, roll: 0.03 }); };
const S12a = (f: number) => dolly(at(MOON, [3.5, 1.4, -6]), at(MOON, [0.3, 2.0, 0]), pushK(f, 1271, 0.0015), { fov: 48 });
const S12b = (f: number) => dolly(at(MOON, [0.35, 0.28, -1.1]), at(MOON, [0, 0.12, 0]), pushK(f, 1352, 0.003, 0.006, 25), { fov: 40, roll: 0.04 });
const S12c = (f: number) => dolly(at(MOON, [0.6, 1.5, -2.4]), at(MOON, [0, 1.45, 0]), pushK(f, 1402, 0.0025), { fov: 40, roll: -0.03 });
const S13a = (f: number) => dolly(at(KIT, [-0.6, 1.5, -0.2]), at(KIT, [-1.0, 1.45, 2.4]), pushK(f, 1463, 0.0022), { fov: 42 });
const S13b = (f: number) => dolly(at(KIT, [1.75, 1.4, 1.95]), at(KIT, [2.05, 0.97, 2.8]), pushK(f, 1545, 0.003, 0.007, 25), { fov: 38, roll: 0.04 });
const S14a = (f: number) => dolly(at(MOON, [0.25, 1.55, -1.5]), at(MOON, [0, 1.5, 0]), pushK(f, 1578, 0.003, 0.008, 20), { fov: 36 });
const S15a = (f: number) => { const y = houseLift(f); return zoom([7, 2.0, -10], [0, 4.5 + Math.min(y, 40) * 0.8, 12], 1, { fov: 46, roll: -0.03 }); };

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 95, cut: true, s: S1b }],
  2: [{ f: 125, s: S2a }],
  3: [{ f: 186, s: S3a }, { f: 251, cut: true, s: S3b }, { f: 320, cut: true, s: S3c }],
  4: [{ f: 350, s: S4a }, { f: 428, cut: true, s: S4b }],
  5: [{ f: 470, s: S5a }, { f: 527, cut: true, s: S5b }],
  6: [{ f: 576, s: S6a }, { f: 642, cut: true, s: S6b }, { f: 700, cut: true, s: S6c }],
  7: [{ f: 731, s: S7a }],
  8: [{ f: 801, s: S8a }, { f: 860, cut: true, s: S8b }],
  9: [{ f: 925, s: S9a }, { f: 996, cut: true, s: S9b }],
  10: [{ f: 1047, s: S10a }, { f: 1108, cut: true, s: S10b }],
  11: [{ f: 1144, s: S11a }, { f: 1238, cut: true, s: S11b }],
  12: [{ f: 1271, s: S12a }, { f: 1352, cut: true, s: S12b }, { f: 1402, cut: true, s: S12c }],
  13: [{ f: 1463, s: S13a }, { f: 1545, cut: true, s: S13b }],
  14: [{ f: 1578, s: S14a }],
  15: [{ f: 1622, s: S15a }],
};

const KICKS: [number, number][] = [[442 / FPS, 0.6], [661 / FPS, 0.5], [794 / FPS, 0.5], [830 / FPS, 0.6], [944 / FPS, 0.5], [951 / FPS, 0.5], [967 / FPS, 0.6], [1242 / FPS, 1.0], [1640 / FPS, 0.6]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 5 }, { f: 95, cInf: 12 }, { f: 125, cInf: 12 }, { f: 190, cInf: 8 }, { f: 251, cInf: 12 }, { f: 320, cInf: 11 },
  { f: 352, cInf: 6 }, { f: 428, cInf: 13 }, { f: 470, cInf: 14 }, { f: 527, cInf: 12 }, { f: 578, cInf: 0 }, { f: 642, cInf: 5 },
  { f: 700, cInf: 11 }, { f: 735, cInf: 0 }, { f: 805, cInf: 6 }, { f: 860, cInf: 10 }, { f: 929, cInf: 0 }, { f: 996, cInf: 13 },
  { f: 1051, cInf: 9 }, { f: 1108, cInf: 12 }, { f: 1146, cInf: 10 }, { f: 1238, cInf: 0 }, { f: 1275, cInf: 0 }, { f: 1352, cInf: 14 },
  { f: 1402, cInf: 11 }, { f: 1467, cInf: 10 }, { f: 1545, cInf: 13 }, { f: 1582, cInf: 14 }, { f: 1626, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
