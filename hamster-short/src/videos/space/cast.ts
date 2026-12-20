// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import {
  FPS, SHOTS, V3, smooth, clamp01, BIS, POLL, TALLY, COUPLE, SOAP, BIN, ROAD, GORGE_Z, GORGE_W, CH, BIS_CH, DESK, BIS_DESK, POD_R, BIS_STU, WHEEL, HALL_Z,
} from "./story";
import {
  folk, BOY, clerk, councillor, RIVAL, critic, MIB, WORKER, biscuit, Ham,
  fxZzz, fxBallot, fxPencil, fxCoin, fxSeed, fxConfetti, fxFly, fxJackhammer, fxTumbleweed, fxCobweb, fxRing, fxSweat, fxShout,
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
    if (kind === "seed") out.fx.push({ key: "seed", cw: 120, ch: 200, draw: fxSeed, x, y: c[1] + y, z, w: size * 0.6, h: size, rot });
    else { const col = CONF[i % CONF.length]; out.fx.push({ key: `conf${col}`, cw: 120, ch: 80, draw: (pp) => fxConfetti(pp, col), x, y: c[1] + y, z, w: size, h: size * 0.66, rot }); }
  }
};

// ---- Biscuit ----
/** Biscuit as a lit card: the 400 x 400 prop card, resolution by distance */
const ham = (out: Stage, cam: CamInfo, o: Ham, p: V3, scale = 0.85, shadow = true) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.2, p[2])) / scale;
  const k = d < 1.4 ? 4 : d < 3 ? 2.5 : d < 7 ? 1.2 : 0.6;
  out.places.push({ key: `ham|${fkey(o)}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale, draw: (pp) => biscuit(pp, o), size: [400 * k, 400 * k, k] });
  if (shadow) blob(out, p[0], p[1] + 0.005, p[2], scale * 0.55);
};
const lidH = (t: number, i = 99) => lidAt(t, i) >= 1 ? 1 : lidAt(t, i) >= 0.5 ? 0.5 : 0;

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
const COUNCIL: [number, number][] = [[-1, -3.2], [1, -3.2], [-1, -1.6], [1, -1.6], [-1, 0], [1, 0], [-1, 1.4], [1, 1.4]];
const council = (out: Stage, cam: CamInfo, t: number, mode: "stand" | "sit", expr: (i: number) => Expr, old = 0, asleep = 0, clap = false) => {
  COUNCIL.forEach(([sx, z], i) => {
    const p: V3 = [CH[0] + sx * (mode === "sit" ? 1.55 : 1.45), 0, CH[2] + z];
    const sleep = hh(i, 21) < asleep;
    stand(out, cam, { i: 400 + i, o: councillor(i, old), okey: `c${i}${old}` }, p, {
      mode, expr: sleep ? "relief" : expr(i), blink: sleep ? 1 : lidAt(t, 400 + i), facing: (sx > 0 ? -1 : 1) as -1 | 1,
      wave: clap ? q(0.45 + 0.25 * Math.abs(Math.sin(t * 9 + i)), 10) : undefined, headTilt: sleep ? 0.2 * sx : 0,
    }, 1, mode === "stand");
    if (sleep) zzz(out, `c${i}`, t + i * 0.37, [p[0], 1.65, p[2]], 0.32);
  });
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  const chewing = (rate = 2.2) => q((t * rate) % 1, 8);
  switch (id) {
    case 1: {
      cheer(out, cam, t, SQUARE, 1);
      confetti(out, t, [0, 0, 7], 9, 6, 6, 50);
      break;
    }
    case 2: {
      const wave = f < 122 ? q(0.6 + 0.35 * Math.sin(t * 8), 10) : 0;
      const look = on(t, 130) ? -1 : 0;
      ham(out, cam, { lid: lidH(t), mouth: f < 122 ? "smile" : "chew", chew: f < 122 ? 0 : chewing(), wave, look }, BIS);
      if (f < 122) confetti(out, t, [BIS[0], BIS[1] - 1.5, BIS[2] - 4], 3, 2, 4, 14);
      cheer(out, cam, t, SQUARE.filter((x) => x.p[2] < 6), 1);
      break;
    }
    case 3: {
      const kid: V3 = [POLL[0], 0.5, POLL[2] + 0.75];
      stand(out, cam, { i: 500, o: BOY, okey: "boy" }, kid, { mode: "stand", expr: cue(t, [[0, "grin"], [175, "whistle"], [205, "smile_closed"], [237, "laugh"]]), blink: lidAt(t, 500), facing: 0, headTilt: f < 236 ? 0.12 : 0 }, 0.8, false);
      const d = clamp01(0.25 + (f - 175) / 55);
      out.fx.push({ key: `ballot|${q(d, 20)}`, cw: 500, ch: 340, draw: (pp) => fxBallot(pp, q(d, 20)), x: POLL[0], y: 1.058, z: POLL[2] - 0.02, w: 0.36, h: 0.245, flat: true, rot: Math.PI });
      if (f < 236) {
        const w = Math.sin(t * 20) * 0.02, pos: V3 = f >= 214 ? [POLL[0] + 0.05 + w, 1.13, POLL[2] + 0.02] : [POLL[0] + 0.14 + w, 1.2, POLL[2] - 0.05];
        out.fx.push({ key: "pencil", cw: 120, ch: 500, draw: fxPencil, x: pos[0], y: pos[1], z: pos[2], w: f >= 214 ? 0.04 : 0.05, h: f >= 214 ? 0.16 : 0.2, rot: 0.5 + w * 4 });
      }
      for (let i = 0; i < 3; i++) stand(out, cam, { i: 510 + i, o: folk(10 + i), okey: `q${i}` }, [POLL[0] + 3.2 + i * 1.1, 0, POLL[2] + 2.4 + i * 0.7], { mode: "stand", expr: "neutral", blink: lidAt(t, 510 + i), facing: -1 });
      break;
    }
    case 4: {
      const sh = on(t, 271);
      for (let i = 0; i < 2; i++) stand(out, cam, { i: 520 + i, o: clerk(i), okey: `cl${i}` }, [TALLY[0] - 0.5 + i * 1.1, 0, TALLY[2] + 0.85], {
        mode: "stand", expr: sh ? (f > 300 ? (i ? "dazed" : "shock") : "shock") : "neutral", blink: lidAt(t, 520 + i), facing: i ? -1 : 1, wave: sh ? q(0.85, 10) : undefined }, 1, false);
      // ballots erupting from the box, then raining
      const box: V3 = [TALLY[0] - 0.52, 1.25, TALLY[2]];
      for (let i = 0; i < 60; i++) {
        const t0 = 271 / FPS + (i % 30) * 0.03 + Math.floor(i / 30) * 0.5, u = t - t0;
        if (u < 0 || u > 1.6) continue;
        const a = hh(i, 8) * 6.28, v = 2 + 2.5 * hh(i, 9), up = 5 + 3 * hh(i, 10);
        const x = box[0] + Math.cos(a) * v * u, z = box[2] + Math.sin(a) * v * u * 0.6, y = box[1] + up * u - 4.9 * u * u;
        if (y < 0.1) continue;
        const d = q(0.8 + 0.2 * hh(i, 11), 5);
        out.fx.push({ key: `ballot|${d}`, cw: 500, ch: 340, draw: (pp) => fxBallot(pp, d), x, y, z, w: 0.3, h: 0.2, rot: u * 9 * (i % 2 ? 1 : -1) });
      }
      if (f >= 288) for (let i = 0; i < 30; i++) {
        const y = 5 - ((t * 1.2 + hh(i, 12) * 5) % 5), x = TALLY[0] + (hh(i, 13) - 0.5) * 5, z = TALLY[2] + (hh(i, 14) - 0.5) * 3;
        out.fx.push({ key: "ballot|1", cw: 500, ch: 340, draw: (pp) => fxBallot(pp, 1), x, y, z, w: 0.3, h: 0.2, rot: t * 3 + i });
      }
      burst(out, t, 271, [box[0], box[1] + 0.2, box[2] - 0.1], 1.2, "#ffffff", 0.4);
      break;
    }
    case 5: {
      ham(out, cam, { lid: lidH(t), mouth: "smile", wave: on(t, 389) ? q(0.5 + 0.3 * Math.sin(t * 8), 10) : 0 }, [BIS_CH[0], 1.04, BIS_CH[2]]);
      council(out, cam, t, "stand", (i) => (["grin", "laugh", "smile", "grin"] as Expr[])[i % 4], 0, 0, true);
      burst(out, t, 360, [BIS_CH[0], 1.5, BIS_CH[2] - 0.2], 1.0);
      confetti(out, t, [CH[0], 0, 1], 2, 3, 3, 26, 0.1);
      break;
    }
    case 6: {
      ham(out, cam, { pose: "sleep" }, [BIS_CH[0], 1.04, BIS_CH[2]]);
      zzz(out, "b", t, [BIS_CH[0] - 0.05, 1.6, BIS_CH[2] - 0.1], 0.6);
      if (f < 489) {
        council(out, cam, t, "sit", (i) => (["nervous", "neutral", "nervous", "stern"] as Expr[])[i % 4]);
        stand(out, cam, { i: 450, o: councillor(5), okey: "pres" }, [CH[0] - 2.0, 0, CH[2] + 1.7], { mode: "stand", expr: cue(t, [[412, "grin"], [455, "nervous"]]), blink: lidAt(t, 450), facing: 1, wave: q(0.6 + 0.15 * Math.sin(t * 5), 10) });
      } else if (f < 537) {
        council(out, cam, t, "sit", (i) => (["neutral", "relief", "nervous", "neutral"] as Expr[])[i % 4], 0, 0.35);
      } else {
        council(out, cam, t, "sit", () => "relief", 1, 1.1);
        for (const [x, y, z, r] of [[CH[0] - 0.75, 3.25, CH[2] + 4.4, 0], [CH[0] + 0.75, 3.25, CH[2] + 4.4, Math.PI / 2]] as const)
          out.fx.push({ key: "cobweb", cw: 400, ch: 400, draw: fxCobweb, x, y, z, w: 0.6, h: 0.6, rot: r + Math.PI });
      }
      break;
    }
    case 7: {
      ham(out, cam, { pose: "sleep" }, [BIS_CH[0], 1.04, BIS_CH[2]]);
      zzz(out, "b", t, [BIS_CH[0] - 0.05, 2.6 + 0.4 * smooth((f - 582) / 52), BIS_CH[2] - 0.6], 0.42);
      council(out, cam, t, "sit", (i) => (["nervous", "neutral", "pained", "neutral"] as Expr[])[i % 4], 0, 0.25);
      break;
    }
    case 8: {
      const n = GORGE_Z + GORGE_W;
      stand(out, cam, { i: 530, o: WORKER, okey: "wk" }, [0.9, 0.06, n - 8.4], { mode: "sit", expr: "relief", blink: 1, facing: 0, headTilt: 0.25 }, 1, false);
      zzz(out, "w", t, [0.75, 1.9, n - 8.5], 0.6);
      zzz(out, "cr", t + 0.6, [-6.0, 18.8, n + 4], 1.8);
      break;
    }
    case 9: {
      stand(out, cam, { i: 540, o: WORKER, okey: "wk2" }, [ROAD[0] + 0.6, 0, ROAD[2] + 0.55], { mode: "sit", expr: "relief", blink: 1, headTilt: -0.2 }, 1, true);
      zzz(out, "w2", t, [ROAD[0] + 0.75, 1.75, ROAD[2] + 0.5], 0.5);
      out.places.push({ key: "jack", geo: "prop", x: ROAD[0] - 0.45, y: 0, z: ROAD[2] + 0.25, scale: 1.5, draw: (pp) => { pp.g.save(); pp.g.translate(200, 385); pp.g.rotate(0.22); pp.g.scale(0.62, 0.62); pp.g.translate(-120, -600); fxJackhammer(pp); pp.g.restore(); }, size: [800, 800, 2] });
      break;
    }
    case 10: {
      const a = t * 3.1, r = 0.22 + 0.06 * Math.sin(t * 5), fl = q((t * 12) % 1, 2);
      out.fx.push({ key: `fly${fl}`, cw: 200, ch: 160, draw: (pp) => fxFly(pp, fl), x: BIN[0] + Math.cos(a) * r, y: 0.98 + 0.08 * Math.sin(t * 7), z: BIN[2] + Math.sin(a) * r, w: 0.14, h: 0.112, rot: 0.3 * Math.sin(t * 6) });
      break;
    }
    case 11: {
      const happy = on(t, 783);
      stand(out, cam, { i: 550, o: folk(0), okey: "cp0" }, [COUPLE[0] - 0.55, 0, COUPLE[2]], { mode: "stand", expr: happy ? "laugh" : "shock", blink: lidAt(t, 550), facing: 1, wave: happy ? q(0.8 + 0.1 * Math.sin(t * 9), 10) : undefined });
      stand(out, cam, { i: 551, o: folk(1), okey: "cp1" }, [COUPLE[0] + 0.55, 0, COUPLE[2] + 0.1], { mode: "stand", expr: happy ? "laugh" : "shock", blink: lidAt(t, 551), facing: -1, wave: happy ? q(0.8 + 0.1 * Math.sin(t * 8 + 1), 10) : undefined });
      for (let i = 0; i < 6; i++) stand(out, cam, { i: 560 + i, o: folk(4 + i), okey: `bg${i}` }, [COUPLE[0] - 4 + i * 1.6, 0, COUPLE[2] + 5 + (i % 2) * 1.4], { mode: "stand", expr: happy ? "grin" : "neutral", blink: lidAt(t, 560 + i), wave: happy && i % 2 ? q(0.7, 10) : undefined });
      const sp = clamp01(since(t, 783) / 0.45), pop = smooth(since(t, 752) / 0.2);
      if (pop > 0) out.fx.push({ key: `coin|${q(sp, 20)}`, cw: 500, ch: 500, draw: (pp) => fxCoin(pp, q(sp, 20)), x: COUPLE[0], y: 2.1 + 0.05 * Math.sin(t * 4), z: COUPLE[2] - 0.2, w: 0.9 * pop, h: 0.9 * pop });
      burst(out, t, 783, [COUPLE[0], 2.1, COUPLE[2] - 0.1], 0.8, "#fff6d0", 0.3);
      if (happy) confetti(out, t, [COUPLE[0], 0, COUPLE[2] + 1], 3, 2, 3.5, 24, 0.1);
      break;
    }
    case 12: {
      const yell = on(t, 831);
      stand(out, cam, { i: 570, o: RIVAL, okey: "rival" }, [SOAP[0], 0.6, SOAP[2]], { mode: "stand", expr: cue(t, [[0, "stern"], [812, "shock"], [831, "stern"], [849, "shock"]]), blink: lidAt(t, 570), facing: -1, wave: q(yell ? 0.95 : 0.75 + 0.15 * Math.sin(t * 10), 10) });
      if (yell) { const tt = q((t * 4) % 1, 6); out.fx.push({ key: `shout${tt}`, cw: 400, ch: 300, draw: (pp) => fxShout(pp, tt), x: SOAP[0] + 0.6, y: 2.55, z: SOAP[2] - 0.3, w: 0.6, h: 0.45 }); }
      for (let i = 0; i < 4; i++) stand(out, cam, { i: 575 + i, o: folk(14 + i), okey: `ls${i}` }, [SOAP[0] - 2.2 + i * 1.3 + (i > 1 ? 1.6 : 0), 0, SOAP[2] + 1.6 + (i % 2) * 0.8], { mode: "stand", expr: (["nervous", "neutral", "stern", "nervous"] as Expr[])[i], blink: lidAt(t, 575 + i) });
      break;
    }
    case 13: {
      const rp: V3 = [POD_R[0], 0, POD_R[2] + 0.32];
      const sweat = on(t, 990);
      stand(out, cam, { i: 580, o: RIVAL, okey: "rival" }, rp, { mode: "stand", expr: cue(t, [[853, "stern"], [893, "shock"], [928, "shock"], [963, "pained"], [990, "nervous"], [1025, "pained"]]), blink: lidAt(t, 580), facing: 1,
        wave: f < 893 ? q(0.7 + 0.15 * Math.sin(t * 9), 10) : undefined }, 1, false);
      if (sweat) for (let i = 0; i < 3; i++) { const u = ((t * 0.9 + i / 3) % 1); out.fx.push({ key: "sweat", cw: 160, ch: 220, draw: fxSweat, x: rp[0] + (i - 1) * 0.22, y: 1.95 - 0.3 * u, z: rp[2] - 0.15, w: 0.07, h: 0.095 }); }
      if (f < 982) {
        const bite = f >= 893 && f < 913;
        const pap = 1 - smooth((f - 928) / 36), ch = smooth((f - 930) / 36);
        ham(out, cam, { pose: bite ? "bite" : "sit", lid: lidH(t), mouth: f >= 913 ? "chew" : "closed", chew: chewing(3), mic: true, papers: q(pap, 10), cheeks: q(ch, 20), wide: f >= 913 && f < 925 }, BIS_STU, 0.62);
        burst(out, t, 893, [BIS_STU[0] + 0.12, BIS_STU[1] + 0.3, BIS_STU[2] - 0.15], 0.28, "#ffffff", 0.25);
        if (f >= 930 && f < 966) { const k = q(((f - 930) / 9) % 1, 6); out.fx.push({ key: "ballot|0", cw: 500, ch: 340, draw: (pp) => fxBallot(pp, 0), x: BIS_STU[0] - 0.12 + 0.08 * k, y: BIS_STU[1] + 0.08 + 0.1 * k, z: BIS_STU[2] - 0.08, w: 0.1 * (1 - k * 0.7), h: 0.07 * (1 - k * 0.7), rot: k * 3 }); }
      } else {
        const ph = q((t * 4.5) % 1, 8);
        ham(out, cam, { pose: "run", phase: ph, lid: lidH(t) }, [WHEEL[0] - 0.02, WHEEL[1] - 0.3 + 0.014, WHEEL[2]], 0.55, false);
      }
      break;
    }
    case 14: {
      cheer(out, cam, t, SQUARE, 1);
      confetti(out, t, [0, 0, 8], 10, 8, 9, 70);
      ham(out, cam, { lid: lidH(t), mouth: "smile", wave: q(0.55 + 0.35 * Math.sin(t * 8), 10) }, BIS);
      burst(out, t, 1117, [0, 9.0, HALL_Z - 0.4], 3.2);
      break;
    }
    case 15: {
      const cr: V3[] = [[-1.4, 0, 11.6], [0.1, 0, 12.2], [1.5, 0, 11.4], [-0.6, 0, 13.4], [0.9, 0, 13.6]];
      cr.forEach((p, i) => stand(out, cam, { i: 600 + i, o: critic(i), okey: `cr${i}` }, p, { mode: "stand", expr: (["stern", "shock", "stern", "shock", "pained"] as Expr[])[(i + Math.floor(t * 2)) % 5], blink: lidAt(t, 600 + i),
        wave: q(0.75 + 0.2 * Math.sin(t * 11 + i * 2), 10), headTilt: -0.2, facing: (i % 3 - 1) as -1 | 0 | 1 }));
      if (f < 1195) for (let i = 0; i < 2; i++) { const tt = q((t * 4 + i * 0.5) % 1, 6); out.fx.push({ key: `shout${tt}`, cw: 400, ch: 300, draw: (pp) => fxShout(pp, tt), x: cr[i * 2][0] + 0.6, y: 2.5, z: cr[i * 2][2] - 0.3, w: 0.7, h: 0.52 }); }
      ham(out, cam, { lid: on(t, 1195) ? 0.35 : lidH(t), mouth: "chew", chew: chewing(1.6) }, BIS);
      break;
    }
    case 16: {
      ham(out, cam, { lid: f >= 1272 && f < 1276 ? 1 : 0, mouth: on(t, 1275) ? "open" : "closed" }, BIS);
      break;
    }
    case 17: {
      if (f < 1378) {
        const u = clamp01((f - 1345) / 40), x = -6 + 12 * u;
        if (u > 0 && u < 1) { const r = q((-u * 9) % 6.28, 12); out.fx.push({ key: `tumble${r}`, cw: 400, ch: 400, draw: (pp) => fxTumbleweed(pp, r), x, y: 0.42 + 0.15 * Math.abs(Math.sin(u * 14)), z: -34, w: 0.85, h: 0.85 }); }
      } else {
        const rd = smooth((f - 1388) / 12);
        ham(out, cam, { lid: lidH(t), mouth: "smile", round: q(rd, 12) }, BIS);
      }
      break;
    }
    case 18: {
      if (f < 1485) ham(out, cam, { lid: lidH(t), mouth: on(t, 1444) ? "open" : "smile", round: 1, wave: on(t, 1440) ? 0.95 : 0 }, BIS);
      else { cheer(out, cam, t, SQUARE, 1.4); confetti(out, t, [1, 0, 11], 5, 5, 7, 140, 0.3, "seed"); }
      break;
    }
    case 19: {
      ham(out, cam, { pose: "sleep" }, BIS_DESK, 0.55);
      zzz(out, "d", t, [BIS_DESK[0] - 0.05, 1.12, BIS_DESK[2] - 0.05], 0.28);
      if (f >= 1534) { const u = q((t * 2.2) % 1, 12); out.fx.push({ key: `ring|${u}`, cw: 500, ch: 300, draw: (pp) => fxRing(pp, u), x: DESK[0] - 0.05, y: 1.02, z: DESK[2] - 0.08, w: 0.6, h: 0.36 }); }
      break;
    }
    case 20: {
      break;
    }
    case 21: {
      const m: V3[] = [[DESK[0] - 0.15, 0, DESK[2] + 0.9], [DESK[0] + 0.75, 0, DESK[2] + 0.85]];
      m.forEach((p, i) => stand(out, cam, { i: 620 + i, o: MIB(i), okey: `mib${i}` }, p, { mode: "stand", expr: "stern", blink: 0, facing: (i ? -1 : 1) as -1 | 1, headTilt: (i ? -1 : 1) * 0.12 }, 1, false));
      ham(out, cam, { lid: lidH(t), mouth: f >= 1662 ? "chew" : "closed", chew: chewing(1.4), look: f < 1662 ? 1 : 0 }, BIS_DESK, 0.55);
      break;
    }
  }
  return out;
};
