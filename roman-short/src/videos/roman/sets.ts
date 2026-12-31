// Static and posable scenery for "The Road Across the Sea", all procedural (no external models):
// the Bay of Baiae (terrain, villas, pines, cypresses, the far volcano), the bridge of cargo ships with its earth and
// paving, rest stops, the astrologer's terrace and tomb, a free ship, the forum + granary in Rome and an open-air bath.
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex, rep, rng, stoneHD, grassHD, roofHD, beamHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import {
  DECK, DIRT, PAVE, ROAD_HALF, SHIP_DX, SHIP_X0, SHIP_N, ROW_Z, TERRACE, LONE, ROME, GRAN, BATH, STOP_X, TOMB, BATH_R, BATH_RIM, V3,
} from "./story";

const mat = (key: string, p: THREE.MeshLambertMaterialParameters) => lam(key, () => p);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(sx, sy, sz));

// ---------------- painted textures ----------------
const earthTex = () => ctex("earthHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#9a7350"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1400; i++) { g.fillStyle = ["#8a6545", "#a8805a", "#7e5c3e", "#b38c64"][i % 4]; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 4 + r() * 16, 3 + r() * 10, r() * 3, 0, 7); g.fill(); }
});
/** Roman road paving: irregular polygonal basalt blocks with dark joints (the Appian Way look) */
const paveTex = () => ctex("paveHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#2b2a30"; g.fillRect(0, 0, 1024, 1024);
  const cols = ["#6f6e78", "#7c7a84", "#666570", "#858390", "#73717b"];
  const n = 9, c = 1024 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = (i + 0.5) * c + (r() - 0.5) * 20, cy = (j + 0.5) * c + (r() - 0.5) * 20, k = 5 + Math.floor(r() * 3);
    g.fillStyle = cols[Math.floor(r() * 5)]; g.beginPath();
    for (let q = 0; q < k; q++) { const a = (q / k) * Math.PI * 2 + r() * 0.5, rr = c * (0.43 + r() * 0.1); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.08)"; g.beginPath(); g.ellipse(cx - c * 0.12, cy - c * 0.12, c * 0.18, c * 0.1, 0.6, 0, 7); g.fill();
  }
});
/** hull: tarred bottom, wooden strakes, a painted band under the gunwale (v = 0 keel .. 1 top) */
const hullTex = () => ctex("hullHD", 512, 1024, (g, r) => {
  const strakes = ["#7e5a40", "#73513a", "#866046", "#6f4f39"];
  for (let i = 0; i < 32; i++) { g.fillStyle = strakes[i % 4]; g.fillRect(0, i * 32, 512, 32); g.fillStyle = "#4a2f1d"; g.fillRect(0, i * 32, 512, 3); }
  // v = (y + 1) / 5 (keel -1 .. 4 m), canvas row = (1 - v) * 1024: the gunwale (y 2.2) sits at row ~369, the sea at ~819
  g.fillStyle = "#3a2c28"; g.fillRect(0, 790, 512, 234);
  g.fillStyle = "#e3d3ad"; g.fillRect(0, 372, 512, 44); g.fillStyle = "#9e3a30"; g.fillRect(0, 416, 512, 40);
  g.fillStyle = "#4a2f1d"; g.fillRect(0, 368, 512, 5); g.fillRect(0, 456, 512, 5);
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(60,35,20,0.25)"; g.fillRect(r() * 512, 200 + r() * 480, 30 + r() * 60, 3); }
});
const stuccoTex = (key: string, base: string, band: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "120,90,60"},0.05)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 40, 6 + r() * 20, r() * 3, 0, 7); g.fill(); }
  g.fillStyle = band; g.fillRect(0, 470, 512, 42); g.fillStyle = "rgba(40,30,30,0.5)"; g.fillRect(0, 466, 512, 4);
});
const mosaicTex = () => ctex("mosaicHD", 1024, 1024, (g) => {
  g.fillStyle = "#e9e0cc"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) {
    g.fillStyle = (i + j) % 2 ? "#e1d6bf" : "#efe7d5"; g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
  }
  g.strokeStyle = "#2d5f8a"; g.lineWidth = 22; g.strokeRect(60, 60, 904, 904);
  g.strokeStyle = "#b8562e"; g.lineWidth = 10; g.strokeRect(100, 100, 824, 824);
  g.fillStyle = "#2d5f8a";
  for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(512 + Math.cos(k * 0.785) * 260, 512 + Math.sin(k * 0.785) * 260, 34, 0, 7); g.fill(); }
});
const steleTex = () => ctex("steleFace", 512, 896, (g) => {
  g.fillStyle = "#d9d0c0"; g.fillRect(0, 0, 512, 896);
  g.strokeStyle = "#7d7262"; g.lineWidth = 14; g.strokeRect(40, 40, 432, 816);
  const star = (cx: number, cy: number, r: number) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
  g.fillStyle = "#6a604f"; star(256, 300, 110); g.fill();
  g.beginPath(); g.arc(256, 560, 90, 0.3, Math.PI * 2 - 0.3, false); g.arc(300, 560, 70, Math.PI * 2 - 0.45, 0.45, true); g.closePath(); g.fill();
  for (const [x, y, r] of [[130, 160, 30], [390, 170, 26], [120, 700, 24], [392, 720, 30]] as const) { star(x, y, r); g.fill(); }
});

// ---------------- terrain ----------------
/** bay basin: land outside the ellipse, open sea to the south; hills rise inland */
export const groundH = (x: number, z: number) => {
  const d = (x / 268) ** 2 + ((z - 90) / 250) ** 2;
  const south = THREE.MathUtils.smoothstep(z, -200, -70);
  const land = THREE.MathUtils.smoothstep(d, 1.0, 1.08) * south;
  const n = 0.6 + 0.25 * Math.sin(x * 0.013 + 1.3) * Math.cos(z * 0.011) + 0.15 * Math.sin(x * 0.031 + z * 0.027);
  const hills = 70 * THREE.MathUtils.smoothstep(d, 1.18, 2.4) * n * south;
  return -9 + land * 10.5 + hills;
};
const terrain = () => {
  const N = 260, S = 1900, g = new THREE.PlaneGeometry(S, S, N, N);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute, col: number[] = [], uv = g.attributes.uv as THREE.BufferAttribute;
  const sand = new THREE.Color("#e7cf98"), grass = new THREE.Color("#8fbf5a"), dark = new THREE.Color("#6f9f48"), rock = new THREE.Color("#a89c86");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = groundH(x, z);
    p.setY(i, y); uv.setXY(i, x / 9, z / 9);
    const c = sand.clone().lerp(grass, THREE.MathUtils.smoothstep(y, 2.2, 4.5)).lerp(dark, THREE.MathUtils.smoothstep(y, 25, 55) * 0.6);
    if (y < 0.5) c.lerp(rock, 0.3);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = twoTone(new THREE.MeshLambertMaterial({ map: grassHD(), vertexColors: true, color: "#ffffff" }));
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.castShadow = false;
  return mesh;
};

// ---------------- ship hull ----------------
/** parametric hull along local z (length L), keel down, upswept stem (+z) and stern; v of the uv = height */
export const hullGeo = (L = 8.6, B = 1.75, top = DECK, keel = -1.0, stern = 0, bow = 0.75) => {
  const NS = 30, NC = 14, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const yTop = (s: number) => top + (s > 0 ? 0.22 * s * s : 0) + (s > 0.6 ? bow * ((s - 0.6) / 0.4) ** 2 : 0) + (s < -0.75 ? stern * ((-s - 0.75) / 0.25) ** 2 : 0);
  const yKeel = (s: number) => keel + 1.1 * Math.abs(s) ** 4;
  const w = (s: number) => B * Math.sqrt(Math.max(0.0025, 1 - Math.abs(s) ** 2.4));
  const vOf = (y: number) => THREE.MathUtils.clamp((y - keel) / (top + 1.8 - keel), 0, 1);
  for (let i = 0; i <= NS; i++) {
    const s = -1 + (2 * i) / NS, z = (s * L) / 2, yt = yTop(s), yk = yKeel(s), ww = w(s);
    for (let j = 0; j <= NC; j++) {
      const th = (Math.PI * j) / NC, x = ww * Math.cos(th), y = yt - (yt - yk) * Math.sin(th) ** 0.55;
      pos.push(x, y, z); uv.push(z / 3, vOf(y));
    }
  }
  const row = NC + 1;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
    const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // deck: one strip between the gunwales
  const base = pos.length / 3;
  for (let i = 0; i <= NS; i++) {
    const s = -1 + (2 * i) / NS, z = (s * L) / 2, y = yTop(s) - 0.12, ww = w(s) * 0.97;
    pos.push(ww, y, z, -ww, y, z); uv.push(0, 0.97, 0.3, 0.97);
  }
  for (let i = 0; i < NS; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
export const hullMat = () => lam("hull", () => ({ map: hullTex() }));

// ---------------- buildings ----------------
const STUCCO: [string, string][] = [["#efe2c4", "#b8562e"], ["#e9c98f", "#8a3b2e"], ["#f3ead6", "#5d7a9a"], ["#e6b98a", "#7b5236"], ["#f0d9b0", "#b8562e"]];
const columnGeo = (r: number, h: number) => {
  const c = new THREE.CylinderGeometry(r * 0.88, r, h, 14); c.translate(0, h / 2, 0);
  return c;
};
/** villa: stucco block, hipped terracotta roof, a colonnade porch on the +z side (rotated by yaw) */
const villa = (b: Batch, x: number, y: number, z: number, yaw: number, w: number, d: number, h: number, k: number) => {
  const [base, band] = STUCCO[k % STUCCO.length];
  const wall = mat(`stucco${k % STUCCO.length}`, { map: rep(stuccoTex(`stucco${k % STUCCO.length}`, base, band), 1, 1) });
  const roof = mat("terracotta", { map: rep(roofHD("#c8643c"), 2, 2) });
  const col = mat("marble", { color: "#f2ede2" });
  const m = M4(x, y, z, yaw);
  b.add(boxGeo(V(-w / 2, -2, -d / 2), V(w / 2, h, d / 2)), wall, m);
  const rf = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); rf.rotateY(Math.PI / 4);
  rf.scale(w * 1.12, 2.0 + 0.1 * w, d * 1.12); rf.translate(0, h + (1.0 + 0.05 * w), 0);
  b.add(rf, roof, m);
  // porch with columns
  const pz = d / 2 + 1.8, nCol = Math.max(3, Math.round(w / 2.4));
  for (let i = 0; i < nCol; i++) b.add(columnGeo(0.22, h * 0.72), col, new THREE.Matrix4().multiplyMatrices(m, M4(-w / 2 + 0.5 + (i * (w - 1)) / (nCol - 1), 0, pz)));
  b.add(boxGeo(V(-w / 2 - 0.1, h * 0.72, d / 2 - 0.1), V(w / 2 + 0.1, h * 0.72 + 0.45, pz + 0.35)), col, m);
  b.add(boxGeo(V(-w / 2 - 0.3, h * 0.72 + 0.45, d / 2 - 0.2), V(w / 2 + 0.3, h * 0.72 + 0.6, pz + 0.55)), roof, m);
  b.add(boxGeo(V(-w / 2, -0.6, d / 2), V(w / 2, 0.05, pz + 0.4)), col, m);
};
const PINE = () => mat("pineLeaf", { color: "#3f7a3a" });
const pine = (b: Batch, x: number, y: number, z: number, s: number, k: number) => {
  const trunk = mat("bark", { color: "#7a5a42" });
  const h = (6.5 + 3 * hh(k)) * s;
  const t = new THREE.CylinderGeometry(0.16 * s, 0.3 * s, h, 7); t.translate(0, h / 2, 0); t.rotateZ(0.12 * (hh(k, 2) - 0.5));
  b.add(t, trunk, M4(x, y, z));
  for (let i = 0; i < 3; i++) {
    const c = new THREE.SphereGeometry(1, 16, 10); c.scale((2.6 + hh(k, i) * 1.2) * s, 0.9 * s, (2.4 + hh(k, i + 4)) * s);
    c.translate((i - 1) * 1.4 * s, h + 0.2 * s * i, (hh(k, i + 7) - 0.5) * 1.6 * s);
    b.add(c, PINE(), M4(x, y, z, hh(k, 9) * 3));
  }
};
const cypress = (b: Batch, x: number, y: number, z: number, s: number) => {
  const c = new THREE.SphereGeometry(1, 14, 12); c.scale(0.95 * s, 4.2 * s, 0.95 * s); c.translate(0, 3.9 * s, 0);
  b.add(c, mat("cypress", { color: "#2f5f35" }), M4(x, y, z));
};

// ---------------- the whole world's static part ----------------
export type Sets = {
  rowA: THREE.InstancedMesh; rowB: THREE.InstancedMesh; dirt: THREE.Mesh; pave: THREE.Mesh; curbs: THREE.Mesh; stops: THREE.Group;
  lone: THREE.Group; pile: THREE.Mesh; bathWater: THREE.Mesh; tomb: THREE.Group; lamp: THREE.Mesh;
};
export const buildSets = (R: THREE.Object3D): Sets => {
  const b = new Batch();
  R.add(terrain());
  // far volcano across the bay
  const vp: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; vp.push(new THREE.Vector2(30 + 420 * (1 - u) ** 1.35, 250 * u ** 0.85)); }
  vp.push(new THREE.Vector2(0, 238));
  const volc = new THREE.LatheGeometry(vp.reverse(), 40);
  b.add(volc, mat("volcano", { color: "#8d9a72" }), M4(820, -6, 760));
  // villas + trees on the shore ring and the hills
  const rnd = rng(7);
  let k = 0;
  for (let i = 0; i < 400 && k < 46; i++) {
    const a = rnd() * Math.PI * 2, rr = 1.06 + rnd() * 0.5;
    const x = Math.cos(a) * 268 * Math.sqrt(rr), z = 90 + Math.sin(a) * 250 * Math.sqrt(rr);
    if (z < -60 || (Math.abs(z) < 28 && Math.abs(x) < 320) || Math.hypot(x - TERRACE[0], z - TERRACE[2]) < 26) continue;
    const y = groundH(x, z);
    if (y < 1.3) continue;
    villa(b, x, y, z, Math.atan2(-x, 90 - z), 8 + rnd() * 7, 6 + rnd() * 4, 4 + rnd() * 2.5, k++);
  }
  for (let i = 0, n = 0; i < 1200 && n < 170; i++) {
    const a = rnd() * Math.PI * 2, rr = 1.04 + rnd() * 1.1;
    const x = Math.cos(a) * 268 * Math.sqrt(rr), z = 90 + Math.sin(a) * 250 * Math.sqrt(rr);
    if (z < -70 || (Math.abs(z) < 14 && Math.abs(x) < 300)) continue;
    const y = groundH(x, z);
    if (y < 1.4 || Math.hypot(x - TERRACE[0], z - TERRACE[2]) < 11) continue;
    if (n % 3) pine(b, x, y - 0.2, z, 0.9 + rnd() * 0.5, n); else cypress(b, x, y - 0.2, z, 0.9 + rnd() * 0.4);
    n++;
  }
  // landing quays at both road ends
  const quay = mat("quay", { map: rep(stoneHD("quayHD", ["#d8ccb6", "#cdbfa6", "#e2d7c3", "#c4b59c"], "#9a8c76"), 1, 1) });
  for (const s of [-1, 1]) b.add(boxGeo(V(s < 0 ? -275 : 255, -3, -7), V(s < 0 ? -255 : 275, DECK + DIRT + PAVE, 7), 4), quay);

  // ---- terrace (astrologer) ----
  const [TX, TY, TZ] = TERRACE;
  const stone = mat("terraceStone", { map: rep(stoneHD("terraceHD", ["#e6dccb", "#dccfbb", "#ece3d4", "#d4c6b0"], "#a8997f"), 1, 1) });
  const marble = mat("marble", { color: "#f2ede2" });
  b.add(boxGeo(V(TX - 7, -4, TZ - 6), V(TX + 7, TY, TZ + 8), 3), stone);
  for (const [x0, z0, x1, z1] of [[TX - 7, TZ - 6, TX + 7, TZ - 5.7], [TX + 6.7, TZ - 6, TX + 7, TZ + 8]] as const)
    b.add(boxGeo(V(x0, TY, z0), V(x1, TY + 0.85, z1)), marble);
  for (const [x, z] of [[TX - 6.4, TZ + 7.4], [TX - 1.5, TZ + 7.4], [TX + 3.4, TZ + 7.4], [TX - 6.4, TZ + 3], [TX - 6.4, TZ - 1.5]] as const)
    b.add(columnGeo(0.25, 3.6), marble, M4(x, TY, z));
  b.add(boxGeo(V(TX - 6.8, TY + 3.6, TZ + 6.9), V(TX + 3.8, TY + 4.0, TZ + 7.9)), marble);
  b.add(boxGeo(V(TX - 6.9, TY + 3.6, TZ - 1.9), V(TX - 5.9, TY + 4.0, TZ + 7.9)), marble);
  // armillary sphere on a pedestal, next to the astrologer
  b.add(columnGeo(0.22, 1.0), marble, M4(TX - 3.2, TY, TZ - 2.5));
  const gold = twoTone(new THREE.MeshPhongMaterial({ color: "#d9a93e", specular: "#fff0b0", shininess: 50 }), 0.2);
  for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [0.4, Math.PI / 2], [Math.PI / 2, 0.7]] as const) {
    const t = new THREE.TorusGeometry(0.36, 0.025, 8, 40); t.rotateX(rx); t.rotateZ(rz);
    b.add(t, gold, M4(TX - 3.2, TY + 1.42, TZ - 2.5));
  }
  b.add(new THREE.SphereGeometry(0.09, 12, 8), gold, M4(TX - 3.2, TY + 1.42, TZ - 2.5));
  b.add(boxGeo(V(TX + 3.0, TY, TZ + 4.5), V(TX + 5.6, TY + 0.48, TZ + 5.2)), marble);

  // ---- Rome: forum, temple, colonnades, granary ----
  const [RX, , RZ] = ROME;
  const cob = mat("forumFloor", { map: rep(stoneHD("forumHD", ["#dcd2c0", "#d2c6b2", "#e4dbcb", "#cabda6"], "#a49680"), 1, 1) });
  const g1 = new THREE.PlaneGeometry(900, 900, 1, 1); g1.rotateX(-Math.PI / 2);
  const uv1 = g1.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv1.count; i++) uv1.setXY(i, uv1.getX(i) * 300, uv1.getY(i) * 300);
  b.add(g1, cob, M4(RX, 0, RZ - 40));
  const templeStone = mat("templeStone", { map: rep(stoneHD("templeHD", ["#efe7d8", "#e6dccb", "#f4eee3", "#ddd1bd"], "#b3a68f"), 1, 1) });
  b.add(boxGeo(V(RX - 8, 0, RZ + 22), V(RX + 8, 3, RZ + 42), 3), templeStone);
  for (let s = 0; s < 6; s++) b.add(boxGeo(V(RX - 6.5, 0, RZ + 19 + s * 0.5), V(RX + 6.5, 0.5 * (s + 1), RZ + 22)), templeStone);
  for (let i = 0; i < 6; i++) b.add(columnGeo(0.55, 8), marble, M4(RX - 6.25 + i * 2.5, 3, RZ + 23.2));
  for (const x of [-6.25, 6.25]) for (let j = 1; j < 4; j++) b.add(columnGeo(0.55, 8), marble, M4(RX + x, 3, RZ + 23.2 + j * 3.2));
  b.add(boxGeo(V(RX - 5, 3, RZ + 30), V(RX + 5, 11, RZ + 41)), templeStone);
  b.add(boxGeo(V(RX - 7.3, 11, RZ + 22.4), V(RX + 7.3, 12.4, RZ + 41.5)), marble);
  const ped = new THREE.BufferGeometry();
  const pv = [-7.5, 0, 0, 7.5, 0, 0, 0, 3.2, 0];
  ped.setAttribute("position", new THREE.Float32BufferAttribute([...pv.map((v, i) => (i % 3 === 2 ? 22.2 : v)), ...pv.map((v, i) => (i % 3 === 2 ? 41.7 : v))], 3));
  ped.setIndex([0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0]);
  b.add(ped.toNonIndexed(), mat("pediment", { color: "#e9e1d2" }), M4(RX, 12.4, RZ));
  const roofT = mat("terracotta", { map: rep(roofHD("#c8643c"), 2, 2) });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) b.add(columnGeo(0.4, 6), marble, M4(RX + s * 17, 0, RZ - 22 + i * 5));
    b.add(boxGeo(V(RX + s * 17 - 0.8, 6, RZ - 23), V(RX + s * 17 + 0.8, 7, RZ + 19)), marble);
    b.add(boxGeo(V(RX + s * 17 + (s < 0 ? -6 : 0), 0, RZ - 23), V(RX + s * 17 + (s < 0 ? 0 : 6), 7.6, RZ + 19)), mat("stucco0", { map: stuccoTex("stucco0", "#efe2c4", "#b8562e") }));
    b.add(boxGeo(V(RX + s * 17 - 1.2 + (s < 0 ? -6 : 0), 7.6, RZ - 23.5), V(RX + s * 17 + 1.2 + (s < 0 ? 0 : 6), 8.1, RZ + 19.5)), roofT);
  }
  for (let i = 0; i < 14; i++) {
    const x = RX - 70 + i * 11 + hh(i) * 4, z = RZ + 55 + hh(i, 2) * 30, h = 9 + hh(i, 3) * 12;
    villa(b, x, 0, z, Math.PI + (hh(i, 4) - 0.5) * 0.3, 9, 8, h, i);
  }
  // granary (horreum): long block, arcade of dark doorways, one open door
  const [GX, , GZ] = GRAN;
  const granW = mat("granaryWall", { map: rep(stuccoTex("granStucco", "#e3c79a", "#9a4a2e"), 1, 1) });
  b.add(boxGeo(V(GX - 14, 0, GZ + 4.2), V(GX + 14, 6.5, GZ + 12)), granW);
  for (const [x0, x1] of [[GX - 14, GX - 1.3], [GX + 1.3, GX + 14]] as const) b.add(boxGeo(V(x0, 0, GZ + 0.3), V(x1, 6.5, GZ + 4.2)), granW);
  b.add(boxGeo(V(GX - 1.3, 3.2, GZ + 0.3), V(GX + 1.3, 6.5, GZ + 4.2)), granW);
  b.add(boxGeo(V(GX - 14.5, 6.5, GZ - 0.2), V(GX + 14.5, 7.1, GZ + 12.5)), roofT);
  const dark = new THREE.MeshBasicMaterial({ color: "#1d1720" });
  for (let i = -3; i <= 3; i++) {
    const x = GX + i * 3.6;
    if (i === 0) continue;
    b.add(boxGeo(V(x - 0.8, 0, GZ + 0.22), V(x + 0.8, 2.6, GZ + 0.3)), dark);
  }
  // the open door: a real recess with a floor, so the last sack sits inside
  b.add(boxGeo(V(GX - 1.3, 0, GZ + 0.25), V(GX + 1.3, 0.02, GZ + 4)), mat("granFloor", { color: "#9a8466" }));
  b.add(boxGeo(V(GX - 1.4, 0, GZ + 4), V(GX + 1.4, 3.2, GZ + 4.2)), mat("granInner", { color: "#6a5845" }));
  for (const s of [-1, 1]) b.add(boxGeo(V(GX + s * 1.3 - 0.1, 0, GZ + 0.25), V(GX + s * 1.3 + 0.1, 3.2, GZ + 4)), mat("granInner", { color: "#6a5845" }));
  // shelves inside, empty
  for (let i = 0; i < 3; i++) b.add(boxGeo(V(GX - 1.2, 0.7 + i * 0.8, GZ + 3.5), V(GX + 1.2, 0.76 + i * 0.8, GZ + 3.95)), mat("bark", { color: "#7a5a42" }));
  // cut the wall over the open doorway away: rebuild the front as two pieces + lintel
  // (the main block's front face sits at GZ + 0.3; the recess is drawn in front of it, open at the door)

  // ---- bath courtyard ----
  const [BX, , BZ] = BATH;
  const floor = new THREE.PlaneGeometry(40, 40); floor.rotateX(-Math.PI / 2);
  const fuv = floor.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 4, fuv.getY(i) * 4);
  b.add(floor, mat("mosaic", { map: mosaicTex() }), M4(BX, 0, BZ));
  for (let i = 0; i < 9; i++) b.add(columnGeo(0.3, 4.2), marble, M4(BX - 10 + i * 2.5, 0, BZ + 6));
  b.add(boxGeo(V(BX - 11, 4.2, BZ + 5.5), V(BX + 11, 4.8, BZ + 6.6)), marble);
  b.add(boxGeo(V(BX - 11, 0, BZ + 8), V(BX + 11, 6, BZ + 9)), mat("bathWall", { map: stuccoTex("bathStucco", "#d98f6a", "#2d5f8a") }));
  for (let i = 0; i < 6; i++) b.add(columnGeo(0.3, 4.2), marble, M4(BX + 7, 0, BZ - 6 + i * 2.4));
  b.add(boxGeo(V(BX + 6.4, 4.2, BZ - 7), V(BX + 7.6, 4.8, BZ + 6.6)), marble);
  // tub: lathe ring (outer wall, rim, inner wall, floor)
  const tp = [[BATH_R + 0.28, 0], [BATH_R + 0.3, BATH_RIM - 0.06], [BATH_R + 0.22, BATH_RIM], [BATH_R, BATH_RIM], [BATH_R - 0.02, 0.12], [0.01, 0.12]].map(([x, y]) => new THREE.Vector2(x, y));
  b.add(new THREE.LatheGeometry(tp.reverse(), 48), mat("tubMarble", { color: "#f0e9dc" }), M4(BX, 0, BZ));
  b.add(columnGeo(0.12, 1.3), marble, M4(BX + 1.75, 0, BZ + 1.2));
  b.add(new THREE.SphereGeometry(0.22, 12, 8), marble, M4(BX + 1.75, 1.42, BZ + 1.2));
  b.build(R);

  // ---- posable parts ----
  // ship rows: instanced hulls; bow of row B toward +z, row A mirrored
  const hull = hullGeo(), hm = hullMat();
  const mkRow = () => { const im = new THREE.InstancedMesh(hull, hm, SHIP_N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; R.add(im); return im; };
  const rowA = mkRow(), rowB = mkRow();
  const tint = ["#ffffff", "#f1e6d8", "#e8ecf2", "#fbefe0", "#e6dccf"].map((c) => new THREE.Color(c));
  for (let k = 0; k < SHIP_N; k++) { rowA.setColorAt(k, tint[k % 5]); rowB.setColorAt(k, tint[(k + 2) % 5]); }
  // the road: earth on the decks, the paving on the earth, kerbs at both edges
  const road = (y0: number, y1: number, key: string, tex: THREE.Texture, tile: number, extra: THREE.BufferGeometry[] = [], extraMat?: THREE.Material) => {
    const g = boxGeo(V(-262, y0, -ROAD_HALF), V(262, y1, ROAD_HALF));
    const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / tile, (p.getZ(i) + p.getY(i)) / tile);
    const m = new THREE.Mesh(g, lam(key, () => ({ map: rep(tex, 1, 1) })));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    for (const e of extra) { const k = new THREE.Mesh(e, extraMat); k.castShadow = true; k.receiveShadow = true; k.frustumCulled = false; m.add(k); }
    R.add(m);
    return m;
  };
  const dirt = road(DECK - 0.1, DECK + DIRT, "earth", earthTex(), 5);
  const kerbs = [boxGeo(V(-262, DECK + DIRT, -ROAD_HALF - 0.25), V(262, DECK + DIRT + PAVE + 0.2, -ROAD_HALF)), boxGeo(V(-262, DECK + DIRT, ROAD_HALF), V(262, DECK + DIRT + PAVE + 0.2, ROAD_HALF + 0.25))];
  const pave = road(DECK + DIRT - 0.02, DECK + DIRT + PAVE, "pave", paveTex(), 3.2, kerbs, quay);
  const curbs = pave.children[0] as THREE.Mesh;
  // rest stops: a small tiled hut and a fountain basin on the north verge
  const stops = new THREE.Group();
  const sb = new Batch();
  const ry = DECK + DIRT + PAVE;
  for (const sx of [STOP_X - 130, STOP_X, STOP_X + 130]) {
    sb.add(boxGeo(V(sx - 1.8, ry, 1.6), V(sx + 1.8, ry + 2.5, 3.8)), mat("stucco2", { map: stuccoTex("stucco2", "#f3ead6", "#5d7a9a") }));
    const rf = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); rf.rotateY(Math.PI / 4); rf.scale(4.4, 1.1, 2.9); rf.translate(sx, ry + 3.05, 2.7);
    sb.add(rf, roofT);
    sb.add(boxGeo(V(sx - 0.4, ry, 1.55), V(sx + 0.4, ry + 1.8, 1.6)), dark);
    const basin = new THREE.CylinderGeometry(0.62, 0.55, 0.75, 20); basin.translate(sx - 0.2, ry + 0.375, 0.95);
    sb.add(basin, mat("tubMarble", { color: "#f0e9dc" }));
    sb.add(boxGeo(V(sx - 0.32, ry, 1.25), V(sx - 0.08, ry + 1.5, 1.5)), marble);
    const spout = new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8); spout.rotateX(Math.PI / 2); spout.translate(sx - 0.2, ry + 1.3, 1.15);
    sb.add(spout, gold);
  }
  sb.build(stops);
  const fw = new THREE.MeshLambertMaterial({ color: "#7fd0e6" });
  for (const sx of [STOP_X - 130, STOP_X, STOP_X + 130]) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), fw); w.rotation.x = -Math.PI / 2; w.position.set(sx - 0.2, ry + 0.7, 0.95); stops.add(w);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.6, 6), fw); jet.position.set(sx - 0.2, ry + 1.0, 0.95); jet.rotation.x = 0.25; stops.add(jet);
  }
  R.add(stops);
  // the free ship: hull, mast, yard with the furled sail, stays
  const lone = new THREE.Group();
  const lh = new THREE.Mesh(hullGeo(9.5, 1.9, DECK, -1.0, 0.8, 1.0), hm); lh.castShadow = true; lh.receiveShadow = true; lone.add(lh);
  const wood = lam("wood", () => ({ map: beamHD() }));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 8, 10), wood); mast.position.set(0, DECK + 4, -0.6); lone.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.4, 8), wood); yard.rotation.z = Math.PI / 2; yard.position.set(0, DECK + 7.2, -0.6); lone.add(yard);
  const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 6.0, 10), mat("sail", { color: "#efe4c8" })); sail.rotation.z = Math.PI / 2; sail.position.set(0, DECK + 6.9, -0.55); lone.add(sail);
  for (const [a, c] of [[[0, DECK + 7.6, -0.6], [0, DECK + 0.6, 4.4]], [[0, DECK + 7.6, -0.6], [0, DECK + 0.4, -4.4]]] as [V3, V3][]) {
    const va = V(...a), vc = V(...c), len = va.distanceTo(vc);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 4), mat("rope", { color: "#5a4632" }));
    r.position.copy(va).add(vc).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(V(0, 1, 0), vc.clone().sub(va).normalize()); lone.add(r);
  }
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 20), lam("earth", () => ({ map: earthTex() })));
  pile.position.set(0, DECK - 0.1, 1.2); pile.castShadow = true; lone.add(pile);
  lone.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  lone.position.set(...LONE);
  R.add(lone);
  // bath water
  const bathWater = new THREE.Mesh(new THREE.CircleGeometry(BATH_R - 0.015, 40), new THREE.MeshLambertMaterial({ color: "#78cbe4" }));
  bathWater.rotation.x = -Math.PI / 2; bathWater.position.set(BX, 0.8, BZ); bathWater.receiveShadow = true; R.add(bathWater);
  // tomb: stele with the carved star and crescent, a small oil lamp with a glowing flame
  const tomb = new THREE.Group();
  const tb = new Batch();
  tb.add(boxGeo(V(-0.6, 0, -0.2), V(0.6, 0.25, 0.2)), stone);
  tb.add(boxGeo(V(-0.45, 0.25, -0.12), V(0.45, 1.85, 0.12)), mat("stele", { color: "#d9d0c0" }));
  const tri = new THREE.ConeGeometry(0.62, 0.4, 3); tri.rotateZ(0); tri.scale(1, 1, 0.3); tri.translate(0, 2.05, 0);
  tb.add(tri, mat("stele", { color: "#d9d0c0" }));
  tb.add(new THREE.CylinderGeometry(0.11, 0.08, 0.08, 14).translate(0.42, 0.29, -0.32), mat("lampClay", { color: "#b8653a" }));
  tb.build(tomb);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.5), new THREE.MeshLambertMaterial({ map: steleTex() }));
  face.position.set(0, 1.05, -0.125); face.rotation.y = Math.PI; tomb.add(face);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.2, 1.2) }));
  lamp.position.set(0.47, 0.38, -0.32); lamp.scale.set(1, 1.8, 1); lamp.layers.set(NOINK); tomb.add(lamp);
  tomb.position.set(...TOMB); tomb.rotation.y = Math.atan2(3.4, 4.6); // the face looks toward the shot-16 lens
  tomb.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  R.add(tomb);
  return { rowA, rowB, dirt, pave, curbs, stops, lone, pile, bathWater, tomb, lamp };
};
export { SHIP_DX, SHIP_X0, ROW_Z };
