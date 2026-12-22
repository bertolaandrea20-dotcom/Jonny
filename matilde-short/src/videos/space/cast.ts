// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { FPS, SHOTS, V3, smooth, clamp01, easeOut, GIG, CH, CAL, LUCA0, JACK0, SONIA0, HS, HEAD_R, rollX, fallY, CLUB, CROWN_Y } from "./story";
import {
  folk, LUCA, COMMIE, JACKD, MEGA, SONIA, DIVA,
  fxConfetti, fxShout, fxCalendar, fxStink, fxSmell, fxFly, fxGiantHead, fxThinkFood, fxPony, fxCar, fxPigeon, fxDisco, fxBeam, fxCoin, fxPerfume, fxPop,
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
const SC = { luca: 1.0, commie: 0.92, jack: 0.9, mega: 0.8, sonia: 0.9, diva: 0.88, pony: 1.5 };
const W = {
  luca: { i: 700, o: LUCA, okey: "luca" } as Who, jack: { i: 701, o: JACKD, okey: "jackd" } as Who, sonia: { i: 702, o: SONIA, okey: "sonia" } as Who,
};
const commie = (i: number): Who => ({ i: 800 + i, o: COMMIE(i), okey: `cm${i % 3}` });
const mega = (i: number, head?: number): Who => ({ i: 860 + i, o: head ? { ...MEGA(i), head } : MEGA(i), okey: `mg${i % 3}${head ?? ""}` });
const diva = (i: number): Who => ({ i: 920 + i, o: DIVA(i), okey: `dv${i % 5}` });
const at3 = (o: V3, d: V3): V3 => [o[0] + d[0], o[1] + d[1], o[2] + d[2]];
/** a point moved toward the camera by d metres (horizontal) */
const toward = (cam: CamInfo, p: V3, d: number): V3 => { const dx = cam.pos.x - p[0], dz = cam.pos.z - p[2], l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * d, p[1], p[2] + dz / l * d]; };

// ---- army grids ----
const grid = (x0: number, x1: number, nx: number, z0: number, nz: number, dz: number): V3[] => {
  const out: V3[] = [];
  for (let r = 0; r < nz; r++) for (let c2 = 0; c2 < nx; c2++) out.push([x0 + ((x1 - x0) * c2) / Math.max(1, nx - 1) + (r % 2) * 0.35 + (hh(r * 9 + c2, 1) - 0.5) * 0.3, 0, z0 + r * dz + (hh(r * 9 + c2, 2) - 0.5) * 0.3]);
  return out;
};
const COMMIES = grid(3.8, 10, 4, 3.0, 4, 1.7);
const MEGAS = grid(-2.6, 2.6, 4, 3.4, 4, 1.7);
const DIVAS = grid(-10.5, -3.6, 3, 3.4, 3, 2.2);

const stink = (out: Stage, t: number, i: number, head: V3, s = 1) => {
  const u = q((t * 0.8 + hh(i, 5)) % 1, 12);
  out.fx.push({ key: `stink${u}`, cw: 300, ch: 240, draw: (pp) => fxStink(pp, u), x: head[0], y: head[1] + 0.35 * s, z: head[2] - 0.05, w: 0.6 * s, h: 0.48 * s });
};
const flies = (out: Stage, t: number, c: V3, n: number, r = 0.5) => {
  for (let i = 0; i < n; i++) {
    const a = t * (3 + hh(i, 3) * 2) * (i % 2 ? 1 : -1) + i * 2.1, u = q((t * 9 + i * 0.3) % 1, 4);
    out.fx.push({ key: `fly${u}`, cw: 120, ch: 100, draw: (pp) => fxFly(pp, u), x: c[0] + Math.cos(a) * r, y: c[1] + 0.25 * Math.sin(a * 1.7), z: c[2] + Math.sin(a) * r * 0.6, w: 0.11, h: 0.09 });
  }
};
const commies = (out: Stage, cam: CamInfo, t: number, exprOf: (i: number) => Expr, opts: { stinky?: number; wave?: (i: number) => number | undefined; spots?: V3[] } = {}) => {
  const spots = opts.spots ?? COMMIES;
  spots.forEach((p, i) => {
    const w = opts.wave?.(i);
    stand(out, cam, commie(i), p, { mode: "stand", expr: exprOf(i), blink: lidAt(t, 800 + i), facing: (i % 3 - 1) as -1 | 0 | 1, wave: w }, SC.commie);
    if (opts.stinky) { stink(out, t, i, at3(p, [0, 1.95 * SC.commie, 0]), opts.stinky); if (i % 3 === 0) flies(out, t + i, at3(p, [0, 1.8, 0]), 2, 0.35); }
  });
};
const megas = (out: Stage, cam: CamInfo, t: number, exprOf: (i: number) => Expr, spots: V3[] = MEGAS) =>
  spots.forEach((p, i) => stand(out, cam, mega(i), p, { mode: "stand", expr: exprOf(i), blink: lidAt(t, 860 + i), facing: (i % 3 - 1) as -1 | 0 | 1 }, SC.mega));

/** a rider on a pony: the pony a side-view prop card, the rider a seated front card just in front of it */
const PONY_C = ["#f4e9dc", "#f2d6e6", "#fff2d0", "#e8e0f4", "#f8e6d8"], MANE_C = ["#e85a9a", "#8a5ad2", "#f2a43a", "#3fb0c2", "#e2453c"];
const ponyRider = (out: Stage, cam: CamInfo, t: number, who: Who | null, p: V3, faceRight: boolean, ph: number, expr: Expr, v: number, sc = SC.diva, fo: Partial<FrontOpts> = {}) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 1, p[2]));
  const sz: [number, number, number] = d < 5 ? [1600, 1600, 4] : d < 12 ? [800, 800, 2] : [400, 400, 1];
  const phq = q(ph, 12), coat = PONY_C[v % 5], mane = MANE_C[v % 5];
  out.places.push({ key: `pony|${coat}|${mane}|${phq}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale: SC.pony, mirror: !faceRight, draw: (pp) => fxPony(pp, phq, coat, mane), size: sz });
  if (p[1] < 0.05) blob(out, p[0], p[1], p[2], 1.6);
  if (!who) return;
  const bob = 0.03 * Math.cos(4 * Math.PI * ph);
  const rp = toward(cam, [p[0], p[1] + 0.473 * SC.pony - 0.095 * sc - 0.03 + bob, p[2]], 0.12);
  out.places.push(person(cam, who, rp[0], rp[1], rp[2], { side: false, mirror: false }, { mode: "sit", expr, blink: lidAt(t, who.i), facing: faceRight ? -1 : 1, ...fo }, {}, sc));
};
const divas = (out: Stage, cam: CamInfo, t: number, exprOf: (i: number) => Expr, spots: V3[] = DIVAS, trot = 0) =>
  spots.forEach((p, i) => ponyRider(out, cam, t, diva(i), p, i % 2 === 0, trot ? ((t * trot + i * 0.17) % 1) : 0.05 * i, exprOf(i), i + 1));

/** the giant head as a lit prop card; spin (radians) turns the drawing about its centre, legs only when still */
const giant = (out: Stage, cam: CamInfo, p: V3, o: { mouth?: number; look?: number; spin?: number; scale?: number; crowd?: number } = {}) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 3, p[2]));
  const sz: [number, number, number] = d < 9 ? [1600, 1600, 4] : d < 30 ? [1000, 1000, 2.5] : [500, 500, 1.25];
  const m = q(o.mouth ?? 0, 6), lk = q(o.look ?? 0, 6), sp = o.spin ? Math.round(((o.spin % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (Math.PI / 18)) * (Math.PI / 18) : 0, cr = o.crowd ?? 0;
  out.places.push({ key: `giant|${m}|${lk}|${q(sp, 100)}|${cr}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale: o.scale ?? HS, draw: (pp) => fxGiantHead(pp, m, lk, cr, "#f2c6a2", sp), size: sz });
};
const think = (out: Stage, t: number, f0: number, p: V3, w: number) => {
  const k = clamp01(since(t, f0) / 0.2);
  if (k <= 0) return;
  out.fx.push({ key: "think", cw: 400, ch: 340, draw: fxThinkFood, x: p[0], y: p[1], z: p[2], w: w * (0.6 + 0.4 * easeOut(k)), h: w * 0.85 * (0.6 + 0.4 * easeOut(k)) });
};
const shout = (out: Stage, t: number, p: V3, w = 0.6) => { const tt = q((t * 4) % 1, 6); out.fx.push({ key: `shout${tt}`, cw: 400, ch: 300, draw: (pp) => fxShout(pp, tt), x: p[0], y: p[1], z: p[2], w, h: w * 0.75 }); };
const pop = (out: Stage, t: number, f0: number, p: V3, size: number) => {
  const u = since(t, f0) / 0.45; if (u < 0 || u >= 1) return;
  const uq = q(u, 20); out.fx.push({ key: `pop${uq}`, cw: 400, ch: 400, draw: (pp) => fxPop(pp, uq), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const calendar = (out: Stage, p: V3, sad: number, scale = 1.6) => out.places.push({ key: `cal${sad}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale,
  draw: (pp) => { pp.g.save(); pp.g.translate(200, 385); pp.g.scale(0.72, 0.72); pp.g.translate(-200, -510); fxCalendar(pp, sad); pp.g.restore(); }, size: [800, 800, 2] });
const car = (out: Stage, p: V3, col: string, mirror = false, scale = 4.2) => out.places.push({ key: `car${col}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale, mirror, draw: (pp) => fxCar(pp, col), size: [800, 800, 2] });
const pigeon = (out: Stage, p: V3, i: number) => out.fx.push({ key: `pig${i % 3}`, cw: 300, ch: 200, draw: (pp) => fxPigeon(pp, [0.2, 0.6, 1][i % 3]), x: p[0], y: p[1], z: p[2], w: 0.9, h: 0.6 });
const perfume = (out: Stage, t: number, p: V3, s: number) => { const u = q((t * 0.7) % 1, 20); out.fx.push({ key: `perf${u}`, cw: 300, ch: 300, draw: (pp) => fxPerfume(pp, u), x: p[0], y: p[1], z: p[2], w: s, h: s }); };
/** the committee round the table in the committee room: seated Communists, Luca standing at the head */
const SEATS: V3[] = (() => { const o: V3[] = []; for (const sx of [-1, 1]) for (const z of [-3.2, -1.6, 0, 1.4]) o.push([CH[0] + sx * 1.55, 0.02, CH[2] + z]); return o; })();
const committee = (out: Stage, cam: CamInfo, t: number, exprOf: (i: number) => Expr, wave?: (i: number) => number | undefined, lucaExpr: Expr = "stern") => {
  SEATS.forEach((p, i) => { const w = wave?.(i);
    out.places.push(person(cam, commie(i), p[0] + (w !== undefined ? (p[0] > CH[0] ? -0.3 : 0.3) : 0), p[1], p[2], { side: false, mirror: false }, { mode: w !== undefined ? "stand" : "sit", expr: exprOf(i), blink: lidAt(t, 800 + i), facing: (p[0] > CH[0] ? 1 : -1) as -1 | 1, prop: w !== undefined ? "point" : undefined }, {}, SC.commie));
    if (i % 2 === 0) stink(out, t, i, at3(p, [0, 1.55, 0]), 0.8); });
  stand(out, cam, W.luca, [CH[0], 0, CH[2] + 2.9], { mode: "stand", expr: lucaExpr, blink: lidAt(t, 700), prop: "point" }, SC.luca);
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  const lead = (lp: V3, jp: V3, sp: V3, e: [Expr, Expr, Expr], fo: Partial<FrontOpts> = {}) => {
    stand(out, cam, W.luca, lp, { mode: "stand", expr: e[0], blink: lidAt(t, 700), facing: -1, ...fo }, SC.luca);
    stand(out, cam, W.jack, jp, { mode: "stand", expr: e[1], blink: lidAt(t, 701), ...fo }, SC.jack);
    ponyRider(out, cam, t, W.sonia, sp, true, 0, e[2], 0, SC.sonia, fo);
  };
  switch (id) {
    case 1: {
      const close = f >= 72;
      const dz: Expr[] = close ? ["dazed", "dazed", "dazed"] : ["stern", "grin", "smile"];
      lead(close ? [1.35, 0, 1.3] : LUCA0, close ? [0, 0, 1.0] : JACK0, close ? [-1.45, 0, 1.3] : SONIA0, dz as [Expr, Expr, Expr]);
      commies(out, cam, t, () => (close ? "dazed" : "stern"), { stinky: 1 });
      megas(out, cam, t, () => (close ? "dazed" : "neutral"));
      divas(out, cam, t, () => (close ? "dazed" : "smile"));
      break;
    }
    case 2: {
      stand(out, cam, W.luca, LUCA0, { mode: "stand", expr: f < 210 ? "grin" : "stern", blink: lidAt(t, 700), facing: -1 }, SC.luca);
      stink(out, t, 99, at3(LUCA0, [0, 2.0, 0]), 1);
      flies(out, t, at3(LUCA0, [0, 1.85, -0.1]), 3, 0.32);
      commies(out, cam, t, (i) => (on(t, 246) ? (["grin", "stern", "neutral"] as Expr[])[i % 3] : "stern"), { stinky: on(t, 246) ? 1.4 : 1 });
      if (f >= 210) for (let i = 0; i < 4; i++) flies(out, t + i * 3, at3(COMMIES[i * 3], [0, 1.9, 0]), on(t, 246) ? 4 : 2, 0.45);
      break;
    }
    case 3: {
      stand(out, cam, W.jack, JACK0, { mode: "stand", expr: f < 300 ? "grin" : "stern", blink: lidAt(t, 701), facing: 0 }, SC.jack);
      megas(out, cam, t, (i) => (["neutral", "stern", "dazed"] as Expr[])[i % 3]);
      break;
    }
    case 4: {
      ponyRider(out, cam, t, W.sonia, SONIA0, true, f >= 474 ? (t * 1.4) % 1 : 0, f < 474 ? "smile_closed" : "grin", 0, SC.sonia);
      divas(out, cam, t, (i) => (["smile", "grin", "smile_closed"] as Expr[])[i % 3], DIVAS, f >= 474 ? 1.4 : 0);
      break;
    }
    case 5: {
      const war = on(t, 535);
      lead(LUCA0, JACK0, SONIA0, war ? ["shock", "shock", "shock"] : ["stern", "stern", "stern"]);
      commies(out, cam, t, () => (war ? "shock" : "stern"), { stinky: 1 });
      megas(out, cam, t, () => (war ? "shock" : "stern"));
      divas(out, cam, t, () => (war ? "shock" : "stern"));
      if (war) for (const p of [LUCA0, JACK0, SONIA0]) shout(out, t, at3(p, [0, 2.35, -0.2]), 0.9);
      burst(out, t, 535, [0, 2.5, 2], 2.4, "#ffffff", 0.4);
      break;
    }
    case 6: {
      if (f < 712) {
        const merged = f >= 676, close = smooth((f - 575) / 70), xx = 1.25 - (1.25 - 0.4) * close, walking = f < 645;
        if (!merged) for (const sd of [1, -1]) {
          const who = mega(sd > 0 ? 1 : 2), x = sd * xx, ph = q((t * 2) % 1, 16);
          // sd=+1 stands at +x (screen-left) and faces screen-right (-x)
          const so: SideOpts = { mode: walking ? "march" : "stand", phase: ph, expr: f >= 650 ? "stern" : "neutral", blink: lidAt(t, who.i), stride: 0.6 };
          out.places.push(person(cam, who, x, 0, 2, { side: true, mirror: sd < 0 }, {}, so, SC.mega));
          blob(out, x, 0, 2, SC.mega);
        } else stand(out, cam, mega(1, 2.7), [0, 0, 2], { mode: "stand", expr: f < 690 ? "dazed" : "grin", blink: lidAt(t, 861) }, SC.mega);
        pop(out, t, 676, [0, 1.2, 1.8], 1.6);
        stand(out, cam, W.jack, [1.7, 0, 4.2], { mode: "stand", expr: f >= 676 ? "grin" : "neutral", blink: lidAt(t, 701), facing: -1, wave: f >= 680 ? q(0.6 + 0.3 * Math.sin(t * 8), 10) : undefined }, SC.jack);
      } else {
        const g = 1.5 + (HS - 1.5) * easeOut((f - 712) / 40);
        giant(out, cam, [0, 0, 6], { scale: g, mouth: 0, look: 0 });
        for (let i = 0; i < 6; i++) pop(out, t, 714 + i * 5, [(hh(i, 4) - 0.5) * 6, 1 + 4 * hh(i, 5), 5], 1.6 + hh(i, 6));
        // the last Megaminds running in to merge
        for (let i = 0; i < 6; i++) {
          const k = (f - 712) / 50 - i * 0.12; if (k > 0.9) continue;
          const sd = i % 2 ? 1 : -1, x = sd * (8 - 7 * Math.max(0, k)), p: V3 = [x, 0, 4 + (i % 3)];
          walkSide(out, cam, mega(10 + i), p, -sd, q((t * 2.4 + i * 0.3) % 1, 16), "stern", t, SC.mega);
        }
        stand(out, cam, W.jack, [3.2, 0, 1.5], { mode: "stand", expr: "laugh", blink: lidAt(t, 701), facing: -1, wave: q(0.6 + 0.3 * Math.sin(t * 8), 10) }, SC.jack);
      }
      break;
    }
    case 7: {
      if (f < 860) {
        const x = rollX(f), still = f >= 852;
        giant(out, cam, [x, 0, 7], { spin: still ? 0 : (26 - x) / HEAD_R, mouth: 0 });
        for (let i = 0; i < 4; i++) { const p: V3 = [x - 6 - i * 2.2 - 3 * (t - 762 / FPS), 0, 2 + i * 1.6]; walkSide(out, cam, { i: 740 + i, o: folk(i * 3 + 1), okey: `run${i}` }, p, -1, q((t * 3 + i * 0.25) % 1, 16), "shock", t); }
      } else {
        giant(out, cam, [rollX(852), 0, 7], { mouth: on(t, 868) ? 0.9 : 0.2, look: -0.4 });
        think(out, t, 866, [rollX(852) + 1.6, 7.7, 6.4], 3.2);
      }
      break;
    }
    case 8: {
      if (f < 966) {
        stand(out, cam, W.luca, GIG, { mode: "stand", expr: on(t, 940) ? "grin" : "stern", blink: lidAt(t, 700), prop: "scroll", sign: 3, facing: -1 }, SC.luca, false);
        stink(out, t, 98, at3(GIG, [0, 2.0, 0]), 1);
        burst(out, t, 940, [GIG[0] + 0.3, GIG[1] + 1.9, GIG[2] - 0.4], 1.1, "#ffffff", 0.35);
      } else committee(out, cam, t, (i) => (["neutral", "stern", "nervous", "dazed"] as Expr[])[i % 4]);
      break;
    }
    case 9: {
      calendar(out, CAL, on(t, 1140) ? 1 : 0);
      if (f < 1130) for (let i = 0; i < 3; i++) { const p = SEATS[i * 2 + 1]; out.places.push(person(cam, commie(i), p[0], p[1], p[2], { side: false, mirror: false }, { mode: "sit", expr: "relief", blink: 1, headTilt: 0.3 }, {}, SC.commie)); }
      break;
    }
    case 10: {
      const cars: [V3, string, boolean][] = [[[6, 2.2, 10], "#e2453c", false], [[-7, 4.0, 12], "#3f8fd2", true], [[2, 5.6, 16], "#f2b632", false]];
      for (const [p, col, m] of cars) car(out, p, col, m, 4.2);
      for (let i = 0; i < 9; i++) pigeon(out, [-5 + i * 1.3 + hh(i, 2), 2.2 + 3.0 * hh(i, 3), -2 + 6 * hh(i, 4)], i);
      giant(out, cam, [-4, 3.2, 14], { mouth: 0.3, look: 0.4 });
      for (let i = 0; i < 3; i++) stand(out, cam, { i: 750 + i, o: folk(10 + i * 2), okey: `fr${i}` }, [-3 + i * 3, 0.6 + 0.4 * i, 4 + i], { mode: "fall", expr: "shock", blink: 0 }, 1, false);
      break;
    }
    case 11: {
      const drop = smooth((f - 1367) / 8), y = 2.6 - 1.05 * drop;
      commies(out, cam, t, (i) => (f < 1300 ? "grin" : on(t, 1367) ? (["pained", "dazed", "nervous"] as Expr[])[i % 3] : (["grin", "laugh", "smile"] as Expr[])[i % 3]),
        { stinky: 1.2, wave: (i) => (f < 1367 && i % 2 ? q(0.6 + 0.3 * Math.sin(t * 7 + i), 10) : undefined) });
      for (let k = 0; k < 3; k++) out.fx.push({ key: `smell${k}`, cw: 400, ch: 300, draw: (pp) => fxSmell(pp, k), x: 4.9 + k * 2.3, y: y + 0.12 * Math.sin(t * 2 + k), z: 2.5 + k * 1.7, w: 2.4, h: 1.5, soft: true });
      break;
    }
    case 12: {
      giant(out, cam, CLUB, { mouth: f >= 1504 ? 0.5 : 0.15, look: 0.2 });
      if (f < 1550) {
        for (let i = 0; i < 5; i++) {
          const k = smooth((f - 1421 - i * 9) / 70), a: V3 = [-7 + i * 0.6, 0, 5 + i * 0.4], b: V3 = [-2.4 + i * 1.2, CROWN_Y - 0.15, CLUB[2] - 0.6 + (i % 2) * 0.3];
          const p: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
          ponyRider(out, cam, t, i === 2 ? W.sonia : diva(i), p, true, k < 1 ? (t * 1.6 + i * 0.2) % 1 : 0, k < 1 ? "grin" : "laugh", i, i === 2 ? SC.sonia : SC.diva,
            k >= 1 && f >= 1504 ? { wave: q(0.5 + 0.4 * Math.sin(t * 9 + i), 10) } : {});
        }
        if (f >= 1504) {
          const sp = q((t * 1.5) % 1, 12);
          out.fx.push({ key: `disco${sp}`, cw: 300, ch: 340, draw: (pp) => fxDisco(pp, sp), x: CLUB[0], y: CROWN_Y + 2.6, z: CLUB[2] - 0.4, w: 1.1, h: 1.25 });
          const cols = ["#ff5ab0", "#5ad2ff", "#ffe05a", "#9a6aff"];
          for (let i = 0; i < 4; i++) out.fx.push({ key: `beam${cols[i]}`, cw: 200, ch: 600, draw: (pp) => fxBeam(pp, cols[i]), x: CLUB[0] - 2.4 + i * 1.6, y: CROWN_Y + 1.2, z: CLUB[2] - 0.9, w: 1.4, h: 4.2, rot: 0.5 * Math.sin(t * 2 + i), soft: true });
          confetti(out, t, [0, CROWN_Y - 0.5, CLUB[2] - 1], 3, 1.5, 3.5, 30);
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const p: V3 = [-0.6 + 0.2 * i, 0, 1.2 + i * 1.1];
          stand(out, cam, mega(20 + i), p, { mode: "stand", expr: (["grin", "smile", "neutral"] as Expr[])[i % 3], blink: lidAt(t, 880 + i), facing: 1, wave: i === 0 ? 0.4 : undefined }, SC.mega);
        }
        ponyRider(out, cam, t, diva(3), [-2.3, 0, 2.2], true, 0, "stern", 3);
        for (let i = 0; i < 5; i++) { const u = ((t - 1552 / FPS) * 1.4 + i * 0.2) % 1; if (t < 1552 / FPS) break;
          out.fx.push({ key: "coin", cw: 120, ch: 120, draw: fxCoin, x: -0.6 - 1.5 * u, y: 1.2 + 1.2 * Math.sin(Math.PI * u), z: 1.3 + 0.8 * u, w: 0.16, h: 0.16, rot: u * 9 }); }
      }
      break;
    }
    case 13: {
      if (f < 1646) { calendar(out, CAL, 0); burst(out, t, 1622, at3(CAL, [0, 0.9, -0.3]), 1.2, "#fff3b0", 0.4); }
      else {
        const all = on(t, 1708);
        committee(out, cam, t, (i) => (all ? "grin" : f >= 1671 + i * 4 ? "stern" : "neutral"), (i) => (f >= 1671 + i * 4 ? q(0.85 + 0.1 * Math.sin(t * 6 + i), 10) : undefined), all ? "laugh" : "stern");
        burst(out, t, 1708, [CH[0], 2.6, CH[2]], 2.4, "#ffffff", 0.4);
      }
      break;
    }
    case 14: {
      const y = fallY(f), landed = f >= 1781;
      if (!landed) { stand(out, cam, W.luca, [0, 0, 2], { mode: "stand", expr: f >= 1745 ? "shock" : "neutral", blink: lidAt(t, 700), headTilt: -0.25 }, SC.luca);
        stink(out, t, 97, [0, 2.0, 2], 1); }
      giant(out, cam, [0, y, 1.6], { mouth: landed ? 0.2 : 0.6, look: 0, spin: landed ? 0 : 0.0001 });
      if (landed) for (let i = 0; i < 8; i++) pop(out, t, 1781 + (i % 3), [Math.cos(i * 0.8) * 3.4, 0.4 + 0.3 * hh(i, 2), 1.2 + Math.sin(i * 0.8) * 0.6], 1.4);
      break;
    }
    case 15: {
      out.places.push({ ...person(cam, W.luca, 0, 0, 2, { side: false, mirror: false }, { mode: "stand", expr: on(t, 1837) ? "grin" : "dazed", blink: lidAt(t, 700) }, {}, SC.luca), sx: 1.55, sy: 0.17 });
      giant(out, cam, [-4.5, 0, 8], { mouth: 0, look: 0.6 });
      flies(out, t, [0, 0.45, 2], 3, 0.45);
      break;
    }
    case 16: {
      out.places.push({ ...person(cam, W.luca, 0, 0, 2, { side: false, mirror: false }, { mode: "stand", expr: on(t, 1986) ? "laugh" : "grin", blink: lidAt(t, 700) }, {}, SC.luca), sx: 1.55, sy: 0.17 });
      if (f < 1978) for (let i = 0; i < 3; i++) ponyRider(out, cam, t, i === 1 ? W.sonia : diva(i), [-3.4 + i * 3.4, 0, 4.2 + (i % 2) * 1.2], i > 0, 0, "smile", i, i === 1 ? SC.sonia : SC.diva);
      if (on(t, 1986)) { perfume(out, t, [0, 0.7, 1.9], 1.1); perfume(out, t + 0.5, [0.6, 0.6, 1.9], 0.8); perfume(out, t + 0.25, [-0.6, 0.6, 1.9], 0.8); burst(out, t, 1986, [0, 0.5, 1.8], 1.2, "#ffd3ea", 0.4); }
      else flies(out, t, [0, 0.45, 2], 3, 0.45);
      break;
    }
  }
  return out;
};
