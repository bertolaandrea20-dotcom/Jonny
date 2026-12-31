// Cast for "The War of the Heads": outfits for toon.ts bodies (Luca and the Communists, Jack Desi and the Megaminds,
// Sonia and the Divas, townsfolk) and the short's effect cards (stink, flies, the giant head, ponies, cars, pigeons, club).
import { Pen, Outfit, INK, SKINS, mul, mix } from "./toon";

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
/** Luca Civalleri, leader of the Communists: thick black beard, fur hat with the red star, red star on the chest */
export const LUCA: Outfit = { jacket: "#6a6e52", pants: "#3b3a34", boots: "#1c1a20", hat: "ushanka", cap: "#5a4a3c", beard: "#1f1a18", beardLen: 0.35, star: "#d6312c", skin: "#f2c6a2", buttons: "#c9a24a", build: "stout" };
/** a Communist soldier: grey-green shirt with a big red star, peaked cap */
export const COMMIE = (v = 0): Outfit => ({ jacket: ["#6f7558", "#6a7060", "#767a5c"][v % 3], pants: "#45443a", boots: "#2a2420", hat: "cap", cap: "#5d6450", star: "#d6312c", skin: SKINS[v % 4], buttons: "#c9a24a", moustache: v % 3 === 1 ? "#3a2a20" : undefined });
/** Jack Desi, leader of the Megaminds: the biggest head of all, gold buttons, purple */
export const JACKD: Outfit = { jacket: "#4b2f7a", pants: "#2c2440", boots: "#1c1a20", hat: "hair", hair: "#5a3b2a", skin: "#f7d2b2", buttons: "#f2c443", belt: "#f2c443", build: "kid", head: 2.6 };
/** a Megamind: tiny body, gigantic bald head */
export const MEGA = (v = 0): Outfit => ({ jacket: ["#6a4aa8", "#5e44a0", "#7250b0"][v % 3], pants: "#3a3058", boots: "#1c1a20", hat: null, skin: SKINS[v % 4], buttons: "#d9c4f0", build: "kid", head: 2.0 });
/** Sonia, leader of the Divas: black bob, glasses, pink dress, boa */
export const SONIA: Outfit = { jacket: "#e05a9a", pants: "#3b2a3a", boots: "#c23b6a", hat: "hair", hair: "#1e1a1c", style: "bob", glasses: true, dress: "#e05a9a", boa: "#ffd3ea", lips: "#d6265a", skin: "#f7d2b8", buttons: "#ffe08a" };
/** a Diva: glamorous dress, feather boa, sunglasses, big hair */
export const DIVA = (v = 0): Outfit => {
  const d = ["#c23ba0", "#8a3bd2", "#e0453c", "#2fa8a0", "#e8a02c"][v % 5];
  return { jacket: d, pants: "#3b2a3a", boots: "#2a1c22", hat: "hair", hair: ["#e8c46a", "#7a2a1a", "#24201c", "#d9733a", "#f0e0c0"][v % 5], style: v % 2 ? "long" : "bob",
    dress: d, boa: ["#ffd3ea", "#fff2a8", "#c8f0ff", "#ffe0c0", "#e8d0ff"][v % 5], shades: true, lips: "#d6265a", skin: SKINS[(v + 1) % 4], buttons: "#ffe08a" };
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
/** confetti scrap, 120 x 80 */
export const fxConfetti = (p: Pen, col: string) => { p.poly([[10, 20], [110, 10], [104, 64], [16, 70]], col, 5); };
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
/** a wall calendar with a face (it has just been arrested), 400 x 520: red header, day grid, little arms; sad 0..1 */
export const fxCalendar = (p: Pen, sad = 1) => {
  for (const s of [-1, 1]) { p.stroke([[200 + s * 150, 300], [200 + s * 205, 360 - 40 * sad]], 12); p.dot(200 + s * 205, 360 - 40 * sad, 13); }
  p.poly([[50, 40], [350, 40], [350, 500], [50, 500]], "#fbfaf4", 10);
  p.poly([[50, 40], [350, 40], [350, 130], [50, 130]], "#e2453c", 8);
  for (const x of [110, 290]) { p.ell(x, 40, 12, 22, "#c9ccd2", 6); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = 72 + c * 55, y = 300 + r * 48; p.poly([[x, y], [x + 38, y], [x + 38, y + 32], [x, y + 32]], r === 0 && c === 1 ? "#e2453c" : "#dcd6c6", 3); }
  // face in the header strip and the top of the grid
  p.ell(150, 200, 16, sad > 0.5 ? 10 : 16, INK, 0); p.ell(250, 200, 16, sad > 0.5 ? 10 : 16, INK, 0);
  p.stroke([[128, 172 + 8 * sad], [170, 178]], 6); p.stroke([[272, 172 + 8 * sad], [230, 178]], 6);
  p.arc(200, 262 + 6 * sad, 34, 16, sad > 0.5 ? 200 : 20, sad > 0.5 ? 340 : 160, 7);
  if (sad > 0.5) p.poly([[268, 214], [282, 244], [270, 256], [256, 244]], "#9fd4ff", 4);
};
/** one baguette, 400 x 120 (tumbling in the air) */
export const fxBaguette = (p: Pen) => {
  p.ell(200, 60, 180, 42, "#d9934a", 9);
  for (const x of [100, 170, 240, 310]) p.stroke([[x - 16, 74], [x + 16, 44]], 7, "#f2d29a");
};
/** a stream of tears from one eye, 120 x 300, u 0..1 animation phase */
export const fxTears = (p: Pen, u: number) => {
  for (let k = 0; k < 4; k++) { const v = (u + k / 4) % 1, y = 20 + 260 * v, x = 60 + 30 * v * v;
    p.poly([[x, y - 18], [x + 12, y + 6], [x, y + 16], [x - 12, y + 6]], "#9fd4ff", 4); }
};
/** handcuffs, 300 x 160 */
export const fxCuffs = (p: Pen) => {
  for (const x of [90, 210]) { p.ell(x, 80, 52, 52, null, 18); p.arc(x, 80, 52, 52, 0, 360, 10, "#c9ccd2"); }
  p.stroke([[142, 80], [158, 80]], 12);
};
/** a huge hiking backpack seen behind its wearer, 400 x 400 (ground point 200, 385): open 0..1 lifts the flap */
export const fxBackpack = (p: Pen, open = 0) => {
  p.poly([[110, 370], [290, 370], [305, 110], [270, 40], [130, 40], [95, 110]], "#3f7a4a", 10);
  for (const x of [150, 250]) p.stroke([[x, 60], [x, 360]], 6, "#2f5a36");
  p.ell(200, 300, 62, 40, "#2f6a3e", 6);
  p.ell(200, 22, 92, 22, "#c8642a", 7); // rolled sleeping mat on top
  p.g.save(); p.g.translate(200, 60); p.g.rotate(-1.1 * open); p.g.translate(-200, -60);
  p.poly([[125, 44], [275, 44], [285, 120], [115, 120]], "#2f6a3e", 8);
  p.g.restore();
  if (open > 0.05) for (let i = 0; i < 6; i++) { const x = 120 + i * 32; p.g.save(); p.g.translate(x, 60 - 30 * open); p.g.rotate(-0.3 + 0.12 * i); p.ell(0, 0, 13, 50, "#d9934a", 6); p.g.restore(); }
};
/** a green stink cloud, 300 x 240, wobbling with u */
export const fxStink = (p: Pen, u: number) => {
  for (let k = 0; k < 3; k++) {
    const v = (u + k / 3) % 1, a = 1 - Math.abs(v - 0.5) * 1.6;
    p.g.globalAlpha = Math.max(0, Math.min(1, a));
    const x = 150 + 60 * Math.sin(v * 6 + k * 2), y = 200 - 150 * v;
    p.stroke([[x - 40, y], [x - 20, y - 20], [x, y], [x + 20, y - 20], [x + 40, y]], 12, "#7fb83a");
    p.stroke([[x - 40, y], [x - 20, y - 20], [x, y], [x + 20, y - 20], [x + 40, y]], 5, "#c8f07a");
  }
  p.g.globalAlpha = 1;
};
/** a soft green smell cloud (puffy), 400 x 300 */
export const fxSmell = (p: Pen, seed = 0) => {
  const pts: P2[] = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = 1 + 0.14 * Math.sin(i * 2.7 + seed) + 0.1 * Math.cos(i * 1.3 + seed * 2);
    pts.push([200 + Math.cos(a) * 165 * r, 150 + Math.sin(a) * 110 * r]); }
  p.poly(pts, "rgba(140,190,70,0.5)", 0);
  for (const [x, y, r] of [[140, 120, 30], [250, 110, 24], [200, 180, 20]] as const) p.ell(x, y, r, r * 0.7, "rgba(200,240,120,0.45)", 0);
};
/** one buzzing fly, 120 x 100: wings flap with u */
export const fxFly = (p: Pen, u: number) => {
  const w = 0.4 + 0.6 * Math.abs(Math.sin(u * Math.PI * 2));
  p.ell(42, 40 - 18 * w, 22, 14 * w + 4, "rgba(230,240,255,0.85)", 4); p.ell(78, 40 - 18 * w, 22, 14 * w + 4, "rgba(230,240,255,0.85)", 4);
  p.ell(60, 62, 24, 18, "#1c1a20", 4); p.ell(52, 58, 5, 5, "#e2453c", 0); p.ell(68, 58, 5, 5, "#e2453c", 0);
};
/** the merged GIANT head: a 400 x 400 prop card (ground at 200, 385); mouth 0 shut .. 1 wide open, look -1..1, eyes 0 dots / 1 hungry spirals */
export const fxGiantHead = (p: Pen, mouth = 0, look = 0, crowd = 0, skin = "#f2c6a2", spin = 0) => {
  if (spin) { p.g.save(); p.g.translate(200, 200); p.g.rotate(spin); p.g.translate(-200, -200); }
  const sh = mul(skin, [0.9, 0.78, 0.76]);
  const pts: P2[] = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a);
    const e = 2 / (s2 < 0 ? 1.7 : 2.4), X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s2) * Math.abs(s2) ** e;
    pts.push([200 + 182 * X * (1 - 0.08 * Y), 200 + 178 * Y]); }
  p.poly(pts, skin, 9);
  p.clip(pts, () => { p.ell(250, 260, 190, 170, sh, 0); p.ell(175, 165, 170, 150, skin, 0); });
  p.poly(pts, null, 9);
  // brain wrinkles on the crown
  for (let i = 0; i < 6; i++) { const x = 95 + i * 42; p.arc(x + 18, 62 + (i % 2) * 10, 16, 9, 200, 340, 4, mul(skin, [0.85, 0.72, 0.7])); }
  // many little ears, the four hundred heads it came from
  if (crowd) for (let i = 0; i < 14; i++) { const a = -0.1 + (i / 13) * 3.34, x = 200 + Math.cos(a) * 176, y = 210 + Math.sin(a) * 170; if (y < 120) continue; p.ell(x, y, 10, 14, skin, 4); }
  const ex = 200 + 22 * look;
  for (const sd of [-1, 1]) { p.ell(ex + sd * 62, 170, 34, 38, "#ffffff", 7); p.ell(ex + sd * 62 + 10 * look, 176, 14, 16, "#241726", 0); }
  for (const sd of [-1, 1]) p.stroke([[ex + sd * 92, 118], [ex + sd * 36, 112 + 6 * mouth]], 8);
  if (mouth > 0.1) { p.ell(ex, 285, 70 * (0.6 + 0.4 * mouth), 52 * mouth + 8, "#5a1e28", 8); p.ell(ex, 285 + 30 * mouth, 40 * mouth, 16 * mouth, "#e86e78", 0); }
  else p.stroke([[ex - 46, 282], [ex, 292], [ex + 46, 282]], 8);
  if (spin) { p.g.restore(); return; }
  // tiny legs
  for (const sd of [-1, 1]) { p.stroke([[200 + sd * 50, 360], [200 + sd * 56, 383]], 10); p.ell(200 + sd * 64, 384, 20, 8, "#241726", 0); }
};
/** a thought bubble with a roast drumstick in it (no words), 400 x 340 */
export const fxThinkFood = (p: Pen) => {
  p.ell(60, 310, 16, 13, "#ffffff", 6); p.ell(100, 272, 24, 20, "#ffffff", 6);
  const pts: P2[] = [];
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, r = 1 + 0.12 * (i % 2); pts.push([235 + Math.cos(a) * 150 * r, 130 + Math.sin(a) * 105 * r]); }
  p.poly(pts, "#ffffff", 8);
  p.ell(215, 120, 66, 50, "#c8783a", 7, 0, 360, -25); p.ell(198, 106, 30, 18, "#e09a58", 0, 0, 360, -25);
  p.stroke([[262, 150], [310, 182]], 18); p.stroke([[262, 150], [310, 182]], 10, "#f4f1ea");
  p.ell(318, 178, 13, 13, "#f4f1ea", 5); p.ell(310, 194, 13, 13, "#f4f1ea", 5);
};
/** a pony in side view facing right, 400 x 400 prop card (ground 200, 385): phase 0..1 trot, coat / mane colours */
export const fxPony = (p: Pen, phase = 0, coat = "#f4e9dc", mane = "#e85a9a") => {
  const two = Math.PI * 2, bob = 6 * Math.cos(2 * two * phase), dk = mul(coat, [0.82, 0.8, 0.84]);
  const leg = (x: number, ph: number, far: boolean) => { const sw = 22 * Math.sin(two * (phase + ph)), up = Math.max(0, Math.sin(two * (phase + ph))) * 16;
    p.stroke([[x, 250 + bob], [x + sw * 0.4, 318 - up * 0.4], [x + sw, 372 - up]], 22, "#241726");
    p.stroke([[x, 250 + bob], [x + sw * 0.4, 318 - up * 0.4], [x + sw, 372 - up]], 13, far ? dk : coat);
    p.ell(x + sw, 376 - up, 13, 9, "#3a2a2a", 4); };
  leg(130, 0.5, true); leg(270, 0, true);
  // tail
  p.poly([[78, 200 + bob], [40, 230 + bob], [32, 290 + bob], [58, 270 + bob], [70, 300 + bob], [92, 222 + bob]], mane, 7);
  // body
  p.ell(200, 228 + bob, 128, 62, coat, 9);
  p.ell(186, 250 + bob, 96, 30, dk, 0);
  p.ell(200, 228 + bob, 128, 62, null, 9);
  leg(150, 0, false); leg(285, 0.5, false);
  // neck + head
  p.poly([[268, 200 + bob], [300, 120 + bob], [338, 116 + bob], [334, 196 + bob], [300, 236 + bob]], coat, 8);
  p.ell(338, 118 + bob, 50, 36, coat, 8, 0, 360, 25);
  p.ell(372, 140 + bob, 22, 18, mul(coat, [0.92, 0.84, 0.86]), 6);
  p.ell(378, 136 + bob, 4, 4, "#241726", 0);
  p.ell(334, 106 + bob, 7, 9, "#241726", 0); p.ell(336, 102 + bob, 2.5, 2.5, "#ffffff", 0);
  p.poly([[318, 82 + bob], [312, 52 + bob], [334, 76 + bob]], coat, 6);
  // mane
  for (let i = 0; i < 6; i++) { const t = i / 5, x = 310 - 26 * t, y = 86 + 110 * t + bob; p.ell(x, y, 20, 16, i % 2 ? mane : mul(mane, [0.86, 0.8, 0.86]), 5); }
};
/** a little cartoon car in side view facing right, 600 x 400 drawn in the 400 x 400 prop card space (ground 200, 385) */
export const fxCar = (p: Pen, col = "#e2453c") => {
  p.poly([[20, 320], [30, 250], [110, 240], [150, 170], [270, 170], [320, 240], [385, 255], [390, 320]], col, 9);
  p.poly([[160, 182], [205, 182], [205, 240], [128, 240]], "#bfe3ff", 6); p.poly([[218, 182], [262, 182], [305, 240], [218, 240]], "#bfe3ff", 6);
  p.stroke([[200, 250], [200, 312]], 4); p.stroke([[60, 290], [370, 290]], 4, mul(col, [0.75, 0.75, 0.75]));
  for (const x of [95, 305]) { p.ell(x, 330, 42, 42, "#241726", 0); p.ell(x, 330, 20, 20, "#c9ccd2", 5); }
  p.ell(378, 270, 10, 12, "#fff3b0", 4);
};
/** a pigeon (wings out, frozen mid-flap), 300 x 200 */
export const fxPigeon = (p: Pen, flap = 0.5) => {
  const w = 40 + 60 * flap;
  p.poly([[150, 110], [70, 110 - w], [30, 100 - w], [110, 130]], "#9aa2b8", 6); p.poly([[150, 110], [230, 110 - w], [270, 100 - w], [190, 130]], "#8a92a8", 6);
  p.ell(150, 128, 52, 30, "#aab2c6", 7); p.ell(202, 108, 22, 20, "#7f8aa6", 6);
  p.ell(208, 104, 4, 4, "#241726", 0); p.poly([[222, 110], [240, 116], [222, 120]], "#e8a02c", 3);
  p.poly([[98, 128], [62, 120], [64, 146]], "#8a92a8", 5);
};
/** a mirror disco ball, 300 x 340 (string at the top) */
export const fxDisco = (p: Pen, spin = 0) => {
  p.stroke([[150, 0], [150, 60]], 5);
  p.ell(150, 190, 128, 128, "#c9ccd8", 8);
  p.clip(Array.from({ length: 40 }, (_, i) => [150 + Math.cos(i / 40 * 6.283) * 126, 190 + Math.sin(i / 40 * 6.283) * 126] as P2), () => {
    for (let r = 0; r < 10; r++) for (let c = 0; c < 12; c++) {
      const x = 22 + c * 24 + ((r % 2) * 12 + spin * 24) % 24, y = 62 + r * 26, k = (r * 7 + c * 3 + Math.floor(spin * 5)) % 5;
      p.g.fillStyle = ["#ffffff", "#9aa0b8", "#e8ecf8", "#6f7590", "#ffd3ea"][k]; p.g.fillRect(x, y, 20, 22);
    }
  });
  p.ell(150, 190, 128, 128, null, 8);
};
/** a soft coloured light beam (club spot), 200 x 600, soft card */
export const fxBeam = (p: Pen, col: string) => {
  const g = p.g, gr = g.createLinearGradient(0, 0, 0, 600);
  gr.addColorStop(0, col); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.globalAlpha = 0.45; g.fillStyle = gr; g.beginPath(); g.moveTo(90, 0); g.lineTo(110, 0); g.lineTo(200, 600); g.lineTo(0, 600); g.closePath(); g.fill(); g.globalAlpha = 1;
};
/** a gold coin, 120 x 120 */
export const fxCoin = (p: Pen) => { p.ell(60, 60, 50, 50, "#f2c443", 7); p.ell(60, 60, 32, 32, "#e0a82a", 4); };
/** perfume sparkles and little hearts, 300 x 300, u 0..1 */
export const fxPerfume = (p: Pen, u: number) => {
  for (let k = 0; k < 5; k++) {
    const v = (u + k / 5) % 1, x = 150 + 100 * Math.sin(k * 2.4 + v * 3), y = 270 - 230 * v, s = 18 + 16 * Math.sin(Math.PI * v);
    p.g.globalAlpha = Math.min(1, 3 * (1 - v));
    if (k % 2) p.poly([[x, y + s], [x - s, y - s * 0.2], [x - s * 0.5, y - s * 0.8], [x, y - s * 0.4], [x + s * 0.5, y - s * 0.8], [x + s, y - s * 0.2]], "#ff7fb6", 5);
    else p.poly([[x, y - s], [x + s * 0.25, y - s * 0.25], [x + s, y], [x + s * 0.25, y + s * 0.25], [x, y + s], [x - s * 0.25, y + s * 0.25], [x - s, y], [x - s * 0.25, y - s * 0.25]], "#fff3b0", 4);
  }
  p.g.globalAlpha = 1;
};
/** a pop puff where two heads merge, 400 x 400, u 0..1 */
export const fxPop = (p: Pen, u: number) => {
  const r = 60 + 150 * u;
  p.g.globalAlpha = Math.max(0, 1 - u * 1.1);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; p.ell(200 + Math.cos(a) * r, 200 + Math.sin(a) * r, 46 * (1 - u * 0.5), 46 * (1 - u * 0.5), "#ffffff", 6); }
  p.g.globalAlpha = 1;
};
export { mix, mul, INK };
