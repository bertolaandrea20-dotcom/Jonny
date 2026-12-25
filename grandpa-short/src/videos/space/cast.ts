// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, fxSplash, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts, KID } from "./toon";
import {
  FPS, SHOTS, V3, smooth, clamp01, GRANDPA1, GMA_PORCH, GRANDPA_PORCH, RK_G, LAUNCH, CAT, POOL, ROOF_HOLE, CHI, KIT, MOON, rocketAt, houseLift, catSquash, HOUSE,
} from "./story";
import {
  folk, guest, GRANDPA, GRANDMA, BRIDE, GROOM, PRIEST, DOCTOR, cat, Cat,
  fxZzz, fxSeed, fxConfetti, fxRing, fxSweat, fxFoam, fxFlame, fxGas, fxDebris, fxBoom, fxBubble, fxPrint,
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

// ---- the cat ----
const kitty = (out: Stage, cam: CamInfo, o: Cat, p: V3, scale = 0.55, shadow = true) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.2, p[2])) / scale;
  const k = d < 1.4 ? 4 : d < 3 ? 2.5 : d < 7 ? 1.2 : 0.6;
  out.places.push({ key: `cat|${fkey(o)}`, geo: "prop", x: p[0], y: p[1], z: p[2], scale, draw: (pp) => cat(pp, o), size: [400 * k, 400 * k, k] });
  if (shadow) blob(out, p[0], p[1] + 0.005, p[2], scale * 0.9);
};
const lidC = (t: number, i = 77) => lidAt(t, i) >= 1 ? 1 : lidAt(t, i) >= 0.5 ? 0.5 : 0;

// ---- Grandpa ----
type GOpt = { casts?: number; bandage?: boolean; party?: boolean };
const gp = (g: GOpt = {}): Who => {
  const o = GRANDPA({ casts: g.casts ?? 0, bandage: g.bandage ?? false, ...(g.party ? { hat: "party", cap: "#3f8fd2" } : {}) });
  return { i: 1, o, okey: `gp${g.casts ?? 0}${g.bandage ? "b" : ""}${g.party ? "p" : ""}` };
};
const GMA: Who = { i: 2, o: GRANDMA, okey: "gma" };
/** Grandpa riding the deck chair on top of the rocket */
const rider = (out: Stage, cam: CamInfo, t: number, f: number, who: Who, fo: FrontOpts, id: number) => {
  const r = rocketAt(id, f);
  if (!r.show || !r.rider) return;
  const c = Math.cos(r.tilt), s = Math.sin(r.tilt), up = 0.97;
  const pl = person(cam, who, r.p[0] - s * up, r.p[1] + c * up, r.p[2] - 0.36, { side: false, mirror: false }, { mode: "sit", blink: lidAt(t, who.i), ...fo }, {});
  out.places.push({ ...pl, roll: r.tilt, yaw: Math.abs(r.tilt) > 0.3 ? Math.atan2(cam.pos.x - pl.x, cam.pos.z - pl.z) : undefined });
};
/** foam blasting out of the bottle mouths (the rocket's base) */
const foam = (out: Stage, t: number, f: number, id: number, len = 1.6, wid = 1.3) => {
  const r = rocketAt(id, f);
  if (!r.show || !r.fizz) return;
  const c = Math.cos(r.tilt), s = Math.sin(r.tilt), k = q((t * 3) % 1, 12);
  out.fx.push({ key: `foam|${k}`, cw: 400, ch: 470, draw: (pp) => fxFoam(pp, k), x: r.p[0] + s * len * 0.5, y: r.p[1] - c * len * 0.5 + 0.1, z: r.p[2] - 0.3, w: wid, h: len, rot: r.tilt });
};
const bubbles = (out: Stage, t: number, c: V3, n: number, hx: number, top: number, size = 0.06) => {
  for (let i = 0; i < n; i++) {
    const y = (t * (0.6 + 0.5 * hh(i, 1)) + hh(i, 2)) % 1;
    out.fx.push({ key: "bubble", cw: 120, ch: 120, draw: fxBubble, x: c[0] + (hh(i, 3) - 0.5) * 2 * hx + 0.05 * Math.sin(t * 5 + i), y: c[1] + y * top, z: c[2] + (hh(i, 4) - 0.5) * 2 * hx, w: size, h: size });
  }
};
const stars = (out: Stage, t: number, p: V3, w = 0.55) => { const u = q((t * 0.9) % 1, 16); out.fx.push({ key: `stars${u}`, cw: 420, ch: 210, draw: (pp) => fxStars(pp, u), x: p[0], y: p[1], z: p[2], w, h: w / 2 }); };
const boom = (out: Stage, t: number, f0: number, p: V3, size: number, dur = 1.1) => {
  const u = since(t, f0) / dur; if (u < 0 || u >= 1) return;
  const uq = q(u, 24); out.fx.push({ key: `boom${uq}`, cw: 400, ch: 400, draw: (pp) => fxBoom(pp, uq), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const puff = (out: Stage, t: number, f0: number, p: V3, size: number, dur = 0.8) => {
  const u = since(t, f0) / dur; if (u < 0 || u >= 1) return;
  const uq = q(u, 24); out.fx.push({ key: `puff${uq}`, cw: 300, ch: 300, draw: (pp) => fxPuff(pp, uq), x: p[0], y: p[1], z: p[2], w: size, h: size });
};
const flame = (out: Stage, t: number, p: V3, w: number, h: number, seed = 0) => { const k = q((t * 2.3 + seed * 0.37) % 1, 10); out.fx.push({ key: `flame${k}`, cw: 400, ch: 470, draw: (pp) => fxFlame(pp, k), x: p[0], y: p[1] - h / 2, z: p[2], w, h }); };
const GUESTS: V3[] = [[POOL[0] - 2.2, 0, POOL[2] + 2.9], [POOL[0] - 0.9, 0, POOL[2] + 3.2], [POOL[0] + 0.5, 0, POOL[2] + 2.8], [POOL[0] + 1.9, 0, POOL[2] + 3.4],
  [POOL[0] + 3.4, 0, POOL[2] + 2.7], [POOL[0] + 3.9, 0, POOL[2] + 0.6], [POOL[0] - 3.8, 0, POOL[2] + 0.2], [POOL[0] - 3.2, 0, POOL[2] + 4.4]];
const BDAY: V3 = [POOL[0] + 1.2, 0, POOL[2] + 4.0];

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  const lid = (i: number) => lidAt(t, i);
  switch (id) {
    case 1: {
      const pt = on(t, 95);
      stand(out, cam, gp(), GRANDPA1, { mode: "stand", expr: cue(t, [[0, "smile"], [61, "stern"], [95, "grin"]]), blink: lid(1), prop: pt ? "point" : null, facing: pt ? 0 : 1, headTilt: pt ? -0.1 : 0 });
      kitty(out, cam, { lid: lidC(t), tail: q((t * 0.5) % 1, 12) }, CAT);
      break;
    }
    case 2: {
      stand(out, cam, GMA, [GMA_PORCH[0], 0.42, GMA_PORCH[2]], { mode: "sit", expr: cue(t, [[125, "smile_closed"], [150, "neutral"]]), blink: lid(2), prop: "knit" }, 1, false);
      break;
    }
    case 3: {
      const p: V3 = [-7.0, 0, 9.3];
      if (f < 251) stand(out, cam, gp(), p, { mode: "stand", expr: "grin", blink: lid(1), prop: ["hammer", q(Math.abs(Math.sin(t * 7)), 6)], facing: 1 }, 1, true);
      else if (f < 320) bubbles(out, t, [RK_G[0], 0.15, RK_G[2] - 0.6], 18, 0.45, 0.85, 0.045);
      if (f >= 320) rider(out, cam, t, f, gp(), { expr: cue(t, [[320, "smile"], [336, "grin"]]) }, 3);
      else if (f >= 251) stand(out, cam, gp(), [RK_G[0] + 1.3, 0, RK_G[2] + 0.4], { mode: "stand", expr: "grin", blink: lid(1), facing: -1 });
      break;
    }
    case 4: {
      rider(out, cam, t, f, gp(), { expr: cue(t, [[352, "grin"], [380, "nervous"], [390, "shock"]]) }, 4);
      foam(out, t, f, 4, 1.2, 1.0);
      const sq = catSquash(f);
      if (sq < 0.5) kitty(out, cam, { mood: f >= 420 ? "shock" : "calm", lid: f >= 420 ? 0 : lidC(t), tail: q((t * 0.5) % 1, 12) }, CAT);
      burst(out, t, 442, [CAT[0], 0.5, CAT[2] - 0.3], 1.6);
      puff(out, t, 442, [CAT[0], 0.3, CAT[2] - 0.4], 1.8);
      break;
    }
    case 5: {
      const sq = catSquash(f);
      kitty(out, cam, { squash: q(sq, 8), mood: f >= 500 ? "offended" : "calm", lid: lidC(t) }, CAT, 0.55, sq < 0.5);
      if (f >= 494 && f < 506) puff(out, t, 494, [CAT[0], 0.04, CAT[2] - 0.15], 0.45, 0.35);
      const gpp: V3 = [CAT[0] + 0.5, 0, CAT[2] + 0.9];
      stand(out, cam, gp({ casts: 1, bandage: true }), gpp, { mode: "stand", expr: cue(t, [[470, "dazed"], [548, "pained"]]), blink: lid(1), facing: 1, headTilt: 0.08 });
      stars(out, t, [gpp[0], 1.85, gpp[2]]);
      break;
    }
    case 6: {
      const who = gp({ casts: 1, bandage: true });
      rider(out, cam, t, f, who, { expr: cue(t, [[578, "grin"], [600, "shock"]]) }, 6);
      foam(out, t, f, 6, 1.4, 1.1);
      const shock = on(t, 662);
      GUESTS.forEach((p, i) => stand(out, cam, { i: 100 + i, o: guest(i), okey: `g${i}` }, p, {
        mode: "stand", expr: shock ? (["shock", "nervous", "shock", "pained"] as Expr[])[i % 4] : (["laugh", "grin", "smile", "laugh"] as Expr[])[i % 4], blink: lid(100 + i),
        facing: (i % 3 - 1) as -1 | 0 | 1, wave: !shock && i % 2 ? q(0.5 + 0.4 * Math.sin(t * 6 + i), 10) : undefined, prop: i === 3 ? "cake" : null,
      }));
      stand(out, cam, { i: 120, o: { ...KID, jacket: "#e2453c", hat: "party", cap: "#f2c443" }, okey: "bday" }, BDAY, { mode: "stand", expr: shock ? "shock" : "laugh", blink: lid(120) }, 0.8);
      if (f >= 657) { const u = q(Math.min(0.99, since(t, 657) / 1.2), 24); out.fx.push({ key: `splash${u}`, cw: 800, ch: 800, draw: (pp) => fxSplash(pp, u), x: POOL[0] + 0.2, y: 0.9, z: POOL[2], w: 4.4, h: 4.4 }); }
      if (f >= 662) { // Grandpa bobs up wearing a party hat
        const up = smooth(since(t, 672) / 0.4);
        if (up > 0) stand(out, cam, gp({ casts: 1, bandage: true, party: true }), [POOL[0] + 0.2, -1.25 + 0.15 * up, POOL[2] + 0.2], { mode: "stand", expr: cue(t, [[662, "dazed"], [713, "nervous"]]), blink: lid(1), wave: on(t, 713) ? q(0.6 + 0.3 * Math.sin(t * 9), 10) : undefined }, 1, false);
        for (let i = 0; i < 9; i++) bubbles(out, t + i, [POOL[0] - 0.5 + i * 0.3, -0.12, POOL[2] - 0.6 + 0.4 * hh(i, 1)], 1, 0.1, 0.25, 0.08);
      }
      break;
    }
    case 7: {
      rider(out, cam, t, f, gp({ casts: 1, bandage: true }), { expr: "shock" }, 7);
      foam(out, t, f, 7, 1.4, 1.1);
      if (f >= 794) { const u = q(Math.min(0.99, since(t, 794) / 0.9), 24); out.fx.push({ key: `debris${u}`, cw: 400, ch: 400, draw: (pp) => fxDebris(pp, u), x: ROOF_HOLE[0] + 0.3, y: ROOF_HOLE[1] + 0.8, z: ROOF_HOLE[2], w: 4.5, h: 4.5 }); }
      burst(out, t, 794, [ROOF_HOLE[0], ROOF_HOLE[1] + 0.6, ROOF_HOLE[2] + 0.5], 4);
      break;
    }
    case 8: {
      const shock = on(t, 828);
      const I = CHI[0];
      // guests in the pews
      for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) for (let j = 0; j < 2; j++) {
        const i = k * 4 + (sd > 0 ? 2 : 0) + j;
        stand(out, cam, { i: 200 + i, o: folk(i + 3), okey: `w${i}` }, [I + sd * (1.7 + j * 1.6), 0.3, -2.8 + k * 1.7 + 0.05], {
          mode: "sit", expr: shock ? (["shock", "nervous"] as Expr[])[i % 2] : (["smile", "smile_closed"] as Expr[])[i % 2], blink: lid(200 + i), facing: (sd > 0 ? -1 : 1) as -1 | 1,
        }, 1, false);
      }
      const late = f >= 860;
      stand(out, cam, { i: 210, o: BRIDE, okey: "bride" }, [I - 0.22, 0, 7.4], { mode: "stand", expr: late ? cue(t, [[860, "shock"], [895, "laugh"]]) : shock ? "shock" : "smile", blink: lid(210), facing: 1 });
      stand(out, cam, { i: 211, o: GROOM, okey: "groom" }, [I + 0.55, 0, 7.4], { mode: "stand", expr: late ? cue(t, [[860, "nervous"], [895, "grin"]]) : shock ? "shock" : "smile", blink: lid(211), facing: 0, wave: late && on(t, 895) ? q(0.4 + 0.2 * Math.sin(t * 6), 10) : undefined });
      stand(out, cam, { i: 212, o: PRIEST, okey: "priest" }, [I + 0.1, 0.3, 8.4], { mode: "stand", expr: shock ? "shock" : "smile_closed", blink: lid(212) });
      if (!late) {
        rider(out, cam, t, f, gp({ casts: 2, bandage: true }), { expr: shock ? "dazed" : "shock" }, 8);
        if (shock) { puff(out, t, 828, [I - 1.6, 0.4, 4.6], 3.0, 1.0); burst(out, t, 828, [I - 1.6, 1.0, 4.6], 2.4); stars(out, t, [I - 1.9, 2.4, 4.9], 0.6); }
      } else stand(out, cam, gp({ casts: 2, bandage: true }), [I + 1.22, 0, 7.0], { mode: "stand", expr: cue(t, [[860, "dazed"], [900, "grin"]]), blink: lid(1), prop: "rings", facing: -1 });
      break;
    }
    case 9: {
      const r = rocketAt(9, f);
      if (f < 940) rider(out, cam, t, f, gp({ casts: 2, bandage: true }), { expr: "grin" }, 9);
      for (const f0 of [944, 951, 967]) boom(out, t, f0, [r.p[0], 1.4, r.p[2] - 0.4], f0 === 967 ? 4.2 : 3.2, 1.2);
      if (f >= 985 && f < 996) { stand(out, cam, gp({ casts: 3, bandage: true }), [LAUNCH[0] + 1.3, 0, LAUNCH[2] - 0.8], { mode: "stand", expr: "dazed", blink: lid(1), facing: -1 }); stars(out, t, [LAUNCH[0] + 1.3, 1.85, LAUNCH[2] - 0.8]); }
      if (f >= 996) stand(out, cam, GMA, [GMA_PORCH[0], 0.42, GMA_PORCH[2]], { mode: "sit", expr: "neutral", blink: on(t, 1000) && !on(t, 1040) ? 0.5 : lid(2), prop: "knit" }, 1, false);
      break;
    }
    case 10: {
      const who = gp({ casts: 4, bandage: true });
      stand(out, cam, { i: 30, o: DOCTOR, okey: "doc" }, [-0.3, 0.35, 8.3], { mode: "stand", expr: cue(t, [[1051, "neutral"], [1085, "stern"]]), blink: lid(30), prop: "xray", facing: 1 });
      stand(out, cam, who, [0.55, 0.35, 8.2], { mode: "stand", expr: cue(t, [[1051, "grin"], [1124, "smile"]]), blink: lid(1), facing: -1 });
      break;
    }
    case 11: {
      const who = gp({ casts: 4, bandage: true });
      rider(out, cam, t, f, who, { expr: cue(t, [[1146, "stern"], [1180, "grin"], [1242, "laugh"]]) }, 11);
      if (f >= 1170 && f < 1242) bubbles(out, t, [LAUNCH[0], 0.15, LAUNCH[2] - 0.6], 26, 0.5, 1.0 + 0.6 * clamp01((f - 1170) / 60), 0.05);
      foam(out, t, f, 11, 3.2, 2.2);
      if (f >= 1242) { boom(out, t, 1242, [LAUNCH[0], 0.5, LAUNCH[2] - 0.5], 3.2, 1.1); for (let i = 0; i < 4; i++) puff(out, t, 1246 + i * 5, [LAUNCH[0] + (i - 1.5) * 1.2, 0.4, LAUNCH[2] - 0.5], 2.4, 1.0); }
      break;
    }
    case 12: case 14: {
      const who = gp({ casts: 4, bandage: true }), P: V3 = [MOON[0], 0, MOON[2]];
      const phone = id === 14 || f >= 1404;
      const expr = id === 14 ? cue(t, [[1582, "grin"], [1596, "nervous"], [1612, "pained"]]) : cue(t, [[1275, "smile"], [1313, "grin"], [1404, "laugh"], [1432, "grin"]]);
      stand(out, cam, who, P, { mode: "stand", expr, blink: lid(1), prop: phone ? "phone" : f >= 1313 && f < 1352 ? "point" : null, facing: id === 14 ? 0 : 1 }, 1, true);
      for (let i = 0; i < 7; i++) out.fx.push({ key: "print", cw: 120, ch: 240, draw: fxPrint, x: P[0] - 0.25 - 0.12 * (i % 2), y: 0.02, z: P[2] + 0.5 + i * 0.42, w: 0.11, h: 0.24, flat: true });
      if (id === 12 && f < 1352) puff(out, t, 1275, [MOON[0] + 1.7, 0.5, MOON[2] + 1.4], 2.2, 1.2);
      break;
    }
    case 13: {
      stand(out, cam, GMA, [KIT[0] - 1.0, 0, KIT[2] + 2.55], { mode: "stand", expr: cue(t, [[1467, "smile_closed"], [1510, "neutral"], [1526, "stern"]]), blink: lid(2), prop: "phone", facing: 1 }, 1, true);
      if (f >= 1545) { const k = q((t * 2) % 1, 10); out.fx.push({ key: `gas${k}`, cw: 400, ch: 200, draw: (pp) => fxGas(pp, k), x: KIT[0] + 2.08, y: 0.99, z: KIT[2] + 2.76, w: 0.36, h: 0.18 }); }
      break;
    }
    case 15: {
      const lift = houseLift(f);
      stand(out, cam, GMA, [GMA_PORCH[0], 0.42 + lift, GMA_PORCH[2]], { mode: "sit", expr: lift > 0.5 ? "neutral" : "smile_closed", blink: lid(2), prop: "knit" }, 1, false);
      kitty(out, cam, { mood: f >= 1645 ? "shock" : "calm", lid: f >= 1645 ? 0 : lidC(t) }, [3.4, 0, -0.6], 0.55);
      if (f >= 1636) {
        const hx = HOUSE[0], hz = HOUSE[2];
        for (const [dx, dz, w] of [[-4.2, -3.5, 2.2], [4.2, -3.5, 2.2], [0, -4.2, 3.0], [-4.2, 3.5, 2.0], [4.2, 3.5, 2.0]] as [number, number, number][])
          flame(out, t, [hx + dx, lift + 0.1, hz + dz], w, 2.6 * w * Math.min(1, since(t, 1636) / 0.3 + 0.2), dx + dz);
        boom(out, t, 1640, [hx, 1.0, hz - 5.5], 6, 1.3);
        for (let i = 0; i < 5; i++) puff(out, t, 1644 + i * 6, [hx - 5 + i * 2.5, 0.6, hz - 5.4], 3.2, 1.2);
      }
      break;
    }
  }
  return out;
};
