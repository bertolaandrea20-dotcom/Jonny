// Roman cast for "The Road Across the Sea": outfits for toon.ts bodies, a side-view horse, the chariot, and the
// short's own effect cards (buoyancy arrows, dirt clumps, grain sack, sweat, shine). Same Pen API and plum ink.
import { Pen, Outfit, Expr, INK, SKIN, SKINS, bodySide, mul, shade, mix } from "./toon";

const rad = (d: number) => (d * Math.PI) / 180;
type P2 = [number, number];

// ---------------- outfits ----------------
const LEGS = "#e9b98f"; // bare legs (stick limbs are drawn from this mixed with ink)
export const CALIGULA: Outfit = { jacket: "#e4b53e", pants: LEGS, boots: "#7a4a2a", hat: "wreath", sash: "#7b2d8a", buttons: "#fff3b0", skin: SKIN };
export const YOUNG_CAL: Outfit = { jacket: "#f1ead8", pants: LEGS, boots: "#7a4a2a", hat: "hair", hair: "#6a4428", sash: "#7b2d8a", build: "kid", skin: SKIN };
export const ASTRO: Outfit = { jacket: "#2e3d7c", pants: "#2e3d7c", boots: "#5a3b2a", hat: null, beard: "#f1efe9", buttons: "#f2d45a", build: "stout", skin: "#f5c9a0" };
export const NEPTUNE: Outfit = { jacket: "#2f8f86", pants: "#2f8f86", boots: "#2f8f86", hat: "crown", beard: "#f4f6f8", skin: "#8fd3c9", build: "stout" };
export const guard = (v = 0): Outfit => ({ jacket: "#b8362e", pants: LEGS, boots: "#6a3f22", hat: "galea", belt: "#c9a44a", buttons: "#c9a44a", skin: SKINS[v % 4],
  moustache: v % 4 === 1 ? "#4a3426" : undefined });
export const worker = (v = 0): Outfit => {
  const tunics = ["#c8a56e", "#9a6b45", "#b98a52", "#8c7a5a", "#a65f3e"];
  return { jacket: tunics[v % 5], pants: LEGS, boots: "#6a4a30", hat: v % 3 === 1 ? "cap" : "hair", cap: "#8a5a3a", hair: ["#3a2a1e", "#5a3b2a", "#24201c"][v % 3],
    belt: v % 2 ? "#6a4a30" : null, skin: SKINS[(v + 1) % 4], moustache: v % 4 === 2 ? "#3a2a1e" : undefined };
};
export const citizen = (v = 0): Outfit => {
  const togas = ["#f1ead8", "#e8dcc0", "#d9c9a8", "#f4efe2"];
  const o: Outfit = { jacket: togas[v % 4], pants: LEGS, boots: "#7a4a2a", hat: "hair", hair: ["#3a2a1e", "#6a4428", "#24201c", "#8a8a8a"][v % 4], skin: SKINS[v % 4] };
  if (v % 3 === 1) return { ...o, dress: ["#c25a5a", "#5a8fc2", "#d9a441"][v % 3 === 1 ? (v >> 1) % 3 : 0], hair: "#4a2e1e" };
  if (v % 5 === 0) return { ...o, sash: "#8a3a7a" };
  return o;
};
export const SAILOR: Outfit = { jacket: "#5d7a9a", pants: LEGS, boots: "#5a3b2a", hat: "cap", cap: "#c0553a", skin: "#c99067", moustache: "#2a201a" };
export const BATHER: Outfit = { jacket: "#f5c9a0", pants: "#f5c9a0", boots: "#f5c9a0", hat: null, skin: "#f5c9a0", build: "stout", moustache: "#3a2a1e" };

// ---------------- horse (side view, facing screen right) ----------------
/** a horse standing on (gx, gy) (ground point under the middle of its body) in design units, phase 0..1 of the gait */
export const horse = (p: Pen, gx: number, gy: number, phase: number, col = "#f3efe6", mane = "#c9c2b5", cloth: string | null = "#7b2d8a", far = false) => {
  const bodyC: P2 = [gx, gy - 535], rx = 390, ry = 160, legCol = far ? shade(col, 0.82) : col, inkW = 11;
  const two = Math.PI * 2;
  const leg = (hx: number, off: number, back: boolean) => {
    const a = rad(24) * Math.sin(two * (phase + off)), lift = Math.max(0, Math.sin(two * (phase + off) + 1.2));
    const top: P2 = [hx, gy - 470], L1 = 205, L2 = 215;
    const knee: P2 = [top[0] + Math.sin(a) * L1, top[1] + Math.cos(a) * L1];
    const bend = a + (back ? -1 : 1) * rad(35) * lift;
    const hoof: P2 = [knee[0] + Math.sin(bend) * L2, Math.min(gy - 18, knee[1] + Math.cos(bend) * L2)];
    p.line([top, knee, hoof], back ? shade(legCol, 0.8) : legCol, 34);
    p.poly([[hoof[0] - 22, hoof[1] - 8], [hoof[0] + 24, hoof[1] - 8], [hoof[0] + 28, hoof[1] + 16], [hoof[0] - 24, hoof[1] + 16]], "#3a3038", 7);
  };
  // far legs, tail, body, near legs, neck + head
  leg(bodyC[0] - 270, 0.5, true); leg(bodyC[0] + 250, 0.0, true);
  p.line([[bodyC[0] - rx + 20, bodyC[1] - 70], [bodyC[0] - rx - 60, bodyC[1] + 40], [bodyC[0] - rx - 70, bodyC[1] + 190]], mane, 40);
  p.ell(bodyC[0], bodyC[1], rx, ry, col, inkW);
  p.poly([[bodyC[0] + 230, bodyC[1] - 90], [bodyC[0] + 380, bodyC[1] - 330], [bodyC[0] + 470, bodyC[1] - 290], [bodyC[0] + 380, bodyC[1] + 20]], col, inkW);
  p.ell(bodyC[0] + 300, bodyC[1] - 40, 130, 115, col, 0);
  // mane along the neck
  p.poly([[bodyC[0] + 230, bodyC[1] - 120], [bodyC[0] + 360, bodyC[1] - 350], [bodyC[0] + 400, bodyC[1] - 340], [bodyC[0] + 280, bodyC[1] - 110]], mane, 8);
  // head
  const hc: P2 = [bodyC[0] + 500, bodyC[1] - 300];
  p.ell(hc[0], hc[1], 140, 66, col, inkW, 0, 360, 38);
  p.poly([[hc[0] - 70, hc[1] - 60], [hc[0] - 52, hc[1] - 130], [hc[0] - 30, hc[1] - 60]], col, 8); // ear
  p.dot(hc[0] - 10, hc[1] - 18, 11); p.dot(hc[0] + 92, hc[1] + 64, 7);
  p.arc(hc[0] + 70, hc[1] + 76, 20, 10, 20, 150, 6);
  if (cloth) {
    p.poly([[bodyC[0] - 150, bodyC[1] - 150], [bodyC[0] + 140, bodyC[1] - 150], [bodyC[0] + 120, bodyC[1] + 60], [bodyC[0] - 130, bodyC[1] + 60]], cloth, 9);
    p.stroke([[bodyC[0] - 130, bodyC[1] + 40], [bodyC[0] + 120, bodyC[1] + 40]], 14, "#e8c45a");
  }
  leg(bodyC[0] - 230, 0.0, false); leg(bodyC[0] + 290, 0.5, false);
};

/** Caligula riding: horse + seated rider, 1500 x 1400 canvas, hooves at y 1375, body centre x 700 */
export const RIDER_W = 1500, RIDER_H = 1400, RIDER_X = 700, RIDER_G = 1375;
export const rider = (p: Pen, phase: number, expr: Expr, light: number, blink: number, o: Outfit = CALIGULA) => {
  horse(p, RIDER_X, RIDER_G, phase);
  const g = p.g, bob = 10 * Math.cos(4 * Math.PI * phase), saddle = RIDER_G - 535 - 160;
  // standing side body with its legs clipped away at the saddle; hip (~y 639 in body space) sinks into the saddle
  g.save(); g.beginPath(); g.rect(0, 0, RIDER_W, saddle + 18 + bob); g.clip();
  g.translate(RIDER_X - 40 - 300, saddle - 639 + 12 + bob);
  bodySide(new Pen(g), o, { expr, mode: "stand", light, seed: 3, blink });
  g.restore();
  // the near leg hangs down the horse's side
  const hx = RIDER_X - 30, hy = saddle + 10 + bob;
  p.stroke([[hx, hy], [hx + 70, hy + 150], [hx + 40, hy + 300]], 15, mix(o.pants, INK, 0.55));
  p.line([[hx + 36, hy + 300], [hx + 80, hy + 306]], o.boots, 18);
};

/** chariot pulled by two horses, Caligula standing in it: 2700 x 1400 canvas, ground y 1375; car centre x 560 */
export const CHAR_W = 2700, CHAR_H = 1400, CHAR_X = 1300, CHAR_G = 1375;
export const chariot = (p: Pen, phase: number, expr: Expr, light: number, blink: number) => {
  horse(p, 1920, CHAR_G - 6, phase + 0.25, "#ece5d6", "#b8ae9e", null, true);
  horse(p, 1800, CHAR_G, phase, "#f6f2ea", "#c9c2b5", null);
  // pole and traces
  p.line([[700, 1110], [1500, 980]], "#8a5a34", 18);
  const g = p.g;
  g.save(); g.translate(560 - 300, 1060 - 975);
  bodySide(new Pen(g), CALIGULA, { expr, mode: "stand", light, seed: 3, blink });
  g.restore();
  // car: curved front screen, gold trim
  p.poly([[360, 1080], [780, 1080], [800, 900], [740, 760], [600, 800], [520, 960], [380, 980]], "#b8362e", 12);
  p.stroke([[740, 770], [790, 900], [775, 1070]], 16, "#e8c45a");
  p.stroke([[400, 1060], [770, 1060]], 12, "#e8c45a");
  // reins
  p.stroke([[600, 720], [1150, 860], [2180, 840]], 5, "#5a3b2a");
  // wheel with turning spokes
  const wc: P2 = [560, 1195], r = 175;
  p.ell(wc[0], wc[1], r, r, null, 26);
  p.ell(wc[0], wc[1], r, r, null, 12);
  for (let k = 0; k < 6; k++) {
    const a = phase * Math.PI * 2 * 0.5 + (k * Math.PI) / 3;
    p.stroke([wc, [wc[0] + Math.cos(a) * r, wc[1] + Math.sin(a) * r]], 12, "#7a4b2a");
  }
  p.ell(wc[0], wc[1], r, r, null, 0);
  p.arc(wc[0], wc[1], r - 4, r - 4, 0, 360, 16, "#a8724a");
  p.arc(wc[0], wc[1], r + 6, r + 6, 0, 360, 6, INK);
  p.ell(wc[0], wc[1], 34, 34, "#e8c45a", 8);
};

// ---------------- effect cards ----------------
/** fat up arrow (buoyancy), 300 x 500 canvas; k 0..1 grows the arrow */
export const fxArrow = (p: Pen, col = "#46a8e8") => {
  p.poly([[110, 480], [190, 480], [190, 200], [270, 200], [150, 30], [30, 200], [110, 200]], col, 14);
  p.stroke([[130, 440], [130, 230]], 10, mix(col, "#ffffff", 0.55));
};
/** thrown earth clump, 200 x 200 */
export const fxClump = (p: Pen, seed: number) => {
  const pts: P2[] = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, r = 70 + 22 * Math.sin(i * 2.7 + seed * 1.3); pts.push([100 + Math.cos(a) * r, 100 + Math.sin(a) * r * 0.8]); }
  p.poly(pts, "#8a6240", 9);
  p.ell(80, 82, 18, 12, "#a9805a", 0);
};
/** burlap sack, 400 x 400 */
export const fxSack = (p: Pen, flat = 0) => {
  const t = 1 - flat;
  p.poly([[70, 380], [330, 380], [350, 300 - 40 * t], [300, 120 + 80 * flat], [250, 90 + 120 * flat], [150, 90 + 120 * flat], [100, 120 + 80 * flat], [50, 300 - 40 * t]], "#d9b77a", 12);
  p.stroke([[150, 100 + 120 * flat], [250, 100 + 120 * flat]], 10, "#8a6a3a");
  p.stroke([[110, 330], [290, 330]], 4, "#b8955a");
};
/** shine star for the gold breastplate, 300 x 300, t 0..1 */
export const fxShine = (p: Pen, t: number) => {
  const s = Math.sin(Math.PI * t), r = 140 * s, w = 22 * s;
  if (s < 0.02) return;
  p.poly([[150, 150 - r], [150 + w, 150 - w], [150 + r, 150], [150 + w, 150 + w], [150, 150 + r], [150 - w, 150 + w], [150 - r, 150], [150 - w, 150 - w]], "#fff6cf", 6);
};
/** big sweat drop, 160 x 220 */
export const fxSweat = (p: Pen) => {
  p.poly([[80, 20], [130, 130], [120, 180], [80, 205], [40, 180], [30, 130]], "#9fd4ff", 10);
  p.ell(66, 150, 12, 20, "#e6f5ff", 0);
};
/** amphora, 200 x 400 (grain ship cargo) */
export const fxAmphora = (p: Pen) => {
  p.poly([[70, 60], [130, 60], [126, 110], [170, 170], [160, 290], [100, 390], [40, 290], [30, 170], [74, 110]], "#c8703f", 10);
  p.stroke([[74, 80], [40, 110], [52, 150]], 10, "#a8582f");
  p.stroke([[126, 80], [160, 110], [148, 150]], 10, "#a8582f");
};
export const mixc = mix;
export { mul };
