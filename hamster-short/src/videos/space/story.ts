// Timeline of "The Grapefruit That Won": shots timed to the narration words (voice/words.json, frames at 30 fps),
// the story state (rockets, satellites, balls), and the camera grammar of the cartoon-3d-short skill: hard cuts on big
// jumps, smootherstep glides of 18-40 f, every hold creeps in, 7-frame flip kicks on impacts, rolls of ~4 deg.
// World layout (metres, y up):
//   CAPE (origin): Cape Canaveral pad by the beach, sea to -z, press stand to +z.   SOV (x = +3000): the steppe pad.
//   YARD (x = -3000): an American backyard at night.   UN (z = +3000): the General Assembly hall (enclosed).
//   SPACE (y ~ 10 km): a cartoon Earth (radius 700) with orbits; MINI (z = +6000 up there): the little throwing planet.
import { Light } from "./lights";
export const FPS = 30;
export const TOTAL = 2024;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ---------------- places ----------------
export const PAD_Y = 0.6; // top of the concrete pad
export const STAND = 1.0; // the rocket stands on a launch stand this high above the pad (flame visible under it)
export const ROCKET_H = 21, ROCKET_R = 0.62;
export const GANTRY: V3 = [-4.6, 0, 0.4];
export const PRESS: V3 = [15, 0, 32]; // press stand (TV cameras on tripods, reporters)
export const BUSH: V3 = [10.5, 0, -8.5]; // palmetto scrub where the satellite lands
export const TABLE: V3 = [-7.5, 0, 11]; // the engineers' table with the satellite and the grapefruit
/** the press camera (shots 1, 7, 14): locked off behind the press stand, zooming; people and TV cameras are staged on its ray */
export const PCAM: V3 = [PRESS[0] - 1.2, 1.75, PRESS[2] + 3.6];
const PU = (() => { const x = 0.5 - PCAM[0], z = 0 - PCAM[2], n = Math.hypot(x, z); return [x / n, z / n]; })();
/** a spot on the press deck d metres along the press camera's view and o metres to screen right */
export const pressSpot = (d: number, o: number): V3 => [PCAM[0] + PU[0] * d - PU[1] * o, 0.5, PCAM[2] + PU[1] * d + PU[0] * o];
/** where the thrown-clear satellite lands: the near edge of the palmetto bush */
export const LAND: V3 = [BUSH[0] + 0.4, 0.14, BUSH[2] - 1.05];
export const SOV: V3 = [3000, 0, 0];
export const PODIUM: V3 = [3014, 0, 22];
export const YARD: V3 = [-3000, 0, 0];
export const UN: V3 = [0, 0, 3000];
export const EARTH_C: V3 = [0, 9300, 0];
export const EARTH_R = 700, AIR_R = 748; // air shell: Sputnik's low orbit skims it
export const SPUT_R = 760, LOW_R = 742, VAN_R = 905;
export const MINI: V3 = [0, 9300, 6000];
export const MINI_R = 7, MINI_AIR = 9.6;

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; sun?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 160, light: "day" }, // hook: TV cameras, the rocket flies four feet
  { id: 2, a: 160, b: 309, light: "space", sunAz: 120, sunEl: 25 }, // Sputnik, beeping
  { id: 3, a: 309, b: 394, light: "night" }, // radio fans in a backyard
  { id: 4, a: 394, b: 461, light: "day" }, // the Soviets launch another one
  { id: 5, a: 461, b: 500, light: "space", sunAz: 110, sunEl: 30 }, // a dog in it
  { id: 6, a: 500, b: 625, light: "day" }, // the Navy hurries Vanguard; the grapefruit
  { id: 7, a: 625, b: 776, light: "day" }, // engine lit, four feet, fireball
  { id: 8, a: 776, b: 906, light: "day" }, // thrown clear, still beeping in the bushes
  { id: 9, a: 906, b: 1005, light: "day" }, // Flopnik, Kaputnik, Oopsnik
  { id: 10, a: 1005, b: 1153, light: "day", sunAz: 140, sunEl: 55 }, // the UN aid offer
  { id: 11, a: 1153, b: 1451, light: "space", sunAz: 100, sunEl: 35 }, // throw a ball: orbit
  { id: 12, a: 1451, b: 1497, light: "space", sunAz: 100, sunEl: 35 }, // air slows you down
  { id: 13, a: 1497, b: 1596, light: "space", sunAz: 130, sunEl: 20 }, // Sputnik burns up
  { id: 14, a: 1596, b: 1690, light: "golden" }, // March 1958: Vanguard goes up
  { id: 15, a: 1690, b: 1732, light: "space", sunAz: 115, sunEl: 25 }, // much higher, almost no air
  { id: 16, a: 1732, b: 1804, light: "day" }, // Khrushchev: the grapefruit satellite
  { id: 17, a: 1804, b: TOTAL, light: "space", sunAz: 35, sunEl: 14, sun: true }, // still up there, sunrise
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 3: 8, 4: 8, 6: 8, 10: 8, 11: 8, 14: 10, 16: 8, 17: 10 };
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
/** Vanguard on the Cape pad: lift (m), tilt (rad, falls toward +x), flame 0..1, burnt 0..1, visible */
export type RocketState = { y: number; tilt: number; flame: number; burnt: number; show: boolean; boom: number };
export const rocketAt = (id: number, t: number): RocketState => {
  const f = t * FPS;
  if (id === 1) return { y: 1.2 * smooth((f - 136) / 13), tilt: 0, flame: smooth((f - 128) / 6), burnt: 0, show: true, boom: 0 };
  if (id === 6) return { y: 0, tilt: 0, flame: 0, burnt: 0, show: true, boom: 0 };
  if (id === 7) {
    const up = 1.2 * smooth((f - 684) / 13) - 1.2 * smooth((f - 709) / 26);
    return { y: up, tilt: 1.45 * smooth((f - 748) / 22) ** 1.6, flame: smooth((f - 664) / 5) * (1 - smooth((f - 742) / 6)), burnt: smooth((f - 746) / 8), show: true, boom: f >= 745 ? (f - 745) / FPS : 0 };
  }
  if (id === 8 || id === 9) return { y: -1.0, tilt: 1.45, flame: 0, burnt: 1, show: true, boom: 0 };
  if (id === 14) { const u = Math.max(0, t - 1627 / FPS); return { y: 0.5 * 5.5 * u * u, tilt: 0, flame: smooth((f - 1612) / 8), burnt: 0, show: true, boom: 0 }; }
  return { y: 0, tilt: 0, flame: 0, burnt: 0, show: id !== 16, boom: 0 };
};
/** the little satellite thrown clear in shot 8: arc from the fireball into the bushes, landing at f 850 */
export const flungAt = (t: number): V3 => {
  const u = clamp01((t * FPS - 778) / 72);
  const a: V3 = [0.8, 14, 0.2], b: V3 = LAND;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 9 * Math.sin(Math.PI * u) * (1 - 0.3 * u), a[2] + (b[2] - a[2]) * u];
};
/** a point on a circular orbit around EARTH_C in the x-y plane (theta 0 = top), and its forward tangent */
export const orbit = (r: number, th: number): V3 => [EARTH_C[0] + r * Math.sin(th), EARTH_C[1] + r * Math.cos(th), EARTH_C[2]];
export const orbitFwd = (th: number): V3 => [Math.cos(th), -Math.sin(th), 0];
/** satellite angles per shot (radians): slow enough that the Earth slides gently under them */
export const sputTh = (id: number, t: number) => (id === 2 ? -0.06 + 0.0105 * (t - 160 / FPS) : id === 13 ? -0.05 + 0.012 * (t - 1497 / FPS) : id === 5 ? 0.02 + 0.008 * (t - 461 / FPS) : 0);
export const vanTh = (id: number, t: number) => (id === 15 ? -0.07 + 0.006 * (t - 1690 / FPS) : id === 17 ? -0.075 + 0.0062 * (t - 1804 / FPS) : 0);
/** shot 13: Sputnik glows (0..1) and burns up at f 1574 */
export const burnAt = (t: number) => smooth((t * FPS - 1508) / 50);
export const BURN_F = 1574;

/** the mini-planet balls (shots 11-12): position of the ball in the planet's x-y plane, visible flag */
export type Ball = { p: V3; show: boolean; glow: number };
const onMini = (phi: number, r: number): V3 => [MINI[0] + r * Math.sin(phi), MINI[1] + r * Math.cos(phi), MINI[2] + 0.35];
const HAND = MINI_R + 0.95, REST = MINI_R + 0.13;
const arcBall = (u: number, dphi: number, H: number): V3 => onMini(0.06 + dphi * u, REST + (HAND - REST) * (1 - u) + H * Math.sin(Math.PI * u));
export const ballAt = (id: number, t: number): Ball[] => {
  const f = t * FPS, out: Ball[] = [];
  if (id === 11) {
    // throw 1 (f 1196): plop nearby; throw 2 (f 1250): lands farther; throw 3 (f 1313): round the world, bonk at 1428
    const u1 = clamp01((f - 1197) / 26), u2 = clamp01((f - 1251) / 40);
    if (f >= 1197) out.push({ p: arcBall(u1, 0.42, 0.7), show: true, glow: 0 });
    if (f >= 1251) out.push({ p: arcBall(u2, 1.45, 2.3), show: true, glow: 0 });
    if (f >= 1316) {
      const u = clamp01((f - 1316) / 112), phi = 0.06 + (Math.PI * 2 - 0.3) * (u < 1 ? u : 1);
      if (f < 1428) out.push({ p: onMini(phi, HAND + 0.05), show: true, glow: 0 });
      else { const k = (f - 1428) / FPS; out.push({ p: onMini(-0.24 - 0.9 * k, HAND + 0.4 + 3.2 * k - 4 * k * k), show: k < 0.8, glow: 0 }); }
    }
  }
  if (id === 12) {
    // a low throw through the air shell: it glows, slows and spirals down onto the far side
    const u = clamp01((f - 1456) / 36), phi = 0.06 + 2.35 * (1 - (1 - u) ** 1.8), r = HAND + 0.4 - (HAND + 0.4 - REST) * u ** 2.2;
    if (f >= 1456) out.push({ p: onMini(phi, r), show: true, glow: smooth((f - 1460) / 10) * (1 - smooth((f - 1486) / 6)) });
  }
  return out;
};
export const KID_MINI: V3 = [MINI[0], MINI[1] + MINI_R, MINI[2] + 0.3];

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
/** camera in a satellite's local frame: fwd along the orbit, up = radial, side = +z */
const local = (r: number, th: number, off: V3, lookOff: V3, k: number, rest: Partial<Cam> = {}): Shot => {
  const p = orbit(r, th), fw = orbitFwd(th), up: V3 = [Math.sin(th), Math.cos(th), 0];
  const at = (o: V3): V3 => [p[0] + fw[0] * o[0] + up[0] * o[1], p[1] + fw[1] * o[0] + up[1] * o[1], p[2] + o[2]];
  return dolly(at(off), at(lookOff), k, rest);
};

const RT = PAD_Y + ROCKET_H;
const S1a = (f: number) => zoom(PCAM, [0.5, 7, 0], pushK(f, 0, 0.0012), { fov: 40, roll: -0.03 });
const S1b = (f: number) => dolly([7.5, 1.4, -7], [0, 1.9, 0], pushK(f, 126, 0.002, 0.004, 30), { fov: 44, roll: 0.035 });
const S2a = (f: number) => local(SPUT_R, sputTh(2, T(f)), [-3.8, 1.1, 4.4], [0, -0.2, 0], pushK(f, 160, 0.002), { fov: 42 });
const S2b = (f: number) => local(SPUT_R, sputTh(2, T(f)), [1.8, 0.6, 2.8], [0, 0, 0], pushK(f, 284, 0.003, 0.006, 25), { fov: 38, roll: 0.04 });
const S3a = (f: number) => dolly([YARD[0] + 3.4, 1.25, YARD[2] - 5.2], [YARD[0] + 0.2, 1.6, YARD[2] + 0.6], pushK(f, 305, 0.0022), { fov: 44 });
const S3b = (f: number) => dolly([YARD[0] + 0.6, 0.5, YARD[2] - 2.6], [YARD[0] - 3, 10, YARD[2] + 20], pushK(f, 352, 0.002), { fov: 50, roll: -0.03 });
const S4a = (f: number) => dolly([SOV[0] + 34, 2.0, SOV[2] - 44], [SOV[0], 14, SOV[2]], pushK(f, 390, 0.0012), { fov: 42 });
const S4b = (f: number) => { const y = sovRise(T(f)); return dolly([SOV[0] + 30, 6 + y * 0.4, SOV[2] - 40], [SOV[0], 14 + y * 0.8, SOV[2]], pushK(f, 429, 0.0015), { fov: 44, roll: 0.03 }); };
const S5a = (f: number) => local(SPUT_R, sputTh(5, T(f)), [0.2, 0.6, 2.9], [0, 0.55, 0.9], pushK(f, 461, 0.003, 0.006, 25), { fov: 36 });
const S6a = (f: number) => dolly([16, 3.2, 20], [-1, 5.5, 2], pushK(f, 496, 0.0018), { fov: 44 });
const S6b = (f: number) => dolly([4.2, 0.9, -4.6], [0, 12, 0], pushK(f, 549, 0.0016), { fov: 52, roll: 0.05 });
const S6c = (f: number) => dolly([TABLE[0] + 0.5, 1.3, TABLE[2] - 1.0], [TABLE[0] + 0.03, 1.04, TABLE[2]], pushK(f, 600, 0.003, 0.006, 25), { fov: 38, roll: -0.03 });
const S7a = (f: number) => zoom(PCAM, [0.4, 7, 0], pushK(f, 625, 0.0015), { fov: 38 });
const S7b = (f: number) => dolly([6.2, 1.2, -6.2], [0, 2.2, 0], pushK(f, 656, 0.0022, 0.004, 30), { fov: 46, roll: 0.03 });
const S7c = (f: number) => zoom(PCAM, [0.3, 6.5, 0], pushK(f, 740, 0.0012), { fov: 50 });
const S8a = (f: number) => { const p = flungAt(T(f)); return { pos: [PRESS[0] - 6, 3.0, PRESS[2] - 12] as V3, look: [p[0] * 0.6 + 2, 2 + p[1] * 0.7, p[2] * 0.6] as V3, fov: 46 }; };
const S8b = (f: number) => dolly([LAND[0] + 0.85, 0.62, LAND[2] - 1.3], [LAND[0], 0.24, LAND[2] + 0.15], pushK(f, 845, 0.003, 0.006, 25), { fov: 38, roll: 0.035 });
const S9a = (f: number) => dolly([9, 2.2, -12], [0, 2.2, 0], pushK(f, 906, 0.0022), { fov: 44 });
const S10a = (f: number) => dolly([UN[0] + 2, 6.5, UN[2] - 16], [UN[0], 2.2, UN[2] + 4], pushK(f, 1001, 0.002), { fov: 46 });
const S10b = (f: number) => dolly([UN[0] - 1.2, 1.55, UN[2] - 2.0], [UN[0] + 0.9, 1.35, UN[2] + 1.0], pushK(f, 1038, 0.0025), { fov: 40 });
const S10c = (f: number) => dolly([UN[0] + 3.0, 1.55, UN[2] + 0.4], [UN[0] + 1.3, 1.5, UN[2] - 0.9], pushK(f, 1120, 0.003, 0.007, 25), { fov: 36, roll: -0.04 });
const MW: V3 = [MINI[0], MINI[1] + 1.0, MINI[2]];
const S11a = (f: number) => dolly([MINI[0] + 2.0, MINI[1] + 9.5, MINI[2] + 9.5], [MINI[0] + 0.3, MINI[1] + 7.6, MINI[2]], pushK(f, 1149, 0.002), { fov: 44 });
const S11b = (f: number) => dolly([MINI[0] + 3, MINI[1] + 3, MINI[2] + 50], MW, pushK(f, 1240, 0.0012), { fov: 40 });
const S11c = (f: number) => dolly([MINI[0] - 3.2, MINI[1] + 8.4, MINI[2] + 4.8], [MINI[0] + 0.1, MINI[1] + 7.9, MINI[2] + 0.3], pushK(f, 1418, 0.003, 0.007, 25), { fov: 40, roll: 0.04 });
const S12a = (f: number) => dolly([MINI[0] - 2, MINI[1] + 4, MINI[2] + 48], MW, pushK(f, 1451, 0.0015), { fov: 40 });
const S13a = (f: number) => local(LOW_R, sputTh(13, T(f)), [-4.2, 1.5, 5.4], [0.4, -0.3, 0], pushK(f, 1497, 0.0022), { fov: 44 });
const S13b = (f: number) => local(LOW_R, sputTh(13, T(f)), [-10, 4, 14], [1.5, -1.5, 0], pushK(f, 1560, 0.0015), { fov: 46 });
const S14a = (f: number) => { const y = rocketAt(14, T(f)).y; return zoom(PCAM, [0.4, 8 + y * 0.9, 0], pushK(f, 1592, 0.0016), { fov: 42 }); };
const S15a = (f: number) => local(VAN_R, vanTh(15, T(f)), [-4.6, 3.2, 7.5], [0, -1.6, 0], pushK(f, 1690, 0.0025), { fov: 46 });
const S16a = (f: number) => dolly([PODIUM[0] + 0.9, 1.55, PODIUM[2] - 2.4], [PODIUM[0] - 0.1, 1.55, PODIUM[2] + 1.25], pushK(f, 1728, 0.0025, 0.006, 30), { fov: 38, roll: 0.03 });
const S17a = (f: number) => local(VAN_R, vanTh(17, T(f)), [-1.0, 1.1, 2.3], [0, -0.35, 0], pushK(f, 1800, 0.002), { fov: 40 });
const S17b = (f: number) => local(VAN_R, vanTh(17, T(f)), [-2.6, 2.4, 4.8], [0.2, -0.8, 0], pushK(f, 1844, 0.0025, 0.005, 30), { fov: 40, roll: -0.03 });
const S17c = (f: number) => local(VAN_R, vanTh(17, T(f)), [-60, 130, 380], [0, -120, 0], 1, { fov: 50 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 126, cut: true, s: S1b }],
  2: [{ f: 160, s: S2a }, { f: 284, dur: 26, s: S2b }],
  3: [{ f: 305, s: S3a }, { f: 352, dur: 30, s: S3b }],
  4: [{ f: 390, s: S4a }, { f: 429, dur: 30, s: S4b }],
  5: [{ f: 461, s: S5a }],
  6: [{ f: 496, s: S6a }, { f: 549, cut: true, s: S6b }, { f: 600, cut: true, s: S6c }],
  7: [{ f: 625, s: S7a }, { f: 656, cut: true, s: S7b }, { f: 740, cut: true, s: S7c }],
  8: [{ f: 776, s: S8a }, { f: 845, cut: true, s: S8b }],
  9: [{ f: 906, s: S9a }],
  10: [{ f: 1001, s: S10a }, { f: 1038, cut: true, s: S10b }, { f: 1120, cut: true, s: S10c }],
  11: [{ f: 1149, s: S11a }, { f: 1240, cut: true, s: S11b }, { f: 1418, cut: true, s: S11c }],
  12: [{ f: 1451, s: S12a }],
  13: [{ f: 1497, s: S13a }, { f: 1556, dur: 30, s: S13b }],
  14: [{ f: 1591, s: S14a }],
  15: [{ f: 1690, s: S15a }],
  16: [{ f: 1728, s: S16a }],
  17: [{ f: 1800, s: S17a }, { f: 1844, cut: true, s: S17b }, { f: 1924, dur: 80, s: S17c }],
};
/** the R-7 on the steppe pad, lifting at "launched" (f 429) */
export const sovRise = (t: number) => { const u = Math.max(0, t - 431 / FPS); return 0.5 * 4.5 * u * u; };
void add; void RT;

/** impact kicks [time s, gain]: the image offset flips sign every frame and decays over 7 f */
const KICKS: [number, number][] = [[666 / FPS, 0.4], [747 / FPS, 1.0], [850 / FPS, 0.35], [1428 / FPS, 0.6], [1629 / FPS, 0.5], [1771 / FPS, 0.3]];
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
  { f: 0, cInf: 7 }, // press + rocket
  { f: 126, cInf: 12 }, // rocket base CU
  { f: 160, cInf: 6 }, // Sputnik
  { f: 284, cInf: 11 },
  { f: 309, cInf: 9 }, // yard
  { f: 352, cInf: 0 },
  { f: 394, cInf: 0 }, // R-7 wide
  { f: 461, cInf: 12 }, // the dog CU
  { f: 500, cInf: 0 }, // pad wide
  { f: 549, cInf: 6 },
  { f: 600, cInf: 13 }, // grapefruit CU
  { f: 625, cInf: 6 },
  { f: 656, cInf: 11 },
  { f: 740, cInf: 0 }, // fireball wide
  { f: 776, cInf: 0 },
  { f: 845, cInf: 14 }, // the ball in the bushes
  { f: 906, cInf: 9, focus: (f) => { const c = camAt(9, f), d = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], n = Math.hypot(...d); return [c.pos[0] + d[0] / n * 3.2, c.pos[1] + d[1] / n * 3.2, c.pos[2] + d[2] / n * 3.2]; } }, // newspapers over the wreck
  { f: 1005, cInf: 0 }, // UN wide
  { f: 1038, cInf: 11 },
  { f: 1120, cInf: 13 },
  { f: 1153, cInf: 8 }, // kid on the planet
  { f: 1240, cInf: 0 },
  { f: 1418, cInf: 12 },
  { f: 1451, cInf: 0 },
  { f: 1497, cInf: 6 },
  { f: 1556, dur: 30, cInf: 0 },
  { f: 1596, cInf: 0 }, // launch
  { f: 1690, cInf: 5 },
  { f: 1732, cInf: 12 }, // Khrushchev
  { f: 1804, cInf: 8 },
  { f: 1924, dur: 60, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
