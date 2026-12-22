// Scenery for "Princess Matilde": the meadow, the moat with the drawbridge, Matilde's pink castle (curtain wall,
// corner towers, her tall tower with the balcony, the keep, the gate with a posable door), pines and mountains, and the
// grey "wrong castle" far away (x = -3000). All procedural.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house } from "./build";
import type { V3 } from "./story";
import { ctex, rep, grassHD, stoneHD, beamHD, cobbleHD, roofHD, facadeHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { CW, TOWER, BAL, WRONG, DOOR_HINGE } from "./story";

const mat = (key: string, p: THREE.MeshLambertMaterialParameters) => lam(key, () => p);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1, pitch = 0, roll = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), V(sx, sy, sz));
const cyl = (r0: number, r1: number, h: number, seg = 24, open = false) => { const c = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); c.translate(0, h / 2, 0); return c; };
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const phong = (c: string, shin = 60, spec = "#ffffff") => twoTone(new THREE.MeshPhongMaterial({ color: c, specular: spec, shininess: shin }), 0.35);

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

const pennantTex = () => ctex("pennant", 256, 128, (g) => { g.fillStyle = "#f27ab0"; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 64); g.lineTo(0, 128); g.closePath(); g.fill(); g.fillStyle = "#f2c443"; g.beginPath(); g.arc(60, 64, 22, 0, 6.3); g.fill(); });
const greyFlagTex = () => ctex("greyFlag", 256, 160, (g) => { g.fillStyle = "#3a4a6a"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#c9ccd2"; g.fillRect(0, 64, 256, 32); });

export type Sets = { hands: THREE.Mesh; windows: THREE.MeshBasicMaterial[]; lampShade: THREE.MeshBasicMaterial; beam: THREE.Mesh; door: THREE.Object3D };
/** ground height: flat meadow, gentle rolls far out */
export const groundY = (x: number, z: number) => 0.6 * Math.sin(x * 0.05) * THREE.MathUtils.smoothstep(Math.hypot(x, z), 90, 160);

/** a round tower with a cone roof, a few dark slit windows, a pennant on top */
const tower = (b: Batch, R: THREE.Object3D, x: number, z: number, r: number, h: number, wall: THREE.Material, roofCol: string, ring: THREE.Material, pen = true) => {
  b.add(cyl(r, r, h, 32), wall, M4(x, 0, z));
  b.add(cyl(r + 0.35, r + 0.35, 0.6, 32), ring, M4(x, h - 0.3, z));
  const c = new THREE.ConeGeometry(r + 0.5, r * 2.6, 32); c.translate(0, h + 0.3 + r * 1.3, 0); b.add(c, mat("roof" + roofCol, { color: roofCol }), M4(x, 0, z));
  const dark = mat("slit", { color: "#2a2438" });
  for (let k = 0; k < 3; k++) { const y = h * (0.35 + 0.22 * k), a = -Math.PI / 2 + (k - 1) * 0.5;
    b.add(boxGeo(V(-0.18, -0.5, -0.1), V(0.18, 0.5, 0.1)), dark, M4(x + Math.cos(a) * r, y, z + Math.sin(a) * r, -a + Math.PI / 2)); }
  b.add(cyl(0.05, 0.05, 2.2, 6), mat("pole", { color: "#d9d6cf" }), M4(x, h + 0.3 + r * 2.6 - 0.2, z));
  if (pen) flag(R, x, h + r * 2.6 + 1.6, z, 1.6, Math.PI * 0.9, pennantTex());
};
/** crenellations along a wall top from (x0, z) to (x1, z) */
const merlons = (b: Batch, m: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number) => {
  for (let x = x0; x < x1 - 0.4; x += 1.4) bx(b, m, x, y, z0, x + 0.8, y + 0.9, z1);
};

export const buildSets = (R: THREE.Object3D): Sets => {
  const b = new Batch();
  // ---- ground: meadow, a dirt path to the drawbridge, flowers ----
  const gg = new THREE.PlaneGeometry(1000, 1000, 200, 200); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position as THREE.BufferAttribute, uv = gg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z)); uv.setXY(i, x / 6, z / 6); }
    gg.computeVertexNormals(); }
  b.add(gg, mat("grass", { map: rep(grassHD(), 1, 1) }));
  const flat = (x0: number, z0: number, x1: number, z1: number, m: THREE.Material, y = 0.03, s = 8) => {
    const q = new THREE.PlaneGeometry(x1 - x0, z1 - z0); q.rotateX(-Math.PI / 2);
    const uv = q.attributes.uv as THREE.BufferAttribute, p = q.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / s, (p.getZ(i) + (z0 + z1) / 2) / s);
    b.add(q, m, M4((x0 + x1) / 2, y, (z0 + z1) / 2));
  };
  flat(-1.8, -60, 1.8, 13.4, mat("path", { map: rep(cobbleHD(), 1, 1), color: "#e8d2b0" }));
  const fcols = ["#f27ab0", "#ffffff", "#f2b632", "#e2453c", "#b48ae0"];
  for (let i = 0; i < 700; i++) {
    const x = (hh(i, 31) - 0.5) * 70, z = -30 + hh(i, 32) * 43;
    if (Math.abs(x) < 2.2) continue;
    const c = fcols[i % 5], s = 0.07 + 0.05 * hh(i, 33);
    b.add(new THREE.SphereGeometry(s, 6, 4), mat("flower" + c, { color: c }), M4(x, 0.12, z));
    b.add(cyl(0.012, 0.012, 0.12, 4), mat("stem", { color: "#3f8a3a" }), M4(x, 0, z));
  }
  // ---- moat: stone kerbs either side (the water strip itself is laid by world.ts) ----
  const kerb = mat("kerb", { map: rep(stoneHD(), 1, 1), color: "#d8cfc8" });
  bx(b, kerb, -60, 0, 13.4, 60, 0.35, 14.0); bx(b, kerb, -60, 0, 18.0, 60, 0.35, 18.6);
  // ---- drawbridge ----
  const plank = mat("plank", { map: rep(beamHD(), 1, 1) });
  bx(b, plank, -1.7, 0.2, 13.6, 1.7, 0.42, CW);
  for (const sx of [-1, 1]) { const ch = new THREE.CylinderGeometry(0.04, 0.04, 7.8, 6); ch.rotateX(-0.82); b.add(ch, mat("iron", { color: "#2e3238" }), M4(sx * 1.6, 3.1, 16.9)); }
  // ---- Matilde's castle ----
  const pink = mat("pinkStone", { map: rep(stoneHD("stonePink", ["#f6d6dc", "#efc8d0", "#f8e0e4", "#e9bfc8"], "#c99aa6"), 1, 1) });
  const ring = mat("whiteTrim", { color: "#f7f1ea" });
  const WH = 6.5;
  // curtain wall with a gate gap
  for (const [x0, x1] of [[-15, -1.9], [1.9, 15]]) { bx(b, pink, x0, 0, CW, x1, WH, CW + 2.2); merlons(b, pink, x0, x1, CW - 0.05, CW + 0.5, WH); }
  bx(b, pink, -1.9, 4.4, CW, 1.9, WH, CW + 2.2); merlons(b, pink, -1.9, 1.9, CW - 0.05, CW + 0.5, WH);
  bx(b, ring, -2.1, 4.2, CW - 0.12, 2.1, 4.5, CW + 0.05);
  bx(b, mat("gateDark", { color: "#2a2032" }), -1.9, 0, CW + 0.9, 1.9, 4.4, CW + 1.0);
  // keep and the central tall tower
  bx(b, pink, -5, 0, CW + 3, 5, 12, CW + 10); merlons(b, pink, -5, 5, CW + 2.95, CW + 3.5, 12);
  for (let i = 0; i < 4; i++) bx(b, mat("winArch", { color: "#3a3256" }), -3.6 + i * 2.2, 7.6, CW + 2.9, -2.8 + i * 2.2, 9.6, CW + 3.0);
  tower(b, R, 0, CW + 7, 2.2, 20, pink, "#5a6ad2", ring);
  // corner towers and Matilde's tower (the balcony faces the meadow)
  tower(b, R, -15.5, CW + 1.2, 2.6, 11, pink, "#5a6ad2", ring);
  tower(b, R, 15.5, CW + 1.2, 2.6, 11, pink, "#5a6ad2", ring);
  tower(b, R, TOWER[0], TOWER[2], 3, 16, pink, "#e85a9a", ring);
  tower(b, R, 8, CW + 2.5, 2.2, 13, pink, "#5a6ad2", ring);
  { const [bx0, by, bz] = BAL;
    bx(b, ring, bx0 - 1.6, by - 0.3, bz - 1.0, bx0 + 1.6, by, TOWER[2] - 2.6);
    for (let i = 0; i <= 10; i++) b.add(cyl(0.06, 0.06, 0.75, 8), ring, M4(bx0 - 1.5 + i * 0.3, by, bz - 0.9));
    bx(b, ring, bx0 - 1.6, by + 0.75, bz - 1.02, bx0 + 1.6, by + 0.87, bz - 0.8);
    for (const sx of [-1, 1]) bx(b, ring, bx0 + sx * 1.6 - 0.1, by + 0.75, bz - 1.02, bx0 + sx * 1.6 + 0.1, by + 0.87, TOWER[2] - 2.6);
    for (let i = 0; i < 3; i++) { const c = new THREE.ConeGeometry(0.3, 0.5, 12); c.rotateX(Math.PI); c.translate(bx0 - 1 + i, by - 0.55, bz - 0.4); b.add(c, ring); }
    // arched doorway behind her
    bx(b, mat("winArch", { color: "#3a3256" }), bx0 - 0.7, by, TOWER[2] - 3.05, bx0 + 0.7, by + 2.3, TOWER[2] - 2.95);
    for (let i = 0; i < 6; i++) { const c = new THREE.SphereGeometry(0.16, 8, 6); b.add(c, mat("flower" + fcols[i % 5], { color: fcols[i % 5] }), M4(bx0 - 1.3 + i * 0.52, by + 0.92, bz - 0.92)); }
  }
  // ---- pines, mountains ----
  for (let i = 0, k = 0; i < 900 && k < 160; i++) {
    const a = hh(i, 7) * 6.28, d = 40 + 260 * hh(i, 8) ** 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 30 && z > -40 && z < 40) continue;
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
  // ---- the gate door (posable: swings inward about its left hinge) ----
  const door = new THREE.Group(); door.position.set(DOOR_HINGE[0], 0, DOOR_HINGE[2]);
  { const dm = new THREE.Mesh(boxGeo(V(0, 0, 0), V(3.6, 4.3, 0.18)), mat("doorWood", { map: rep(beamHD(), 1, 1), color: "#b07a4a" }));
    door.add(dm);
    for (const y of [0.9, 3.3]) { const s = new THREE.Mesh(boxGeo(V(0.1, y, -0.04), V(3.5, y + 0.18, 0)), mat("iron", { color: "#2e3238" })); door.add(s); }
    const k = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), mat("gold", { color: "#d9b04a" })); k.position.set(2.6, 1.9, -0.06); door.add(k); }
  door.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  R.add(door);

  // ---- the wrong castle: grey, stern, far away ----
  const [WX, , WZ] = WRONG;
  const wb = new Batch();
  { const q = new THREE.PlaneGeometry(400, 400, 4, 4); q.rotateX(-Math.PI / 2); const uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 66, uv.getY(i) * 66); wb.add(q, mat("grass", { map: rep(grassHD(), 1, 1) }), M4(WX, 0, WZ)); }
  const grey = mat("greyStone", { map: rep(stoneHD("stoneGrey", ["#a8a8ac", "#9a9aa0", "#b4b4b8", "#8f9096"], "#6a6a72"), 1, 1) });
  const gtrim = mat("greyTrim", { color: "#8a8c94" });
  bx(wb, grey, WX - 14, 0, WZ + 10, WX + 14, 9, WZ + 14); merlons(wb, grey, WX - 14, WX + 14, WZ + 9.95, WZ + 10.5, 9);
  tower(wb, R, WX - 8, WZ + 11, 2.6, 15, grey, "#4a4f5c", gtrim, false); tower(wb, R, WX + 8, WZ + 11, 2.6, 15, grey, "#4a4f5c", gtrim, false);
  { const by = 5.2;
    bx(wb, gtrim, WX - 3, by - 0.3, WZ + 8.2, WX + 3, by, WZ + 10);
    for (let i = 0; i <= 18; i++) wb.add(cyl(0.06, 0.06, 0.8, 8), gtrim, M4(WX - 2.9 + i * 0.32, by, WZ + 8.3));
    bx(wb, gtrim, WX - 3, by + 0.8, WZ + 8.18, WX + 3, by + 0.92, WZ + 8.42);
    bx(wb, mat("winArch2", { color: "#2a2a34" }), WX - 0.9, by, WZ + 9.92, WX + 0.9, by + 2.6, WZ + 10.0); }
  for (let i = 0; i < 40; i++) { const a = hh(i, 41) * 6.28, d = 30 + 120 * hh(i, 42); pine(wb, WX + Math.cos(a) * d, 0, WZ + 30 + Math.sin(a) * d * 0.6, 1.4 + hh(i, 43), i); }
  wb.build(R);
  flag(R, WX - 8, 15 + 2.6 * 2.6 + 1.6, WZ + 11, 2.0, Math.PI * 0.9, greyFlagTex());

  // unused posables kept for world.ts
  const hands = new THREE.Mesh(new THREE.CircleGeometry(0.01, 3), new THREE.MeshBasicMaterial()); hands.visible = false; R.add(hands);
  const beam = new THREE.Mesh(new THREE.CircleGeometry(0.01, 3), new THREE.MeshBasicMaterial()); beam.visible = false; R.add(beam);
  return { hands, windows: [], lampShade: new THREE.MeshBasicMaterial(), beam, door };
};
