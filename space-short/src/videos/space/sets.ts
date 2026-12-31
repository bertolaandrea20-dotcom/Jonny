// Static and posable scenery for "The Grapefruit That Won", all procedural (no external models):
// Cape Canaveral (beach, palms, the pad, the gantry, blockhouse, press stand with TV cameras, 48-star flag, the
// engineers' table), the Soviet steppe pad (R-7 cluster rocket, red flag, a podium), a night backyard with a radio,
// the UN hall, and space: a cartoon Earth with its thin air shell, Sputnik, Sputnik 2, the grapefruit satellite,
// and a little throwing planet with balls.
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import type { V3 } from "./story";
import { ctex, rep, rng, grassHD, stoneHD, beamHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import {
  pressSpot, STAND, PAD_Y, ROCKET_H, ROCKET_R, GANTRY, PRESS, BUSH, TABLE, SOV, PODIUM, YARD, UN, EARTH_C, EARTH_R, AIR_R, MINI, MINI_R, MINI_AIR,
} from "./story";

const mat = (key: string, p: THREE.MeshLambertMaterialParameters) => lam(key, () => p);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1, pitch = 0, roll = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), V(sx, sy, sz));
const cyl = (r0: number, r1: number, h: number, seg = 24) => { const c = new THREE.CylinderGeometry(r1, r0, h, seg); c.translate(0, h / 2, 0); return c; };

// ---------------- painted textures ----------------
const sandTex = () => ctex("sandHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#e9d3a0"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2400; i++) { g.fillStyle = ["#e1c992", "#f0dcae", "#dcc28a", "#f4e4bc"][i % 4]; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 2 + r() * 9, 1.5 + r() * 5, r() * 3, 0, 7); g.fill(); }
});
const concreteTex = () => ctex("concreteHD", 512, 512, (g, r) => {
  g.fillStyle = "#cfcbc2"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "90,85,80"},0.06)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6 + r() * 30, 4 + r() * 18, r() * 3, 0, 7); g.fill(); }
  g.fillStyle = "#8e8a82"; for (let k = 0; k <= 4; k++) { g.fillRect(k * 128 - 2, 0, 4, 512); g.fillRect(0, k * 128 - 2, 512, 4); }
});
const steppeTex = () => ctex("steppeHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#c9b878"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { g.fillStyle = ["#b8a868", "#d6c68a", "#a89a5c", "#c2b070"][i % 4]; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 3, 6 + r() * 14); }
});
/** the 48-star flag of 1957 (6 rows of 8 stars), 480 x 252 */
const usFlagTex = () => ctex("flag48", 480, 252, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#b8323a"; g.fillRect(0, (i * 252) / 13, 480, 252 / 13 + 1); }
  g.fillStyle = "#2b3a6e"; g.fillRect(0, 0, 192, 136);
  g.fillStyle = "#f4f1ea";
  for (let rI = 0; rI < 6; rI++) for (let c = 0; c < 8; c++) {
    const cx = 12 + c * 24, cy = 12 + rI * 22.4; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 3 : 7; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.fill();
  }
});
/** red flag with a simple gold hammer-and-sickle and star, 480 x 240 */
const redFlagTex = () => ctex("flagRed", 480, 240, (g) => {
  g.fillStyle = "#c8322b"; g.fillRect(0, 0, 480, 240);
  g.strokeStyle = "#f2c443"; g.fillStyle = "#f2c443"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.arc(84, 92, 30, 0.6, Math.PI * 1.55); g.stroke(); // sickle
  g.beginPath(); g.moveTo(66, 118); g.lineTo(104, 76); g.stroke(); // hammer handle
  g.fillRect(92, 62, 28, 12);
  g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 6 : 14; g.lineTo(88 + Math.cos(a) * rr, 36 + Math.sin(a) * rr); } g.fill();
});
/** cartoon Earth: blue ocean, green and ochre continents, ice caps, cloud swirls (equirect 2048 x 1024) */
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
const miniTex = () => ctex("miniGrass", 1024, 512, (g, r) => {
  g.fillStyle = "#7fc25a"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = ["#6fb24c", "#8ccf66", "#5fa244"][i % 3]; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 3 + r() * 10, 2 + r() * 6, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = "#4f8ad0"; g.beginPath(); g.ellipse(r() * 1024, 60 + r() * 400, 20 + r() * 30, 12 + r() * 16, 0, 0, 7); g.fill(); }
});
const unWallTex = () => ctex("unWall", 1024, 512, (g) => {
  g.fillStyle = "#c9a45a"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#d8b46a" : "#bf9a50"; g.fillRect(i * 64, 0, 64, 512); }
  g.strokeStyle = "#8a6a30"; g.lineWidth = 4; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); }
});
const carpetTex = () => ctex("unCarpet", 512, 512, (g, r) => {
  g.fillStyle = "#3f6a62"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "#456f67" : "#3a625a"; g.fillRect(r() * 512, r() * 512, 3, 3); }
});
const windowTex = () => ctex("yardWindow", 256, 256, (g) => {
  g.fillStyle = "#ffd98a"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#f2b45a"; g.fillRect(0, 160, 256, 96);
  g.fillStyle = "#5a3b2a"; g.fillRect(122, 0, 12, 256); g.fillRect(0, 122, 256, 12);
  g.fillStyle = "#c8644a"; g.fillRect(0, 0, 40, 256); g.fillRect(216, 0, 40, 256); // curtains
});

// ---------------- reusable pieces ----------------
const palm = (b: Batch, x: number, y: number, z: number, s: number, k: number) => {
  const trunk = mat("palmTrunk", { color: "#9a7a58" }), leaf = mat("palmLeaf", { color: "#4f9a3c" });
  const h = (6 + 3 * hh(k)) * s, lean = 0.12 + 0.12 * hh(k, 2), yaw = hh(k, 3) * 6.28;
  const t = new THREE.CylinderGeometry(0.16 * s, 0.26 * s, h, 8, 6); t.translate(0, h / 2, 0);
  const p = t.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean * (p.getY(i) / h) ** 2 * h * 0.5);
  t.computeVertexNormals();
  b.add(t, trunk, M4(x, y, z, yaw));
  const top = V(lean * h * 0.5, h, 0).applyAxisAngle(V(0, 1, 0), yaw).add(V(x, y, z));
  for (let i = 0; i < 7; i++) {
    const f = new THREE.SphereGeometry(1, 10, 6); f.scale(2.3 * s, 0.14 * s, 0.5 * s); f.translate(2.0 * s, 0, 0);
    b.add(f, leaf, M4(top.x, top.y, top.z, (i / 7) * 6.28 + yaw, 1, 1, 1, 0, -0.35 - 0.2 * hh(k, i)));
  }
};
const shrub = (b: Batch, x: number, y: number, z: number, s: number, k: number, col = "#4f8f3e") => {
  for (let i = 0; i < 4; i++) {
    const c = new THREE.SphereGeometry(1, 12, 8); c.scale((0.7 + 0.3 * hh(k, i)) * s, (0.55 + 0.2 * hh(k, i + 3)) * s, (0.7 + 0.3 * hh(k, i + 5)) * s);
    c.translate((i - 1.5) * 0.55 * s, 0.35 * s, (hh(k, i + 7) - 0.5) * 0.8 * s);
    b.add(c, mat("shrub" + col, { color: col }), M4(x, y, z, hh(k, 9) * 3));
  }
};
/** saw palmetto: a clump of fan fronds on short stems, fanned up and out (the scrub of the Cape) */
const palmetto = (b: Batch, x: number, y: number, z: number, s: number, k: number) => {
  const cols = ["#4f8f3e", "#5a9a44", "#467f38"];
  for (let i = 0; i < 9; i++) {
    const yaw = (i / 9) * 6.28 + hh(k, i) * 0.5, tilt = 0.5 + 0.5 * hh(k, i + 11), L = (0.75 + 0.35 * hh(k, i + 5)) * s;
    const stem = new THREE.CylinderGeometry(0.015 * s, 0.02 * s, L, 5); stem.translate(0, L / 2, 0);
    b.add(stem, mat("palmStem", { color: "#7a8a4a" }), M4(x, y, z, yaw, 1, 1, 1, tilt));
    const tip = V(0, L, 0).applyEuler(new THREE.Euler(tilt, yaw, 0, "YXZ")).add(V(x, y, z));
    for (let j = 0; j < 5; j++) {
      const f = new THREE.SphereGeometry(1, 8, 4); f.scale(0.05 * s, 0.012 * s, 0.32 * s); f.translate(0, 0, 0.3 * s);
      b.add(f, mat("frond" + cols[(i + j) % 3], { color: cols[(i + j) % 3] }), M4(tip.x, tip.y, tip.z, yaw + (j - 2) * 0.32, 1, 1, 1, -0.4 - tilt * 0.6));
    }
  }
};
/** lattice tower: corner posts + braces every `step` metres */
const lattice = (b: Batch, x: number, z: number, w: number, h: number, col: string, step = 2.6) => {
  const m = mat("lat" + col, { color: col }), t = 0.12;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(boxGeo(V(x + sx * w / 2 - t, 0, z + sz * w / 2 - t), V(x + sx * w / 2 + t, h, z + sz * w / 2 + t)), m);
  for (let y = step; y < h; y += step) {
    for (const s of [-1, 1]) {
      b.add(boxGeo(V(x - w / 2, y - 0.07, z + s * w / 2 - 0.07), V(x + w / 2, y + 0.07, z + s * w / 2 + 0.07)), m);
      b.add(boxGeo(V(x + s * w / 2 - 0.07, y - 0.07, z - w / 2), V(x + s * w / 2 + 0.07, y + 0.07, z + w / 2)), m);
      const d = new THREE.BoxGeometry(0.1, Math.hypot(w, step), 0.1); d.rotateZ(Math.atan2(w, step) * (s));
      b.add(d, m, M4(x, y - step / 2, z + s * w / 2));
    }
  }
};
const flagPole = (b: Batch, R: THREE.Object3D, x: number, z: number, h: number, tex: THREE.Texture, w: number) => {
  b.add(cyl(0.06, 0.05, h, 8), mat("pole", { color: "#d9d6cf" }), M4(x, 0, z));
  const f = new THREE.PlaneGeometry(w, w * 0.53, 12, 1);
  const p = f.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin((p.getX(i) / w + 0.5) * 6.5) * (p.getX(i) / w + 0.5));
  f.translate(w / 2, 0, 0); f.computeVertexNormals();
  const m = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x + 0.06, h - w * 0.3, z); m.castShadow = true; R.add(m);
};

// ---------------- rockets ----------------
/** Vanguard: slim white stages with black roll stripes, red nose, small fins. Origin at the base centre. */
const vanguard = () => {
  const g = new THREE.Group(), mats: THREE.MeshLambertMaterial[] = [];
  const M = (key: string, c: string) => { const m = twoTone(new THREE.MeshLambertMaterial({ color: c })); m.userData.base = new THREE.Color(c); mats.push(m); return m; };
  const white = M("vw", "#f2f1ea"), black = M("vb", "#2b2a30"), red = M("vr", "#c8322b"), grey = M("vg", "#a7aab2");
  const R0 = ROCKET_R, h1 = 12.5, h2 = 6.2;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const x = new THREE.Mesh(geo, m); x.position.y = y; x.castShadow = true; x.receiveShadow = true; g.add(x); return x; };
  add(cyl(R0, R0, h1), white);
  for (const y of [2.0, 7.5]) add(cyl(R0 + 0.01, R0 + 0.01, 1.1), black, y);
  add(cyl(R0, R0 * 0.72, 0.8), grey, h1);
  add(cyl(R0 * 0.72, R0 * 0.72, h2), white, h1 + 0.8);
  add(cyl(R0 * 0.73, R0 * 0.73, 0.7), black, h1 + 3.0);
  const nose = new THREE.ConeGeometry(R0 * 0.72, ROCKET_H - h1 - 0.8 - h2, 24); nose.translate(0, (ROCKET_H - h1 - 0.8 - h2) / 2, 0);
  add(nose, red, h1 + 0.8 + h2);
  for (let k = 0; k < 4; k++) { const f = new THREE.BoxGeometry(0.05, 1.0, 0.45); f.translate(0, 0.5, R0 + 0.2); f.rotateY((k * Math.PI) / 2 + Math.PI / 4); add(f, grey); }
  const noz = new THREE.CylinderGeometry(0.32, 0.5, 0.6, 16); noz.translate(0, -0.3, 0); add(noz, black);
  return { g, mats };
};
/** R-7: a core with four tapered strap-on boosters, grey-green, on four support arms. Origin at the base centre. */
const r7 = () => {
  const g = new THREE.Group(), b = new Batch();
  const body = mat("r7", { color: "#d8dcd2" }), dark = mat("r7dark", { color: "#5a5e58" }), red = mat("r7red", { color: "#c8322b" });
  b.add(cyl(1.2, 1.2, 26, 24), body, M4(0, 0, 0));
  b.add(cyl(1.2, 0.5, 3, 24), body, M4(0, 26, 0));
  b.add(cyl(1.25, 1.25, 1.2, 24), red, M4(0, 17, 0));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4, x = Math.cos(a) * 1.9, z = Math.sin(a) * 1.9;
    b.add(cyl(1.05, 0.35, 17, 16), body, M4(x, 0, z));
    b.add(cyl(0.36, 0.05, 2, 12), dark, M4(x, 17, z));
    const fin = new THREE.BoxGeometry(0.1, 1.6, 1.0); fin.translate(0, 0.8, 1.4);
    b.add(fin, dark, M4(x, 0, z, -a + Math.PI / 2));
  }
  b.build(g);
  return g;
};

// ---------------- satellites ----------------
const metal = (key: string, c: string, shin = 80) => { const m = twoTone(new THREE.MeshPhongMaterial({ color: c, specular: "#ffffff", shininess: shin }), 0.35); m.userData.key = key; return m; };
/** Sputnik: polished ball with four swept-back whisker antennas (along -x = backwards) */
const sputnik = () => {
  const g = new THREE.Group(), m = metal("sput", "#d6dae2");
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 20), m));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4, L = 2.6;
    const ant = new THREE.CylinderGeometry(0.018, 0.03, L, 6); ant.translate(0, -L / 2, 0); ant.rotateZ(Math.PI / 2 - 0.2);
    const mesh = new THREE.Mesh(ant, metal("ant", "#c0c4cc")); mesh.rotation.x = a; mesh.position.set(-0.35, 0, 0); g.add(mesh);
  }
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
};
/** Sputnik 2: a stacked cone; the dog's porthole card sits on its +z face (cast.ts) */
const sputnik2 = () => {
  const g = new THREE.Group(), m = metal("sput2", "#c9ced6", 50);
  const c = new THREE.CylinderGeometry(0.45, 1.25, 3.0, 28); c.translate(0, 0, 0); g.add(new THREE.Mesh(c, m));
  const top = new THREE.SphereGeometry(0.45, 20, 12); top.translate(0, 1.5, 0); g.add(new THREE.Mesh(top, metal("sput", "#d6dae2")));
  const ring = new THREE.TorusGeometry(0.95, 0.06, 8, 40); ring.rotateX(Math.PI / 2); ring.translate(0, -0.6, 0); g.add(new THREE.Mesh(ring, metal("ring", "#8a8e96")));
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
};
/** Vanguard 1, "the grapefruit": a small ball with six short antennas and dark solar-cell patches */
const grapefruitSat = (r = 0.4, antL = 3.2) => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), metal("van", "#dfe2e8")));
  const cell = twoTone(new THREE.MeshLambertMaterial({ color: "#26305a" }));
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, r * 0.5, r * 0.12), cell);
    p.position.set(d[0] * r * 0.97, d[1] * r * 0.97, d[2] * r * 0.97); p.lookAt(d[0] * 9, d[1] * 9, d[2] * 9); g.add(p);
  }
  for (let k = 0; k < 6; k++) {
    const L = r * antL, ant = new THREE.CylinderGeometry(r * 0.025, r * 0.025, L, 5); ant.translate(0, L / 2 + r * 0.8, 0);
    const mesh = new THREE.Mesh(ant, metal("ant", "#c0c4cc"));
    mesh.rotation.set(k < 3 ? 0.5 : Math.PI - 0.5, (k % 3) * 2.09, 0); g.add(mesh);
  }
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
};

// ---------------- the whole world ----------------
export type Sets = {
  rocket: THREE.Group; rocketMats: THREE.MeshLambertMaterial[]; r7: THREE.Group; sput: THREE.Group; sput2: THREE.Group; van: THREE.Group;
  balls: THREE.Mesh[]; ballMat: THREE.MeshLambertMaterial; miniAir: THREE.Mesh; earthAir: THREE.Mesh; yardDot: THREE.Sprite; spare: THREE.Group;
};
export const buildSets = (R: THREE.Object3D): Sets => {
  const b = new Batch();
  // ---- Cape: sand flats, beach down to the sea at -z, scrub ----
  const cg = new THREE.PlaneGeometry(900, 900, 90, 90); cg.rotateX(-Math.PI / 2);
  { const p = cg.attributes.position as THREE.BufferAttribute, uv = cg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const wz = z + 60; p.setY(i, 0.05 - 2.6 * (1 - THREE.MathUtils.smoothstep(wz, -90, -40)) + 0.25 * Math.sin(x * 0.07) * THREE.MathUtils.smoothstep(wz, 60, 140)); uv.setXY(i, x / 8, z / 8); }
    cg.computeVertexNormals(); }
  const sand = mat("sand", { map: rep(sandTex(), 1, 1) });
  b.add(cg, sand, M4(0, 0, 60));
  const pad = mat("concrete", { map: rep(concreteTex(), 1, 1) });
  b.add(boxGeo(V(-7, -0.5, -7), V(7, PAD_Y, 7), 4), pad);
  b.add(boxGeo(V(-1.3, PAD_Y - 0.01, -3.5), V(1.3, PAD_Y + 0.005, 3.5)), mat("trench", { color: "#3a3638" }));
  lattice(b, GANTRY[0], GANTRY[2], 2.4, 25, "#c8463a");
  // the launch stand: four legs and a ring holding the rocket STAND m above the pad
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(boxGeo(V(sx * 0.95 - 0.12, PAD_Y, sz * 0.95 - 0.12), V(sx * 0.95 + 0.12, PAD_Y + STAND, sz * 0.95 + 0.12)), mat("latGrey", { color: "#8a8c92" }));
  { const ring = new THREE.TorusGeometry(0.9, 0.1, 8, 32); ring.rotateX(Math.PI / 2); b.add(ring, mat("latGrey", { color: "#8a8c92" }), M4(0, PAD_Y + STAND - 0.1, 0)); }
  for (const y of [8, 13.5, 19]) b.add(boxGeo(V(GANTRY[0] - 1.4, y - 0.1, GANTRY[2] - 1.4), V(GANTRY[0] + 3.4, y + 0.1, GANTRY[2] + 1.4)), mat("latGrey", { color: "#8a8c92" }));
  // blockhouse dome, a fuel truck shape, the press stand with TV cameras
  const dome = new THREE.SphereGeometry(6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, 0.6, 1);
  b.add(dome, pad, M4(-28, 0, 30));
  b.add(boxGeo(V(-28.6, 1.6, 23.9), V(-25.4, 2.1, 24.4)), mat("slit", { color: "#2b2a30" }));
  const deck = lam("deckWood", () => ({ map: beamHD() }));
  b.add(boxGeo(V(PRESS[0] - 6, 0, PRESS[2] - 2), V(PRESS[0] + 6, 0.5, PRESS[2] + 2.5)), deck);
  b.add(boxGeo(V(PRESS[0] - 6, 0.5, PRESS[2] - 2.05), V(PRESS[0] + 6, 1.45, PRESS[2] - 1.95)), mat("rail", { color: "#e9e6de" }));
  const camBody = mat("tvcam", { color: "#3a3a42" }), lens = mat("tvlens", { color: "#1c1c22" }), tri = mat("tripod", { color: "#6a6a72" });
  const tvs: [number, number][] = [pressSpot(3.7, -1.12), pressSpot(9, 1.5), [PRESS[0] - 4, 0, PRESS[2] - 0.8] as V3].map((p) => [p[0], p[2]] as [number, number]);
  for (const [x, z] of tvs) {
    const yaw = Math.atan2(-x, -z);
    for (let k = 0; k < 3; k++) { const l = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5); l.translate(0, 0.72, 0); l.rotateZ(0.22); b.add(l, tri, M4(x, 0.5, z, yaw + (k * 2.09))); }
    b.add(boxGeo(V(-0.32, 1.95, -0.45), V(0.32, 2.55, 0.35)), camBody, M4(x, 0, z, yaw));
    const ln = new THREE.CylinderGeometry(0.13, 0.15, 0.45, 14); ln.rotateX(Math.PI / 2); ln.translate(0, 2.25, -0.65);
    b.add(ln, lens, M4(x, 0, z, yaw));
    const reel = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16); reel.rotateZ(Math.PI / 2); reel.translate(0, 2.75, -0.05);
    b.add(reel, lens, M4(x, 0, z, yaw));
  }
  // engineers' table with the satellite (mesh) — the grapefruit itself is a card (cast.ts)
  b.add(boxGeo(V(TABLE[0] - 0.9, 0.86, TABLE[2] - 0.5), V(TABLE[0] + 0.9, 0.94, TABLE[2] + 0.5)), mat("tableTop", { color: "#8a6a4a" }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(boxGeo(V(TABLE[0] + sx * 0.8 - 0.04, 0, TABLE[2] + sz * 0.4 - 0.04), V(TABLE[0] + sx * 0.8 + 0.04, 0.86, TABLE[2] + sz * 0.4 + 0.04)), mat("tableLeg", { color: "#5a4632" }));
  const usFlag = usFlagTex();
  flagPole(b, R, -13, 13, 9, usFlag, 2.6);
  flagPole(b, R, PRESS[0] + 7.5, PRESS[2] + 3, 7, usFlag, 2.0);
  // palms + scrub
  const rnd = rng(11);
  for (let i = 0, n = 0; i < 400 && n < 40; i++) {
    const x = (rnd() - 0.5) * 220, z = -30 + rnd() * 170;
    if (Math.hypot(x, z) < 16 || Math.hypot(x - PRESS[0], z - PRESS[2]) < 9 || Math.hypot(x + 28, z - 30) < 9 || Math.hypot(x - BUSH[0], z - BUSH[2] + 2) < 6) continue;
    palm(b, x, 0.05, z, 0.9 + rnd() * 0.5, n++);
  }
  for (let i = 0, n = 0; i < 600 && n < 70; i++) {
    const x = (rnd() - 0.5) * 200, z = -36 + rnd() * 160;
    if (Math.hypot(x, z) < 9 || Math.hypot(x - PRESS[0], z - PRESS[2]) < 8 || Math.hypot(x - TABLE[0], z - TABLE[2]) < 3 || Math.hypot(x - BUSH[0], z - BUSH[2] + 2) < 5) continue;
    shrub(b, x, 0.05, z, 0.7 + rnd() * 0.6, n++);
  }
  palmetto(b, BUSH[0], 0.05, BUSH[2], 1.4, 3); palmetto(b, BUSH[0] + 1.5, 0.05, BUSH[2] + 0.9, 1.2, 5); palmetto(b, BUSH[0] - 1.3, 0.05, BUSH[2] + 1.4, 1.1, 7); shrub(b, BUSH[0] + 0.2, 0.05, BUSH[2] + 2.6, 0.9, 9);

  // ---- Soviet steppe pad ----
  const [SX, , SZ] = SOV;
  const sg = new THREE.PlaneGeometry(1200, 1200, 1, 1); sg.rotateX(-Math.PI / 2);
  { const uv = sg.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 150, uv.getY(i) * 150); }
  b.add(sg, mat("steppe", { map: rep(steppeTex(), 1, 1) }), M4(SX, 0.02, SZ));
  b.add(boxGeo(V(SX - 14, -0.5, SZ - 14), V(SX + 14, 0.8, SZ + 14), 4), pad);
  const arm = mat("r7arm", { color: "#7a7c70" });
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, x = SX + Math.cos(a) * 5.6, z = SZ + Math.sin(a) * 5.6; const s = new THREE.BoxGeometry(0.8, 20, 1.2); s.translate(0, 10, 0); b.add(s, arm, M4(x, 0.8, z, -a, 1, 1, 1, 0, 0.18 * (k % 2 ? -1 : 1))); }
  flagPole(b, R, SX + 16, SZ - 12, 10, redFlagTex(), 3.0);
  // podium for the premier, with a big red flag backdrop
  b.add(boxGeo(V(PODIUM[0] - 0.6, 0, PODIUM[2] + 0.3), V(PODIUM[0] + 0.6, 0.98, PODIUM[2] + 0.85)), mat("podium", { color: "#6a2a2a" }));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: redFlagTex() }));
  back.position.set(PODIUM[0], 2.6, PODIUM[2] + 3.5); back.rotation.y = Math.PI; R.add(back);
  for (const sx of [-4.6, 4.6]) b.add(cyl(0.08, 0.08, 4.9, 8), mat("pole", { color: "#d9d6cf" }), M4(PODIUM[0] + sx, 0, PODIUM[2] + 3.45));

  // ---- the backyard at night ----
  const [YX, , YZ] = YARD;
  const yg = new THREE.PlaneGeometry(300, 300, 1, 1); yg.rotateX(-Math.PI / 2);
  { const uv = yg.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 40); }
  b.add(yg, mat("yardGrass", { map: rep(grassHD(), 1, 1) }), M4(YX, 0.01, YZ));
  b.add(boxGeo(V(YX - 9, 0, YZ + 14), V(YX + 6, 4.2, YZ + 16)), mat("houseWall", { color: "#e8dcc4" }));
  const roofG = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(16.5, 2.2, 3.6); roofG.translate(YX - 1.5, 5.3, YZ + 15);
  b.add(roofG, mat("houseRoof", { color: "#7a4a3a" }));
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.4), new THREE.MeshBasicMaterial({ map: windowTex(), color: new THREE.Color(1.4, 1.3, 1.1) }));
  win.position.set(YX - 2.5, 2.0, YZ + 13.98); win.rotation.y = Math.PI; win.layers.set(NOINK); R.add(win);
  for (let i = 0; i < 26; i++) b.add(boxGeo(V(YX - 14 + i * 0.75, 0, YZ + 4.3), V(YX - 13.75 + i * 0.75, 1.05 + (i % 2 ? 0.05 : 0), YZ + 4.36)), mat("fence", { color: "#f2efe6" }));
  b.add(boxGeo(V(YX - 14, 0.75, YZ + 4.36), V(YX + 5.5, 0.85, YZ + 4.42)), mat("fence", { color: "#f2efe6" }));
  b.add(boxGeo(V(YX - 0.1, 0.72, YZ + 0.5), V(YX + 1.3, 0.78, YZ + 1.3)), mat("tableTop", { color: "#8a6a4a" }));
  for (const [sx, sz] of [[0, 0.6], [1.2, 0.6], [1.2, 1.2], [0, 1.2]]) b.add(boxGeo(V(YX + sx - 0.03, 0, YZ + sz - 0.03), V(YX + sx + 0.03, 0.72, YZ + sz + 0.03)), mat("tableLeg", { color: "#5a4632" }));
  b.add(boxGeo(V(YX + 0.3, 0.78, YZ + 0.7), V(YX + 1.0, 1.2, YZ + 1.05)), mat("radio", { color: "#a8603a" }));
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.7) }));
  dial.position.set(YX + 0.8, 0.98, YZ + 0.69); dial.rotation.y = Math.PI; dial.layers.set(NOINK); R.add(dial);
  b.add(boxGeo(V(YX + 0.36, 0.84, YZ + 0.69), V(YX + 0.66, 1.12, YZ + 0.7)), mat("grill", { color: "#e2cfa0" }));
  shrub(b, YX - 5, 0, YZ + 3, 1.3, 21, "#2f5a3a"); shrub(b, YX + 4, 0, YZ + 3.4, 1.1, 22, "#2f5a3a");
  const oak = new THREE.SphereGeometry(1, 14, 10); oak.scale(3.4, 2.8, 3.4); oak.translate(YX - 7, 6.5, YZ - 2);
  b.add(oak, mat("oak", { color: "#2f5a3a" })); b.add(cyl(0.3, 0.22, 5, 8), mat("palmTrunk", { color: "#9a7a58" }), M4(YX - 7, 0, YZ - 2));

  // ---- UN hall (walls and ceiling cast no shadows so the sun-key still reaches the floor) ----
  const [UX, , UZ] = UN;
  const ub = new Batch();
  const carpet = new THREE.PlaneGeometry(44, 60); carpet.rotateX(-Math.PI / 2);
  { const uv = carpet.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 14); }
  ub.add(carpet, mat("carpet", { map: rep(carpetTex(), 1, 1) }), M4(UX, 0.01, UZ + 8));
  ub.add(boxGeo(V(UX - 22, 0, UZ + 36), V(UX + 22, 16, UZ + 37)), mat("unWall", { map: rep(unWallTex(), 1, 1) }));
  for (const s of [-1, 1]) ub.add(boxGeo(V(UX + s * 22 - 0.5, 0, UZ - 22), V(UX + s * 22 + 0.5, 16, UZ + 37)), mat("unSide", { color: "#cfc6b4" }));
  ub.add(boxGeo(V(UX - 22, 0, UZ - 23), V(UX + 22, 16, UZ - 22)), mat("unSide", { color: "#cfc6b4" }));
  ub.add(boxGeo(V(UX - 22, 16, UZ - 23), V(UX + 22, 16.6, UZ + 37)), mat("unCeil", { color: "#e8e2d4" }));
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshLambertMaterial({ color: "#e9d9a8" }));
  emblem.position.set(UX, 9.5, UZ + 35.9); emblem.rotation.y = Math.PI; R.add(emblem);
  ub.build(R, false);
  // curved rows of delegate desks facing the rostrum (+z), and the small table where the two diplomats talk
  const desk = mat("desk", { color: "#7a5a3a" }), chair = mat("chair", { color: "#3a5a8a" });
  for (let row = 0; row < 6; row++) {
    const rr = 12 + row * 3.2;
    for (let k = -7; k <= 7; k++) {
      const a = k * (0.07 - row * 0.004), x = UX + Math.sin(a) * rr, z = UZ + 30 - Math.cos(a) * rr;
      b.add(boxGeo(V(-1.1, 0.7, -0.3), V(1.1, 0.78, 0.3)), desk, M4(x, 0, z, -a));
      b.add(boxGeo(V(-1.1, 0, 0.2), V(1.1, 0.7, 0.3)), desk, M4(x, 0, z, -a));
      for (const cx of [-0.55, 0.55]) b.add(boxGeo(V(cx - 0.22, 0, -0.95), V(cx + 0.22, 0.85, -0.55)), chair, M4(x, 0, z, -a));
    }
  }
  b.add(boxGeo(V(UX + 0.4, 0.74, UZ - 0.4), V(UX + 1.8, 0.8, UZ + 0.7)), desk);
  b.add(boxGeo(V(UX + 0.5, 0, UZ - 0.3), V(UX + 1.7, 0.74, UZ + 0.6)), desk);

  // ---- space: Earth, its air, the little planet ----
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 160, 80), twoTone(new THREE.MeshLambertMaterial({ map: earthTex() })));
  earth.position.set(...EARTH_C); earth.rotation.set(0.3, 1.2, 0.2); earth.receiveShadow = false; R.add(earth);
  const airMat = (c: string, k: number) => new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(c) }, k: { value: k } }, transparent: true, depthWrite: false, side: THREE.FrontSide,
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "uniform vec3 col; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(col, clamp(k * (0.06 + 2.4 * f * f * f * f), 0.0, 0.9)); }",
  });
  const earthAir = new THREE.Mesh(new THREE.SphereGeometry(AIR_R, 120, 60), airMat("#6fb0ff", 0.5));
  earthAir.position.set(...EARTH_C); earthAir.layers.set(NOINK); earthAir.renderOrder = 2; R.add(earthAir);
  const mini = new THREE.Mesh(new THREE.SphereGeometry(MINI_R, 64, 32), twoTone(new THREE.MeshLambertMaterial({ map: miniTex() })));
  mini.position.set(...MINI); mini.rotation.z = 0.2; mini.castShadow = true; mini.receiveShadow = true; R.add(mini);
  const mb = new Batch();
  for (const [a, s] of [[-0.55, 1], [0.8, 0.8], [2.4, 1.1], [3.6, 0.9], [-2.2, 1.0]] as const) {
    const up = V(Math.sin(a), Math.cos(a), 0), base = up.clone().multiplyScalar(MINI_R - 0.1).add(V(...MINI));
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up);
    const tr = new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 8); tr.translate(0, 0.8 * s, 0);
    const crown = new THREE.SphereGeometry(0.9 * s, 14, 10); crown.translate(0, 2.0 * s, 0);
    const m = new THREE.Matrix4().compose(base, q, V(1, 1, 1));
    mb.add(tr, mat("palmTrunk", { color: "#9a7a58" }), m); mb.add(crown, mat("oakLight", { color: "#4f9a3c" }), m);
  }
  mb.build(R);
  const miniAir = new THREE.Mesh(new THREE.SphereGeometry(MINI_AIR, 64, 32), airMat("#9fd0ff", 0.6));
  miniAir.position.set(...MINI); miniAir.layers.set(NOINK); miniAir.renderOrder = 2; R.add(miniAir);
  const ballMat = twoTone(new THREE.MeshLambertMaterial({ color: "#e0453c", emissive: "#000000" }));
  const balls = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 12), ballMat); m.castShadow = true; m.visible = false; R.add(m); return m; });

  b.build(R);

  // ---- posable ----
  const vg = vanguard(); vg.g.position.set(0, PAD_Y, 0); R.add(vg.g);
  const rk = r7(); rk.position.set(SX, 0.8, SZ); R.add(rk);
  const sput = sputnik(); R.add(sput);
  const sput2 = sputnik2(); R.add(sput2);
  const van = grapefruitSat(0.42); R.add(van);
  const spare = grapefruitSat(0.09, 1.9); spare.position.set(TABLE[0] - 0.15, 0.94 + 0.09, TABLE[2] + 0.05); R.add(spare);
  const yardDot = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(5, 5, 4), fog: false, depthWrite: false }));
  yardDot.layers.set(NOINK); R.add(yardDot);
  void stoneHD;
  return { rocket: vg.g, rocketMats: vg.mats, r7: rk, sput, sput2, van, balls, ballMat, miniAir, earthAir, yardDot, spare };
};
