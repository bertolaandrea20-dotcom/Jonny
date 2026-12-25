// Cast for "Mayor Biscuit": outfits for toon.ts bodies (townsfolk, the boy, clerks, councillors, the rival, critics,
// men in black), Biscuit the hamster mayor himself, and the short's effect cards (Zzz, ballots, the coin, sunflower
// seeds, confetti, a fly, the jackhammer, a tumbleweed, cobwebs, the phone ring). Same Pen API and plum ink.
import { Pen, Outfit, INK, SKIN, SKINS, mul, mix, KID } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;

// ---------------- outfits ----------------
export const folk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9", "#c9a24a", "#4a7a8a"];
  const o: Outfit = { jacket: coats[v % 8], pants: ["#3b3f52", "#5a4a3a", "#2f3a52"][v % 3], boots: "#4a3426", skin: SKINS[v % 4], buttons: "#e8d8b0" };
  if (v % 3 === 1) return { ...o, hat: "hair", hair: ["#c98a3a", "#5a3b2a", "#24201c", "#b8a070"][v % 4], dress: ["#d9a441", "#c25a7a", "#5a8fc2", "#6aa86a"][v % 4] };
  if (v % 3 === 2) return { ...o, hat: "cap", cap: ["#2f6a43", "#8c3b4a", "#3f6fb5"][v % 3], moustache: v % 4 === 2 ? "#5a3b2a" : undefined };
  return { ...o, hat: "hair", hair: ["#5a3b2a", "#9a9a9a", "#24201c", "#c98a3a"][v % 4], moustache: v % 5 === 0 ? "#4a3426" : undefined };
};
export const BOY: Outfit = { ...KID, jacket: "#3f8fd2", cap: "#f2b632", skin: SKIN };
export const clerk = (v = 0): Outfit => ({ jacket: ["#f2f1ea", "#e8dcc4"][v % 2], pants: "#3e434c", boots: "#2a2228", hat: "hair", hair: ["#9a9a9a", "#5a3b2a"][v % 2], buttons: "#8a8274", sash: "#2f5a9a", skin: SKINS[(v + 1) % 4], moustache: v % 2 ? undefined : "#6a6a6a" });
export const councillor = (v = 0, old = 0): Outfit => ({
  jacket: ["#2b3a63", "#3a3a44", "#5a3a2a", "#2f4a3a"][v % 4], pants: "#2c2c34", boots: "#1c1a20", hat: "hair", hair: ["#9a9a9a", "#d8d8d8", "#5a3b2a", "#24201c"][v % 4],
  buttons: "#d9d2c0", sash: ["#c0353a", "#d9b04a", "#2f5a9a"][v % 3], skin: SKINS[v % 4], build: v % 3 === 0 ? "stout" : "adult",
  moustache: v % 4 === 1 ? "#6a6a6a" : undefined, beard: old ? "#e8e6e0" : undefined, beardLen: old ? 0.8 + 0.6 * old * (1 + (v % 3) * 0.3) : undefined,
});
export const RIVAL: Outfit = { jacket: "#6a2a3a", pants: "#2c2c34", boots: "#1c1a20", hat: "hair", hair: "#24201c", buttons: "#e8c45a", sash: "#e8c45a", skin: "#f7cfae", build: "stout", moustache: "#24201c" };
export const critic = (v = 0): Outfit => ({ jacket: ["#5a5a62", "#6a5a4a", "#3a4a5a"][v % 3], pants: "#2c2c34", boots: "#1c1a20", hat: v % 2 ? "fedora" : "hair", cap: "#3e3a36", hair: "#5a3b2a", buttons: "#c9c4b4", skin: SKINS[(v + 2) % 4], build: v % 2 ? "stout" : "adult", moustache: v % 3 === 0 ? "#3a2a22" : undefined });
export const MIB = (v = 0): Outfit => ({ jacket: "#16161c", pants: "#16161c", boots: "#0e0e12", hat: v % 2 ? "fedora" : "hair", cap: "#16161c", hair: "#24201c", buttons: "#3a3a44", sash: "#2a2a30", skin: SKINS[(v + 1) % 4], shades: true });
export const WORKER: Outfit = { jacket: "#f07a2a", pants: "#3b5b9a", boots: "#4a3426", hat: "cap", cap: "#f2c443", skin: SKINS[2], moustache: "#5a3b2a", build: "stout" };

// ---------------- Biscuit, 400 x 400 card (ground point 200, 385) ----------------
export type Ham = {
  pose?: "sit" | "sleep" | "run" | "bite";
  lid?: number; // 0 open .. 1 shut
  mouth?: "closed" | "open" | "chew" | "smile";
  chew?: number; // chewing phase 0..1
  cheeks?: number; // 0..1 stuffed
  round?: number; // 0..1 spherical
  wave?: number; // right paw up 0..1
  chain?: boolean;
  mic?: boolean;
  papers?: number; // budget stack left 0..1
  look?: number; // eye shift -1..1
  phase?: number; // run cycle
  wide?: boolean; // big shocked eyes
};
const FUR = "#e8954a", FUR_D = "#c8743a", BELLY = "#fbf3e6", PINK = "#f2a3a8", GOLD = "#f2c443";
export const biscuit = (p: Pen, o: Ham) => {
  const { pose = "sit", lid = 0, mouth = "closed", chew = 0, cheeks = 0, round = 0, wave = 0, chain = true, mic = false, papers = -1, look = 0, phase = 0, wide = false } = o;
  if (pose === "sleep") return biscuitSleep(p, chain);
  if (pose === "run") return biscuitRun(p, phase, lid);
  const lean = pose === "bite" ? 1 : 0;
  // budget stack beside him (left)
  if (papers >= 0) {
    const n = Math.round(10 * papers);
    for (let i = 0; i < n; i++) p.poly([[34, 380 - i * 9], [124, 380 - i * 9], [126, 372 - i * 9], [36, 372 - i * 9]], i % 3 === 2 ? "#f2e7c8" : "#fbfaf4", 4);
  }
  // mic stand at the right
  if (mic) {
    const hx = lean ? 268 : 318, hy = lean ? 218 : 230;
    p.stroke([[330, 385], [338, 320], [hx + 6, hy + 40]], 12);
    p.stroke([[330, 385], [338, 320], [hx + 6, hy + 40]], 6, "#8a8c96");
    p.ell(330, 383, 34, 8, "#3a3a44", 5);
    if (!lean) p.ell(hx, hy, 18, 26, "#2a2a30", 6, 0, 360, 20);
  }
  const R = 1 + 0.5 * round;
  const bw = 104 * R, bh = 98 * (1 + 0.35 * round), by = 385 - bh;
  p.g.save();
  if (lean) { p.g.translate(200, 385); p.g.rotate(rad(16)); p.g.translate(-200, -385); }
  // feet, body, belly
  for (const s of [-1, 1]) p.ell(200 + s * 48 * R, 378, 26, 12, PINK, 6);
  p.ell(200, by, bw, bh, FUR, 10);
  p.ell(200, by + 18, bw * 0.66, bh * 0.72, BELLY, 0);
  // head
  const hy = by - bh * (0.62 - 0.3 * round), hw = 86 + 10 * round, hhh = 72 + 6 * round;
  for (const s of [-1, 1]) { p.ell(200 + s * 60, hy - 58, 24, 22, FUR_D, 8); p.ell(200 + s * 60, hy - 56, 12, 11, PINK, 0); }
  p.ell(200, hy, hw, hhh, FUR, 10);
  p.ell(200, hy + 22, hw * 0.62, hhh * 0.6, BELLY, 0);
  p.ell(200, hy - 30, 14, 26, BELLY, 0);
  // cheek pouches
  if (cheeks > 0.02) for (const s of [-1, 1]) {
    const cw = 24 + 62 * cheeks, ch = 20 + 46 * cheeks;
    p.ell(200 + s * (hw * 0.62 + cw * 0.35), hy + 24, cw, ch, FUR, 9);
    p.ell(200 + s * (hw * 0.62 + cw * 0.35), hy + 34, cw * 0.7, ch * 0.62, BELLY, 0);
  }
  // eyes
  const ex = 34, ey = hy - 6, sh = look * 4;
  for (const s of [-1, 1]) {
    if (lid >= 0.75) p.arc(200 + s * ex, ey, 11, 6, 10, 170, 6);
    else if (wide) { p.ell(200 + s * ex, ey, 17, 20, "#ffffff", 5); p.ell(200 + s * ex + sh, ey + 2, 8, 10, INK, 0); }
    else { p.ell(200 + s * ex + sh, ey, 11, 13 * (1 - lid * 0.8), INK, 0); if (lid > 0.2) p.stroke([[200 + s * ex - 13, ey - 13 * (1 - lid) + 2], [200 + s * ex + 13, ey - 13 * (1 - lid) + 2]], 5); }
  }
  // nose, mouth, teeth, whiskers
  const ny = hy + 16;
  p.poly([[192, ny - 4], [208, ny - 4], [200, ny + 6]], PINK, 4);
  const cj = mouth === "chew" ? Math.sin(chew * Math.PI * 2) : 0;
  if (lean) {
    p.ell(200, ny + 30, 30, 24, "#6a2a3a", 7);
    p.poly([[190, ny + 8], [199, ny + 8], [199, ny + 22], [190, ny + 22]], "#ffffff", 3); p.poly([[201, ny + 8], [210, ny + 8], [210, ny + 22], [201, ny + 22]], "#ffffff", 3);
    p.ell(204, ny + 34, 18, 24, "#2a2a30", 6, 0, 360, 20); // the mic head, in his mouth
  } else if (mouth === "open") {
    p.ell(200, ny + 22, 16, 14, "#6a2a3a", 6);
    p.poly([[191, ny + 8], [199, ny + 8], [199, ny + 20], [191, ny + 20]], "#ffffff", 3); p.poly([[201, ny + 8], [209, ny + 8], [209, ny + 20], [201, ny + 20]], "#ffffff", 3);
  } else {
    const dy = 2 * cj;
    p.stroke([[200, ny + 6], [200, ny + 12 + dy]], 4);
    p.arc(190 + cj, ny + 12 + dy, 10, 7, 10, 170, 4); p.arc(210 - cj, ny + 12 + dy, 10, 7, 10, 170, 4);
    p.poly([[193, ny + 17 + dy], [207, ny + 17 + dy], [207, ny + 25 + dy], [193, ny + 25 + dy]], "#ffffff", 3);
    if (mouth === "smile") p.arc(200, ny + 10, 22, 12, 20, 160, 4);
  }
  for (const s of [-1, 1]) for (const a of [-12, 0, 12]) { const b = rad(a), x0 = 200 + s * 30; p.stroke([[x0, ny + 4], [x0 + s * 52 * Math.cos(b), ny + 4 + 52 * Math.sin(b)]], 3); }
  // paws (the right one waves)
  const py = by + 44;
  p.ell(200 - 30 * R, py, 17, 14, PINK, 6);
  if (wave > 0.05) { const a = rad(-20 - 120 * wave), sx = 200 + 78 * R, sy = by - 10; p.stroke([[sx, sy], [sx + 50 * Math.cos(a), sy + 50 * Math.sin(a)]], 24, INK); p.stroke([[sx, sy], [sx + 50 * Math.cos(a), sy + 50 * Math.sin(a)]], 16, FUR); p.ell(sx + 58 * Math.cos(a), sy + 58 * Math.sin(a), 17, 15, PINK, 6); }
  else p.ell(200 + 30 * R, py, 17, 14, PINK, 6);
  // mayoral chain and medallion
  if (chain) {
    const y0 = by + 4; const pts: P2[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([200 - 64 * R + 128 * R * u, y0 + 34 * Math.sin(Math.PI * u)]); }
    p.stroke(pts, 13); p.stroke(pts, 7, GOLD);
    p.ell(200, y0 + 48, 20, 20, GOLD, 6); p.ell(200, y0 + 48, 8, 8, "#d9842a", 0);
  }
  p.g.restore();
};
const biscuitSleep = (p: Pen, chain: boolean) => {
  p.ell(220, 335, 130, 52, FUR, 10);
  p.ell(240, 352, 80, 26, BELLY, 0);
  p.ell(110, 330, 62, 50, FUR, 10); // head tucked at the left
  p.ell(96, 345, 34, 26, BELLY, 0);
  p.ell(126, 288, 18, 16, FUR_D, 7); p.ell(126, 290, 9, 8, PINK, 0);
  p.arc(108, 322, 12, 7, 200, 340, 6); // closed eye
  p.poly([[64, 336], [76, 330], [74, 344]], PINK, 4);
  for (const a of [-10, 8]) { const b = rad(180 + a); p.stroke([[78, 342], [78 + 40 * Math.cos(b), 342 + 40 * Math.sin(b)]], 3); }
  p.ell(140, 372, 20, 12, PINK, 5); p.ell(300, 376, 22, 10, PINK, 5);
  if (chain) { const pts: P2[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([150 + 80 * u, 300 + 40 * Math.sin(Math.PI * u)]); } p.stroke(pts, 12); p.stroke(pts, 6, GOLD); p.ell(196, 345, 14, 14, GOLD, 5); }
};
/** side view, running right; phase 0..1 */
const biscuitRun = (p: Pen, phase: number, lid: number) => {
  const a = phase * Math.PI * 2, bob = 6 * Math.sin(2 * a);
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, k = a + i * Math.PI / 2; p.ell(150 + 100 * (i > 1 ? 1 : 0) + 30 * Math.cos(k) * s, 372 - 8 * Math.max(0, Math.sin(k)), 20, 10, PINK, 5); }
  p.ell(200, 300 + bob, 110, 72, FUR, 10);
  p.ell(200, 330 + bob, 76, 34, BELLY, 0);
  p.ell(300, 268 + bob, 62, 56, FUR, 10);
  p.ell(322, 288 + bob, 36, 26, BELLY, 0);
  p.ell(282, 222 + bob, 18, 16, FUR_D, 7); p.ell(282, 224 + bob, 9, 8, PINK, 0);
  if (lid >= 0.75) p.arc(310, 258 + bob, 9, 5, 10, 170, 5); else p.ell(312, 258 + bob, 9, 11, INK, 0);
  p.poly([[354, 270 + bob], [362, 276 + bob], [352, 282 + bob]], PINK, 4);
  for (const k of [-8, 6]) { const b = rad(k); p.stroke([[344, 282 + bob], [344 + 44 * Math.cos(b), 282 + bob + 44 * Math.sin(b)]], 3); }
  p.ell(92, 300 + bob, 10, 8, FUR_D, 5);
  for (let i = 0; i < 3; i++) p.stroke([[40 - i * 6, 250 + i * 40], [80 - i * 6, 250 + i * 40]], 6);
};

// ---------------- effect cards ----------------
/** three Zs drifting up, 300 x 400, u 0..1 */
export const fxZzz = (p: Pen, u: number) => {
  for (let k = 0; k < 3; k++) {
    const v = (u + k / 3) % 1, s = 30 + 46 * v, x = 90 + 120 * v + 20 * Math.sin(v * 7), y = 360 - 300 * v, a = 1 - Math.max(0, (v - 0.7) / 0.3);
    p.g.globalAlpha = a;
    p.poly([[x - s, y - s], [x + s, y - s], [x - s * 0.35, y + s * 0.55], [x + s, y + s * 0.55], [x + s, y + s], [x - s, y + s], [x + s * 0.35, y - s * 0.45], [x - s, y - s * 0.45]], "#f4f6ff", 8);
  }
  p.g.globalAlpha = 1;
};
/** a ballot slip, 500 x 340: grey lines (no text), a box with a doodled hamster face, d 0..1 how much is drawn */
export const fxBallot = (p: Pen, d = 1) => {
  p.poly([[16, 16], [484, 16], [484, 324], [16, 324]], "#fbfaf4", 10);
  for (let i = 0; i < 3; i++) p.stroke([[50, 70 + i * 34], [300 - i * 40, 70 + i * 34]], 9, "#a8a294");
  for (let i = 0; i < 2; i++) { p.poly([[50, 190 + i * 70], [100, 190 + i * 70], [100, 240 + i * 70], [50, 240 + i * 70]], null, 6); p.stroke([[120, 215 + i * 70], [250, 215 + i * 70]], 9, "#a8a294"); }
  // the doodle: a hamster face in the margin, drawn in pencil
  const c = "#3a3446";
  if (d > 0) p.arc(380, 200, 70, 62, 0, 360 * Math.min(1, d / 0.4), 7, c);
  if (d > 0.4) { p.arc(328, 150, 18, 16, 0, 360, 6, c); p.arc(432, 150, 18, 16, 0, 360, 6, c); }
  if (d > 0.55) { p.dot(356, 192, 9, c); p.dot(404, 192, 9, c); }
  if (d > 0.7) { p.poly([[372, 208], [388, 208], [380, 218]], c, 0); p.stroke([[326, 222], [296, 214]], 4, c); p.stroke([[434, 222], [464, 214]], 4, c); }
  if (d > 0.85) { p.stroke([[54, 194], [96, 236]], 9, c); p.stroke([[96, 194], [54, 236]], 9, c); }
};
/** pencil, 120 x 500 (tip at the bottom) */
export const fxPencil = (p: Pen) => {
  p.poly([[40, 20], [80, 20], [80, 400], [60, 470], [40, 400]], "#f2c443", 8);
  p.poly([[40, 400], [80, 400], [60, 470]], "#f0d8b0", 6); p.poly([[54, 450], [66, 450], [60, 470]], "#2a2028", 0);
  p.poly([[40, 20], [80, 20], [80, 60], [40, 60]], "#f2a3a8", 6);
};
/** a big gold coin, 500 x 500; split 0..1 separates the halves */
export const fxCoin = (p: Pen, split = 0) => {
  const half = (s: number) => {
    p.g.save(); p.g.translate(250 + s * 90 * split, 250 + 30 * split * split); p.g.rotate(s * 0.5 * split);
    p.g.beginPath(); p.g.rect(s < 0 ? -240 : 0, -240, 240, 480); p.g.clip();
    p.ell(0, 0, 200, 200, "#f2b632", 12); p.ell(0, 0, 160, 160, "#f7cc5a", 6);
    p.ell(0, -6, 60, 70, "#e09a3a", 6); p.ell(-24, -10, 8, 8, INK, 0); p.ell(24, -10, 8, 8, INK, 0); p.ell(-40, -64, 16, 14, "#e09a3a", 5); p.ell(40, -64, 16, 14, "#e09a3a", 5);
    p.g.restore();
  };
  half(-1); half(1);
  if (split > 0.02 && split < 0.5) p.stroke([[250, 20], [250, 480]], 10, "#fff6d0");
};
/** a sunflower seed, 120 x 200 */
export const fxSeed = (p: Pen) => {
  p.poly([[60, 10], [100, 70], [90, 170], [60, 192], [30, 170], [20, 70]], "#3a3236", 8);
  p.stroke([[50, 30], [44, 170]], 7, "#f4f1ea"); p.stroke([[72, 30], [78, 170]], 7, "#f4f1ea");
};
/** confetti scrap, 120 x 80 */
export const fxConfetti = (p: Pen, col: string) => { p.poly([[10, 20], [110, 10], [104, 64], [16, 70]], col, 5); };
/** a fly, 200 x 160 */
export const fxFly = (p: Pen, flap: number) => {
  const w = 30 + 20 * flap;
  p.ell(70, 60 - w * 0.3, 34, w, "rgba(220,235,255,0.75)", 4, 0, 360, -25); p.ell(130, 60 - w * 0.3, 34, w, "rgba(220,235,255,0.75)", 4, 0, 360, 25);
  p.ell(100, 95, 34, 26, "#2a2830", 6); p.ell(132, 88, 16, 16, "#2a2830", 5); p.ell(138, 84, 6, 6, "#c8322b", 0);
};
/** a jackhammer leaning, 240 x 600 (ground at the bottom) */
export const fxJackhammer = (p: Pen) => {
  p.poly([[40, 40], [200, 40], [200, 80], [40, 80]], "#3a3a44", 8);
  p.poly([[90, 80], [150, 80], [150, 360], [90, 360]], "#e8b02a", 9);
  p.poly([[100, 360], [140, 360], [134, 560], [120, 590], [106, 560]], "#8a8c96", 8);
  p.stroke([[120, 120], [120, 320]], 6, "#c8902a");
};
/** a tumbleweed, 400 x 400, rot in radians */
export const fxTumbleweed = (p: Pen, rot: number) => {
  p.g.save(); p.g.translate(200, 200); p.g.rotate(rot); p.g.translate(-200, -200);
  for (let i = 0; i < 16; i++) { const a = i * 0.73, r = 150; p.arc(200 + 30 * Math.cos(a * 3), 200 + 30 * Math.sin(a * 2), r * (0.5 + 0.5 * ((i * 7) % 5) / 5), r * 0.6, i * 40, i * 40 + 220, 9, i % 2 ? "#8a6a3a" : "#a8845a"); }
  p.g.restore();
};
/** a corner cobweb, 400 x 400 */
export const fxCobweb = (p: Pen) => {
  const c = "rgba(245,245,250,0.9)";
  for (let i = 0; i <= 6; i++) { const a = rad(i * 15); p.stroke([[0, 0], [380 * Math.cos(a), 380 * Math.sin(a)]], 4, c); }
  for (let r = 60; r < 380; r += 60) { const pts: P2[] = []; for (let i = 0; i <= 6; i++) { const a = rad(i * 15), rr = r - 12 * Math.sin(i * 1.9); pts.push([rr * Math.cos(a), rr * Math.sin(a)]); } p.stroke(pts, 3, c); }
};
/** phone ring: jagged arcs both sides, 500 x 300, t 0..1 */
export const fxRing = (p: Pen, t: number) => {
  for (let k = 0; k < 2; k++) {
    const u = (t + k / 2) % 1, r = 60 + 150 * u, a = 1 - u;
    for (const s of [-1, 1]) {
      const pts: P2[] = []; for (let i = 0; i <= 8; i++) { const an = rad((s < 0 ? 180 : 0) - 40 + i * 10), rr = r + (i % 2 ? 12 : -12); pts.push([250 + Math.cos(an) * rr, 150 + Math.sin(an) * rr]); }
      p.g.globalAlpha = a; p.stroke(pts, 16); p.stroke(pts, 8, "#ffe36a");
    }
  }
  p.g.globalAlpha = 1;
};
/** big sweat drop, 160 x 220 */
export const fxSweat = (p: Pen) => {
  p.poly([[80, 20], [130, 130], [120, 180], [80, 205], [40, 180], [30, 130]], "#9fd4ff", 10);
  p.ell(66, 150, 12, 20, "#e6f5ff", 0);
};
/** an angry speech scribble, 400 x 300 (shouting) */
export const fxShout = (p: Pen, t: number) => {
  const pts: P2[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 90 : 130 + 10 * Math.sin(t * 20 + i); pts.push([200 + Math.cos(a) * r * 1.3, 150 + Math.sin(a) * r * 0.9]); }
  p.poly(pts, "#fff3b0", 9);
  p.poly([[150, 110], [170, 160], [160, 160], [175, 200], [140, 145], [152, 145]], "#e2453c", 4);
  p.ell(225, 150, 10, 34, "#e2453c", 4); p.ell(225, 200, 10, 10, "#e2453c", 4);
  p.ell(265, 150, 10, 34, "#e2453c", 4); p.ell(265, 200, 10, 10, "#e2453c", 4);
};
export { mix, mul, INK };

// ======================= Grandpa's Rocket =======================
export const GRANDPA = (o: Partial<Outfit> = {}): Outfit => ({
  jacket: "#b8865a", pants: "#6a6a72", boots: "#7b4aa8", hat: "fringe", hair: "#f2f0ea", moustache: "#f2f0ea", glasses: true,
  buttons: "#5a3b2a", skin: "#f7d2b4", build: "stout", ...o,
});
export const GRANDMA: Outfit = { jacket: "#8a5aa8", pants: "#5a4a5a", boots: "#5a3b2a", hat: "hair", hair: "#d8d6d0", bun: true, glasses: true,
  dress: "#6f8fc2", skin: "#f7d6bc", buttons: "#f4f1ea" };
export const guest = (v = 0): Outfit => {
  const coats = ["#e2453c", "#3f8fd2", "#5aa83c", "#f2b632", "#c25a7a", "#2f9a9a", "#7b5ac9", "#f07a2a"];
  const o: Outfit = { jacket: coats[v % 8], pants: ["#3b5b9a", "#f4f1ea", "#5a4a3a"][v % 3], boots: "#4a3426", skin: SKINS[v % 4], hat: "party", cap: coats[(v + 3) % 8], buttons: "#f4f1ea" };
  return v % 2 ? { ...o, hair: "#5a3b2a", dress: ["#f2a3c8", "#9fd4ff", "#f2e27a", "#b8e6a0"][v % 4] } : o;
};
export const BRIDE: Outfit = { jacket: "#fbfaf4", pants: "#fbfaf4", boots: "#f4f1ea", hat: "hair", hair: "#c98a3a", bun: true, dress: "#fbfaf4", skin: SKINS[1], buttons: "#f4f1ea" };
export const GROOM: Outfit = { jacket: "#2a2a34", pants: "#2a2a34", boots: "#16161c", hat: "hair", hair: "#8a5a34", buttons: "#f4f1ea", sash: "#c8402e", skin: SKINS[2] };
export const PRIEST: Outfit = { jacket: "#1c1a20", pants: "#1c1a20", boots: "#16161c", hat: "fringe", hair: "#9a9a9a", buttons: "#f4f1ea", sash: "#f4f1ea", skin: SKINS[0], build: "stout", glasses: true };
export const DOCTOR: Outfit = { jacket: "#f4f6f8", pants: "#3e6a8a", boots: "#2a2228", hat: "hair", hair: "#5a3b2a", buttons: "#c9ccd2", skin: SKINS[3], moustache: "#3a2a22" };

// ---------------- the cat, 400 x 400 card (ground point 200, 385) ----------------
export type Cat = { squash?: number; mood?: "calm" | "offended" | "shock"; lid?: number; tail?: number };
const CAT_F = "#f0a04a", CAT_D = "#c8743a", CAT_W = "#fbf3e6";
export const cat = (p: Pen, o: Cat) => {
  const { squash = 0, mood = "calm", lid = 0, tail = 0 } = o;
  const sx = 1 + 0.9 * squash, sy = 1 - 0.78 * squash;
  const g = p.g; g.save(); g.translate(200, 385); g.scale(sx, sy); g.translate(-200, -385);
  // tail
  const tw = Math.sin(tail * Math.PI * 2) * 20;
  p.stroke([[262, 370], [318, 352], [336 + tw, 300], [322 + tw, 262]], 34);
  p.stroke([[262, 370], [318, 352], [336 + tw, 300], [322 + tw, 262]], 24, CAT_F);
  for (const k of [0.45, 0.75]) p.stroke([[300 + 30 * k + tw * k, 360 - 90 * k], [324 + 18 * k + tw * k, 356 - 90 * k]], 7, CAT_D);
  // body (pear) and white chest
  p.ell(200, 300, 96, 88, CAT_F, 9);
  p.ell(200, 318, 50, 58, CAT_W, 0);
  for (const s of [-1, 1]) p.ell(200 + s * 44, 378, 30, 14, CAT_W, 7);
  for (let i = 0; i < 3; i++) p.arc(200, 248 + i * 10, 80 - i * 4, 30, 200, 340, 7, CAT_D);
  // head
  const hy = 190;
  for (const s of [-1, 1]) { p.poly([[200 + s * 34, hy - 50], [200 + s * 82, hy - 96], [200 + s * 88, hy - 28]], CAT_F, 8); p.poly([[200 + s * 50, hy - 50], [200 + s * 78, hy - 80], [200 + s * 80, hy - 40]], "#f2a3a8", 0); }
  p.ell(200, hy, 96, 76, CAT_F, 9);
  for (const s of [-1, 1]) p.stroke([[200 + s * 10, hy - 72], [200 + s * 14, hy - 44]], 7, CAT_D);
  p.ell(200, hy + 30, 46, 30, CAT_W, 0);
  // eyes
  for (const s of [-1, 1]) {
    const ex = 200 + s * 40, ey = hy - 8;
    if (squash > 0.5) { p.stroke([[ex - 12, ey - 12], [ex + 12, ey + 12]], 6); p.stroke([[ex - 12, ey + 12], [ex + 12, ey - 12]], 6); continue; }
    if (mood === "shock") { p.ell(ex, ey, 22, 24, "#fbf6d8", 5); p.ell(ex, ey, 6, 14, INK, 0); continue; }
    const shut = mood === "offended" ? Math.max(0.55, lid) : lid;
    if (shut >= 0.9) { p.arc(ex, ey, 14, 6, 10, 170, 6); continue; }
    p.ell(ex, ey, 18, 18, "#c9e27a", 5);
    p.ell(ex, ey, 5, 15, INK, 0);
    if (shut > 0.1) p.poly([[ex - 21, ey - 22], [ex + 21, ey - 22], [ex + 21, ey - 18 + 36 * shut], [ex - 21, ey - 18 + 36 * shut]], CAT_F, 0), p.stroke([[ex - 20, ey - 18 + 36 * shut], [ex + 20, ey - 18 + 36 * shut]], 5);
    if (mood === "offended") p.stroke([[ex - s * 20, ey - 30], [ex + s * 18, ey - 20]], 6);
  }
  // nose, mouth, whiskers
  const ny = hy + 18;
  p.poly([[190, ny - 6], [210, ny - 6], [200, ny + 5]], "#e07a8a", 4);
  if (mood === "offended") p.arc(200, ny + 22, 16, 8, 200, 340, 5);
  else if (mood === "shock" || squash > 0.5) p.ell(200, ny + 20, 9, 11, "#6a2a3a", 5);
  else { p.arc(190, ny + 8, 10, 8, 10, 170, 5); p.arc(210, ny + 8, 10, 8, 10, 170, 5); }
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) p.stroke([[200 + s * 50, ny + 4 + k * 8], [200 + s * 108, ny - 4 + k * 16]], 3.5);
  g.restore();
};

// ---------------- rocket effects ----------------
/** orange soda foam blasting downward from the nozzles: k 0..1 phase, strength s */
export const fxFoam = (p: Pen, k: number) => {
  const n = 9;
  p.poly([[150, 0], [250, 0], [330, 300], [350, 470], [50, 470], [70, 300]], "#f59a2a", 0);
  for (let i = 0; i < n; i++) {
    const a = ((i + k) / n), x = 200 + 150 * Math.sin(i * 2.3 + k * 6) * a, y = 60 + 400 * a, r = 30 + 50 * a;
    p.ell(x, y, r, r * 0.85, i % 2 ? "#ffd08a" : "#fbf3e6", 5);
  }
  p.ell(200, 40, 70, 40, "#fff3d8", 0);
};
/** flame cone: orange outer, yellow inner, white core; k flicker 0..1 */
export const fxFlame = (p: Pen, k: number) => {
  const w = 1 + 0.12 * Math.sin(k * 6.283 * 3);
  p.poly([[110, 0], [290, 0], [200 + 40 * Math.sin(k * 20), 470 * w]], "#f26a1e", 6);
  p.poly([[140, 0], [260, 0], [200 - 25 * Math.sin(k * 17), 330 * w]], "#f8c43a", 0);
  p.poly([[170, 0], [230, 0], [200, 170 * w]], "#fff6d8", 0);
};
/** blue gas ring seen from above-front */
export const fxGas = (p: Pen, k: number) => {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, x = 200 + Math.cos(a) * 120, y = 140 + Math.sin(a) * 40, h = 46 + 16 * Math.sin(k * 30 + i * 2);
    p.poly([[x - 14, y], [x + 14, y], [x, y - h]], "#4a8af0", 3);
    p.poly([[x - 7, y], [x + 7, y], [x, y - h * 0.55]], "#bfe0ff", 0);
  }
};
/** roof tiles and splinters flying out: u 0..1 */
export const fxDebris = (p: Pen, u: number) => {
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i / 15 - 0.5) * 2.6, r = 40 + 200 * u * (0.6 + 0.4 * ((i * 37) % 7) / 7);
    const x = 200 + Math.cos(a) * r, y = 260 + Math.sin(a) * r + 200 * u * u;
    const c = i % 3 ? "#b8644f" : "#8a5a34", s = 14 + (i % 4) * 5;
    p.poly([[x - s, y - s * 0.5], [x + s, y - s * 0.7], [x + s * 0.8, y + s * 0.5], [x - s * 0.9, y + s * 0.4]], c, 4);
  }
  p.ell(200, 280, 120 * (0.4 + u), 60 * (0.4 + u), `rgba(200,190,180,${0.7 * (1 - u)})`, 0);
};
/** dark-grey smoke cloud with an orange heart (failed attempts): u 0..1 */
export const fxBoom = (p: Pen, u: number) => {
  const r = 60 + 140 * Math.min(1, u * 2), a = 1 - Math.max(0, u - 0.4) / 0.6;
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2, x = 200 + Math.cos(t) * r * 0.6, y = 220 + Math.sin(t) * r * 0.5 - 60 * u;
    p.ell(x, y, r * 0.55, r * 0.5, `rgba(90,86,96,${0.9 * a})`, 0);
  }
  p.ell(200, 220 - 60 * u, r * 0.6, r * 0.5, `rgba(110,104,116,${a})`, 0);
  if (u < 0.35) p.ell(200, 230, r * 0.45 * (1 - u * 2), r * 0.4 * (1 - u * 2), "#f8a03a", 0);
};
/** a white bubble rising: soda fizz */
export const fxBubble = (p: Pen) => { p.ell(60, 60, 50, 50, "rgba(255,255,255,0.5)", 6); p.ell(44, 42, 12, 10, "#ffffff", 0); };
/** footprint of a slipper in moon dust */
export const fxPrint = (p: Pen) => { p.ell(60, 120, 40, 100, "rgba(70,68,80,0.55)", 0); };
