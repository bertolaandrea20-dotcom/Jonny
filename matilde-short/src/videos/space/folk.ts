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


// ======================= Princess Matilde: The Hundred Attempts =======================
/** Princess Matilde: long black hair, green eyes, tiara, light-blue gown */
export const MATILDE: Outfit = { jacket: "#8fc6ea", pants: "#3b4a6a", boots: "#5a7aa8", hat: "hair", hair: "#17131b", style: "long", hairLen: 1.7, tiara: "#f2c443", eyes: "#2f9a5a",
  dress: "#8fc6ea", skin: "#f9dcc6", buttons: "#ffffff", belt: "#f2c443" };
/** Sir Gigio: shiny armour, knight's helmet with a big red plume, a sword */
export const GIGIO: Outfit = { jacket: "#b9c3cd", pants: "#8d969f", boots: "#5a6068", hat: "knight", plume: "#d6312c", skin: "#f7cfae", buttons: "#e8c45a", belt: "#7a4a2a", sword: true };
/** a soaked, battered Gigio after ninety-nine attempts */
export const GIGIO_HURT: Outfit = { ...GIGIO, bandage: true };
/** a guard of the wrong castle: grey tunic, steel helmet */
export const GUARD = (v = 0): Outfit => ({ jacket: ["#6f7480", "#64707a", "#7a7468"][v % 3], pants: "#3a3d47", boots: "#2a2420", hat: "knight", plume: ["#2f5f9a", "#3a7a4a", "#6a3a8a"][v % 3], skin: ["#f2c6a2", "#e8b890", "#f7d2b8"][v % 3], buttons: "#c9ccd2", moustache: v % 2 ? "#5a3b2a" : undefined });

const DG = "#5fae4a", DGD = "#3f8a3a", DBELLY = "#f2dc8a";
/** the dragon, front view, 400 x 400 prop card (ground 200, 385). eyes: open | sleep | squint | happy; mouth 0..1;
 *  hold: what its little hands carry */
export const fxDragon = (p: Pen, o: { eyes?: "open" | "sleep" | "squint" | "happy"; mouth?: number; glasses?: boolean; hold?: "none" | "form" | "review" | "cards" | "scroll" | "coins"; wing?: number; look?: number; chew?: number } = {}) => {
  const m = o.mouth ?? 0, lk = (o.look ?? 0) * 10, wg = o.wing ?? 0;
  // tail curling out to the right, wings behind
  p.poly([[270, 350], [340, 352], [376, 322], [372, 290], [356, 300], [352, 326], [300, 330]], DG, 7);
  for (let i = 0; i < 3; i++) p.poly([[350 - i * 22, 340 - i * 4], [360 - i * 22, 318 - i * 4], [338 - i * 22, 334 - i * 4]], "#f2b632", 4);
  for (const sd of [-1, 1]) p.poly([[200 + sd * 70, 190], [200 + sd * (150 + 10 * wg), 120 - 30 * wg], [200 + sd * 168, 200 - 20 * wg], [200 + sd * 140, 190], [200 + sd * 150, 240], [200 + sd * 100, 232]], "#8fcf6a", 6);
  // body: a chubby pear, light belly
  p.ell(200, 278, 108, 108, DG, 8);
  p.clip(Array.from({ length: 40 }, (_, i) => [200 + Math.cos(i / 40 * 6.283) * 106, 278 + Math.sin(i / 40 * 6.283) * 106] as P2), () => p.ell(232, 300, 110, 110, DGD, 0));
  p.ell(200, 292, 64, 80, DBELLY, 5);
  for (let i = 0; i < 4; i++) p.arc(200, 236 + i * 32, 52 - Math.abs(i - 1.5) * 6, 10, 20, 160, 3, "#d8bf6a");
  // feet
  for (const sd of [-1, 1]) { p.ell(200 + sd * 62, 376, 40, 16, DG, 6); for (let k = -1; k <= 1; k++) p.ell(200 + sd * 62 + k * 14, 386, 5, 4, "#f4f1ea", 2); }
  // head
  const hx = 200 + lk, hy = 120;
  for (const sd of [-1, 1]) p.poly([[hx + sd * 40, hy - 46], [hx + sd * 62, hy - 96], [hx + sd * 58, hy - 40]], "#f2e6c0", 5); // horns
  for (let i = 0; i < 3; i++) p.poly([[hx - 14 + i * 14, hy - 62], [hx - 7 + i * 14, hy - 80], [hx + i * 14, hy - 62]], "#f2b632", 4);
  p.ell(hx, hy, 78, 66, DG, 8);
  p.ell(hx, hy + 34, 64, 36, "#7cc25e", 6); // snout
  for (const sd of [-1, 1]) p.ell(hx + sd * 22, hy + 26, 6, 4, "#241726", 0);
  // eyes
  for (const sd of [-1, 1]) {
    const x = hx + sd * 34, y = hy - 16;
    if (o.eyes === "sleep") p.arc(x, y - 2, 14, 8, 20, 160, 5);
    else if (o.eyes === "happy") p.arc(x, y + 6, 14, 10, 200, 340, 5);
    else if (o.eyes === "squint") { p.ell(x, y, 16, 9, "#ffffff", 4); p.ell(x + lk * 0.3, y + 1, 5, 6, "#241726", 0); p.stroke([[x - 18, y - 12 + sd * -2], [x + 18, y - 8 + sd * 2]], 6); }
    else { p.ell(x, y, 17, 19, "#ffffff", 5); p.ell(x + lk * 0.4, y + 2, 7, 9, "#241726", 0); }
  }
  if (o.glasses) { for (const sd of [-1, 1]) p.ell(hx + sd * 34, hy - 16, 22, 18, null, 5); p.stroke([[hx - 12, hy - 18], [hx + 12, hy - 18]], 5); }
  // mouth
  if (m > 0.1) { p.ell(hx, hy + 50, 32 * (0.6 + 0.4 * m), 6 + 22 * m, "#5a1e28", 5); p.ell(hx, hy + 52 + 12 * m, 16 * m, 6 * m, "#e86e78", 0);
    for (const sd of [-1, 1]) p.poly([[hx + sd * 18, hy + 46 - 4 * m], [hx + sd * 12, hy + 56], [hx + sd * 6, hy + 46 - 4 * m]], "#ffffff", 2); }
  else if (o.chew) p.stroke([[hx - 26, hy + 48], [hx - 10, hy + 54 + 4 * Math.sin(o.chew * 6.283)], [hx + 10, hy + 50], [hx + 26, hy + 54]], 5);
  else p.stroke([[hx - 28, hy + 50], [hx, hy + 54], [hx + 28, hy + 48]], 5);
  // arms and what they hold
  const hold = o.hold ?? "none";
  const hand = (x: number, y: number) => p.ell(x, y, 14, 12, DG, 5);
  if (hold === "none") { for (const sd of [-1, 1]) { p.stroke([[200 + sd * 70, 230], [200 + sd * 92, 280]], 18); p.stroke([[200 + sd * 70, 230], [200 + sd * 92, 280]], 10, DG); hand(200 + sd * 94, 284); } return; }
  // a held card in front of the belly, held up by both hands
  const card = (w: number, h: number, y: number, fill: string, inner: (x0: number, y0: number) => void) => {
    const x0 = 200 - w / 2, y0 = y - h / 2;
    p.poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], fill, 5); inner(x0, y0);
    for (const sd of [-1, 1]) { p.stroke([[200 + sd * 70, 230], [200 + sd * (w / 2 + 4), y]], 18); p.stroke([[200 + sd * 70, 230], [200 + sd * (w / 2 + 4), y]], 10, DG); hand(200 + sd * (w / 2), y); }
  };
  const star = (x: number, y: number, r: number, fill: string | null) => { const pts: P2[] = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } p.poly(pts, fill, 3); };
  if (hold === "form") card(120, 150, 262, "#fbfaf4", (x0, y0) => { p.poly([[x0 - 4, y0 - 6], [x0 + 124, y0 - 6], [x0 + 124, y0 + 10], [x0 - 4, y0 + 10]], "#8a5a30", 3); for (let i = 0; i < 6; i++) p.stroke([[x0 + 14, y0 + 30 + i * 18], [x0 + (i % 2 ? 80 : 104), y0 + 30 + i * 18]], 3, "#9aa0b0"); p.ell(x0 + 88, y0 + 124, 18, 14, null, 4); p.ell(x0 + 88, y0 + 124, 18, 14, "rgba(214,49,44,0.85)", 0); });
  else if (hold === "review") card(180, 84, 262, "#fbfaf4", (x0, y0) => { for (let i = 0; i < 5; i++) star(x0 + 22 + i * 34, y0 + 42, 15, i < 2 ? "#f2c443" : "#e8e4da"); });
  else if (hold === "cards") card(110, 72, 262, "#fbfaf4", (x0, y0) => { for (let i = 0; i < 3; i++) { const x = x0 + 12 + i * 30; p.poly([[x, y0 + 8], [x + 26, y0 + 8], [x + 26, y0 + 62], [x, y0 + 62]], "#ffffff", 3); p.ell(x + 13, y0 + 35, 6, 7, i % 2 ? "#d6312c" : "#241726", 0); } });
  else if (hold === "scroll") card(150, 110, 258, "#f4e6c4", (x0, y0) => { for (let i = 0; i < 4; i++) p.stroke([[x0 + 16, y0 + 24 + i * 22], [x0 + (i % 2 ? 110 : 134), y0 + 24 + i * 22]], 3, "#a08a6a"); p.ell(x0, y0 + 55, 10, 58, "#e8d6b0", 4); p.ell(x0 + 150, y0 + 55, 10, 58, "#e8d6b0", 4); });
  else if (hold === "coins") card(90, 70, 268, "#c9a24a", (x0, y0) => { for (let i = 0; i < 5; i++) p.ell(x0 + 14 + (i % 3) * 30, y0 - 6 - Math.floor(i / 3) * 14, 14, 10, "#f2c443", 3); p.stroke([[x0 + 20, y0 + 20], [x0 + 70, y0 + 20]], 3, "#8a6a2a"); });
};
/** a white-painted cow pretending to be a horse, side view facing right, 400 x 400 prop card. wash 0..1: the rain
 *  washes the paint off and the black spots show; phase: idle tail; moo: mouth open */
export const fxCow = (p: Pen, wash = 0, moo = 0, phase = 0) => {
  const W = "#f7f5ef", spot = mix(W, "#241726", wash);
  // legs
  for (const [x, far] of [[120, true], [276, true], [140, false], [296, false]] as [number, boolean][]) { p.stroke([[x, 250], [x, 372]], 24); p.stroke([[x, 250], [x, 372]], 15, far ? "#e2e0d8" : W); p.ell(x, 376, 14, 9, "#3a2a2a", 4); }
  // tail
  p.stroke([[86, 200], [62 + 6 * Math.sin(phase * 6.283), 280]], 6); p.ell(62 + 6 * Math.sin(phase * 6.283), 290, 9, 14, "#3a2a2a", 3);
  // body + spots
  const body: P2[] = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 6.283; return [200 + Math.cos(a) * 128, 222 + Math.sin(a) * 66] as P2; });
  p.poly(body, W, 9);
  p.clip(body, () => { for (const [x, y, rx, ry] of [[150, 200, 34, 26], [236, 240, 30, 22], [276, 192, 22, 18], [110, 250, 22, 16]]) p.ell(x, y, rx, ry, spot, 0, 0, 360, 20);
    // paint drips running down
    if (wash > 0) for (let i = 0; i < 9; i++) { const x = 92 + i * 26, l = 20 + 50 * wash * (0.5 + 0.5 * Math.sin(i * 2.7)); p.stroke([[x, 160], [x, 160 + l]], 7, "rgba(255,255,255,0.9)"); p.ell(x, 160 + l, 5, 6, "#ffffff", 0); } });
  p.poly(body, null, 9);
  p.ell(206, 282, 22, 14, "#f2b6c2", 4); // udder
  // saddle with a ribbon: it IS a horse, officially
  p.poly([[170, 158], [250, 158], [260, 190], [160, 190]], "#a8323a", 5); p.ell(210, 172, 12, 12, "#f2c443", 3);
  // head
  p.poly([[300, 196], [330, 150], [360, 150], [352, 214]], W, 7);
  p.ell(352, 160, 40, 32, W, 7); p.ell(336, 150, 14, 12, spot, 0);
  p.ell(384, 176, 22, 18 + 8 * moo, "#f2b6c2", 6); p.ell(380, 172, 3, 3, "#241726", 0); p.ell(390, 172, 3, 3, "#241726", 0);
  if (moo > 0.2) p.ell(386, 192, 10, 8 * moo, "#5a1e28", 3);
  p.ell(348, 148, 6, 8, "#241726", 0);
  p.poly([[330, 128], [322, 104], [342, 124]], "#f2e6c0", 4); p.poly([[358, 126], [366, 102], [370, 128]], "#f2e6c0", 4); // horns
  p.ell(320, 138, 14, 7, W, 4, 0, 360, -30); // ear
  // a white paper "horse" mane taped on
  for (let i = 0; i < 4; i++) p.poly([[320 - i * 12, 130 + i * 14], [304 - i * 12, 120 + i * 14], [312 - i * 12, 140 + i * 14]], wash > 0.5 ? "#e8e4da" : "#f2d6a0", 3);
};
/** a wooden catapult, side view facing right, 400 x 400 prop card; arm 0 cocked .. 1 fired */
export const fxCatapult = (p: Pen, arm = 0, loaded = false) => {
  const wood = "#9a6a3a", dk = "#6a4424";
  p.poly([[40, 320], [360, 320], [360, 350], [40, 350]], wood, 7);
  for (const x of [90, 310]) { p.ell(x, 360, 30, 30, dk, 7); p.ell(x, 360, 10, 10, "#c9ccd2", 3); }
  p.poly([[220, 320], [250, 170], [272, 170], [262, 320]], wood, 6); p.poly([[250, 170], [272, 170], [272, 186], [250, 186]], dk, 4);
  const ang = -0.35 - 1.6 * arm, px = 262, py = 300, L = 240;
  const tx = px - Math.cos(ang) * L, ty = py + Math.sin(ang) * L;
  p.band([[px, py], [tx, ty]], wood, 16, 5, "round");
  p.ell(tx, ty, 36, 18, dk, 6, 180, 360, -ang * 57.3);
  void loaded;
};
/** a few music notes drifting up, 300 x 300, u 0..1 */
export const fxNotes = (p: Pen, u: number) => {
  for (let k = 0; k < 3; k++) { const v = (u + k / 3) % 1, x = 80 + k * 70 + 30 * Math.sin(v * 6 + k), y = 260 - 220 * v;
    p.g.globalAlpha = Math.min(1, 3 * (1 - v));
    p.ell(x, y, 16, 12, "#241726", 0, 0, 360, -20); p.stroke([[x + 14, y - 4], [x + 14, y - 56]], 5); p.stroke([[x + 14, y - 56], [x + 34, y - 44]], 6);
  }
  p.g.globalAlpha = 1;
};
/** angry squiggle lines for a noise complaint / a rude wake-up, 300 x 300 */
export const fxAngry = (p: Pen) => { for (const [x, y, r] of [[80, 80, 0], [220, 70, 40], [150, 40, -20]]) { p.g.save(); p.g.translate(x, y); p.g.rotate(r / 57.3); p.stroke([[-30, 0], [-10, -14], [10, 0], [30, -14]], 8, "#d6312c"); p.g.restore(); } };
/** rain streaks, soft, 400 x 600, seed varies the pattern */
export const fxRain = (p: Pen, seed = 0) => {
  p.g.globalAlpha = 0.55;
  for (let i = 0; i < 60; i++) { const r = (k: number) => { const v = Math.sin((i + seed * 61) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const x = r(1) * 400, y = r(2) * 600; p.stroke([[x, y], [x - 8, y + 40 + 30 * r(3)]], 3, "#dfe8f4"); }
  p.g.globalAlpha = 1;
};
/** a grey rain cloud, 500 x 260 */
export const fxCloud = (p: Pen) => { for (const [x, y, r] of [[120, 160, 80], [230, 110, 100], [350, 150, 85], [250, 180, 90]]) p.ell(x, y, r, r * 0.8, "#8f97a6", 7); for (const [x, y, r] of [[120, 160, 72], [230, 116, 92], [350, 152, 77], [250, 180, 84]]) p.ell(x, y, r, r * 0.8, "#8f97a6", 0); };
/** a water geyser bursting out of a hole, 400 x 600 (ground at the bottom), u 0..1 grows */
export const fxGeyser = (p: Pen, u: number, wob = 0) => {
  const h = 560 * Math.min(1, u * 1.3), w = 70 + 40 * u;
  p.poly([[200 - w * 0.5, 600], [200 - w * 0.3 + 6 * Math.sin(wob * 6), 600 - h], [200 + w * 0.3 + 6 * Math.sin(wob * 6 + 1), 600 - h], [200 + w * 0.5, 600]], "#6fb0e0", 7);
  p.poly([[200 - w * 0.22, 600], [200 - w * 0.1, 600 - h * 0.95], [200 + w * 0.05, 600 - h * 0.95], [200 + w * 0.12, 600]], "#a8d6f4", 0);
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.35, r = 80 + 60 * u; p.ell(200 + Math.cos(a) * r * 0.9, 600 - h + 20 + Math.sin(a) * r * 0.5 + 40, 26, 22, "#8fc6ea", 5); }
};
/** a dirt pile with a shovel stuck in it and a hole, 400 x 400 prop card */
export const fxDirt = (p: Pen, hole = true) => {
  if (hole) p.ell(270, 372, 80, 22, "#2a1c16", 5);
  p.ell(110, 360, 100, 60, "#8a5a36", 7, 180, 360); p.stroke([[12, 360], [208, 360]], 7);
  for (let i = 0; i < 6; i++) p.ell(50 + i * 30, 330 + (i % 2) * 10, 8, 6, "#6a4424", 0);
};
/** the long plan scroll unrolled: doodles of the attempts (lute, horse, catapult, heart), no words, 300 x 600 */
export const fxPlans = (p: Pen, unroll = 1) => {
  const L = 80 + 500 * unroll;
  p.poly([[40, 20], [260, 20], [260, L], [40, L]], "#f4e6c4", 6);
  p.ell(150, 20, 118, 14, "#e8d6b0", 5); p.ell(150, L, 118, 14, "#e8d6b0", 5);
  p.clip([[40, 30], [260, 30], [260, L - 10], [40, L - 10]], () => {
    const ink = "#6a4a3a";
    // 1 lute + notes
    p.ell(100, 90, 24, 20, null, 4); p.stroke([[118, 78], [150, 50]], 4, ink); p.ell(190, 70, 8, 6, ink, 0); p.stroke([[197, 68], [197, 44]], 3, ink);
    // 2 horse(?)
    p.ell(130, 170, 50, 22, null, 4); for (const x of [96, 162]) p.stroke([[x, 188], [x, 214]], 4, ink); p.ell(188, 150, 18, 14, null, 4);
    // 3 catapult arc
    p.stroke([[70, 290], [150, 290]], 4, ink); p.stroke([[120, 290], [80, 250]], 4, ink); p.arc(160, 290, 70, 60, 200, 330, 3, ink); p.ell(226, 260, 8, 8, ink, 0);
    // 4 heart
    p.poly([[150, 400], [110, 360], [118, 336], [150, 350], [182, 336], [190, 360]], "#e2453c", 4);
    // 5 dragon scribble crossed out
    p.ell(150, 470, 40, 30, null, 4); p.stroke([[100, 440], [200, 500]], 5, "#d6312c"); p.stroke([[200, 440], [100, 500]], 5, "#d6312c");
  });
};
/** a pink-and-gold flower arch for the wedding, 400 x 400 prop card */
export const fxArch = (p: Pen) => {
  p.arc(200, 380, 170, 330, 180, 360, 22, "#f4f1ea"); p.arc(200, 380, 170, 330, 180, 360, 12, "#e8d6b0");
  for (let i = 0; i <= 18; i++) { const a = Math.PI + (i / 18) * Math.PI, x = 200 + Math.cos(a) * 170, y = 380 + Math.sin(a) * 330;
    p.ell(x, y, 18, 16, ["#f27ab0", "#ffffff", "#f2b632", "#e2453c"][i % 4], 4); if (i % 2) p.ell(x + 14, y + 10, 10, 6, "#5aa83c", 3, 0, 360, 30); }
};
/** a lectern (for the dragon's speech), 400 x 400 prop card */
export const fxLectern = (p: Pen) => { p.poly([[130, 200], [270, 200], [250, 385], [150, 385]], "#8a5a30", 7); p.poly([[110, 180], [290, 180], [300, 214], [100, 214]], "#6a4024", 7); p.ell(200, 290, 26, 26, "#f2c443", 4); };
/** a small card table with playing cards and coins, 400 x 400 prop card */
export const fxCardTable = (p: Pen) => {
  p.ell(200, 236, 170, 36, "#3f6a4a", 7); p.poly([[180, 260], [220, 260], [214, 385], [186, 385]], "#6a4024", 6);
  for (let i = 0; i < 4; i++) p.poly([[110 + i * 40, 226], [140 + i * 40, 222], [144 + i * 40, 238], [114 + i * 40, 242]], "#ffffff", 3);
  for (let i = 0; i < 6; i++) p.ell(270 + (i % 3) * 16, 230 - Math.floor(i / 3) * 8, 12, 6, "#f2c443", 3);
};
/** a stack of hearts popping (love), 300 x 300, u 0..1 */
export const fxHearts = (p: Pen, u: number) => {
  for (let k = 0; k < 4; k++) { const v = (u + k / 4) % 1, x = 150 + 90 * Math.sin(k * 2.1 + v * 2), y = 270 - 230 * v, s = 22 + 14 * Math.sin(Math.PI * v);
    p.g.globalAlpha = Math.min(1, 3 * (1 - v));
    p.poly([[x, y + s], [x - s, y - s * 0.2], [x - s * 0.5, y - s * 0.8], [x, y - s * 0.4], [x + s * 0.5, y - s * 0.8], [x + s, y - s * 0.2]], "#ff5a8a", 5); }
  p.g.globalAlpha = 1;
};
/** a little fish (stuck on Gigio's helmet after the moat), 200 x 120 */
export const fxFish = (p: Pen, flap = 0) => { p.ell(90, 60, 60, 30, "#f2a43a", 6); p.poly([[150, 60], [190, 30 + 10 * flap], [190, 90 - 10 * flap]], "#e2803a", 5); p.ell(60, 52, 6, 6, "#241726", 0); };
export { mix, mul, INK };
