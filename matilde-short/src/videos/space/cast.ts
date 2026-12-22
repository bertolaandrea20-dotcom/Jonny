// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { FPS, SHOTS, V3, smooth, clamp01, easeOut, BAL, WBAL, M0, G0, SER, CAT, HOLE, TABLE, ARCH, LECT, DPEEK, catArm, flight, geyser } from "./story";
import {
  folk, MATILDE, GIGIO, GIGIO_HURT, GUARD, fxConfetti, fxShout, fxPop, fxPerfume,
  fxDragon, fxCow, fxCatapult, fxNotes, fxAngry, fxRain, fxCloud, fxGeyser, fxDirt, fxPlans, fxArch, fxLectern, fxCardTable, fxHearts, fxFish,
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
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "prop"; roll?: number; size?: [number, number, number]; sx?: number; sy?: number;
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
const CONF = ["#e2453c", "#f2b632", "#3f8fd2", "#5aa83c", "#f4f1ea", "#c25a7a"];
/** confetti falling in a box around c (half sizes hx, hz), from height top */
const confetti = (out: Stage, t: number, c: V3, hx: number, hz: number, top: number, n: number, size = 0.12) => {
  for (let i = 0; i < n; i++) {
    const sp = 0.7 + 0.6 * hh(i, 1), y = top - ((t * sp * 1.6 + hh(i, 2) * top) % top);
    const x = c[0] + (hh(i, 3) - 0.5) * 2 * hx + 0.3 * Math.sin(t * 2 + i), z = c[2] + (hh(i, 4) - 0.5) * 2 * hz;
    const rot = t * (2 + 3 * hh(i, 5)) * (i % 2 ? 1 : -1);
    { const col = CONF[i % CONF.length]; out.fx.push({ key: `conf${col}`, cw: 120, ch: 80, draw: (pp) => fxConfetti(pp, col), x, y: c[1] + y, z, w: size, h: size * 0.66, rot }); }
  }
};

// ---- the people ----
const W = {
  mat: { i: 700, o: MATILDE, okey: "matilde" } as Who, gig: { i: 701, o: GIGIO, okey: "gigio" } as Who, hurt: { i: 701, o: GIGIO_HURT, okey: "gigioH" } as Who,
};
const guard = (i: number): Who => ({ i: 800 + i, o: GUARD(i), okey: `gd${i % 3}` });
const guest = (i: number): Who => ({ i: 850 + i, o: folk(i), okey: `gs${i}` });
const at3 = (o: V3, d: V3): V3 => [o[0] + d[0], o[1] + d[1], o[2] + d[2]];
const SU2 = 0.00216;
/** a lit prop card drawn at a resolution chosen by distance */
const propAt = (out: Stage, cam: CamInfo, key: string, draw: (p: Pen) => void, p: V3, scale: number, mirror = false) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.4 * scale, p[2])) / scale;
  const sz: [number, number, number] = d < 1.2 ? [1600, 1600, 4] : d < 3 ? [1000, 1000, 2.5] : d < 7 ? [600, 600, 1.5] : [400, 400, 1];
  out.places.push({ key, geo: "prop", x: p[0], y: p[1], z: p[2], scale, mirror, draw, size: sz });
};
type DragonO = Parameters<typeof fxDragon>[1];
const DSC = 3.4;
const dragon = (out: Stage, cam: CamInfo, p: V3, o: DragonO = {}, sc = DSC, shadow = true) => {
  const k = { ...o, mouth: q(o?.mouth ?? 0, 6), chew: o?.chew !== undefined ? q(o.chew, 8) : undefined, look: q(o?.look ?? 0, 6), wing: q(o?.wing ?? 0, 6) };
  propAt(out, cam, `dragon|${fkey(k)}`, (pp) => fxDragon(pp, k), p, sc);
  if (shadow && p[1] < 0.05) blob(out, p[0], p[1], p[2], 2.6);
};
const notes = (out: Stage, t: number, p: V3, w = 0.9) => { const u = q((t * 0.6) % 1, 20); out.fx.push({ key: `notes${u}`, cw: 300, ch: 300, draw: (pp) => fxNotes(pp, u), x: p[0], y: p[1], z: p[2], w, h: w }); };
const hearts = (out: Stage, t: number, p: V3, w = 0.8) => { const u = q((t * 0.7) % 1, 20); out.fx.push({ key: `hearts${u}`, cw: 300, ch: 300, draw: (pp) => fxHearts(pp, u), x: p[0], y: p[1], z: p[2], w, h: w }); };
const shout = (out: Stage, t: number, p: V3, w = 0.6) => { const tt = q((t * 4) % 1, 6); out.fx.push({ key: `shout${tt}`, cw: 400, ch: 300, draw: (pp) => fxShout(pp, tt), x: p[0], y: p[1], z: p[2], w, h: w * 0.75 }); };
const pop = (out: Stage, t: number, f0: number, p: V3, size: number) => {
  const u = since(t, f0) / 0.45; if (u < 0 || u >= 1) return;
  const uq = q(u, 20); out.fx.push({ key: `pop${uq}`, cw: 400, ch: 400, draw: (pp) => fxPop(pp, uq), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const rain = (out: Stage, cam: CamInfo, t: number, k: number) => {
  if (k <= 0) return;
  // a few rain sheets between the camera and the subject, scrolling down
  for (let i = 0; i < 4; i++) {
    const d = 1.6 + i * 1.3, sd = Math.floor(t * 12 + i * 3) % 4;
    const fwd = tmp.set(0, 0, 1);
    void fwd;
    const x = cam.pos.x + (i % 2 ? 0.3 : -0.3), z = cam.pos.z + d;
    out.fx.push({ key: `rain${sd}`, cw: 400, ch: 600, draw: (pp) => fxRain(pp, sd), x, y: cam.pos.y - 0.1, z, w: 1.0 + 0.7 * d, h: 1.5 + 1.05 * d, soft: true });
  }
};
const stand2 = (out: Stage, cam: CamInfo, who: Who, p: V3, t: number, fo: FrontOpts, shadow = true) => stand(out, cam, who, p, { mode: "stand", blink: lidAt(t, who.i), ...fo }, 1, shadow);

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  switch (id) {
    case 1: {
      stand2(out, cam, W.mat, M0, t, { expr: f < 63 ? "smile_closed" : "smile", facing: 0, look: f < 63 ? 0 : 0.3 });
      if (f >= 63) { const u = q((t * 0.6) % 1, 20); out.fx.push({ key: `perf${u}`, cw: 300, ch: 300, draw: (pp) => fxPerfume(pp, u), x: M0[0] - 0.55, y: 1.7, z: M0[2] - 0.2, w: 0.5, h: 0.5 }); }
      break;
    }
    case 2: {
      stand2(out, cam, W.mat, BAL, t, { expr: "smile_closed", facing: 0 }, false);
      break;
    }
    case 3: {
      stand2(out, cam, W.gig, G0, t, { expr: on(t, 247) ? "grin" : "smile", facing: 0, prop: "flower" });
      if (on(t, 256)) { hearts(out, t, at3(G0, [-0.45, 1.75, -0.2]), 0.6); pop(out, t, 258, at3(G0, [0, 1.6, -0.3]), 0.9); }
      break;
    }
    case 4: {
      const close = f >= 390;
      stand2(out, cam, W.gig, G0, t, { expr: f >= 394 ? "laugh" : on(t, 338) ? "grin" : "smile", facing: -1, prop: "scroll", sign: 0 });
      const un = close ? 1 : smooth((f - 300) / 60), h = 0.4 + 1.0 * un;
      out.fx.push({ key: `plans${q(un, 20)}`, cw: 300, ch: 600, draw: (pp) => fxPlans(pp, q(un, 20)), x: G0[0] - 0.75, y: 1.45 - h / 2, z: G0[2] - 0.2, w: 0.62, h: h * 1.05 });
      break;
    }
    case 5: {
      if (f < 508) {
        stand2(out, cam, W.mat, BAL, t, { expr: f < 470 ? "neutral" : "stern", facing: 0 }, false);
        stand2(out, cam, W.gig, SER, t, { expr: "whistle", facing: -1, prop: "lute" });
        notes(out, t, at3(SER, [-0.3, 2.3, -0.2]), 1.0); notes(out, t + 0.5, at3(SER, [0.4, 2.6, -0.2]), 0.8);
        dragon(out, cam, DPEEK, { eyes: "sleep" }, 4.6, false);
      } else {
        const awake = on(t, 517);
        dragon(out, cam, DPEEK, { eyes: awake ? (on(t, 531) ? "squint" : "open") : "sleep", mouth: on(t, 531) ? 0.5 : 0, look: awake ? 0.4 : 0 }, 4.6, false);
        notes(out, t, at3(DPEEK, [-2.2, 3.6, -1.2]), 1.2);
        if (on(t, 531)) out.fx.push({ key: "angry", cw: 300, ch: 300, draw: fxAngry, x: DPEEK[0] + 0.3, y: DPEEK[1] + 4.6, z: DPEEK[2] - 1, w: 1.6, h: 1.6 });
      }
      break;
    }
    case 6: {
      const gp: V3 = [1.15, 0, 6.2], dp: V3 = [-1.3, 0, 7.4];
      stand2(out, cam, W.gig, gp, t, { expr: on(t, 584) ? "nervous" : "neutral", facing: -1, prop: "lute" });
      dragon(out, cam, dp, { eyes: "squint", glasses: true, hold: "form", mouth: f >= 566 && f < 630 ? 0.25 + 0.25 * Math.abs(Math.sin(t * 14)) : 0 });
      if (on(t, 611)) pop(out, t, 611, at3(dp, [0.15, 1.15, -0.4]), 0.8);
      break;
    }
    case 7: {
      const wide = f < 712, rainK = clamp01((f - 800) / 10), wash = clamp01((f - 812) / 26);
      const gp: V3 = wide ? [-5.3, 0, 11.4] : [-5.9, 0, 11.2], cp: V3 = [-7.6, 0, 11.6];
      stand2(out, cam, W.mat, BAL, t, { expr: f < 731 ? "neutral" : "stern", facing: 0 }, false);
      stand2(out, cam, W.gig, gp, t, { expr: f < 713 ? "grin" : on(t, 806) ? "pained" : "nervous", facing: -1, prop: f < 713 ? "point" : undefined });
      const moo = f >= 729 && f < 750 ? 1 : 0;
      propAt(out, cam, `cow|${q(wash, 12)}|${moo}|${q((t * 0.5) % 1, 8)}`, (pp) => fxCow(pp, q(wash, 12), moo, q((t * 0.5) % 1, 8)), cp, 3.0);
      blob(out, cp[0], 0, cp[2], 2.2);
      if (moo) shout(out, t, at3(cp, [-1.2, 1.8, -0.3]), 0.8);
      if (rainK > 0) { out.fx.push({ key: "cloud", cw: 500, ch: 260, draw: fxCloud, x: -6.8, y: 3.6, z: 11.6, w: 3.4 * rainK, h: 1.8 * rainK }); rain(out, cam, t, rainK); }
      break;
    }
    case 8: {
      if (f < 900) {
        const a = catArm(f), sc = 3.6;
        propAt(out, cam, `cat|${q(a, 10)}`, (pp) => fxCatapult(pp, q(a, 10)), CAT, sc, true);
        // the cup position (mirrored card: canvas +x goes to world +x)
        const ang = -0.35 - 1.6 * a, tx = 262 - Math.cos(ang) * 240, ty = 300 + Math.sin(ang) * 240;
        const cup: V3 = [CAT[0] + (tx - 200) * SU2 * sc, (385 - ty) * SU2 * sc, CAT[2] - 0.1];
        if (f < 889) out.places.push(person(cam, W.gig, cup[0], cup[1] - 0.15, cup[2], { side: false, mirror: false }, { mode: "sit", expr: on(t, 873) ? "grin" : "nervous", blink: lidAt(t, 701) }, {}, 1));
        else { const u = (f - 889) / 10; out.places.push(person(cam, W.gig, cup[0] - 3 * u, cup[1] + 4 * u, cup[2] + 2 * u, { side: false, mirror: false }, { mode: "fall", expr: "shock", blink: 0, tilt: -20 * u }, {}, 1)); }
        stand2(out, cam, guest(2), [6.4, 0, 6.5], t, { expr: on(t, 889) ? "shock" : "neutral", facing: 1 });
      } else if (f < 965) {
        const p = flight(f);
        out.places.push(person(cam, W.gig, p[0], p[1], p[2], { side: false, mirror: false }, { mode: "fall", expr: "shock", blink: 0, tilt: -25 + 20 * Math.sin(t * 6) }, {}, 1));
        stand2(out, cam, W.mat, BAL, t, { expr: f >= 930 ? "shock" : "neutral", facing: 0 }, false);
      } else {
        const land = clamp01((f - 962) / 4);
        for (let i = 0; i < 3; i++) stand2(out, cam, guard(i), at3(WBAL, [1.6 - i * 1.6 + (i === 1 ? 0.3 : 0), 0, 0.3 + (i % 2) * 0.4]), t, { expr: f >= 968 ? "shock" : "stern", facing: (i - 1) as -1 | 0 | 1 }, false);
        out.places.push(person(cam, W.gig, WBAL[0] + 0.2, WBAL[1] + 2.4 * (1 - land), WBAL[2] - 0.35, { side: false, mirror: false }, { mode: land < 1 ? "fall" : "stand", expr: land < 1 ? "shock" : f >= 975 ? "nervous" : "dazed", blink: lidAt(t, 701) }, {}, 1));
        pop(out, t, 966, at3(WBAL, [0.2, 0.4, -0.6]), 1.6);
      }
      break;
    }
    case 9: {
      const gp: V3 = [0.3, 0, 6];
      if (f < 1075) {
        stand2(out, cam, W.gig, gp, t, { expr: on(t, 1041) ? "smile_closed" : "smile", facing: 0, prop: "scroll", sign: 3 });
        hearts(out, t, at3(gp, [-0.5, 1.9, -0.2]), 0.6);
      } else {
        const ate = on(t, 1092), dx = 4.8 - 2.6 * smooth((f - 1076) / 12);
        stand2(out, cam, W.gig, gp, t, { expr: ate ? "shock" : "smile_closed", facing: 0, prop: ate ? undefined : "scroll", sign: 3 });
        dragon(out, cam, [dx, 0, 7.0], { eyes: ate ? "happy" : "open", mouth: f >= 1084 && f < 1092 ? 1 : 0, chew: ate ? (t * 2) % 1 : undefined, look: -0.6 });
        if (ate) pop(out, t, 1092, at3(gp, [0.4, 1.5, -0.3]), 0.7);
      }
      break;
    }
    case 10: {
      const dp: V3 = [2.2, 0, 7];
      const showing = on(t, 1137);
      dragon(out, cam, dp, { eyes: f >= 1186 ? "squint" : "happy", glasses: true, chew: (t * 2) % 1, hold: showing ? "review" : "none" });
      stand2(out, cam, W.gig, [0.3, 0, 6.2], t, { expr: f >= 1190 ? "pained" : "dazed", facing: -1 });
      break;
    }
    case 11: {
      const g = geyser(f), gp: V3 = [HOLE[0] + 0.05, 0, HOLE[2] - 0.25];
      propAt(out, cam, "dirt", (pp) => fxDirt(pp, true), [HOLE[0] + 0.3, 0, HOLE[2] + 0.05], 2.0);
      if (f < 1326) {
        const ph = q((t * 1.6) % 1, 12), dig = Math.sin(ph * 2 * Math.PI) * 0.12;
        stand2(out, cam, W.gig, [gp[0], -0.35 - Math.max(0, (f - 1222) / 100) * 0.35, gp[2]], t, { expr: "stern", facing: -1, prop: ["shovel", ph], headTilt: dig }, false);
        if ((f % 18) < 6) pop(out, t, f - (f % 18), at3(gp, [0.7, 0.7, -0.1]), 0.5);
      } else {
        const h = 5.2 * g;
        out.fx.push({ key: `geyser${q(g, 14)}|${q((t * 3) % 1, 6)}`, cw: 400, ch: 600, draw: (pp) => fxGeyser(pp, q(g, 14), q((t * 3) % 1, 6)), x: HOLE[0], y: h / 2, z: HOLE[2], w: 1.6, h: Math.max(0.05, h) });
        const gy = Math.max(0, h - 0.15);
        out.places.push(person(cam, W.gig, HOLE[0], gy, HOLE[2] - 0.15, { side: false, mirror: false }, { mode: "fall", expr: "shock", blink: 0, tilt: 8 * Math.sin(t * 9) }, {}, 1));
        out.fx.push({ key: `fish${q((t * 4) % 1, 4)}`, cw: 200, ch: 120, draw: (pp) => fxFish(pp, q((t * 4) % 1, 4)), x: HOLE[0] - 0.05, y: gy + 2.05, z: HOLE[2] - 0.3, w: 0.42, h: 0.25 });
        pop(out, t, 1328, at3(HOLE, [0, 0.6, -0.4]), 1.8);
      }
      break;
    }
    case 12: {
      if (f < 1415) {
        const z = 13.2 + 3.4 * smooth((f - 1368) / 47), ph = q((t * 1.4) % 1, 16);
        const view = { side: false, mirror: false };
        out.places.push(person(cam, W.hurt, 0.1, 0.42, z, view, { mode: "march", phase: ph, expr: "dazed", blink: lidAt(t, 701) }, {}, 1));
        blob(out, 0.1, 0.42, z, 1);
      } else {
        const knocks = [1441, 1452, 1460], kk = knocks.reduce((a, k) => Math.max(a, 1 - Math.abs(f - k) / 4), 0);
        const so: SideOpts = { mode: "push", pose: clamp01(kk), expr: f >= 1441 ? "stern" : "dazed", blink: lidAt(t, 701) };
        out.places.push(person(cam, W.hurt, 0.35, 0.42, 19.65, { side: true, mirror: false }, {}, so, 1));
        blob(out, 0.35, 0.42, 19.65, 1);
        for (const k of knocks) pop(out, t, k, [0.25, 1.6, 20.35], 0.45);
      }
      break;
    }
    case 13: {
      stand2(out, cam, W.mat, [0.25, 0.42, 21.0], t, { expr: on(t, 1527) ? "smile" : on(t, 1495) ? "neutral" : "neutral", facing: 0 }, true);
      stand2(out, cam, W.hurt, [1.0, 0.42, 18.6], t, { expr: on(t, 1527) ? "laugh" : "nervous", facing: 1 });
      if (on(t, 1527)) { hearts(out, t, [0.9, 2.3, 18.4], 0.8); pop(out, t, 1527, [0.6, 1.9, 19.6], 1.2); }
      break;
    }
    case 14: {
      if (f < 1610) {
        stand2(out, cam, W.hurt, [0.95, 0.42, 18.6], t, { expr: on(t, 1567) ? "shock" : "laugh", facing: 0 });
        if (!on(t, 1567)) hearts(out, t, [0.6, 2.2, 18.5], 0.5);
      } else {
        propAt(out, cam, "table", fxCardTable, TABLE, 2.6);
        stand2(out, cam, W.mat, [1.35, 0, 8.4], t, { expr: on(t, 1637) ? "pained" : "stern", facing: -1 });
        dragon(out, cam, [-1.55, 0, 8.8], { eyes: "happy", hold: on(t, 1631) ? "coins" : "cards", mouth: on(t, 1637) ? 0.8 : 0.3 }, 3.0);
      }
      break;
    }
    case 15: {
      const wide = f < 1726;
      propAt(out, cam, "arch", fxArch, ARCH, 6.2);
      stand2(out, cam, W.mat, [-0.7, 0, 8.4], t, { expr: "stern", facing: 1, look: 0.4 });
      stand2(out, cam, W.gig, [0.7, 0, 8.4], t, { expr: "laugh", facing: -1, prop: "rings" });
      propAt(out, cam, "lectern", fxLectern, LECT, 2.3);
      const talking = f >= 1726;
      dragon(out, cam, [LECT[0], 0, LECT[2] + 0.45], { eyes: "open", glasses: true, hold: "scroll", mouth: talking ? 0.2 + 0.5 * Math.abs(Math.sin(t * 11)) : 0, look: -0.3 }, 3.0, false);
      for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, r = Math.floor(i / 2);
        stand2(out, cam, guest(i), [sd * (3.6 + r * 1.1) - (sd > 0 ? 0 : 0.4), 0, 5.2 + r * 1.3], t, { expr: f >= 1770 ? "dazed" : "smile", facing: (-sd) as -1 | 1 }); }
      if (wide) confettiFall(out, t, [0, 0, 7.6], 2.6, 1.4, 4.2, 30);
      break;
    }
  }
  return out;
};
const confettiFall = (out: Stage, t: number, c: V3, hx: number, hz: number, top: number, n: number) => confetti(out, t, c, hx, hz, top, n);
void SU; void easeOut; void fxPerfume;
