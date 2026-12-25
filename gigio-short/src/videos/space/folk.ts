// Cast for "Gigioland": outfits for toon.ts bodies (Gigio, his bronze statue, Filippo, Ennio, Yuri, Jack, Marta, the
// soldiers, townsfolk) and the short's effect cards (Zzz, confetti, sweat / tears, shout, the calendar, baguettes).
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
/** Gigio, the mayor: short and round, short dark hair, navy suit, the red mayor's sash */
export const GIGIO: Outfit = { jacket: "#2b3a63", pants: "#2c2c34", boots: "#1c1a20", hat: "hair", hair: "#3a2a20", buttons: "#e8c45a", sash: "#d23b3b", skin: "#f7cfae", build: "stout" };
/** the statue: Gigio in bronze (heroic pose); `sash` puts a real red sash on it at the end */
export const BRONZE = (sash = false): Outfit => ({ jacket: "#9a6a34", pants: "#8a5c2c", boots: "#6e4520", hat: "hair", hair: "#7a4e22", buttons: "#c9944a", sash: sash ? "#d23b3b" : "#8a5c2c", skin: "#b07a3e", build: "stout", bronze: true });
export const FILIPPO: Outfit = { jacket: "#8a4a2a", pants: "#2f3a52", boots: "#2a1c16", hat: "hair", hair: "#2e211a", style: "wavy", hairLen: 1, moustache: "#2e211a", skin: "#efc09a", buttons: "#d9c4a0" };
export const ENNIO: Outfit = { jacket: "#4f7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#241a14", style: "curly", skin: "#f2c6a2", buttons: "#e8e2d0" };
export const YURI: Outfit = { jacket: "#6a2a3a", pants: "#2c2c34", boots: "#1c1a20", hat: null, skin: "#f4cba8", buttons: "#d9c4a0" };
export const JACK: Outfit = { jacket: "#3f8fd2", pants: "#5a4a3a", boots: "#4a3426", hat: "hair", hair: "#6a4428", style: "wavy", hairLen: 0.45, skin: "#f7d2b2", buttons: "#f4f1ea" };
export const MARTA: Outfit = { jacket: "#c23b48", pants: "#3b3f52", boots: "#5a3a26", hat: "hair", hair: "#6a4028", style: "long", dress: "#c23b48", skin: "#f7cfae", buttons: "#f4e2b0" };
/** a soldier of Gigio: little, red tall shako, Gigio's moustache, rifle */
export const SOLDIER = (v = 0): Outfit => ({ jacket: "#2f5a9a", pants: "#f2efe6", boots: "#1c1a20", hat: "shako_tall", belt: "#f4f1ea", buttons: "#e8c45a", rifle: true, moustache: "#24201c", skin: SKINS[v % 4], build: "stout" });
export const SOLDIER_NR = (v = 0): Outfit => ({ ...SOLDIER(v), rifle: false });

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
export { mix, mul, INK };
