// Static and posable scenery for "Grandpa's Rocket", all procedural (no external models):
// the suburb (street, Grandpa's house with porch and the open garage, front lawn and driveway, the neighbour's pool
// party behind the fence, more houses, trees, the church up the road), the church interior (the wedding), the kitchen,
// the Moon with the Earth in its sky, and the posable soda-bottle rocket and the house that takes off.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house } from "./build";
import type { V3 } from "./story";
import { ctex, rep, grassHD, stoneHD, beamHD, roofHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { HOUSE, GARAGE, POOL, FENCE_X, CHURCH, ROOF_HOLE, CHI, KIT, MOON } from "./story";

const mat = (key: string, p: THREE.MeshLambertMaterialParameters) => lam(key, () => p);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1, pitch = 0, roll = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), V(sx, sy, sz));
const cyl = (r0: number, r1: number, h: number, seg = 24, open = false) => { const c = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); c.translate(0, h / 2, 0); return c; };
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const phong = (c: string, shin = 60, spec = "#ffffff") => twoTone(new THREE.MeshPhongMaterial({ color: c, specular: spec, shininess: shin }), 0.35);
const basic = (c: THREE.ColorRepresentation, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ color: c, map });

// ---------------- painted textures ----------------
const asphaltTex = () => ctex("asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#6f6b66"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? "#77736d" : "#66625d"; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.fillStyle = "#f2efe6"; g.fillRect(0, 250, 180, 10);
});
const concreteTex = () => ctex("concrete", 512, 512, (g, r) => {
  g.fillStyle = "#c9c4ba"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "#d0cbc2" : "#bfbab0"; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.fillStyle = "#a9a49a"; g.fillRect(0, 0, 512, 4); g.fillRect(0, 0, 4, 512);
});
/** garage back wall: pegboard with tool silhouettes */
const pegTex = () => ctex("pegboard", 1024, 512, (g, r) => {
  g.fillStyle = "#c9a06a"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#9a7448"; for (let y = 16; y < 512; y += 32) for (let x = 16; x < 1024; x += 32) g.fillRect(x - 2, y - 2, 4, 4);
  const tool = (x: number, y: number, k: number) => {
    g.fillStyle = ["#3a3d47", "#c8402e", "#3f6fb5", "#8a5a34"][k % 4];
    if (k % 3 === 0) { g.fillRect(x - 6, y, 12, 110); g.fillRect(x - 28, y - 10, 56, 22); }
    else if (k % 3 === 1) { g.fillRect(x - 5, y, 10, 90); g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); g.fillStyle = "#c9a06a"; g.beginPath(); g.arc(x, y - 6, 10, 0, 7); g.fill(); }
    else { g.fillRect(x - 4, y, 8, 120); g.fillRect(x - 14, y + 80, 28, 50); }
  };
  for (let i = 0; i < 12; i++) tool(60 + i * 80 + r() * 20, 120 + r() * 160, i);
});
/** pool tiles: pale blue squares */
const tileTex = () => ctex("poolTile", 256, 256, (g) => {
  g.fillStyle = "#9fd4ea"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#7fb8d4"; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
});
/** pool water: bright turquoise with caustic squiggles */
const poolTex = () => ctex("poolWater", 512, 512, (g, r) => {
  g.fillStyle = "#3fb6d8"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(220,250,255,0.55)"; g.lineWidth = 5;
  for (let i = 0; i < 60; i++) { const x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y - 15, x + 40, y + 15, x + 60, y); g.stroke(); }
});
const kitchenWallTex = () => ctex("kitWall", 1024, 512, (g) => {
  g.fillStyle = "#f2dc8a"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#e9c86a"; for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 24, 512);
  g.fillStyle = "#fbfaf4"; g.fillRect(0, 330, 1024, 182);
  g.strokeStyle = "#d8d4c8"; g.lineWidth = 3; for (let x = 0; x < 1024; x += 48) { g.beginPath(); g.moveTo(x, 330); g.lineTo(x, 512); g.stroke(); } for (let y = 330; y < 512; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
});
const checkTex = () => ctex("checker", 256, 256, (g) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#2f5f8a" : "#f4f1ea"; g.fillRect(i * 64, j * 64, 64, 64); }
});
const churchWallTex = () => ctex("churchWall", 1024, 512, (g, r) => {
  g.fillStyle = "#ece2cc"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(190,170,140,${0.05 + 0.06 * r()})`; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 20 + r() * 50, 10 + r() * 30, 0, 0, 7); g.fill(); }
  g.fillStyle = "#8a5a34"; g.fillRect(0, 440, 1024, 72);
});
/** a stained-glass window: lancet arch with bright panes and lead lines (no figures, no text) */
const glassTex = (k: number) => ctex("glass" + k, 256, 512, (g, r) => {
  g.fillStyle = "#2a2430"; g.fillRect(0, 0, 256, 512);
  const cols = ["#e2453c", "#3f8fd2", "#f2c443", "#5aa83c", "#c25a7a", "#2f9a9a"];
  for (let y = 0; y < 512; y += 48) for (let x = 0; x < 256; x += 48) { g.fillStyle = cols[Math.floor(r() * 6)]; g.fillRect(x + 4, y + 4, 40, 40); }
  g.fillStyle = cols[k % 6]; g.beginPath(); g.arc(128, 150, 70, 0, 7); g.fill();
  g.strokeStyle = "#2a2430"; g.lineWidth = 8; g.beginPath(); g.arc(128, 150, 70, 0, 7); g.stroke();
});
const earthTex = () => ctex("earthMap", 2048, 1024, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#2a6cbc"); gr.addColorStop(0.5, "#1f58a6"); gr.addColorStop(1, "#2a6cbc");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  const blob = (cx: number, cy: number, s: number, col: string, n = 14) => {
    g.fillStyle = col; g.beginPath();
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, rr = s * (0.65 + 0.5 * r()); g.lineTo(cx + Math.cos(a) * rr * 1.4, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  };
  const lands: [number, number, number][] = [[420, 330, 170], [560, 640, 120], [1080, 300, 230], [1180, 560, 150], [1500, 330, 200], [1700, 700, 110], [880, 520, 90], [300, 520, 70]];
  for (const [x, y, s] of lands) { for (let k = 0; k < 4; k++) blob(x + (r() - 0.5) * s, y + (r() - 0.5) * s * 0.6, s * (0.55 + 0.3 * r()), "#4f9a44"); blob(x, y, s * 0.4, "#c49a52", 10); }
  g.fillStyle = "#f4f6fa"; g.fillRect(0, 0, 2048, 70); g.fillRect(0, 960, 2048, 64);
  for (let i = 0; i < 45; i++) { g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.ellipse(r() * 2048, 120 + r() * 780, 18 + r() * 60, 6 + r() * 14, r() * 0.6 - 0.3, 0, 7); g.fill(); }
});
const moonTex = () => ctex("moonDust", 1024, 1024, (g, r) => {
  g.fillStyle = "#b9b6b0"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? "#c4c1bb" : "#a9a69f"; g.fillRect(r() * 1024, r() * 1024, 4, 4); }
  for (let i = 0; i < 40; i++) { const x = r() * 1024, y = r() * 1024, s = 10 + r() * 50; g.strokeStyle = "rgba(120,116,110,0.6)"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); g.fillStyle = "rgba(150,146,140,0.5)"; g.beginPath(); g.arc(x, y, s * 0.8, 0, 7); g.fill(); }
});
const dayMoonTex = () => ctex("dayMoon", 256, 256, (g) => {
  g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.fillStyle = "rgba(200,210,230,0.7)"; for (const [x, y, s] of [[90, 100, 26], [160, 150, 20], [120, 180, 14], [170, 80, 12]]) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
});
const stripeTex = (a: string, b: string, n = 8) => ctex("stripe" + a + b + n, 256, 256, (g) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * 256) / n, 0, 256 / n + 1, 256); } });

// ---------------- reusable pieces ----------------
const tree = (b: Batch, x: number, z: number, s: number, k: number) => {
  const cols = ["#4f8a3c", "#5a9a44", "#447a36"];
  b.add(cyl(0.22 * s, 0.16 * s, 2.2 * s, 8), mat("trunk", { color: "#6a4a32" }), M4(x, 0, z));
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.SphereGeometry((1.2 + 0.4 * hh(k, i)) * s, 14, 10);
    b.add(sp, mat("leaf" + cols[(k + i) % 3], { color: cols[(k + i) % 3] }), M4(x + (hh(k, i + 4) - 0.5) * 1.6 * s, (2.8 + 0.9 * hh(k, i + 8)) * s, z + (hh(k, i + 12) - 0.5) * 1.6 * s));
  }
};
const bush = (b: Batch, x: number, z: number, s: number) => {
  const sp = new THREE.SphereGeometry(0.7 * s, 12, 8); sp.scale(1.3, 0.8, 1);
  b.add(sp, mat("bush", { color: "#4a8a3c" }), M4(x, 0.35 * s, z));
};
const picket = (b: Batch, x0: number, z0: number, x1: number, z1: number, h = 0.8, col = "#f4f1ea") => {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.22), m = mat("picket" + col, { color: col }), yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
    b.add(boxGeo(V(-0.05, 0, -0.02), V(0.05, h, 0.02)), m, M4(x, 0, z, yaw));
    const tip = new THREE.ConeGeometry(0.07, 0.12, 4); tip.translate(0, h + 0.06, 0); b.add(tip, m, M4(x, 0, z, yaw + Math.PI / 4));
  }
  for (const y of [0.25, h - 0.15]) b.add(boxGeo(V(0, y - 0.04, -0.04), V(L, y + 0.04, -0.02)), m, M4(x0, 0, z0, yaw));
};
/** tall board fence (neighbour's) */
const boards = (b: Batch, x0: number, z0: number, x1: number, z1: number, h: number) => {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.16), yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, c = ["#b8875a", "#a9784e", "#c49464"][i % 3];
    b.add(boxGeo(V(-0.075, 0, -0.025), V(0.075, h - 0.05 * (i % 2), 0.025)), mat("board" + c, { color: c }), M4(x0 + (x1 - x0) * u, 0, z0 + (z1 - z0) * u, yaw));
  }
};
const balloon = (b: Batch, x: number, y: number, z: number, col: string) => {
  const s = new THREE.SphereGeometry(0.22, 14, 10); s.scale(1, 1.2, 1);
  b.add(s, phong(col, 80), M4(x, y, z));
  b.add(cyl(0.005, 0.005, y - 0.25, 3), mat("string", { color: "#f4f1ea" }), M4(x, 0, z));
};
/** a simple chair (seat at 0.45) facing local -z */
const chair = (b: Batch, m: THREE.Material, x: number, z: number, yaw: number, y = 0) => {
  b.add(boxGeo(V(-0.22, 0.42, -0.22), V(0.22, 0.47, 0.22)), m, M4(x, y, z, yaw));
  b.add(boxGeo(V(-0.22, 0.47, 0.18), V(0.22, 1.0, 0.22)), m, M4(x, y, z, yaw));
  for (const [ax, az] of [[-0.19, -0.19], [0.19, -0.19], [0.19, 0.19], [-0.19, 0.19]]) b.add(boxGeo(V(ax - 0.025, 0, az - 0.025), V(ax + 0.025, 0.42, az + 0.025)), m, M4(x, y, z, yaw));
};

// ---------------- the rocket: soda bottles bundled with tape, cardboard fins, a striped deck chair on top ----------------
const bottleGeo = (() => {
  // inverted 2 l bottle (cap at the bottom), 0.40 m tall, radius 0.085
  const pts = [[0.0, 0.0], [0.03, 0.0], [0.03, 0.035], [0.022, 0.05], [0.03, 0.08], [0.07, 0.14], [0.085, 0.18], [0.085, 0.36], [0.075, 0.395], [0.0, 0.4]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 14);
})();
const buildRocket = () => {
  const g = new THREE.Group(), b = new Batch();
  const soda = phong("#f28a1e", 110, "#fff2d8"), cap = mat("bottleCap", { color: "#f4f1ea" }), label = mat("bottleLabel", { color: "#3f8fd2" });
  const hex: [number, number][] = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { const s = -q - r; if (Math.abs(s) > 3) continue; hex.push([0.175 * (q + r / 2), 0.175 * r * 0.866]); }
  for (const [tier, y0] of [[0, 0.12], [1, 0.52]] as const) for (const [x, z] of hex) {
    b.add(bottleGeo, soda, M4(x, y0, z));
    b.add(cyl(0.031, 0.031, 0.035, 10), cap, M4(x, y0, z));
    b.add(cyl(0.087, 0.087, 0.07, 14, true), label, M4(x, y0 + 0.24, z, tier));
  }
  const tape = phong("#c9ccd2", 90);
  for (const y of [0.26, 0.42, 0.66, 0.82]) b.add(cyl(0.64, 0.64, 0.05, 40, true), tape, M4(0, y, 0));
  const card = mat("cardboard", { color: "#c9a06a" });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, fin = new THREE.BufferGeometry();
    const sh = new THREE.Shape([new THREE.Vector2(0.55, 0.75), new THREE.Vector2(0.55, 0.0), new THREE.Vector2(1.0, -0.05), new THREE.Vector2(0.95, 0.2)]);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); eg.translate(0, 0.05, -0.015);
    fin.copy(eg); b.add(fin, card, M4(0, 0, 0, a));
  }
  // plywood deck and the deck chair (striped canvas, wooden frame) facing -z
  b.add(cyl(0.68, 0.68, 0.06, 40), mat("plywood", { color: "#d8b880" }), M4(0, 0.92, 0));
  const wood = mat("chairWood2", { color: "#a8743e" }), canvas = mat("deckCanvas", { map: stripeTex("#3f6fb5", "#f4f1ea", 8), side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    b.add(boxGeo(V(-0.025, 0, -0.025), V(0.025, 0.62, 0.025)), wood, M4(s * 0.3, 0.98, -0.25, 0, 1, 1, 1, -0.45));
    b.add(boxGeo(V(-0.025, 0, -0.025), V(0.025, 0.85, 0.025)), wood, M4(s * 0.3, 0.98, 0.3, 0, 1, 1, 1, -0.5));
  }
  { const q = new THREE.PlaneGeometry(0.58, 0.95, 1, 6); const p = q.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 0.475) / 0.95; p.setXYZ(i, p.getX(i), 1.1 + v * 0.62 - 0.12 * Math.sin(v * Math.PI), -0.28 + v * 0.62); }
    q.computeVertexNormals(); b.add(q, canvas); }
  b.build(g);
  return g;
};

// ---------------- the world ----------------
export type Sets = {
  rocket: THREE.Group; home: THREE.Group; hole: THREE.Object3D; ceilHole: THREE.Object3D; dayMoon: THREE.Sprite; shaft: THREE.Mesh; rubble: THREE.Object3D;
};
export const buildSets = (R: THREE.Object3D): Sets => {
  const b = new Batch();
  // ---- ground: lawns with a hole for the pool, the street, sidewalks, driveway ----
  { const px0 = POOL[0] - 3, px1 = POOL[0] + 3, pz0 = POOL[2] - 2, pz1 = POOL[2] + 2;
    const sh = new THREE.Shape([new THREE.Vector2(-500, -500), new THREE.Vector2(500, -500), new THREE.Vector2(500, 500), new THREE.Vector2(-500, 500)]);
    sh.holes.push(new THREE.Path([new THREE.Vector2(px0, -pz0), new THREE.Vector2(px0, -pz1), new THREE.Vector2(px1, -pz1), new THREE.Vector2(px1, -pz0)]));
    const gg = new THREE.ShapeGeometry(sh); gg.rotateX(-Math.PI / 2);
    const p = gg.attributes.position as THREE.BufferAttribute, uv = gg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6);
    b.add(gg, mat("grass", { map: rep(grassHD(), 1, 1) })); }
  const flat = (x0: number, z0: number, x1: number, z1: number, m: THREE.Material, y = 0.03, s = 8) => {
    const q = new THREE.PlaneGeometry(x1 - x0, z1 - z0); q.rotateX(-Math.PI / 2);
    const uv = q.attributes.uv as THREE.BufferAttribute, p = q.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / s, (p.getZ(i) + (z0 + z1) / 2) / s);
    b.add(q, m, M4((x0 + x1) / 2, y, (z0 + z1) / 2));
  };
  const asphalt = mat("asphalt", { map: rep(asphaltTex(), 1, 1) }), conc = mat("concrete", { map: rep(concreteTex(), 1, 1) });
  flat(-120, -10.5, 120, -5.5, asphalt, 0.03, 6);
  flat(-120, -5.5, 120, -4.2, conc, 0.06, 2); flat(-120, -11.8, 120, -10.5, conc, 0.06, 2);
  flat(-10.5, -4.2, -5.5, 9, conc, 0.05, 3); // driveway
  flat(-0.8, -4.2, 0.8, 7.3, conc, 0.05, 2); // front path
  flat(-56, -25, -36, -10.5, conc, 0.05, 3); // church forecourt
  // ---- Grandpa's house (posable: it takes off at the end) ----
  const home = new THREE.Group(); home.position.set(...HOUSE); R.add(home);
  { const hb = new Batch();
    house(hb, 0, 0, Math.PI, 10, 9, 5.6, 3, 0);
    // porch: deck, steps, posts, roof
    const deck = mat("porchDeck", { map: rep(beamHD(), 2, 1) }), post = mat("porchPost", { color: "#f4f1ea" });
    bx(hb, deck, -3.6, 0, -6.4, 4.4, 0.35, -4.5);
    bx(hb, deck, -0.9, 0, -6.8, 0.9, 0.18, -6.4);
    for (const x of [-3.5, -0.95, 0.95, 4.3]) bx(hb, post, x - 0.08, 0.35, -6.4, x + 0.08, 2.75, -6.24);
    bx(hb, post, -3.6, 0.35, -6.4, -1.0, 0.95, -6.34); bx(hb, post, 1.0, 0.35, -6.4, 4.4, 0.95, -6.34); // rails
    bx(hb, mat("porchRoof", { color: "#8e5a4a" }), -3.9, 2.75, -6.7, 4.7, 2.9, -4.5);
    // rocking chair for Grandma at GMA_PORCH (local), facing -z
    const rk = mat("rocker", { color: "#7a4a2c" }), gx = 1.9, gz = -5.6;
    bx(hb, rk, gx - 0.3, 0.55, gz - 0.25, gx + 0.3, 0.6, gz + 0.25);
    bx(hb, rk, gx - 0.3, 0.6, gz + 0.22, gx + 0.3, 1.5, gz + 0.28);
    for (const s of [-1, 1]) { const a = new THREE.TorusGeometry(0.5, 0.025, 6, 16, 1.4); a.rotateY(Math.PI / 2); a.rotateX(-0.7); hb.add(a, rk, M4(gx + s * 0.28, 0.75, gz)); bx(hb, rk, gx + s * 0.28 - 0.02, 0.35, gz - 0.2, gx + s * 0.28 + 0.02, 0.6, gz + 0.22); }
    // flower boxes and a doormat
    for (const x of [-3, 3]) { bx(hb, mat("flowerBox", { color: "#8a5a34" }), x - 0.7, 1.0, -4.75, x + 0.7, 1.25, -4.5); for (let i = 0; i < 6; i++) hb.add(new THREE.SphereGeometry(0.1, 8, 6), mat("flower" + (i % 3), { color: ["#e2453c", "#f2b632", "#c25a7a"][i % 3] }), M4(x - 0.55 + i * 0.22, 1.32, -4.62)); }
    bx(hb, mat("doormat", { color: "#6a4a32" }), -0.5, 0.35, -5.1, 0.5, 0.37, -4.6);
    hb.build(home); }
  // ---- the garage: open door, pegboard, workbench, crates of soda ----
  { const [gx, , gz] = GARAGE, x0 = gx - 2.5, x1 = gx + 2.5, z0 = gz - 2.5, z1 = gz + 3.5;
    const wallM = mat("garageWall", { color: "#e8d8b8", side: THREE.DoubleSide });
    const gb = new Batch();
    bx(gb, wallM, x0 - 0.15, 0, z0, x0, 3, z1); bx(gb, wallM, x1, 0, z0, x1 + 0.15, 3, z1); bx(gb, wallM, x0, 0, z1, x1, 3, z1 + 0.15);
    bx(gb, wallM, x0, 2.6, z0 - 0.15, x1, 3, z0);
    { const q = new THREE.PlaneGeometry(4.9, 2.4); gb.add(q, mat("pegboard", { map: pegTex() }), M4(gx, 1.6, z1 - 0.01, Math.PI)); }
    flat(x0, z0, x1, z1, conc, 0.06, 3);
    gb.build(R);
    const nb = new Batch(); // roof casts no shadow so the garage stays readable inside (cartoon cheat)
    { const r = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); r.rotateY(Math.PI / 4); r.scale(5.8, 1.6, 6.8); r.translate(gx, 3.8, (z0 + z1) / 2); nb.add(r, lam("roofGarage", () => ({ map: roofHD("#8e5a4a") }))); }
    bx(nb, mat("garageDoor", { color: "#f4f1ea" }), x0 + 0.1, 2.55, z0 + 0.1, x1 - 0.1, 2.62, z0 + 2.2); // the raised door panel
    nb.build(R, false);
    const ib = new Batch(), wood = mat("bench", { color: "#9a6a42" });
    bx(ib, wood, x0 + 0.05, 0.9, z0 + 1.5, x0 + 0.75, 0.97, z1 - 0.3);
    for (const z of [z0 + 1.6, z1 - 0.4]) bx(ib, wood, x0 + 0.1, 0, z - 0.04, x0 + 0.18, 0.9, z + 0.04);
    bx(ib, mat("vice", { color: "#3f6fb5" }), x0 + 0.3, 0.97, z0 + 2.4, x0 + 0.6, 1.15, z0 + 2.7);
    // shelves with crates of orange soda bottles on the right wall
    for (const y of [0.5, 1.2, 1.9]) bx(ib, wood, x1 - 0.6, y, z0 + 1.6, x1 - 0.05, y + 0.05, z1 - 0.3);
    const crate = mat("crate", { color: "#c8402e" }), soda = phong("#f28a1e", 110, "#fff2d8");
    for (const y of [0.55, 1.25, 1.95, 0]) for (let k = 0; k < 4; k++) {
      const cz = z0 + 1.9 + k * 0.75, cx = x1 - 0.33 - (y === 0 ? 0.6 : 0);
      bx(ib, crate, cx - 0.22, y, cz - 0.3, cx + 0.22, y + 0.22, cz + 0.3);
      for (let i = 0; i < 6; i++) { const bt = bottleGeo.clone(); bt.rotateX(Math.PI); bt.translate(0, 0.4, 0); bt.scale(0.7, 0.7, 0.7); ib.add(bt, soda, M4(cx - 0.1 + (i % 2) * 0.2, y + 0.05, cz - 0.2 + Math.floor(i / 2) * 0.2)); }
    }
    // a hanging lamp
    ib.add(cyl(0.005, 0.005, 0.6, 3), mat("cord", { color: "#2a2430" }), M4(gx, 2.4, gz + 0.5));
    { const c = new THREE.ConeGeometry(0.25, 0.2, 16, 1, true); c.translate(0, 2.35, 0); ib.add(c, mat("lampShadeG", { color: "#2f6a43", side: THREE.DoubleSide }), M4(gx, 0, gz + 0.5)); }
    ib.build(R); }
  // ---- front yard: picket fence, mailbox, gnome, trees, a bin by the drive ----
  picket(b, -16, -4.0, -10.6, -4.0); picket(b, -5.3, -4.0, -0.9, -4.0); picket(b, 0.9, -4.0, FENCE_X, -4.0);
  b.add(cyl(0.05, 0.05, 1.0, 8), mat("mailPost", { color: "#8a5a34" }), M4(-1.4, 0, -4.4));
  bx(b, mat("mailbox", { color: "#3f6fb5" }), -1.62, 1.0, -4.6, -1.18, 1.3, -4.15);
  { const gn = new Batch(); // garden gnome by the path
    gn.add(cyl(0.14, 0.12, 0.3, 12), mat("gnomeCoat", { color: "#3f6fb5" }), M4(-1.7, 0, 1.2));
    gn.add(new THREE.SphereGeometry(0.1, 10, 8), mat("skinG", { color: "#f7d2b4" }), M4(-1.7, 0.38, 1.2));
    gn.add(new THREE.ConeGeometry(0.12, 0.3, 12).translate(0, 0.58, 0), mat("gnomeHat", { color: "#e2453c" }), M4(-1.7, 0, 1.2));
    gn.add(new THREE.ConeGeometry(0.09, 0.16, 10).rotateX(Math.PI).translate(0, 0.3, 0.06), mat("gnomeBeard", { color: "#f4f1ea" }), M4(-1.7, 0, 1.2, Math.PI));
    gn.build(R); }
  for (const [x, z] of [[-14, 3], [-13, 9]]) tree(b, x, z, 1.1, Math.round(x * z));
  for (const [x, z] of [[-4.6, 8.2], [5.6, 8.4], [-11.6, 6], [7.6, 7.6]]) bush(b, x, z, 1);
  // ---- the neighbour: board fence, house, pool party ----
  boards(b, FENCE_X, -4, FENCE_X, 22, 1.8);
  picket(b, FENCE_X + 0.2, -4.0, 26, -4.0);
  house(b, 18, 16, Math.PI, 11, 9, 6, 1, 0);
  { const [px, , pz] = POOL, pb = new Batch(), tiles = mat("poolTile", { map: rep(tileTex(), 3, 1) });
    const W2 = 3, D2 = 2, dep = 1.5;
    for (const [x0, z0, x1, z1] of [[-W2, -D2, W2, -D2], [W2, -D2, W2, D2], [W2, D2, -W2, D2], [-W2, D2, -W2, -D2]]) {
      const L = Math.hypot(x1 - x0, z1 - z0), q = new THREE.PlaneGeometry(L, dep); q.translate(0, -dep / 2, 0);
      pb.add(q, tiles, M4(px + (x0 + x1) / 2, 0, pz + (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0) + Math.PI));
    }
    { const q = new THREE.PlaneGeometry(2 * W2, 2 * D2); q.rotateX(-Math.PI / 2); pb.add(q, tiles, M4(px, -dep, pz)); }
    const cope = mat("coping", { color: "#f4f1ea" });
    bx(pb, cope, px - W2 - 0.35, 0, pz - D2 - 0.35, px + W2 + 0.35, 0.08, pz - D2);
    bx(pb, cope, px - W2 - 0.35, 0, pz + D2, px + W2 + 0.35, 0.08, pz + D2 + 0.35);
    bx(pb, cope, px - W2 - 0.35, 0, pz - D2, px - W2, 0.08, pz + D2);
    bx(pb, cope, px + W2, 0, pz - D2, px + W2 + 0.35, 0.08, pz + D2);
    flat(px - W2 - 1.5, pz + D2 + 0.35, px + W2 + 2.5, pz + D2 + 3.2, mat("patio", { map: rep(concreteTex(), 1, 1) }), 0.04, 2);
    // ladder
    for (const s of [-1, 1]) pb.add(new THREE.TorusGeometry(0.35, 0.03, 6, 12, Math.PI), phong("#c9ccd2", 100), M4(px + W2 - 0.6 + s * 0.22, 0.05, pz - D2 + 0.05, 0, 1, 1, 1, 0, Math.PI / 2));
    pb.build(R);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2 * W2, 2 * D2).rotateX(-Math.PI / 2), mat("poolWater", { map: rep(poolTex(), 2, 1.4) }));
    water.position.set(px, -0.15, pz); water.receiveShadow = true; R.add(water);
    // party: table with cake and cups, balloons, a striped umbrella, bunting
    const tb = new Batch(), cloth = mat("tableCloth", { color: "#f4f1ea" });
    const T: V3 = [px + 1.5, 0, pz + 4.6];
    bx(tb, cloth, T[0] - 1.0, 0.72, T[2] - 0.45, T[0] + 1.0, 0.78, T[2] + 0.45);
    bx(tb, cloth, T[0] - 1.0, 0.35, T[2] - 0.46, T[0] + 1.0, 0.78, T[2] - 0.44);
    tb.add(cyl(0.28, 0.28, 0.22, 24), mat("cakeBase", { color: "#f7c6d9" }), M4(T[0], 0.78, T[2]));
    tb.add(cyl(0.2, 0.2, 0.16, 24), mat("cakeTop", { color: "#fbfaf4" }), M4(T[0], 1.0, T[2]));
    for (let i = 0; i < 5; i++) tb.add(cyl(0.012, 0.012, 0.1, 6), mat("candle", { color: "#3f8fd2" }), M4(T[0] - 0.12 + i * 0.06, 1.16, T[2]));
    for (let i = 0; i < 6; i++) tb.add(cyl(0.04, 0.05, 0.12, 10), mat("cup" + (i % 3), { color: ["#e2453c", "#3f8fd2", "#5aa83c"][i % 3] }), M4(T[0] - 0.8 + i * 0.3, 0.78, T[2] + 0.25));
    const bc = ["#e2453c", "#f2b632", "#3f8fd2", "#5aa83c", "#c25a7a"];
    for (let i = 0; i < 10; i++) balloon(tb, px - 4.0 + i * 0.9 + 0.3 * hh(i, 2), 2.3 + 0.5 * hh(i, 3), pz + 3.6 + 0.6 * hh(i, 4), bc[i % 5]);
    tb.add(cyl(0.03, 0.03, 2.4, 8), mat("umbPole", { color: "#f4f1ea" }), M4(px - 3.8, 0, pz + 1.2));
    { const c = new THREE.ConeGeometry(1.4, 0.5, 16, 1, true); c.translate(0, 2.45, 0); tb.add(c, mat("umbrella", { map: stripeTex("#e2453c", "#f4f1ea", 16), side: THREE.DoubleSide }), M4(px - 3.8, 0, pz + 1.2)); }
    for (const [x, z] of [[px - 3.7, pz - 0.6], [px - 3.5, pz + 2.6]]) chair(tb, mat("loungeWhite", { color: "#f4f1ea" }), x, z, -Math.PI / 2);
    tb.build(R); }
  // ---- more houses along the street, and the opposite row ----
  let si = 0;
  for (const x of [-30, -20]) house(b, x, 8, Math.PI, 8, 8, 5.5 + 1.5 * hh(si, 2), si++, 0);
  for (const x of [30, 42]) house(b, x, 12, Math.PI, 9, 8, 5.5 + 1.5 * hh(si, 2), si++, 0);
  for (const x of [-22, -10, 2, 14, 26, 38]) house(b, x, -20, 0, 9, 8, 5.5 + 1.5 * hh(si, 2), si++, 0);
  for (let i = 0; i < 30; i++) { const x = -70 + i * 5 + 2 * hh(i, 1); if (x > -26 && x < 44) continue; tree(b, x, -14.5 + 1.5 * hh(i, 2), 1.0 + 0.4 * hh(i, 3), i); }
  for (let i = 0; i < 70; i++) { const a = hh(i, 5) * 6.28, d = 60 + 160 * hh(i, 6), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x + 46) < 14 && Math.abs(z + 34) < 14) continue; tree(b, x, z, 1.2 + 0.8 * hh(i, 7), i + 50); }
  // ---- the church up the road (front faces +z) ----
  { const [cx, , cz] = CHURCH, cs = mat("churchStone", { map: rep(stoneHD(), 1, 1) });
    bx(b, cs, cx - 5, 0, cz - 9, cx + 5, 7, cz + 9, 3);
    { const r = new THREE.BufferGeometry(), y0 = 7, yr = 10.5, o = 0.4;
      const P = [[cx - 5 - o, y0 - 0.3, cz - 9.4], [cx, yr, cz - 9.4], [cx, yr, cz + 9.4], [cx - 5 - o, y0 - 0.3, cz + 9.4], [cx + 5 + o, y0 - 0.3, cz - 9.4], [cx + 5 + o, y0 - 0.3, cz + 9.4]];
      const v = (i: number) => P[i];
      const tris = [0, 2, 1, 0, 3, 2, 4, 1, 2, 4, 2, 5].map(v).flat();
      r.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3));
      r.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 4, 1, 0, 1, 0, 0, 4, 0, 4, 1, 0, 0, 0, 1, 4, 1, 0, 0, 4, 1, 4, 0].map((x) => x), 2));
      r.computeVertexNormals();
      b.add(r, lam("roofChurch", () => ({ map: roofHD("#5a5f6a", true), side: THREE.DoubleSide })));
      for (const zz of [cz - 9, cz + 9]) { const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute([cx - 5, 7, zz, cx + 5, 7, zz, cx, 10.5, zz], 3)); t.computeVertexNormals(); b.add(t, mat("churchGable", { color: "#ddd0bf", side: THREE.DoubleSide })); } }
    bx(b, cs, cx - 1.8, 0, cz + 9, cx + 1.8, 15, cz + 12.6, 3);
    { const sp = new THREE.ConeGeometry(2.6, 7, 4); sp.rotateY(Math.PI / 4); sp.translate(cx, 18.5, cz + 10.8); b.add(sp, mat("spire", { color: "#4a5a6a" })); }
    bx(b, mat("churchDoor", { color: "#6a3e24" }), cx - 0.8, 0, cz + 12.6, cx + 0.8, 2.6, cz + 12.7);
    for (let i = 0; i < 4; i++) { const q = new THREE.PlaneGeometry(1.1, 2.6); b.add(q, basic("#ffffff", glassTex(i)), M4(cx + 5.02, 3.8, cz - 6 + i * 4, Math.PI / 2)); }
    { const q = new THREE.CircleGeometry(0.8, 24); b.add(q, basic("#ffffff", glassTex(7)), M4(cx, 11.5, cz + 12.62)); } }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.3, 9), basic("#141018"));
  { const [x, y, z] = ROOF_HOLE; hole.position.set(x + 0.05, y + 0.08, z); hole.lookAt(x + 3.5, y + 5.3, z); hole.layers.set(NOINK); hole.visible = false; R.add(hole); }
  b.build(R);

  // ---- church interior: nave, pews, aisle, altar, stained glass (walls cast no shadow) ----
  const [IX] = CHI;
  const cb = new Batch(), wallM = mat("churchIn", { map: rep(churchWallTex(), 1, 1), side: THREE.DoubleSide });
  { const f = new THREE.PlaneGeometry(12, 20); f.rotateX(-Math.PI / 2); cb.add(f, mat("churchFloor", { map: rep(stoneHD("floorHD", ["#cbbfa6", "#bdb197", "#d4c8ae", "#b3a88f"]), 2, 3) }), M4(IX, 0, 0)); }
  { const f = new THREE.PlaneGeometry(1.6, 16); f.rotateX(-Math.PI / 2); cb.add(f, mat("aisle", { color: "#b8323a" }), M4(IX, 0.01, -1.5)); }
  const wl = (x0: number, z0: number, x1: number, z1: number, h = 7) => { const L = Math.hypot(x1 - x0, z1 - z0), q = new THREE.PlaneGeometry(L, h); q.translate(0, h / 2, 0);
    const uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 8, uv.getY(i) * h / 4);
    cb.add(q, wallM, M4((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z0 - z1, x1 - x0))); };
  wl(IX - 6, -10, IX - 6, 10); wl(IX + 6, 10, IX + 6, -10); wl(IX - 6, 10, IX + 6, 10); wl(IX + 6, -10, IX - 6, -10);
  { const c = new THREE.PlaneGeometry(12, 20); c.rotateX(Math.PI / 2); cb.add(c, mat("churchCeil", { map: rep(beamHD(), 2, 3), side: THREE.DoubleSide }), M4(IX, 7, 0)); }
  cb.build(R, false);
  const ib = new Batch(), pew = mat("pew", { color: "#7a4a2c" });
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    const z = -7 + k * 1.7, xa = IX + s * 1.0, xb = IX + s * 4.8;
    bx(ib, pew, Math.min(xa, xb), 0.42, z - 0.25, Math.max(xa, xb), 0.48, z + 0.25);
    bx(ib, pew, Math.min(xa, xb), 0.48, z + 0.22, Math.max(xa, xb), 1.0, z + 0.3);
    for (const x of [xa, xb]) bx(ib, pew, x - 0.04, 0, z - 0.25, x + 0.04, 1.0, z + 0.3);
  }
  bx(ib, mat("altarStep", { color: "#d8ccb4" }), IX - 4, 0, 7.6, IX + 4, 0.3, 10);
  bx(ib, mat("altar", { color: "#f4f1ea" }), IX - 1.2, 0.3, 8.8, IX + 1.2, 1.3, 9.5);
  bx(ib, mat("altarCloth", { color: "#c9a24a" }), IX - 1.25, 1.1, 8.78, IX + 1.25, 1.32, 9.52);
  for (const s of [-1, 1]) {
    ib.add(cyl(0.05, 0.05, 1.2, 8), mat("candleStand", { color: "#d9b04a" }), M4(IX + s * 2.0, 0.3, 8.6));
    ib.add(cyl(0.04, 0.04, 0.3, 8), mat("candleW", { color: "#fbfaf4" }), M4(IX + s * 2.0, 1.5, 8.6));
    for (let i = 0; i < 7; i++) ib.add(new THREE.SphereGeometry(0.16, 8, 6), mat("flowerW" + (i % 2), { color: i % 2 ? "#fbfaf4" : "#f7c6d9" }), M4(IX + s * 3.0 + (hh(i, 1) - 0.5) * 0.5, 0.9 + 0.3 * hh(i, 2), 8.4 + (hh(i, 3) - 0.5) * 0.4));
    ib.add(cyl(0.2, 0.15, 0.6, 12), mat("vase", { color: "#c9ccd2" }), M4(IX + s * 3.0, 0.3, 8.4));
  }
  { const arch = new THREE.TorusGeometry(2.6, 0.25, 8, 24, Math.PI); ib.add(arch, mat("archStone", { color: "#d8ccb4" }), M4(IX, 4.2, 9.8)); }
  for (const s of [-1, 1]) for (const z of [-6, -1.5, 3]) { const q = new THREE.PlaneGeometry(1.2, 2.8); ib.add(q, basic("#ffffff", glassTex(Math.round(z + s * 3) & 7)), M4(IX + s * 5.98, 3.8, z, -s * Math.PI / 2)); }
  { const q = new THREE.CircleGeometry(1.2, 24); ib.add(q, basic("#ffffff", glassTex(5)), M4(IX, 5.4, 9.97, Math.PI)); }
  ib.build(R);
  const ceilHole = new THREE.Mesh(new THREE.CircleGeometry(1.4, 9).rotateX(Math.PI / 2), basic("#8fc0ff"));
  ceilHole.position.set(IX - 1.6, 6.98, 5.0); ceilHole.layers.set(NOINK); ceilHole.visible = false; R.add(ceilHole);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.2, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.95, 0.8), transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  shaft.position.set(IX - 1.6, 3.5, 5.0); shaft.layers.set(NOINK); shaft.visible = false; R.add(shaft);
  const rubble = new THREE.Group();
  { const rb = new Batch(); for (let i = 0; i < 26; i++) { const s = 0.12 + 0.2 * hh(i, 1); rb.add(new THREE.BoxGeometry(s, s * 0.5, s * 0.8), mat(i % 3 ? "tileR" : "plankR", { color: i % 3 ? "#b8644f" : "#8a5a34" }), M4(IX - 1.6 + (hh(i, 2) - 0.5) * 3.2, s * 0.25, 5.0 + (hh(i, 3) - 0.5) * 2.8, hh(i, 4) * 6)); } rb.build(rubble); }
  rubble.visible = false; R.add(rubble);

  // ---- kitchen (room x -3..3, z -1..3.2, back wall at z 3.2) ----
  { const [kx, , kz] = KIT, kb = new Batch(), kw = mat("kitWall", { map: rep(kitchenWallTex(), 1, 1), side: THREE.DoubleSide });
    { const f = new THREE.PlaneGeometry(8, 8); f.rotateX(-Math.PI / 2); kb.add(f, mat("checker", { map: rep(checkTex(), 4, 4) }), M4(kx, 0, kz)); }
    const kwall = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0), q = new THREE.PlaneGeometry(L, 2.8); q.translate(0, 1.4, 0);
      const uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 6, uv.getY(i));
      kb.add(q, kw, M4((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z0 - z1, x1 - x0))); };
    kwall(kx - 3.2, kz + 3.2, kx + 3.2, kz + 3.2); kwall(kx - 3.2, kz - 3, kx - 3.2, kz + 3.2); kwall(kx + 3.2, kz + 3.2, kx + 3.2, kz - 3);
    { const c = new THREE.PlaneGeometry(8, 8); c.rotateX(Math.PI / 2); kb.add(c, mat("kitCeil", { color: "#fbfaf4" }), M4(kx, 2.8, kz)); }
    kb.build(R, false);
    const k = new Batch(), cab = mat("cabinet", { color: "#6fae9a" }), top = mat("counter", { color: "#e9e2d2" });
    // counters along the back wall, the stove at x +1.8
    bx(k, cab, kx - 0.3, 0, kz + 2.6, kx + 1.2, 0.88, kz + 3.2); bx(k, top, kx - 0.32, 0.88, kz + 2.55, kx + 1.22, 0.93, kz + 3.2);
    bx(k, cab, kx + 2.4, 0, kz + 2.6, kx + 3.2, 0.88, kz + 3.2); bx(k, top, kx + 2.38, 0.88, kz + 2.55, kx + 3.2, 0.93, kz + 3.2);
    bx(k, phong("#f4f1ea", 80), kx + 1.22, 0, kz + 2.6, kx + 2.38, 0.9, kz + 3.2); // stove
    bx(k, mat("stoveTop", { color: "#2a2a30" }), kx + 1.24, 0.9, kz + 2.62, kx + 2.36, 0.92, kz + 3.18);
    for (const [dx, dz] of [[-0.28, -0.14], [0.28, -0.14], [-0.28, 0.16], [0.28, 0.16]]) k.add(new THREE.TorusGeometry(0.1, 0.018, 6, 16).rotateX(Math.PI / 2), mat("burner", { color: "#55555c" }), M4(kx + 1.8 + dx, 0.93, kz + 2.9 + dz));
    for (let i = 0; i < 4; i++) k.add(cyl(0.035, 0.035, 0.04, 10).rotateX(Math.PI / 2), mat("knob", { color: "#2a2a30" }), M4(kx + 1.38 + i * 0.28, 0.78, kz + 2.58));
    k.add(cyl(0.16, 0.16, 0.2, 20), phong("#c8402e", 90), M4(kx + 2.08, 0.93, kz + 3.06)); // pot on the back burner
    bx(k, phong("#e9e2d2", 70), kx - 3.1, 0, kz + 2.4, kx - 2.2, 1.9, kz + 3.2); // fridge
    bx(k, cab, kx - 0.3, 1.6, kz + 2.85, kx + 1.2, 2.4, kz + 3.2); bx(k, cab, kx + 2.4, 1.6, kz + 2.85, kx + 3.2, 2.4, kz + 3.2);
    // window over the sink, curtains
    { const q = new THREE.PlaneGeometry(1.1, 0.8); k.add(q, basic("#bfe0ff"), M4(kx + 0.45, 1.55, kz + 3.18, Math.PI)); }
    for (const s of [-1, 1]) bx(k, mat("curtainK", { color: "#e2453c" }), kx + 0.45 + s * 0.55 - 0.15, 1.1, kz + 3.1, kx + 0.45 + s * 0.55 + 0.15, 2.0, kz + 3.15);
    // the wall phone (beige, curly cord) at x -1.0
    bx(k, mat("phoneBase", { color: "#e9dcc0" }), kx - 1.15, 1.25, kz + 3.12, kx - 0.85, 1.65, kz + 3.2);
    // table with a teapot
    k.add(cyl(0.6, 0.6, 0.05, 28), mat("kitTable", { color: "#c9a06a" }), M4(kx + 0.3, 0.74, kz + 0.9)); k.add(cyl(0.06, 0.06, 0.74, 8), mat("kitTable", { color: "#c9a06a" }), M4(kx + 0.3, 0, kz + 0.9));
    k.add(new THREE.SphereGeometry(0.13, 14, 10), phong("#3f8fd2", 90), M4(kx + 0.3, 0.9, kz + 0.9));
    k.build(R); }

  // ---- the Moon: dusty ground with craters, the Earth in the black sky ----
  { const [mx, , mz] = MOON;
    const g = new THREE.PlaneGeometry(600, 600, 160, 160); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    const craters: [number, number, number][] = [[6, 10, 3], [-8, 14, 4.5], [14, 30, 7], [-20, 40, 9], [30, 60, 12], [-6, -12, 3], [4, 4, 1.2], [-3, 8, 1.6]];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let y = 0.25 * Math.sin(x * 0.3) * Math.sin(z * 0.27) + 1.2 * Math.max(0, Math.hypot(x, z) - 30) / 70;
      for (const [cx2, cz2, r] of craters) { const d = Math.hypot(x - cx2, z - cz2) / r; if (d < 1.3) y += d < 1 ? -0.35 * r * 0.25 * (1 - d * d) : 0.12 * r * 0.25 * Math.sin((d - 1) / 0.3 * Math.PI); }
      if (Math.hypot(x, z) < 2.5) y *= 0.2;
      p.setY(i, y); uv.setXY(i, x / 8, z / 8);
    }
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, mat("moonGround", { map: rep(moonTex(), 1, 1) }));
    ground.position.set(mx, 0, mz); ground.receiveShadow = true; ground.castShadow = false; R.add(ground);
    const earth = new THREE.Mesh(new THREE.SphereGeometry(12, 64, 32), new THREE.MeshBasicMaterial({ map: earthTex() }));
    earth.position.set(mx - 35, 38, mz + 100); earth.rotation.set(0.3, 2.2, 0.2); earth.layers.set(NOINK); R.add(earth);
    const air = new THREE.Mesh(new THREE.SphereGeometry(12.8, 48, 24), new THREE.MeshBasicMaterial({ color: "#6fb0ff", transparent: true, opacity: 0.35, side: THREE.BackSide, depthWrite: false }));
    air.position.copy(earth.position); air.layers.set(NOINK); R.add(air); }

  // ---- posables ----
  const rocket = buildRocket(); R.add(rocket);
  const dayMoon = new THREE.Sprite(new THREE.SpriteMaterial({ map: dayMoonTex(), color: new THREE.Color(1.0, 1.0, 1.05), transparent: true, depthWrite: false, fog: false }));
  dayMoon.layers.set(NOINK); dayMoon.renderOrder = -0.6; dayMoon.frustumCulled = false; R.add(dayMoon);
  return { rocket, home, hole, ceilHole, dayMoon, shaft, rubble };
};
