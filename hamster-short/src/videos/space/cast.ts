// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import {
  FPS, SHOTS, V3, smooth, clamp01, PAD_Y, STAND, pressSpot, LAND, PRESS, BUSH, TABLE, SOV, PODIUM, YARD, UN, MINI, KID_MINI, SPUT_R, LOW_R, VAN_R, BURN_F,
  rocketAt, flungAt, orbit, orbitFwd, sputTh, vanTh, burnAt, sovRise, ballAt,
} from "./story";
import {
  reporter, cameraman, engineer, sailor, DAD, KID_PJ, SOV_ENG, SOV_DIP, US_DIP, PREMIER, THROWER,
  fxDog, fxGrapefruit, fxFolder, fxBeep, fxFlame, fxSmoke, fxFireball, fxPaper, fxStreak, fxSweat, fxTwitch,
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
const walkSide = (out: Stage, cam: CamInfo, who: Who, p: V3, dx: number, phase: number, expr: Expr, t: number) => {
  const view = viewOf(cam, p[0], p[2], dx, 0);
  const fo: FrontOpts = { mode: "march", phase, expr, blink: lidAt(t, who.i) };
  const so: SideOpts = { mode: "march", phase, expr, blink: lidAt(t, who.i), stomp: 0.6, stride: view.fs };
  out.places.push(person(cam, who, p[0], p[1], p[2], view, fo, so));
  blob(out, p[0], p[1], p[2]);
};
const prop = (out: Stage, key: string, draw: (p: Pen) => void, p: V3, scale = 1) =>
  out.places.push({ key, geo: "prop", x: p[0], y: p[1], z: p[2], scale, draw, size: [400, 400, 1] });

// ---- effect helpers ----
/** rocket exhaust under a nozzle at (x, y, z): the card's nozzle sits at its top centre */
const flame = (out: Stage, x: number, y: number, z: number, w: number, h: number, k: number, t: number) => {
  if (k <= 0.02) return;
  const ph = q((t * 7) % 1, 6), kk = q(k, 10);
  out.fx.push({ key: `flame${ph}|${kk}`, cw: 400, ch: 900, draw: (p) => fxFlame(p, ph * 6.28, kk), x, y: y - h * 0.48, z, w, h });
};
/** a growing, fading smoke cluster born at time t0 (s), drifting by (vx, vy, vz) m/s */
const puff = (out: Stage, seed: number, t: number, t0: number, life: number, p: V3, v: V3, size: number, col = "#eeeae4") => {
  const u = (t - t0) / life;
  if (u < 0 || u >= 1) return;
  const uq = q(u, 24), d = t - t0, g = 0.55 + 0.9 * Math.sqrt(u);
  out.fx.push({ key: `smoke${seed % 5}|${uq}|${col}`, cw: 600, ch: 600, draw: (pp) => fxSmoke(pp, seed % 5, uq, col), x: p[0] + v[0] * d, y: p[1] + v[1] * d, z: p[2] + v[2] * d, w: size * g, h: size * g, soft: true });
};
/** liftoff smoke rolling out both ways along the pad from time t0, a puff every `every` s */
const padSmoke = (out: Stage, t: number, t0: number, base: V3, spread: number, size: number, n = 14, every = 0.12) => {
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, b = t0 + i * every;
    puff(out, i, t, b, 2.6, [base[0] + s * 1.8, base[1] + 0.5, base[2] + (i % 3 - 1) * 0.8], [s * spread * (0.7 + 0.3 * ((i * 7) % 3)), 0.6 + 0.2 * (i % 3), (i % 3 - 1) * 0.6], size);
  }
};
const beep = (out: Stage, key: string, t: number, p: V3, w: number, rate = 1.1) => {
  const u = q((t * rate) % 1, 24);
  out.fx.push({ key: `beep${key}|${u}`, cw: 500, ch: 300, draw: (pp) => fxBeep(pp, u), x: p[0], y: p[1], z: p[2], w, h: w * 0.6 });
};
const burst = (out: Stage, t: number, f0: number, p: V3, size: number, col = "#ffe38a", dur = 0.5) => {
  const u = since(t, f0) / dur;
  if (u < 0 || u >= 1) return;
  const uq = q(u, 30);
  out.fx.push({ key: `burst${col}|${uq}`, cw: 500, ch: 500, draw: (pp) => fxBurst(pp, uq, col, 12, 60, 240), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const local3 = (r: number, th: number, o: V3): V3 => {
  const p = orbit(r, th), fw = orbitFwd(th), up: V3 = [Math.sin(th), Math.cos(th), 0];
  return [p[0] + fw[0] * o[0] + up[0] * o[1], p[1] + fw[1] * o[0] + up[1] * o[1], p[2] + o[2]];
};

/** a four-point twinkle star, 500 x 500 */
const twinkle = (p: Pen, u: number) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + u * 0.4, r = i % 2 ? 34 : 200 + 30 * Math.sin(u * 9); pts.push([250 + Math.cos(a) * r, 250 + Math.sin(a) * r]); }
  p.poly(pts, "#fff6d0", 10);
  p.ell(250, 250, 40, 40, "#ffffff", 0);
};

// ---- the people ----
/** the press deck, staged on the press camera's ray: a cameraman in profile at his tripod camera (screen left), a reporter
 *  and a second cameraman (screen right, further back) watching the rocket */
const press = (out: Stage, cam: CamInfo, t: number, exprs: [number, Expr][][]) => {
  const side = (who: Who, p: V3, mirror: boolean, expr: Expr) => {
    const so: SideOpts = { mode: "stand", expr, blink: lidAt(t, who.i) };
    out.places.push(person(cam, who, p[0], p[1], p[2], { side: true, mirror }, {}, so));
    blob(out, p[0], p[1], p[2]);
  };
  side({ i: 10, o: cameraman(0), okey: "cm0" }, pressSpot(3.3, -0.58), false, cue(t, exprs[0]));
  side({ i: 11, o: cameraman(1), okey: "cm1" }, pressSpot(8.6, 1.95), true, cue(t, exprs[1]));
  stand(out, cam, { i: 20, o: reporter(0), okey: "rp0" }, pressSpot(3.2, 0.66), { mode: "stand", expr: cue(t, exprs[2]), blink: lidAt(t, 20), facing: -1 });
};
/** Vanguard's flame + liftoff smoke for the Cape shots */
const vanguardFx = (out: Stage, id: number, t: number, smoke0: number) => {
  const rs = rocketAt(id, t), ny = PAD_Y + STAND + rs.y - 0.6, h = Math.min(6, 2.0 + 0.35 * Math.max(0, rs.y));
  flame(out, 0, ny, 0, 1.3 * (h / 2.0) ** 0.5, h, rs.flame * (0.55 + 0.45 * Math.min(1, rs.y / 2)), t);
  if (smoke0 > 0) padSmoke(out, t, smoke0, [0, PAD_Y, 0], 3.2, 4.5);
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  switch (id) {
    case 1: {
      press(out, cam, t, [[0, "neutral"], [0, "smile_closed"], [0, "grin"]].map((e, i) => [[0, e[1] as Expr], [148 + i, "shock"]]));
      vanguardFx(out, 1, t, 129 / FPS);
      break;
    }
    case 2: {
      const p = orbit(SPUT_R, sputTh(2, t));
      beep(out, "s", t, [p[0], p[1] + 0.1, p[2]], 3.4);
      break;
    }
    case 3: {
      const radio: V3 = [YARD[0] + 0.65, 1.02, YARD[2] + 0.82];
      if (f >= 313) beep(out, "r", t, [radio[0], radio[1], radio[2] - 0.1], 1.0);
      const up = on(t, 346);
      stand(out, cam, { i: 30, o: DAD, okey: "dad" }, [YARD[0] - 0.9, 0, YARD[2] + 1.1], { mode: "stand", expr: cue(t, [[0, "smile_closed"], [346, "grin"], [374, "nervous"]]), blink: lidAt(t, 30), facing: 1,
        headTilt: up ? -0.25 : 0, wave: up ? q(0.55, 20) : undefined });
      stand(out, cam, { i: 31, o: KID_PJ, okey: "kidpj" }, [YARD[0] + 1.9, 0, YARD[2] + 0.5], { mode: "stand", expr: cue(t, [[0, "grin"], [346, "laugh"], [374, "shock"]]), blink: lidAt(t, 31), facing: -1 }, 0.72);
      break;
    }
    case 4: {
      const y = 0.8 + sovRise(t), lit = smooth((f - 426) / 5);
      flame(out, SOV[0], y - 0.3, SOV[2], 7, 15, lit, t);
      if (f >= 427) for (let i = 0; i < 16; i++) {
        const sgn = i % 2 ? 1 : -1;
        puff(out, i, t, 427 / FPS + i * 0.07, 2.4, [SOV[0] + sgn * 3, 2, SOV[2] + ((i % 3) - 1) * 3], [sgn * 9, 1.4, ((i % 3) - 1) * 3], 12, "#e9e4dc");
      }
      for (let i = 0; i < 3; i++)
        stand(out, cam, { i: 40 + i, o: SOV_ENG, okey: "sov" }, [SOV[0] + 27.3 - 0.79 * (i - 1) * 1.2, 0.02, SOV[2] - 35.3 - 0.61 * (i - 1) * 1.2 + (i === 1 ? 1.0 : 0)], { mode: "stand", expr: cue(t, [[0, "stern"], [429 + i * 3, "laugh"]]), blink: lidAt(t, 40 + i),
          wave: on(t, 432) ? q(0.5 + 0.5 * Math.sin(t * 9 + i), 20) : undefined, facing: -1 });
      break;
    }
    case 5: {
      const th = sputTh(5, t), p = local3(SPUT_R, th, [0, 0.55, 0.98]);
      const lid = lidAt(t, 50), wag = q(Math.sin(t * 9), 8);
      out.fx.push({ key: `dog|${wag}|${lid}`, cw: 400, ch: 400, draw: (pp) => fxDog(pp, wag, lid), x: p[0], y: p[1], z: p[2], w: 0.85, h: 0.85 });
      beep(out, "d", t, local3(SPUT_R, th, [0, 1.9, 0]), 1.6);
      break;
    }
    case 6: {
      vanguardFx(out, 6, t, 0);
      // the Navy hurrying: sailors and engineers trotting toward the pad
      for (let i = 0; i < 6; i++) {
        const x = 9 + i * 1.6 - 2.6 * since(t, 500) * (1 + 0.1 * (i % 2)), z = 5 + (i % 3) * 1.4;
        walkSide(out, cam, { i: 60 + i, o: i % 2 ? sailor(i) : engineer(i), okey: `${i % 2 ? "sl" : "en"}${i}` }, [x, 0, z], -1, (t * 2.2 + i * 0.3) % 1, (["grin", "stern", "nervous"] as Expr[])[i % 3], t);
      }
      // the table: an engineer, the little satellite and a grapefruit beside it
      stand(out, cam, { i: 66, o: engineer(1), okey: "en1" }, [TABLE[0] + 0.1, 0, TABLE[2] + 0.85], { mode: "stand", expr: cue(t, [[0, "smile_closed"], [604, "grin"]]), blink: lidAt(t, 66) });
      prop(out, "grapefruit", fxGrapefruit, [TABLE[0] + 0.2, 0.94, TABLE[2] - 0.04], 0.33);
      burst(out, t, 604, [TABLE[0] + 0.04, 1.07, TABLE[2] - 0.12], 0.6);
      break;
    }
    case 7: {
      press(out, cam, t, [[[0, "smile"], [666, "grin"], [711, "nervous"], [747, "shock"]], [[0, "neutral"], [686, "grin"], [747, "shock"]], [[0, "smile_closed"], [692, "laugh"], [711, "pained"], [747, "shock"]]]);
      vanguardFx(out, 7, t, 667 / FPS);
      const rs = rocketAt(7, t);
      if (rs.boom > 0) {
        const u = q(Math.min(1, rs.boom / 1.3), 30);
        out.fx.push({ key: `fireball|${u}`, cw: 800, ch: 800, draw: (pp) => fxFireball(pp, u), x: 0.8, y: 6.5, z: 0.5, w: 20, h: 20 });
        for (let i = 0; i < 8; i++) puff(out, 3 + i, t, 747 / FPS + 0.25 + i * 0.09, 3.2, [((i % 4) - 1.5) * 3, 5 + (i % 3) * 3, 0], [((i % 4) - 1.5) * 1.2, 2.2, 0.3], 9, "#6a625e");
      }
      break;
    }
    case 8: {
      for (let i = 0; i < 6; i++) puff(out, i, t, 776 / FPS - 1 + i * 0.5, 3.2, [((i % 3) - 1) * 2.5 + 1, 3, 0], [0.4, 2.0, 0], 9, "#6a625e");
      if (f >= 850) {
        beep(out, "b", t, [LAND[0], LAND[1] + 0.3, LAND[2]], 0.7, 1.4);
        burst(out, t, 850, [LAND[0], LAND[1] + 0.2, LAND[2] + 0.05], 1.2, "#ffffff", 0.35);
      } else {
        const p = flungAt(t);
        out.fx.push({ key: "trail", cw: 500, ch: 300, draw: (pp) => fxBeep(pp, 0.15), x: p[0], y: p[1], z: p[2], w: 1.4, h: 0.85 });
      }
      break;
    }
    case 9: {
      for (let i = 0; i < 4; i++) puff(out, i, t, 906 / FPS - 1.2 + i * 0.8, 3.6, [((i % 3) - 1) * 2 + 1, 2, 0], [0.3, 1.6, 0], 8, "#6a625e");
      // papers spin in toward the lens and pile up: 931, 952, 964, 982
      const dir = new THREE.Vector3(-cam.pos.x, 2.2 - cam.pos.y, -cam.pos.z).normalize();
      [931, 952, 964, 982].forEach((fw, i) => {
        const u = smooth(since(t, fw - 4) / 0.3);
        if (u <= 0) return;
        const d = 3.2 - 0.05 * i, c = new THREE.Vector3().copy(cam.pos).addScaledVector(dir, d);
        const sx = [-0.18, 0.22, -0.1, 0.12][i], sy = [0.12, -0.05, 0.2, -0.12][i];
        c.addScaledVector(cam.right, sx * u + 2.5 * (1 - u) * (i % 2 ? 1 : -1)); c.y += sy;
        const rot = [0.12, -0.16, 0.08, -0.06][i] + (1 - u) * 7 * (i % 2 ? -1 : 1);
        out.fx.push({ key: `paper${i}`, cw: 600, ch: 800, draw: (pp) => fxPaper(pp, i), x: c.x, y: c.y, z: c.z, w: 1.05 * (0.3 + 0.7 * u), h: 1.4 * (0.3 + 0.7 * u), rot });
      });
      break;
    }
    case 10: {
      const sov: V3 = [UN[0] + 0.9, 0, UN[2] + 1.2], us: V3 = [UN[0] + 1.3, 0, UN[2] - 0.9];
      stand(out, cam, { i: 70, o: SOV_DIP, okey: "sdip" }, sov, { mode: "stand", expr: cue(t, [[0, "smile_closed"], [1059, "smile"], [1098, "grin"], [1131, "smile_closed"]]), blink: lidAt(t, 70), facing: -1 });
      stand(out, cam, { i: 71, o: US_DIP, okey: "udip" }, us, { mode: "stand", expr: cue(t, [[0, "neutral"], [1098, "nervous"], [1123, "pained"]]), blink: lidAt(t, 71), facing: 1 });
      if (on(t, 1096)) {
        const u = smooth(since(t, 1096) / 0.25);
        out.fx.push({ key: "folder", cw: 420, ch: 300, draw: fxFolder, x: sov[0] + 0.05, y: 1.05 + 0.1 * u, z: sov[2] - 0.55, w: 0.48 * u, h: 0.34 * u, rot: 0.1 });
      }
      if (on(t, 1124)) {
        const tw = q((t * 6) % 1, 6);
        out.fx.push({ key: `twitch${tw}`, cw: 200, ch: 200, draw: (pp) => fxTwitch(pp, tw), x: us[0] + 0.32, y: 1.72, z: us[2] + 0.1, w: 0.22, h: 0.22 });
        const u = clamp01(since(t, 1128) / 0.3);
        out.fx.push({ key: "sweat", cw: 160, ch: 220, draw: fxSweat, x: us[0] - 0.25, y: 1.85 - 0.15 * ((t * 0.8) % 1), z: us[2] + 0.1, w: 0.12 * u, h: 0.16 * u });
      }
      // delegates in the rows
      for (let i = 0; i < 26; i++) {
        const row = i % 4, k = (Math.floor(i / 4) * 2 - 6) + (row % 2), rr = 12 + row * 3.2, a = k * (0.07 - row * 0.004);
        const x = UN[0] + Math.sin(a) * rr - Math.sin(a) * -0.75, z = UN[2] + 30 - Math.cos(a) * rr - 0.75 * Math.cos(a);
        const o = [reporter(i), engineer(i), US_DIP, SOV_DIP][i % 4];
        stand(out, cam, { i: 200 + i, o, okey: `dl${i % 4}${i % 3}` }, [x + (i % 2 ? 0.55 : -0.55), 0, z], { mode: "sit", expr: (["neutral", "smile_closed", "stern"] as Expr[])[i % 3], blink: lidAt(t, 200 + i) }, 1, false);
      }
      break;
    }
    case 11:
    case 12: {
      const throws = id === 11 ? [1196, 1250, 1313] : [1456];
      let wave: number | undefined;
      for (const tf of throws) { const u = since(t, tf - 6) / 0.45; if (u >= 0 && u < 1) wave = q(u < 0.4 ? 0.9 : 0.9 - (u - 0.4) * 1.5, 20); }
      const dazed = id === 11 && on(t, 1430);
      stand(out, cam, { i: 80, o: THROWER, okey: "kid" }, KID_MINI, { mode: "stand", expr: dazed ? "dazed" : cue(t, [[1153, "grin"], [1229, "smile"], [1250, "grin"], [1313, "laugh"], [1364, "grin"], [1401, "nervous"], [1451, "grin"], [1480, "nervous"]]),
        blink: lidAt(t, 80), wave, facing: 1, headTilt: dazed ? 0.18 : 0 }, 0.85);
      if (dazed) {
        const u = q((t * 1.6) % 1, 20);
        out.fx.push({ key: `stars${u}`, cw: 400, ch: 400, draw: (pp) => fxStars(pp, u), x: KID_MINI[0], y: KID_MINI[1] + 1.75, z: KID_MINI[2] + 0.1, w: 0.9, h: 0.9 });
        burst(out, t, 1428, [KID_MINI[0] - 0.15, KID_MINI[1] + 1.6, KID_MINI[2] + 0.2], 1.1, "#ffffff", 0.35);
      }
      const bs = ballAt(id, t);
      if (id === 12) for (const b of bs) if (b.glow > 0.05) {
        const u = q(b.glow, 10);
        out.fx.push({ key: `glow${u}`, cw: 500, ch: 500, draw: (pp) => fxBurst(pp, 0.3, "#ffb040", 10, 30, 200), x: b.p[0], y: b.p[1], z: b.p[2], w: 1.1 * u, h: 1.1 * u });
      }
      void MINI;
      break;
    }
    case 13: {
      const th = sputTh(13, t), p = orbit(LOW_R, th), g = burnAt(t);
      if (f < BURN_F && g > 0.15) {
        const fw = new THREE.Vector3(...orbitFwd(th)), view = new THREE.Vector3(p[0], p[1], p[2]).sub(cam.pos).normalize();
        const up = new THREE.Vector3().crossVectors(cam.right, view), rot = Math.atan2(fw.dot(up), fw.dot(cam.right));
        const L = 2.4 + 4 * g, u = q(g, 12);
        out.fx.push({ key: `streak${u}`, cw: 900, ch: 300, draw: (pp) => fxStreak(pp, u), x: p[0] - fw.x * L * 0.42, y: p[1] - fw.y * L * 0.42, z: p[2], w: L, h: L / 3, rot });
      }
      burst(out, t, BURN_F, p, 4, "#ffd27a", 0.6);
      if (f < BURN_F) beep(out, "s13", t, [p[0], p[1] + 0.9, p[2]], 2.4 * (1 - g));
      break;
    }
    case 14: {
      press(out, cam, t, [[[0, "nervous"], [1629, "grin"], [1664, "laugh"]], [[0, "neutral"], [1634, "laugh"]], [[0, "nervous"], [1640, "relief_open"]]]);
      vanguardFx(out, 14, t, 1614 / FPS);
      break;
    }
    case 15: {
      beep(out, "v15", t, local3(VAN_R, vanTh(15, t), [0, 0.6, 0]), 2.2);
      break;
    }
    case 16: {
      const laugh = on(t, 1742);
      stand(out, cam, { i: 90, o: PREMIER, okey: "prem" }, [PODIUM[0], 0, PODIUM[2] + 1.25], { mode: "stand", expr: cue(t, [[0, "smile_closed"], [1742, "laugh"], [1771, "grin"], [1790, "laugh"]]),
        blink: lidAt(t, 90), wave: on(t, 1768) ? q(0.75 + 0.1 * Math.sin(t * 7), 20) : undefined, headTilt: laugh ? 0.08 * Math.sin(t * 14) : 0 });
      if (on(t, 1768)) {
        const u = smooth(since(t, 1768) / 0.2);
        prop(out, "grapefruit", fxGrapefruit, [PODIUM[0] - 0.5, 1.92 + 0.04 * Math.sin(t * 7), PODIUM[2] + 1.1], 0.34 * u);
      }
      burst(out, t, 1771, [PODIUM[0] - 0.5, 2.0, PODIUM[2] + 1.05], 0.9);
      break;
    }
    case 17: {
      const vp = local3(VAN_R, vanTh(17, t), [0, 0, 0]);
      if (f >= 1855 && f < 1924) beep(out, "v17", t, [vp[0], vp[1] + 0.5, vp[2]], 1.6, 0.9);
      if (f >= 1930) { // a twinkle that keeps the tiny satellite findable as the camera pulls out
        const d = cam.pos.distanceTo(new THREE.Vector3(...vp)), u = q(0.3 + 0.1 * Math.sin(t * 5), 20);
        out.fx.push({ key: `twinkle${u}`, cw: 500, ch: 500, draw: (pp) => twinkle(pp, u), x: vp[0], y: vp[1], z: vp[2], w: 0.05 * d, h: 0.05 * d });
      }
      break;
    }
  }
  void TABLE; void VAN_R;
  return out;
};
