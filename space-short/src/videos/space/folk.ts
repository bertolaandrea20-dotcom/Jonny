// Cast for "The Grapefruit That Won": 1957 outfits for toon.ts bodies (reporters, Navy engineers, a dad and kid,
// Soviet engineer and diplomat, the US diplomat, the premier), the dog, and the short's effect cards (radio beeps,
// rocket flame, smoke, fireball, newspapers, folder, grapefruit, burn streak). Same Pen API and plum ink.
import { Pen, Outfit, INK, SKIN, SKINS, mul, mix, KID } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;

// ---------------- outfits ----------------
export const reporter = (v = 0): Outfit => ({
  jacket: ["#7d6f5e", "#5f6a78", "#8a6a4a", "#4f5a6e"][v % 4], pants: ["#4a4440", "#3e434c", "#5a4a3a"][v % 3], boots: "#3a2a22",
  hat: v % 3 === 2 ? "hair" : "fedora", cap: ["#5a5248", "#3e3a36", "#7a6a52"][v % 3], hair: "#3a2a1e", buttons: "#d9d2c0", skin: SKINS[v % 4],
  moustache: v % 4 === 1 ? "#4a3426" : undefined,
});
export const cameraman = (v = 0): Outfit => ({ jacket: ["#c9b892", "#9fb2c4"][v % 2], pants: "#4a4440", boots: "#3a2a22", hat: "cap", cap: ["#3e5a7a", "#7a3a2e"][v % 2], skin: SKINS[(v + 2) % 4] });
export const engineer = (v = 0): Outfit => ({ jacket: "#f2f1ea", pants: ["#3e434c", "#4a4440", "#2f3a52"][v % 3], boots: "#2a2228", hat: "hair", hair: ["#3a2a1e", "#6a4428", "#24201c", "#b8a070"][v % 4],
  belt: "#2a2228", buttons: "#c9c4b4", skin: SKINS[v % 4], sash: v % 2 ? "#2f4a7a" : "#7a2f3a" });
export const sailor = (v = 0): Outfit => ({ jacket: "#f4f4f0", pants: "#f4f4f0", boots: "#2a2228", hat: "dixie", belt: null, buttons: "#2f4a7a", skin: SKINS[(v + 1) % 4], sash: "#1f2f55" });
export const DAD: Outfit = { jacket: "#b0623c", pants: "#56565e", boots: "#3a2a22", hat: "hair", hair: "#5a3b2a", buttons: "#e8d8b0", skin: SKIN };
export const KID_PJ: Outfit = { jacket: "#7fb0e0", pants: "#7fb0e0", boots: "#e9e2d2", hat: "hair", hair: "#c98a3a", build: "kid", skin: SKIN };
export const SOV_ENG: Outfit = { jacket: "#6a6f5a", pants: "#4a4c40", boots: "#2a2228", hat: "ushanka", cap: "#6b5a4a", belt: "#3a3228", buttons: "#c9b46a", skin: "#f5c9a0", moustache: "#5a4030" };
export const SOV_DIP: Outfit = { jacket: "#2c2c34", pants: "#2c2c34", boots: "#1c1a20", hat: "hair", hair: "#24201c", buttons: "#a8a8b0", sash: "#8a2a2a", skin: "#f5c9a0", build: "stout" };
export const US_DIP: Outfit = { jacket: "#2b3a63", pants: "#2b3a63", boots: "#1c1a20", hat: "hair", hair: "#9a9a9a", buttons: "#d9d2c0", sash: "#c0353a", skin: SKIN };
export const PREMIER: Outfit = { jacket: "#2a2a30", pants: "#2a2a30", boots: "#1c1a20", hat: null, buttons: "#e8c45a", sash: "#c0353a", skin: "#f7cfae", build: "stout" };
export const THROWER: Outfit = KID;

// ---------------- the dog (round porthole with a happy dog face), 400 x 400 ----------------
export const fxDog = (p: Pen, wag: number, blink = 0) => {
  p.ell(200, 200, 180, 180, "#9aa4b2", 16); // window ring
  p.ell(200, 200, 140, 140, "#1d2a4a", 10); // dark cabin
  p.g.save(); p.g.beginPath(); p.g.arc(200, 200, 138, 0, Math.PI * 2); p.g.clip();
  const tilt = 8 * wag;
  p.g.translate(200, 230); p.g.rotate(rad(tilt)); p.g.translate(-200, -230);
  p.ell(200, 330, 120, 70, "#f2ece0", 10); // chest
  p.poly([[100, 150], [70, 270], [130, 250]], "#a86a3a", 9); // ears
  p.poly([[300, 150], [330, 270], [270, 250]], "#a86a3a", 9);
  p.ell(200, 220, 95, 85, "#f4efe6", 11); // head
  p.ell(160, 185, 40, 35, "#c8844a", 0); // brown patch over one eye
  p.ell(200, 260, 46, 32, "#ffffff", 0); // muzzle
  const ey = 205;
  if (blink > 0.5) { p.stroke([[150, ey], [178, ey]], 8); p.stroke([[222, ey], [250, ey]], 8); }
  else { p.ell(164, ey, 12, 15, INK, 0); p.ell(236, ey, 12, 15, INK, 0); }
  p.ell(200, 248, 18, 13, INK, 0); // nose
  p.arc(186, 268, 14, 10, 20, 160, 6); p.arc(214, 268, 14, 10, 20, 160, 6);
  p.ell(200, 292, 14, 18, "#e8707a", 5); // tongue
  p.g.restore();
  p.ell(150, 140, 40, 18, "rgba(255,255,255,0.35)", 0, 0, 360, -35); // glass glint
};

// ---------------- props ----------------
/** a grapefruit, 400 x 400 (ground point at the bottom) */
export const fxGrapefruit = (p: Pen) => {
  p.ell(200, 250, 135, 128, "#f4c25a", 12);
  p.ell(165, 205, 55, 38, "#fbe3a0", 0, 0, 360, -30);
  p.ell(200, 128, 10, 7, "#8a7a3a", 4);
  for (let i = 0; i < 18; i++) p.dot(120 + ((i * 53) % 170), 190 + ((i * 37) % 130), 3, "rgba(180,120,40,0.35)");
};
/** manila folder with a red star stamp, 420 x 300 */
export const fxFolder = (p: Pen) => {
  p.poly([[20, 60], [150, 60], [175, 30], [400, 30], [400, 280], [20, 280]], "#e2c486", 10);
  p.stroke([[20, 90], [400, 90]], 5, "#b8955a");
  const cx = 300, cy = 190, pts: P2[] = [];
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 26 : 62, a = rad(k * 36 - 90); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  p.poly(pts, "#c8322b", 6);
  for (let i = 0; i < 4; i++) p.stroke([[50, 130 + i * 30], [200, 130 + i * 30]], 6, "#a08458");
};

// ---------------- effect cards ----------------
/** radio beep: three arcs each side, 500 x 300, t 0..1 (expanding, fading) */
export const fxBeep = (p: Pen, t: number) => {
  for (let k = 0; k < 3; k++) {
    const u = (t + k / 3) % 1, r = 40 + 170 * u, a = 1 - u;
    if (a < 0.05) continue;
    const col = `rgba(255,246,190,${a.toFixed(3)})`;
    for (const s of [-1, 1]) {
      const a0 = s < 0 ? 140 : -40, a1 = s < 0 ? 220 : 40;
      p.arc(250, 150, r, r, a0, a1, 16 * (1 - 0.5 * u) + 6, `rgba(36,23,38,${(a * 0.9).toFixed(3)})`);
      p.arc(250, 150, r, r, a0, a1, 10 * (1 - 0.5 * u) + 2, col);
    }
  }
};
/** rocket exhaust flame, 400 x 900 (nozzle at the top centre), t = flicker phase, k = length 0..1 */
export const fxFlame = (p: Pen, t: number, k = 1) => {
  const L = 160 + 700 * k, w = 120 + 30 * Math.sin(t * 37);
  const tear = (len: number, wid: number): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; out.push([200 + Math.cos(a) * wid * (1 - 0.15 * Math.sin(a * 3 + t * 20)), 30 + Math.sin(a) * len]); }
    return [[200 + wid, 20], ...out.reverse(), [200 - wid, 20]];
  };
  p.poly(tear(L, w), "#ff8a2a", 12);
  p.poly(tear(L * 0.72, w * 0.66), "#ffd23a", 0);
  p.poly(tear(L * 0.4, w * 0.36), "#fff8e0", 0);
};
/** cartoon smoke cluster, 600 x 600, seed varies the puffs, t grows/fades */
export const fxSmoke = (p: Pen, seed: number, t = 0, col = "#eeeae4") => {
  const g = 0.75 + 0.35 * t, a = Math.max(0, 1 - 1.1 * Math.max(0, t - 0.4));
  if (a <= 0.02) return;
  p.g.globalAlpha = a;
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) { const an = i * 0.9 + seed * 1.7, d = 90 + 50 * ((seed * 7 + i * 3) % 5) / 5; pts.push([300 + Math.cos(an) * d * g, 330 + Math.sin(an) * d * 0.7 * g, (95 + 30 * ((i + seed) % 3)) * g]); }
  for (const [x, y, r] of pts) p.ell(x, y, r, r * 0.9, null, 14);
  for (const [x, y, r] of pts) p.ell(x, y, r, r * 0.9, col, 0);
  for (const [x, y, r] of pts) p.ell(x - r * 0.25, y - r * 0.3, r * 0.45, r * 0.3, "rgba(255,255,255,0.45)", 0);
  for (const [x, y, r] of pts) p.ell(x + r * 0.1, y + r * 0.45, r * 0.7, r * 0.25, mul(col, [0.8, 0.8, 0.9]), 0);
  p.g.globalAlpha = 1;
};
/** spiky cartoon fireball, 800 x 800, t 0..1 */
export const fxFireball = (p: Pen, t: number) => {
  const e = 1 - (1 - Math.min(1, t * 1.6)) ** 3, R = 120 + 260 * e;
  const star = (r: number, spikes: number, k: number, rot: number): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i < spikes * 2; i++) { const a = rot + (i * Math.PI) / spikes, rr = i % 2 ? r * k : r * (0.92 + 0.08 * Math.sin(i * 2.3)); out.push([400 + Math.cos(a) * rr, 420 + Math.sin(a) * rr * 0.92]); }
    return out;
  };
  const fade = 1 - Math.max(0, (t - 0.65) / 0.35);
  if (fade <= 0) return;
  p.g.globalAlpha = fade;
  p.poly(star(R, 12, 0.66, t * 0.6), "#ff6a2a", 16);
  p.poly(star(R * 0.74, 10, 0.68, -t * 0.8 + 0.3), "#ffb43a", 0);
  p.poly(star(R * 0.46, 8, 0.7, t), "#fff0b0", 0);
  p.g.globalAlpha = 1;
};
/** spinning newspaper front page, 600 x 800: masthead bar, one big drawing (rocket tumbling into a fireball) and
 *  grey text lines: deliberately no readable words (the captions carry the names). k varies the drawing. */
export const fxPaper = (p: Pen, k: number) => {
  p.poly([[20, 20], [580, 20], [580, 780], [20, 780]], "#f2ecd8", 12);
  p.poly([[50, 50], [550, 50], [550, 150], [50, 150]], "#262028", 0);
  for (let i = 0; i < 5; i++) p.ell(110 + i * 95, 100, 36, 26, "#f2ecd8", 0); // blobby masthead letters, unreadable
  p.stroke([[50, 172], [550, 172]], 6, "#262028");
  // headline blocks
  for (let i = 0; i < 3; i++) p.poly([[50 + i * 170, 192], [200 + i * 170, 192], [200 + i * 170, 232], [50 + i * 170, 232]], "#3a3236", 0);
  // the picture
  p.poly([[50, 255], [550, 255], [550, 560], [50, 560]], "#d9d2bd", 6);
  const fx = 300, fy = 480;
  p.ell(fx, fy, 150, 70, "#ff8a3a", 6);
  p.ell(fx, fy - 10, 90, 40, "#ffd23a", 0);
  const tilt = rad([35, -50, 70][k % 3]);
  const R = (x: number, y: number): P2 => [fx + (x * Math.cos(tilt) - y * Math.sin(tilt)), fy - 60 + (x * Math.sin(tilt) + y * Math.cos(tilt))];
  p.poly([R(-18, -150), R(18, -150), R(18, 60), R(-18, 60)], "#f4f4f4", 7);
  p.poly([R(-18, -150), R(0, -190), R(18, -150)], "#c0353a", 7);
  // sad face on the rocket
  const [ex, ey] = R(0, -100); p.dot(ex - 6, ey, 4); p.dot(ex + 6, ey, 4);
  p.arc(...R(0, -78), 9, 6, 200, 340, 3);
  // columns of text lines
  for (let c = 0; c < 3; c++) for (let i = 0; i < 6; i++) p.stroke([[60 + c * 165, 590 + i * 30], [195 + c * 165 - (i === 5 ? 50 : 0), 590 + i * 30]], 7, "#8a8274");
};
/** burning streak behind a satellite on re-entry, 900 x 300 (the head at the right) */
export const fxStreak = (p: Pen, t: number) => {
  const len = 200 + 600 * Math.min(1, t * 1.5);
  p.poly([[860, 150], [860 - len, 110], [860 - len * 0.6, 150], [860 - len, 190]], "#ff7a2a", 10);
  p.poly([[860, 150], [860 - len * 0.7, 128], [860 - len * 0.45, 150], [860 - len * 0.7, 172]], "#ffd23a", 0);
  p.ell(840, 150, 46, 40, "#fff6d8", 8);
};
/** big sweat drop, 160 x 220 */
export const fxSweat = (p: Pen) => {
  p.poly([[80, 20], [130, 130], [120, 180], [80, 205], [40, 180], [30, 130]], "#9fd4ff", 10);
  p.ell(66, 150, 12, 20, "#e6f5ff", 0);
};
/** three twitch ticks next to an eye, 200 x 200 */
export const fxTwitch = (p: Pen, t: number) => {
  const j = 5 * Math.sin(t * 60);
  for (const a of [-40, 0, 40]) { const b = rad(a); p.stroke([[100 + 40 * Math.cos(b) + j, 100 + 40 * Math.sin(b)], [100 + 85 * Math.cos(b) + j, 100 + 85 * Math.sin(b)]], 9); }
};
export { mix, mul };
