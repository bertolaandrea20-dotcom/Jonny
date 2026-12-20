// Static and posable scenery for "Gigioland" (adapted from "Mayor Biscuit"), all procedural (no external models):
// the alpine town (cobbled square, gabled houses, the town hall with balcony and clock tower, bunting, fountain,
// voting counter, counting table, the street down to the river gorge with the unfinished bridge and a sleeping crane,
// the roadworks, pines and snowy mountains), the council chamber, the TV debate studio and the black limousine.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house } from "./build";
import type { V3 } from "./story";
import { ctex, rep, grassHD, stoneHD, beamHD, cobbleHD, roofHD, facadeHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { HALL_Z, BAL_Y, CH, STU, PLINTH, PLINTH_H, SHOP_X, DOOR, LINE_Z } from "./story";

const mat = (key: string, p: THREE.MeshLambertMaterialParameters) => lam(key, () => p);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1, pitch = 0, roll = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), V(sx, sy, sz));
const cyl = (r0: number, r1: number, h: number, seg = 24, open = false) => { const c = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); c.translate(0, h / 2, 0); return c; };
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const phong = (c: string, shin = 60, spec = "#ffffff") => twoTone(new THREE.MeshPhongMaterial({ color: c, specular: spec, shininess: shin }), 0.35);

// ---------------- painted textures ----------------
/** town hall clock face: cream dial, twelve tick marks, no numerals */
const clockTex = () => ctex("clockFace", 512, 512, (g) => {
  g.fillStyle = "#2a2430"; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.fill();
  g.fillStyle = "#f4ead2"; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.fill();
  g.strokeStyle = "#2a2430"; g.lineCap = "round";
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 10 : 20; g.beginPath(); g.moveTo(256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180); g.lineTo(256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212); g.stroke(); }
});
const clockHandsTex = () => ctex("clockHands", 512, 512, (g) => {
  g.strokeStyle = "#2a2430"; g.lineCap = "round";
  g.lineWidth = 22; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + 70, 256 - 90); g.stroke();
  g.lineWidth = 14; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 - 40, 256 - 150); g.stroke();
  g.fillStyle = "#2a2430"; g.beginPath(); g.arc(256, 256, 20, 0, 7); g.fill();
});
/** the town flag: green and white with a golden sunflower (fictional) */
const townFlagTex = () => ctex("townFlag", 480, 300, (g) => {
  g.fillStyle = "#2f7a4a"; g.fillRect(0, 0, 480, 150); g.fillStyle = "#f4f1ea"; g.fillRect(0, 150, 480, 150);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.fillStyle = "#f2b632"; g.beginPath(); g.ellipse(240 + Math.cos(a) * 52, 150 + Math.sin(a) * 52, 34, 14, a, 0, 7); g.fill(); }
  g.fillStyle = "#6a3e1e"; g.beginPath(); g.arc(240, 150, 40, 0, 7); g.fill();
});
/** wood panelling (lower) and cream plaster (upper) for the chamber, 1024 x 512 = 8 m x 4 m */
const panelTex = () => ctex("chamberWall", 1024, 640, (g, r) => {
  g.fillStyle = "#efe2c4"; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(200,180,140,${0.05 + 0.05 * r()})`; g.beginPath(); g.ellipse(r() * 1024, r() * 380, 20 + r() * 50, 10 + r() * 30, 0, 0, 7); g.fill(); }
  g.fillStyle = "#7a4a2c"; g.fillRect(0, 380, 1024, 260);
  g.fillStyle = "#5e3820"; g.fillRect(0, 372, 1024, 14);
  for (let i = 0; i < 8; i++) { g.strokeStyle = "#4e2e1a"; g.lineWidth = 6; g.strokeRect(i * 128 + 14, 404, 100, 210); g.fillStyle = "#87543a"; g.fillRect(i * 128 + 20, 410, 88, 198); }
});
const carpetTex = () => ctex("chamberCarpet", 512, 512, (g, r) => {
  g.fillStyle = "#7a2f36"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "#82353c" : "#702a31"; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.strokeStyle = "#c9a24a"; g.lineWidth = 6; g.strokeRect(40, 40, 432, 432);
});
/** portrait for the chamber wall: a mountain landscape in a gold frame */
const paintingTex = () => ctex("painting", 512, 384, (g) => {
  g.fillStyle = "#b8923a"; g.fillRect(0, 0, 512, 384);
  g.fillStyle = "#8fc0e8"; g.fillRect(28, 28, 456, 328);
  g.fillStyle = "#6a7a8a"; g.beginPath(); g.moveTo(28, 300); g.lineTo(170, 110); g.lineTo(300, 260); g.lineTo(380, 150); g.lineTo(484, 280); g.lineTo(484, 356); g.lineTo(28, 356); g.fill();
  g.fillStyle = "#f4f6fa"; g.beginPath(); g.moveTo(170, 110); g.lineTo(140, 150); g.lineTo(200, 150); g.fill();
  g.fillStyle = "#5a9a44"; g.fillRect(28, 300, 456, 56);
});
/** the line-up wall: pale grey-green with height lines every 25 cm, darker every metre (no numbers) */
const lineupTex = () => ctex("lineup", 1024, 640, (g) => {
  g.fillStyle = "#c9d3cc"; g.fillRect(0, 0, 1024, 640);
  for (let i = 1; i < 16; i++) { const y = 640 - i * 40; g.fillStyle = i % 4 ? "#7d8a84" : "#3e4a46"; g.fillRect(0, y - (i % 4 ? 2 : 4), 1024, i % 4 ? 4 : 8); }
});
/** the bakery window: loaves and baguettes on shelves behind glass */
const bakeryTex = () => ctex("bakeryWin", 768, 512, (g, r) => {
  g.fillStyle = "#4a3424"; g.fillRect(0, 0, 768, 512);
  g.fillStyle = "#f6dca0"; g.fillRect(20, 20, 728, 472);
  for (let sh = 0; sh < 3; sh++) {
    const y = 150 + sh * 150; g.fillStyle = "#8a5a36"; g.fillRect(20, y, 728, 16);
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 78 + r() * 10;
      if ((i + sh) % 3 === 0) { g.fillStyle = "#c98a3a"; g.beginPath(); g.ellipse(x, y - 30, 34, 28, 0, 0, 7); g.fill(); g.strokeStyle = "#5a3418"; g.lineWidth = 5; g.stroke(); }
      else { g.save(); g.translate(x, y - 50); g.rotate(-0.25 + r() * 0.1); g.fillStyle = "#d9934a"; g.beginPath(); g.ellipse(0, 0, 14, 52, 0, 0, 7); g.fill(); g.strokeStyle = "#5a3418"; g.lineWidth = 5; g.stroke();
        g.strokeStyle = "#f2d29a"; g.lineWidth = 4; for (const k of [-24, 0, 24]) { g.beginPath(); g.moveTo(-6, k + 6); g.lineTo(6, k - 6); g.stroke(); } g.restore(); }
    }
  }
  g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.moveTo(60, 20); g.lineTo(180, 20); g.lineTo(60, 260); g.fill();
});
const awningTex = () => ctex("awning", 512, 128, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#c8322b"; g.fillRect(i * 64, 0, 64, 128); }
});

// ---------------- reusable pieces ----------------
const pine = (b: Batch, x: number, y: number, z: number, s: number, k: number) => {
  const cols = ["#2f6a3e", "#33704a", "#2a5f38"];
  b.add(cyl(0.22 * s, 0.14 * s, 1.6 * s, 8), mat("pineTrunk", { color: "#6a4a32" }), M4(x, y, z));
  for (let i = 0; i < 3; i++) {
    const c = new THREE.ConeGeometry((2.0 - i * 0.5) * s, (3.0 - i * 0.4) * s, 10); c.translate(0, (2.6 + i * 1.5) * s, 0);
    b.add(c, mat("pine" + cols[(k + i) % 3], { color: cols[(k + i) % 3] }), M4(x, y, z, hh(k, i) * 3));
  }
};
const lamp = (b: Batch, x: number, z: number) => {
  b.add(cyl(0.07, 0.05, 3.6, 8), mat("iron", { color: "#2e3238" }), M4(x, 0, z));
  bx(b, mat("lantern", { color: "#f4e2a0" }), x - 0.18, 3.6, z - 0.18, x + 0.18, 4.0, z + 0.18);
  const c = new THREE.ConeGeometry(0.3, 0.25, 4); c.rotateY(Math.PI / 4); c.translate(0, 4.12, 0);
  b.add(c, mat("iron", { color: "#2e3238" }), M4(x, 0, z));
};
const bench = (b: Batch, x: number, z: number, yaw: number) => {
  const w = mat("benchWood", { color: "#8a5a36" }), ir = mat("iron", { color: "#2e3238" });
  b.add(boxGeo(V(-0.8, 0.42, -0.2), V(0.8, 0.48, 0.2)), w, M4(x, 0, z, yaw));
  b.add(boxGeo(V(-0.8, 0.55, 0.18), V(0.8, 0.85, 0.24)), w, M4(x, 0, z, yaw));
  for (const s of [-0.7, 0.7]) b.add(boxGeo(V(s - 0.04, 0, -0.2), V(s + 0.04, 0.85, 0.22)), ir, M4(x, 0, z, yaw));
};
/** a string of bunting between two points: coloured triangles hanging from a sagging line */
const bunting = (b: Batch, a: V3, c: V3, n: number) => {
  const cols = ["#e2453c", "#f2b632", "#3f8fd2", "#5aa83c", "#f4f1ea"];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, sag = 1.2 * Math.sin(Math.PI * u);
    const p = V(a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - sag, a[2] + (c[2] - a[2]) * u);
    const dir = V(c[0] - a[0], 0, c[2] - a[2]).normalize(), w = 0.28;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([p.x - dir.x * w, p.y, p.z - dir.z * w, p.x + dir.x * w, p.y, p.z + dir.z * w, p.x, p.y - 0.55, p.z], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.computeVertexNormals();
    const m = mat("bunt" + cols[i % 5], { color: cols[i % 5], side: THREE.DoubleSide });
    b.add(g, m);
  }
  const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((u) => V(a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 1.2 * Math.sin(Math.PI * u), a[2] + (c[2] - a[2]) * u))), 24, 0.015, 4);
  b.add(line, mat("rope", { color: "#3a3236" }));
};
const flag = (R: THREE.Object3D, x: number, y: number, z: number, w: number, yaw: number, tex: THREE.Texture) => {
  const f = new THREE.PlaneGeometry(w, w * 0.62, 12, 1);
  const p = f.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin((p.getX(i) / w + 0.5) * 6.5) * (p.getX(i) / w + 0.5));
  f.translate(w / 2, 0, 0); f.computeVertexNormals();
  const m = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = yaw; R.add(m);
};
export type Sets = { hands: THREE.Mesh; windows: THREE.MeshBasicMaterial[]; lampShade: THREE.MeshBasicMaterial; beam: THREE.Mesh };
/** ground height of the town: flat square, gentle rolls far out */
export const groundY = (x: number, z: number) => 0.6 * Math.sin(x * 0.05) * THREE.MathUtils.smoothstep(Math.hypot(x, z), 90, 160);

export const buildSets = (R: THREE.Object3D): Sets => {
  const b = new Batch();
  // ---- ground: grass with the gorge, cobbled square and street ----
  const gg = new THREE.PlaneGeometry(1000, 1000, 200, 200); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position as THREE.BufferAttribute, uv = gg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z)); uv.setXY(i, x / 6, z / 6); }
    gg.computeVertexNormals(); }
  b.add(gg, mat("grass", { map: rep(grassHD(), 1, 1) }));
  const cob = mat("cobble", { map: rep(cobbleHD(), 1, 1) });
  const flat = (x0: number, z0: number, x1: number, z1: number, m: THREE.Material, y = 0.03, s = 8) => {
    const q = new THREE.PlaneGeometry(x1 - x0, z1 - z0); q.rotateX(-Math.PI / 2);
    const uv = q.attributes.uv as THREE.BufferAttribute, p = q.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / s, (p.getZ(i) + (z0 + z1) / 2) / s);
    b.add(q, m, M4((x0 + x1) / 2, y, (z0 + z1) / 2));
  };
  flat(-22, -22, 22, HALL_Z + 1, cob);
  flat(-4, -90, 4, -22, cob); // the street south
  // ---- houses round the square and along the street ----
  let si = 0;
  const hrow = (x: number, z0: number, z1: number, yaw: number) => { for (let z = z0; z < z1; ) { const w = 6 + 2 * hh(si, 1); house(b, x, z + w / 2, yaw, w, 8, 7.5 + 3 * hh(si, 2), si++); z += w + 0.4; } };
  const hcol = (z: number, x0: number, x1: number, yaw: number) => { for (let x = x0; x < x1; ) { const w = 6 + 2 * hh(si, 1); house(b, x + w / 2, z, yaw, w, 8, 7.5 + 3 * hh(si, 2), si++); x += w + 0.4; } };
  hrow(-26, -21, 19, Math.PI / 2); hrow(26, -21, 19, -Math.PI / 2);
  hcol(-26, -22, -5, 0); hcol(-26, 5, 22, 0);
  hrow(-8, -56, -30, Math.PI / 2); hrow(8, -56, -30, -Math.PI / 2);
  hcol(24, -21, -10, Math.PI); hcol(24, 10, 21, Math.PI);
  // ---- town hall ----
  const hallSt = { wall: "#efe2c2", shutter: "#2f6a43", door: false };
  const hallFront = mat("hallFront", { map: facadeHD("hallFront", 18, 12, hallSt) });
  const stone = mat("hallStone", { map: rep(stoneHD(), 1, 1) });
  b.add(boxGeo(V(-9, 0, HALL_Z), V(9, 12, HALL_Z + 10)), stone);
  { const q = new THREE.PlaneGeometry(18, 12); q.translate(0, 6, 0); b.add(q, hallFront, M4(0, 0, HALL_Z - 0.02, Math.PI)); }
  bx(b, mat("trimStone", { color: "#efe3c8" }), -9.3, 11.6, HALL_Z - 0.3, 9.3, 12.1, HALL_Z + 10.3);
  bx(b, mat("trimStone", { color: "#efe3c8" }), -9.15, -0.05, HALL_Z - 0.15, 9.15, 0.6, HALL_Z + 10.15);
  { const r = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); r.rotateY(Math.PI / 4); r.scale(19.4, 5, 11.4); r.translate(0, 14.6, HALL_Z + 5);
    b.add(r, lam("roofHall", () => ({ map: roofHD("#b8644f") }))); }
  // clock tower
  bx(b, stone, -2.3, 12, HALL_Z + 0.6, 2.3, 21, HALL_Z + 5.2);
  bx(b, mat("trimStone", { color: "#efe3c8" }), -2.5, 20.8, HALL_Z + 0.4, 2.5, 21.3, HALL_Z + 5.4);
  { const r = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); r.rotateY(Math.PI / 4); r.scale(5.6, 5, 5.6); r.translate(0, 23.8, HALL_Z + 2.9);
    b.add(r, mat("towerRoof", { color: "#3f6a5a" })); }
  { const d = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshLambertMaterial({ map: clockTex() })); d.position.set(0, 17.6, HALL_Z + 0.58); d.rotation.y = Math.PI; R.add(d);
    const h = new THREE.Mesh(new THREE.CircleGeometry(1.6, 8), new THREE.MeshBasicMaterial({ map: clockHandsTex(), transparent: true })); h.position.set(0, 17.6, HALL_Z + 0.56); h.rotation.y = Math.PI; h.layers.set(NOINK); R.add(h); }
  // door under the balcony
  bx(b, mat("hallDoor", { color: "#5a3420" }), -1.2, 0, HALL_Z - 0.12, 1.2, 3.4, HALL_Z + 0.05);
  bx(b, mat("trimStone", { color: "#efe3c8" }), -1.5, 3.4, HALL_Z - 0.2, 1.5, 3.7, HALL_Z + 0.05);
  // balcony: slab, balusters, rail; the lectern for the mayor
  const bal = mat("balStone", { color: "#e8dcc2" });
  bx(b, bal, -3.2, BAL_Y - 0.25, HALL_Z - 1.7, 3.2, BAL_Y, HALL_Z);
  for (let i = 0; i <= 16; i++) { const x = -3.05 + i * 0.38; b.add(cyl(0.06, 0.06, 0.6, 8), bal, M4(x, BAL_Y, HALL_Z - 1.6)); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(cyl(0.06, 0.06, 0.6, 8), bal, M4(s * 3.05, BAL_Y, HALL_Z - 1.2 + i * 0.36));
  bx(b, bal, -3.2, BAL_Y + 0.6, HALL_Z - 1.72, 3.2, BAL_Y + 0.72, HALL_Z - 1.48);
  for (const s of [-1, 1]) bx(b, bal, s * 3.2 - 0.12, BAL_Y + 0.6, HALL_Z - 1.72, s * 3.2 + 0.12, BAL_Y + 0.72, HALL_Z);
  for (let i = 0; i < 4; i++) { const c = new THREE.ConeGeometry(0.25, 0.4, 12); c.rotateX(Math.PI); c.translate(-2.4 + i * 1.6, BAL_Y - 0.45, HALL_Z - 0.9); b.add(c, bal); }
  flag(R, -4.0, 9.6, HALL_Z - 1.4, 1.8, Math.PI * 0.85, townFlagTex()); flag(R, 4.0, 9.6, HALL_Z - 1.4, 1.8, Math.PI * 0.15, townFlagTex());
  for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8); p.rotateZ(s * 0.7); b.add(p, mat("pole", { color: "#d9d6cf" }), M4(s * 3.4, 8.8, HALL_Z - 0.8)); }
  // bunting across the square
  bunting(b, [-8.5, 10, HALL_Z - 0.2], [-22, 8, 2], 18); bunting(b, [8.5, 10, HALL_Z - 0.2], [22, 8, 2], 18);
  bunting(b, [-22, 8, -6], [22, 8, -6], 30);
  // ---- square furniture ----
  { const F: V3 = [-10, 0, -6];
    b.add(cyl(2.4, 2.4, 0.6, 40), stone, M4(F[0], 0, F[2]));
    const w = new THREE.CircleGeometry(2.2, 40); w.rotateX(-Math.PI / 2); b.add(w, mat("fountainWater", { color: "#6fb0d8" }), M4(F[0], 0.5, F[2]));
    b.add(cyl(0.35, 0.25, 1.8, 16), stone, M4(F[0], 0, F[2])); b.add(cyl(0.2, 0.9, 0.35, 24), stone, M4(F[0], 1.8, F[2])); }
  for (const [x, z] of [[-18, -18], [18, -18], [-18, 14], [18, 14], [-6, 16], [6, 16]]) lamp(b, x, z);
  for (const [x, z, y] of [[-17, -4, Math.PI / 2], [17, -4, -Math.PI / 2], [-13, -14, 0]]) bench(b, x, z, y);
  // ---- pines, mountains ----
  for (let i = 0, k = 0; i < 900 && k < 160; i++) {
    const a = hh(i, 7) * 6.28, d = 40 + 260 * hh(i, 8) ** 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 34 && z > -30 && z < 34) continue;
    if (Math.abs(x) < 13 && z < -20 && z > -100) continue;
    pine(b, x, groundY(x, z), z, 1.2 + 1.3 * hh(i, 9), k++);
  }
  b.build(R);
  const mb = new Batch();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.28 + 0.2 * hh(i, 11), d = 330 + 180 * hh(i, 12), h = 140 + 160 * hh(i, 13), r = h * (0.9 + 0.4 * hh(i, 14));
    const g = new THREE.ConeGeometry(r, h, 9, 4); g.translate(0, h / 2 - 8, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < p.count; j++) { const y = p.getY(j), k = 1 + 0.12 * Math.sin(j * 1.7 + i); p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); p.setY(j, y + 6 * Math.sin(j * 2.3)); }
    g.computeVertexNormals();
    mb.add(g, mat("mountain", { color: "#7f8f86" }), M4(Math.cos(a) * d, 0, Math.sin(a) * d, hh(i, 15) * 3));
    const c = new THREE.ConeGeometry(r * 0.32, h * 0.32, 9, 1); c.translate(0, h - 8 - h * 0.16 + 0.5, 0);
    mb.add(c, mat("snow", { color: "#f4f6fa" }), M4(Math.cos(a) * d, 0, Math.sin(a) * d, hh(i, 15) * 3));
  }
  mb.build(R, false);

  // ---- council chamber (walls and ceiling cast no shadows) ----
  const [CX, , CZ] = CH;
  const cb = new Batch();
  { const f = new THREE.PlaneGeometry(14, 14); f.rotateX(-Math.PI / 2); cb.add(f, mat("chamberFloor", { map: rep(beamHD(), 3, 3) }), M4(CX, 0, CZ)); }
  { const f = new THREE.PlaneGeometry(6, 10); f.rotateX(-Math.PI / 2); cb.add(f, mat("chamberCarpet", { map: rep(carpetTex(), 1, 1.6) }), M4(CX, 0.01, CZ - 0.5)); }
  const wallM = mat("chamberWall", { map: rep(panelTex(), 1, 1), side: THREE.DoubleSide });
  const wall = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0), q = new THREE.PlaneGeometry(L, 5.5); q.translate(0, 2.75, 0);
    const uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 8, uv.getY(i));
    cb.add(q, wallM, M4((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z0 - z1, x1 - x0))); };
  wall(CX - 7, CZ + 7, CX + 7, CZ + 7); wall(CX + 7, CZ - 7, CX - 7, CZ - 7); wall(CX - 7, CZ - 7, CX - 7, CZ + 7); wall(CX + 7, CZ + 7, CX + 7, CZ - 7);
  { const c = new THREE.PlaneGeometry(14, 14); c.rotateX(Math.PI / 2); cb.add(c, mat("ceiling", { color: "#f2ead8" }), M4(CX, 5.5, CZ)); }
  cb.build(R, false);
  const k = new Batch();
  const tw = mat("councilTable", { color: "#6a3e24" });
  bx(k, tw, CX - 1.0, 0.72, CZ - 4.2, CX + 1.0, 0.78, CZ + 2.7);
  bx(k, mat("baize", { color: "#3f6a4a" }), CX - 0.85, 0.781, CZ - 4.05, CX + 0.85, 0.785, CZ + 2.55);
  for (const [sx, sz] of [[-1, -4], [1, -4], [1, 2.5], [-1, 2.5], [-1, -0.8], [1, -0.8]]) bx(k, tw, CX + sx * 0.9 - 0.05, 0, CZ + sz - 0.05, CX + sx * 0.9 + 0.05, 0.72, CZ + sz + 0.05);
  const chairM = mat("chairWood", { color: "#5a3420" }), velvet = mat("velvet", { color: "#c8402e" }), gold = mat("gold", { color: "#d9b04a" });
  for (const sx of [-1, 1]) for (const z of [-3.2, -1.6, 0, 1.4]) {
    const x = CX + sx * 1.55;
    bx(k, chairM, x - 0.25, 0.44, CZ + z - 0.25, x + 0.25, 0.5, CZ + z + 0.25);
    bx(k, chairM, x + sx * 0.22 - 0.04, 0.5, CZ + z - 0.25, x + sx * 0.22 + 0.04, 1.15, CZ + z + 0.25);
    for (const [ax, az] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]) bx(k, chairM, x + ax - 0.03, 0, CZ + z + az - 0.03, x + ax + 0.03, 0.44, CZ + z + az + 0.03);
  }
  // the mayor's chair: far too big
  bx(k, chairM, CX - 0.7, 0, CZ + 3.1, CX + 0.7, 0.86, CZ + 4.5);
  bx(k, velvet, CX - 0.62, 0.86, CZ + 3.15, CX + 0.62, 0.96, CZ + 4.35);
  bx(k, velvet, CX - 0.62, 0.96, CZ + 4.3, CX + 0.62, 3.1, CZ + 4.5);
  bx(k, chairM, CX - 0.72, 0.9, CZ + 4.45, CX + 0.72, 3.3, CZ + 4.6);
  for (const s of [-1, 1]) bx(k, chairM, CX + s * 0.68 - 0.08, 0.96, CZ + 3.15, CX + s * 0.68 + 0.08, 1.45, CZ + 4.4);
  { const c = new THREE.SphereGeometry(0.32, 20, 12); c.scale(1.35, 0.3, 1.1); k.add(c, gold, M4(CX, 3.32, CZ + 4.52)); }
  { const c = new THREE.SphereGeometry(1, 20, 10); c.scale(0.42, 0.08, 0.36); k.add(c, mat("cushion", { color: "#c23a44" }), M4(CX, 0.99, CZ + 3.6)); }
  for (const s of [-1, 1]) { const t = new THREE.SphereGeometry(0.035, 8, 6); k.add(t, gold, M4(CX + s * 0.4, 0.99, CZ + 3.25)); }
  // easel with a chart
  for (const [dx, dz, r] of [[-0.35, 0, 0.12], [0.35, 0, -0.12], [0, 0.35, 0]]) { const l = new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6); l.translate(0, 1.05, 0); k.add(l, chairM, M4(CX - 2.6 + dx, 0, CZ + 2.2 + dz, 0, 1, 1, 1, dz ? -0.2 : 0, r)); }
  { const ch = ctex("easelChart", 384, 288, (g) => { g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, 384, 288); g.fillStyle = "#e2453c"; g.fillRect(40, 180, 60, 80); g.fillStyle = "#f2b632"; g.fillRect(130, 120, 60, 140); g.fillStyle = "#3f8fd2"; g.fillRect(220, 60, 60, 200); g.strokeStyle = "#2a2028"; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 20); g.lineTo(30, 262); g.lineTo(360, 262); g.stroke(); });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshLambertMaterial({ map: ch })); q.position.set(CX - 2.6, 1.55, CZ + 2.12); q.rotation.set(0, Math.PI + 0.35, 0); R.add(q); }
  // paintings, windows, flag stand
  { const pm = new THREE.MeshLambertMaterial({ map: paintingTex() });
    for (const [x, z, y] of [[CX - 6.95, CZ - 1, Math.PI / 2], [CX + 6.95, CZ - 2.5, -Math.PI / 2], [CX - 3.6, CZ + 6.95, Math.PI]] as const) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), pm); q.position.set(x, 2.9, z); q.rotation.y = y; R.add(q); } }
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.1) });
  for (const z of [-4, 0.5]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), winMat); q.position.set(CX - 6.96, 2.6, CZ + z); q.rotation.y = Math.PI / 2; q.layers.set(NOINK); R.add(q);
    bx(k, mat("winFrame", { color: "#f2ead8" }), CX - 6.99, 2.6 - 0.04, CZ + z - 0.8, CX - 6.9, 2.6 + 0.04, CZ + z + 0.8); bx(k, mat("winFrame", { color: "#f2ead8" }), CX - 6.99, 1.4, CZ + z - 0.04, CX - 6.9, 3.8, CZ + z + 0.04); }
  { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), winMat); q.position.set(CX + 6.96, 2.6, CZ + 5.0); q.rotation.y = -Math.PI / 2; q.layers.set(NOINK); R.add(q); }
  k.add(cyl(0.03, 0.03, 2.6, 8), gold, M4(CX + 2.2, 0, CZ + 6.2)); flag(R, CX + 2.23, 2.2, CZ + 6.2, 1.0, Math.PI * 1.1, townFlagTex());
  // wall clock above the chair
  { const d = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshLambertMaterial({ map: clockTex() })); d.position.set(CX, 4.3, CZ + 6.95); d.rotation.y = Math.PI; R.add(d);
    k.add(new THREE.TorusGeometry(0.62, 0.05, 8, 40), gold, M4(CX, 4.3, CZ + 6.94)); }
  const hands = new THREE.Mesh(new THREE.CircleGeometry(0.6, 8), new THREE.MeshBasicMaterial({ map: clockHandsTex(), transparent: true }));
  hands.position.set(CX, 4.3, CZ + 6.92); hands.rotation.y = Math.PI; hands.layers.set(NOINK); R.add(hands);
  // the rubber stamp
  k.add(cyl(0.09, 0.09, 0.06, 16), mat("stampBase", { color: "#2a2028" }), M4(CX + 0.5, 0.785, CZ + 2.25));
  k.add(cyl(0.03, 0.03, 0.12, 8), mat("stampStem", { color: "#d9b04a" }), M4(CX + 0.5, 0.845, CZ + 2.25));
  { const s = new THREE.SphereGeometry(0.06, 12, 8); k.add(s, mat("stampKnob", { color: "#a8323a" }), M4(CX + 0.5, 0.98, CZ + 2.25)); }
  k.build(R);
  // ---- the statue plinth (the bronze Gigio is a card, cast.ts) ----
  { const pb = new Batch(), st2 = mat("plinthStone", { map: rep(stoneHD(), 1, 1) }), tr = mat("trimStone", { color: "#efe3c8" });
    const [px, , pz] = PLINTH;
    bx(pb, tr, px - 1.6, 0, pz - 1.6, px + 1.6, 0.35, pz + 1.6);
    bx(pb, st2, px - 1.25, 0.35, pz - 1.25, px + 1.25, PLINTH_H - 0.3, pz + 1.25, 2);
    bx(pb, tr, px - 1.4, PLINTH_H - 0.3, pz - 1.4, px + 1.4, PLINTH_H, pz + 1.4);
    bx(pb, mat("plaque", { color: "#8a5a2a" }), px - 0.6, 0.85, pz - 1.27, px + 0.6, 1.35, pz - 1.25);
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { pb.add(cyl(0.12, 0.1, 0.9, 10), mat("iron", { color: "#2e3238" }), M4(px + dx, 0, pz + dz)); }
    pb.build(R); }
  // ---- the bakery: shop front on the west row (window, door, striped awning) ----
  { const bb = new Batch(), x = SHOP_X, dz = DOOR[2];
    bx(bb, mat("shopFrame", { color: "#6a3e24" }), x - 0.05, 0.4, dz - 4.3, x + 0.12, 3.3, dz + 0.9);
    { const q = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.1), new THREE.MeshLambertMaterial({ map: bakeryTex() })); q.position.set(x + 0.14, 1.75, dz - 2.4); q.rotation.y = Math.PI / 2; R.add(q); }
    bx(bb, mat("shopDoor", { color: "#2a1c16" }), x + 0.1, 0.0, dz - 0.6, x + 0.16, 2.5, dz + 0.6);
    bx(bb, mat("trimStone", { color: "#efe3c8" }), x + 0.1, 2.5, dz - 0.75, x + 0.2, 2.65, dz + 0.75);
    const aw = new THREE.PlaneGeometry(6.0, 1.4); aw.rotateX(-Math.PI / 2); aw.rotateY(Math.PI / 2); aw.rotateZ(-0.45);
    bb.add(aw, mat("awning", { map: awningTex(), side: THREE.DoubleSide }), M4(x + 0.65, 3.05, dz - 1.7));
    bb.add(cyl(0.3, 0.3, 0.08, 20), mat("signBoard", { color: "#e9c25a" }), M4(x + 0.6, 3.75, dz + 1.4, 0, 1, 1, 1, 0, Math.PI / 2));
    bb.build(R); }

  // ---- the interrogation room ----
  const [SX, , SZ] = STU;
  const sb = new Batch();
  { const f = new THREE.PlaneGeometry(12, 12); f.rotateX(-Math.PI / 2); sb.add(f, mat("roomFloor", { map: rep(beamHD(), 3, 3) }), M4(SX, 0, SZ)); }
  { const q = new THREE.PlaneGeometry(9, 4.2); q.translate(0, 2.1, 0); sb.add(q, mat("lineup", { map: lineupTex() }), M4(SX, 0, LINE_Z + 0.5, Math.PI)); }
  const rw = mat("roomWall", { color: "#7f8f8a", side: THREE.DoubleSide });
  for (const s2 of [-1, 1]) { const q = new THREE.PlaneGeometry(12, 4.2); q.translate(0, 2.1, 0); sb.add(q, rw, M4(SX + s2 * 4.5, 0, SZ - 2.8, s2 * Math.PI / 2)); }
  { const c = new THREE.PlaneGeometry(9, 12); c.rotateX(Math.PI / 2); sb.add(c, mat("roomCeil", { color: "#4a524e" }), M4(SX, 4.2, SZ - 2.8)); }
  sb.build(R, false);
  const tb = new Batch();
  const tw2 = mat("roomTable", { color: "#6a6e74" });
  bx(tb, tw2, SX - 3.9, 0.74, SZ - 0.4, SX - 2.3, 0.8, SZ + 0.4);
  for (const [sx, sz] of [[-3.8, -0.3], [-2.4, -0.3], [-2.4, 0.3], [-3.8, 0.3]]) bx(tb, tw2, SX + sx - 0.04, 0, SZ + sz - 0.04, SX + sx + 0.04, 0.74, SZ + sz + 0.04);
  tb.add(cyl(0.12, 0.12, 0.03, 16), mat("iron", { color: "#2e3238" }), M4(SX - 2.6, 0.8, SZ + 0.2));
  tb.add(cyl(0.015, 0.015, 0.45, 6), mat("iron", { color: "#2e3238" }), M4(SX - 2.6, 0.8, SZ + 0.2, 0, 1, 1, 1, 0.3));
  tb.build(R);
  const lampShade = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 0.9) });
  { const sh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 20, 1, true), new THREE.MeshLambertMaterial({ color: "#2e3238", side: THREE.DoubleSide })); sh.position.set(SX - 2.6, 1.3, SZ + 0.34); sh.rotation.x = -1.2; R.add(sh);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), lampShade); bulb.position.set(SX - 2.6, 1.27, SZ + 0.38); bulb.layers.set(NOINK); R.add(bulb); }
  // the lamp beam (posable: aimed at Ennio in shot 11)
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.0, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.95, 0.7), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -1.5, 0); beam.layers.set(NOINK); beam.visible = false; R.add(beam);
  { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), lampShade); bulb.position.set(SX, 3.6, SZ + 1.2); bulb.layers.set(NOINK); R.add(bulb);
    const cord = new THREE.Mesh(cyl(0.008, 0.008, 0.6, 4), new THREE.MeshLambertMaterial({ color: "#1c1a20" })); cord.position.set(SX, 3.6, SZ + 1.2); R.add(cord); }
  void BAL_Y; void SZ;
  return { hands, windows: [winMat], lampShade, beam };
};
