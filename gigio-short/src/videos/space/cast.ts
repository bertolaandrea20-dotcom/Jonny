// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { FPS, SHOTS, V3, smooth, clamp01, GIG, PLINTH, STATUE, STATUE_S, NAP, DOOR, STU, SUSP, filAt } from "./story";
import {
  folk, GIGIO, BRONZE, FILIPPO, ENNIO, YURI, JACK, MARTA, SOLDIER, SOLDIER_NR,
  fxZzz, fxConfetti, fxSweat, fxShout, fxCalendar, fxBaguette, fxTears, fxCuffs, fxBackpack,
} from "./folk";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
/** card geometry: W x H design units, the ground point (gx, gy) of the drawing at the mesh origin */
const cardGeo = (W: number, H: number, gx: number, gy: number) => { const g = new THREE.PlaneGeometry(W * SU, H * SU); g.translate((W / 2 - gx) * SU, (gy - H / 2) * SU, 0); return g; };
const BODY = cardGeo(600, 1000, 300, 975);
export const GEOS: Record<string, THREE.BufferGeometry> = { body: BODY, prop: cardGeo(400, 400, 200, 385) };
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "prop"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" | "space" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night" | "space", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.25, 0.27, 0.4], space: [0.22, 0.22, 0.32] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- the cast by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
/** expression by cue: [frame, expr] pairs, each switching 2 f before its word */
const cue = (t: number, list: [number, Expr][]): Expr => { let e = list[0][1]; for (const [f, x] of list) if (t >= f / FPS - LEAD) e = x; return e; };
const on = (t: number, f: number) => t >= f / FPS - LEAD;
const since = (t: number, f: number) => t - f / FPS;

const stand = (out: Stage, cam: CamInfo, who: Who, p: V3, fo: FrontOpts, scale = 1, shadow = true) => {
  out.places.push(person(cam, who, p[0], p[1], p[2], { side: false, mirror: false }, fo, {}, scale));
  if (shadow) blob(out, p[0], p[1], p[2], scale);
};
const walkSide = (out: Stage, cam: CamInfo, who: Who, p: V3, dx: number, phase: number, expr: Expr, t: number, scale = 1, fprop?: FrontOpts["prop"]) => {
  const view = viewOf(cam, p[0], p[2], dx, 0);
  const fo: FrontOpts = { mode: "march", phase, expr, blink: lidAt(t, who.i), prop: fprop };
  const so: SideOpts = { mode: "march", phase, expr, blink: lidAt(t, who.i), stomp: 0.6, stride: view.fs };
  out.places.push(person(cam, who, p[0], p[1], p[2], fprop ? { side: false, mirror: false } : view, fo, so, scale));
  blob(out, p[0], p[1], p[2], scale);
};
const prop = (out: Stage, key: string, draw: (p: Pen) => void, p: V3, scale = 1) =>
  out.places.push({ key, geo: "prop", x: p[0], y: p[1], z: p[2], scale, draw, size: [400, 400, 1] });

// ---- effect helpers ----
/** a growing, fading cartoon puff is not needed here; burst = a quick star flash */
const burst = (out: Stage, t: number, f0: number, p: V3, size: number, col = "#ffe38a", dur = 0.5) => {
  const u = since(t, f0) / dur;
  if (u < 0 || u >= 1) return;
  const uq = q(u, 30);
  out.fx.push({ key: `burst${col}|${uq}`, cw: 500, ch: 500, draw: (pp) => fxBurst(pp, uq, col, 12, 60, 240), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const zzz = (out: Stage, key: string, t: number, p: V3, size: number, rate = 0.45) => {
  const u = q((t * rate + hh(key.length, 3)) % 1, 30);
  out.fx.push({ key: `zzz|${u}`, cw: 300, ch: 400, draw: (pp) => fxZzz(pp, u), x: p[0], y: p[1], z: p[2], w: size * 0.75, h: size });
};
const CONF = ["#e2453c", "#f2b632", "#3f8fd2", "#5aa83c", "#f4f1ea", "#c25a7a"];
/** confetti falling in a box around c (half sizes hx, hz), from height top */
const confetti = (out: Stage, t: number, c: V3, hx: number, hz: number, top: number, n: number, size = 0.12, kind: "conf" | "seed" = "conf") => {
  for (let i = 0; i < n; i++) {
    const sp = 0.7 + 0.6 * hh(i, 1), y = top - ((t * sp * 1.6 + hh(i, 2) * top) % top);
    const x = c[0] + (hh(i, 3) - 0.5) * 2 * hx + 0.3 * Math.sin(t * 2 + i), z = c[2] + (hh(i, 4) - 0.5) * 2 * hz;
    const rot = t * (2 + 3 * hh(i, 5)) * (i % 2 ? 1 : -1);
    if (kind === "seed") continue;
    else { const col = CONF[i % CONF.length]; out.fx.push({ key: `conf${col}`, cw: 120, ch: 80, draw: (pp) => fxConfetti(pp, col), x, y: c[1] + y, z, w: size, h: size * 0.66, rot }); }
  }
};

// ---- crowds ----
type Spot = { p: V3; i: number };
const SQUARE: Spot[] = (() => {
  const out: Spot[] = [];
  for (let i = 0; i < 48; i++) {
    const row = Math.floor(i / 8), col = i % 8;
    out.push({ i, p: [-8.4 + col * 2.4 + (row % 2) * 1.1 + (hh(i, 1) - 0.5) * 0.8, 0, 3 + row * 2.0 + (hh(i, 2) - 0.5) * 0.8] });
  }
  return out;
})();
const cheer = (out: Stage, cam: CamInfo, t: number, spots: Spot[], lively = 1) => {
  for (const { p, i } of spots) {
    const up = hh(i, 7) < 0.55 * lively;
    stand(out, cam, { i: 300 + i, o: folk(i), okey: `f${i % 24}` }, p, {
      mode: "stand", expr: (["laugh", "grin", "smile", "laugh"] as Expr[])[i % 4], blink: lidAt(t, 300 + i), facing: (i % 3 - 1) as -1 | 0 | 1,
      wave: up ? q(0.55 + 0.35 * Math.sin(t * 7 + i), 10) : undefined, headTilt: up ? -0.12 : 0,
    }, i % 5 === 3 ? 0.72 : 1);
  }
};

// ---- the people ----
const SC = { gigio: 0.86, filippo: 1.1, ennio: 1.1, yuri: 1.12, jack: 1.0, marta: 0.92, soldier: 0.8 };
const W = {
  gigio: { i: 700, o: GIGIO, okey: "gigio" }, filippo: { i: 701, o: FILIPPO, okey: "fil" }, ennio: { i: 702, o: ENNIO, okey: "enn" },
  yuri: { i: 703, o: YURI, okey: "yuri" }, jack: { i: 704, o: JACK, okey: "jack" }, marta: { i: 705, o: MARTA, okey: "marta" },
};
const soldier = (i: number, rifle = true): Who => ({ i: 800 + i, o: rifle ? SOLDIER(i) : SOLDIER_NR(i), okey: `so${rifle ? "r" : "n"}${i % 4}` });
/** the bronze statue on its plinth, pointing heroically */
const statue = (out: Stage, cam: CamInfo, sash = false) =>
  out.places.push(person(cam, { i: 790, o: BRONZE(sash), okey: `bronze${sash}` }, STATUE[0], STATUE[1], STATUE[2], { side: false, mirror: false },
    { mode: "stand", expr: "stern", prop: "point", blink: 0, facing: 0 }, {}, STATUE_S));
/** square crowd, minus the plinth */
const SQ = SQUARE.filter(({ p }) => Math.hypot(p[0] - PLINTH[0], p[2] - PLINTH[2]) > 2.6);
const tears = (out: Stage, t: number, head: V3, s: number) => {
  for (const sd of [-1, 1]) { const u = q((t * 2.4 + (sd > 0 ? 0.5 : 0)) % 1, 10); out.fx.push({ key: `tears${u}`, cw: 120, ch: 300, draw: (pp) => fxTears(pp, u), x: head[0] + sd * 0.11 * s, y: head[1] - 0.2 * s, z: head[2] - 0.08, w: 0.1 * s, h: 0.25 * s, rot: 0 }); }
};
const shout = (out: Stage, t: number, p: V3, w = 0.6) => { const tt = q((t * 4) % 1, 6); out.fx.push({ key: `shout${tt}`, cw: 400, ch: 300, draw: (pp) => fxShout(pp, tt), x: p[0], y: p[1], z: p[2], w, h: w * 0.75 }); };
const calendar = (out: Stage, p: V3, sad: number, scale = 1.6) => out.places.push({ key: `cal${sad}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale,
  draw: (pp) => { pp.g.save(); pp.g.translate(200, 385); pp.g.scale(0.72, 0.72); pp.g.translate(-200, -510); fxCalendar(pp, sad); pp.g.restore(); }, size: [800, 800, 2] });
/** Gigio on the balcony: yawning, waving or holding up today's decree */
const gigioBal = (out: Stage, cam: CamInfo, t: number, fo: FrontOpts) => stand(out, cam, W.gigio, GIG, { mode: "stand", blink: lidAt(t, 700), ...fo }, SC.gigio, false);
/** the lineup in the interrogation room */
const lineup = (out: Stage, cam: CamInfo, t: number, f: number, only?: string) => {
  const sh = (k: string) => !only || only === k;
  if (sh("ennio")) { stand(out, cam, W.ennio, SUSP.ennio, { mode: "stand", expr: "relief", blink: 1, headTilt: 0.18 }, SC.ennio); zzz(out, "enn", t, [SUSP.ennio[0] + 0.25, 2.55, SUSP.ennio[2] - 0.1], 0.45); }
  if (sh("jack")) stand(out, cam, W.jack, SUSP.jack, { mode: "stand", expr: "nervous", blink: lidAt(t, 704), facing: 1 }, SC.jack);
  if (sh("yuri")) stand(out, cam, W.yuri, SUSP.yuri, { mode: "stand", expr: "neutral", blink: Math.max(0.5, lidAt(t, 703)), facing: -1 }, SC.yuri);
  if (sh("filippo")) {
    out.places.push({ key: "pack0", geo: "prop", x: SUSP.filippo[0], y: 0.35, z: SUSP.filippo[2] + 0.25, scale: 2.4, draw: (pp) => fxBackpack(pp, 0), size: [800, 800, 2] });
    stand(out, cam, W.filippo, SUSP.filippo, { mode: "stand", expr: "whistle", blink: lidAt(t, 701), facing: -1 }, SC.filippo);
  }
  void f;
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  const town = id <= 9 || id >= 15;
  if (town && !(id === 5 || id === 6) && !(id === 9 && f >= 630)) statue(out, cam, id === 20);
  switch (id) {
    case 1: {
      cheer(out, cam, t, SQ, 0.8);
      gigioBal(out, cam, t, { expr: "grin", wave: q(0.6 + 0.35 * Math.sin(t * 7), 10) });
      confetti(out, t, [0, 0, 9], 9, 6, 6, 40);
      break;
    }
    case 2: { // the army of Gigio marching across the square
      for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 7; c2++) {
        const x = -14 + c2 * 1.5 + 1.3 * (t - 55 / FPS), z = -3.2 + r * 1.25;
        walkSide(out, cam, soldier(r * 7 + c2), [x, 0, z], 1, q((t * 2) % 1, 16), "stern", t, SC.soldier);
      }
      break;
    }
    case 3: {
      const yawn = f < 122;
      gigioBal(out, cam, t, yawn ? { expr: "whistle", blink: 1, wave: q(0.9, 10), headTilt: -0.1 } : { expr: "grin", prop: "scroll", sign: 3 });
      break;
    }
    case 4: case 7: {
      const sign = id === 4 ? 0 : 1, hit = on(t, id === 4 ? 218 : 475);
      gigioBal(out, cam, t, { expr: hit ? "stern" : "grin", prop: "scroll", sign, facing: id === 4 ? 1 : -1 });
      burst(out, t, id === 4 ? 218 : 475, [GIG[0] + 0.25, GIG[1] + 1.75, GIG[2] - 0.4], 1.0, "#ffffff", 0.35);
      cheer(out, cam, t, SQ.filter((x) => x.p[2] > 9), 0.3);
      break;
    }
    case 5: { // everyone walks backwards; Filippo into the bakery
      const fp = filAt(f), ph = q(((-t * 1.8) % 1 + 1) % 1, 16);
      if (fp[0] > DOOR[0] + 0.35) walkSide(out, cam, W.filippo, fp, 1, ph, "neutral", t, SC.filippo);
      for (let i = 0; i < 5; i++) {
        const x = -8 - 1.4 * (t - 8) - i * 2.6 + 3 * hh(i, 4), z = -2.5 - i * 1.3;
        walkSide(out, cam, { i: 720 + i, o: folk(20 + i), okey: `bw${i}` }, [x, 0, z], 1, q(((-t * 1.7 + i * 0.3) % 1 + 1) % 1, 16), (["nervous", "neutral", "stern"] as Expr[])[i % 3], t);
      }
      break;
    }
    case 6: {
      const fp = filAt(f), moving = f < 398, n = 40;
      stand(out, cam, W.filippo, fp, { mode: moving ? "stroll" : "stand", phase: q(((-t * 1.8) % 1 + 1) % 1, 16), expr: on(t, 396) ? "dazed" : "grin", blink: lidAt(t, 701), prop: "bread", sign: n, facing: 1 }, SC.filippo);
      burst(out, t, 396, [fp[0] + 0.1, 2.6, fp[2] - 0.3], 1.1, "#fff3c0", 0.35);
      break;
    }
    case 8: { // the calendar, arrested, between two soldiers
      const x = -1.5 + 1.1 * (t - 505 / FPS), z = 1.2, ph = q((t * 2) % 1, 16);
      walkSide(out, cam, soldier(1, false), [x - 0.9, 0, z], 1, ph, "stern", t, SC.soldier);
      walkSide(out, cam, soldier(2, false), [x + 0.9, 0, z + 0.05], 1, ph, "stern", t, SC.soldier);
      calendar(out, [x, 0.05 + 0.04 * Math.abs(Math.sin(t * 12)), z - 0.05], on(t, 535) ? 1 : 0);
      if (on(t, 535)) out.fx.push({ key: "cuffs", cw: 300, ch: 160, draw: fxCuffs, x, y: 0.85, z: z - 0.2, w: 0.3, h: 0.16 });
      burst(out, t, 535, [x, 1.2, z - 0.3], 0.9, "#ffffff", 0.3);
      for (let i = 0; i < 4; i++) stand(out, cam, { i: 730 + i, o: folk(30 + i), okey: `wt${i}` }, [-3 + i * 1.8, 0, 7.5 + (i % 2)], { mode: "stand", expr: (["shock", "nervous", "shock", "dazed"] as Expr[])[i], blink: lidAt(t, 730 + i), facing: (i % 2 ? -1 : 1) as -1 | 1 });
      break;
    }
    case 9: {
      if (f < 630) for (let i = 0; i < 5; i++) {
        const p: V3 = [-3.2 + i * 1.6, 0, 10.5 + (i % 2) * 1.2];
        stand(out, cam, soldier(10 + i), p, { mode: "stand", expr: (["shock", "nervous", "dazed", "shock", "nervous"] as Expr[])[i], blink: lidAt(t, 810 + i), facing: (Math.sin(t * 3 + i) > 0 ? 1 : -1) as -1 | 1, headTilt: -0.15 }, SC.soldier);
      }
      break;
    }
    case 10: {
      lineup(out, cam, t, f);
      stand(out, cam, soldier(20, false), [STU[0] - 3.2, 0, 0.2], { mode: "stand", expr: "stern", blink: lidAt(t, 820), facing: 1 }, SC.soldier);
      stand(out, cam, soldier(21, false), [STU[0] + 3.2, 0, 0.2], { mode: "stand", expr: "stern", blink: lidAt(t, 821), facing: -1 }, SC.soldier);
      break;
    }
    case 11: {
      lineup(out, cam, t, f, f < 838 ? "ennio" : undefined);
      if (f >= 838) {
        const sp: V3 = [SUSP.ennio[0] + 1.0, 0, 1.2];
        stand(out, cam, soldier(22, false), sp, { mode: "stand", expr: "stern", blink: lidAt(t, 822), facing: -1, prop: "point" }, SC.soldier);
        if (f >= 850) shout(out, t, [sp[0] - 0.35, 1.75, sp[2] - 0.1], 0.5);
      }
      break;
    }
    case 12: {
      if (f < 958) {
        lineup(out, cam, t, f, "jack");
        const shouting = f >= 906 && f < 952;
        out.places.pop(); // replace the lineup Jack with the shouting one
        stand(out, cam, W.jack, SUSP.jack, { mode: "stand", expr: shouting ? "shock" : "nervous", blink: lidAt(t, 704), facing: 0, wave: shouting ? q(0.8 + 0.15 * Math.sin(t * 12), 10) : undefined }, SC.jack, false);
        if (shouting) shout(out, t, [SUSP.jack[0] + 0.45, 2.2, SUSP.jack[2] - 0.3], 0.5);
      } else if (f < 1022) {
        lineup(out, cam, t, f, "jack");
        for (const [k, dx] of [[0, -0.55], [1, 0.55]] as const) stand(out, cam, soldier(23 + k, false), [STU[0] - 0.7 + dx, 0, 0.6], { mode: "stand", expr: "dazed", blink: lidAt(t, 823 + k), facing: (k ? -1 : 1) as -1 | 1, headTilt: (k ? -1 : 1) * 0.15 }, SC.soldier);
      } else {
        lineup(out, cam, t, f, "jack");
        out.places.pop();
        stand(out, cam, W.jack, SUSP.jack, { mode: "stand", expr: "pained", blink: 0.5, facing: 0, headTilt: 0.06 * Math.sin(t * 9) }, SC.jack, false);
        tears(out, t, [SUSP.jack[0], 1.95, SUSP.jack[2]], 1);
      }
      break;
    }
    case 13: {
      const conf = on(t, 1076);
      lineup(out, cam, t, f, "yuri");
      out.places.pop();
      stand(out, cam, W.yuri, SUSP.yuri, { mode: "stand", expr: conf ? "relief" : "neutral", blink: conf ? 0.5 : Math.max(0.5, lidAt(t, 703)), facing: 0, prop: conf ? "cuffs" : undefined }, SC.yuri, false);
      if (on(t, 1098)) out.fx.push({ key: "cuffs", cw: 300, ch: 160, draw: fxCuffs, x: SUSP.yuri[0], y: 1.22, z: SUSP.yuri[2] - 0.25, w: 0.26, h: 0.14 });
      break;
    }
    case 14: {
      const open = clamp01((f - 1239) / 6);
      out.places.push({ key: `pack${q(open, 6)}`, geo: "prop", x: SUSP.filippo[0], y: 0.35, z: SUSP.filippo[2] + 0.25, scale: 2.4, draw: (pp) => fxBackpack(pp, q(open, 6)), size: [800, 800, 2] });
      stand(out, cam, W.filippo, SUSP.filippo, { mode: "stand", expr: f >= 1239 ? "nervous" : "whistle", blink: lidAt(t, 701), facing: -1 }, SC.filippo);
      for (const [k, dx] of [[0, -1.1], [1, 1.0]] as const) stand(out, cam, soldier(25 + k, false), [SUSP.filippo[0] + dx, 0, 1.4], { mode: "stand", expr: f >= 1239 ? "shock" : "stern", blink: lidAt(t, 825 + k), facing: (k ? -1 : 1) as -1 | 1, headTilt: 0.1 }, SC.soldier);
      if (f >= 1239) for (let i = 0; i < 16; i++) {
        const u = t - 1239 / FPS - i * 0.025; if (u < 0) continue;
        const a = -0.9 + 1.8 * hh(i, 3), v = 1.6 + 1.2 * hh(i, 4), up = 3.4 + 1.5 * hh(i, 5);
        const y = 2.4 + up * u - 4.9 * u * u; if (y < 0.05) continue;
        out.fx.push({ key: "baguette", cw: 400, ch: 120, draw: fxBaguette, x: SUSP.filippo[0] + Math.sin(a) * v * u, y, z: SUSP.filippo[2] + 0.1 - Math.cos(a) * v * u * 0.8, w: 0.5, h: 0.15, rot: u * 8 * (i % 2 ? 1 : -1) });
      }
      burst(out, t, 1239, [SUSP.filippo[0], 2.5, SUSP.filippo[2]], 1.2, "#fff3c0", 0.35);
      break;
    }
    case 15: {
      const up = f >= 1376;
      const mp: V3 = up ? [-1.6, 0, 1.4] : [-2.8 + 0.6 * smooth((f - 1300) / 60), 0, 0.6];
      stand(out, cam, W.marta, mp, { mode: "stand", expr: up ? "neutral" : "stern", blink: lidAt(t, 705), facing: 1, prop: "magnifier", headTilt: up ? -0.22 : 0 }, SC.marta);
      for (let i = 0; i < 3; i++) stand(out, cam, { i: 740 + i, o: folk(40 + i), okey: `sq${i}` }, [-8 + i * 2.2, 0, 9 + i], { mode: "stand", expr: "neutral", blink: lidAt(t, 740 + i), facing: 1 });
      break;
    }
    case 16: {
      zzz(out, "nap", t, at3(NAP, [0.1, 0.9, -0.1]), 0.8, 0.6);
      break;
    }
    case 17: case 18: {
      const awake = id === 18 && on(t, 1695), up = id === 18 && on(t, 1712);
      if (!up) stand(out, cam, W.gigio, NAP, { mode: "sit", expr: awake ? "shock" : "relief", blink: awake ? lidAt(t, 700) : 1, headTilt: awake ? 0 : 0.32, facing: -1 }, SC.gigio, false);
      else stand(out, cam, W.gigio, at3(NAP, [0, 0.1, 0]), { mode: "stand", expr: on(t, 1751) ? "stern" : "grin", blink: lidAt(t, 700), prop: "scroll", sign: 2, facing: -1 }, SC.gigio, false);
      if (!awake) zzz(out, "nap", t, at3(NAP, [0.25, 1.2, -0.1]), 0.6, 0.6);
      if (id === 18) burst(out, t, 1775, at3(NAP, [0.2, 1.9, -0.3]), 0.9, "#ffffff", 0.35);
      if (id === 17 && f >= 1608) {
        for (let i = 0; i < 8; i++) {
          const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2), p: V3 = [PLINTH[0] + sd * (3.2 + 1.3 * k), 0, PLINTH[2] - 2.4 + 1.6 * k];
          const sold = k % 2 === 0;
          stand(out, cam, sold ? soldier(30 + i, false) : { i: 750 + i, o: folk(50 + i), okey: `sl${i}` }, p,
            { mode: "stand", expr: "stern", blink: lidAt(t, 750 + i), facing: (sd > 0 ? -1 : 1) as -1 | 1, prop: "salute", headTilt: -0.12 }, sold ? SC.soldier : 1);
        }
      }
      break;
    }
    case 19: { // Gigio arrested, marched off between two soldiers
      const x = -1.4 + 1.0 * (t - 1810 / FPS), z = 1.4, ph = q((t * 2) % 1, 16);
      walkSide(out, cam, soldier(40, false), [x - 0.75, 0, z], 1, ph, "stern", t, SC.soldier);
      walkSide(out, cam, soldier(41, false), [x + 0.75, 0, z + 0.05], 1, ph, "stern", t, SC.soldier);
      stand(out, cam, W.gigio, [x, 0, z - 0.05], { mode: "stroll", phase: ph, expr: on(t, 1843) ? "shock" : "nervous", blink: lidAt(t, 700), prop: "cuffs" }, SC.gigio);
      if (on(t, 1843)) out.fx.push({ key: "cuffs", cw: 300, ch: 160, draw: fxCuffs, x, y: 0.98, z: z - 0.25, w: 0.24, h: 0.13 });
      burst(out, t, 1843, [x, 1.5, z - 0.3], 0.9, "#ffffff", 0.3);
      break;
    }
    case 20: {
      cheer(out, cam, t, SQ, 1);
      confetti(out, t, [0, 0, 5], 8, 6, 9, 60);
      break;
    }
  }
  return out;
};
const at3 = (o: V3, d: V3): V3 => [o[0] + d[0], o[1] + d[1], o[2] + d[2]];
