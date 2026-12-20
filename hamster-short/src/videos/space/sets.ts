// Static and posable scenery for "Mayor Biscuit", all procedural (no external models):
// the alpine town (cobbled square, gabled houses, the town hall with balcony and clock tower, bunting, fountain,
// voting counter, counting table, the street down to the river gorge with the unfinished bridge and a sleeping crane,
// the roadworks, pines and snowy mountains), the council chamber, the TV debate studio and the black limousine.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house } from "./build";
import type { V3 } from "./story";
import { ctex, rep, grassHD, stoneHD, beamHD, cobbleHD, roofHD, facadeHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { HALL_Z, BAL_Y, BIS, POLL, TALLY, SOAP, BIN, ROAD, GORGE_Z, GORGE_W, CH, DESK, BIS_DESK, STU, POD_B, POD_R, POD_H, WHEEL } from "./story";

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
/** the re-election banner: a pie chart, 94 % gold, 6 % grey, on a deep red cloth, no text */
const pieTex = () => ctex("pieBanner", 512, 640, (g) => {
  g.fillStyle = "#9a2a32"; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "#e9c25a"; g.fillRect(0, 0, 512, 26); g.fillRect(0, 614, 512, 26);
  g.fillStyle = "#f4ecd8"; g.beginPath(); g.arc(256, 320, 200, 0, 7); g.fill();
  g.fillStyle = "#f2b632"; g.beginPath(); g.moveTo(256, 320); g.arc(256, 320, 184, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.94); g.closePath(); g.fill();
  g.fillStyle = "#9a9590"; g.beginPath(); g.moveTo(256, 320); g.arc(256, 320, 184, -Math.PI / 2 + Math.PI * 2 * 0.94, Math.PI * 1.5); g.closePath(); g.fill();
  g.strokeStyle = "#2a2028"; g.lineWidth = 8; g.beginPath(); g.arc(256, 320, 184, 0, 7); g.stroke();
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
const paperTex = () => ctex("paperStack", 256, 512, (g, r) => {
  g.fillStyle = "#f4f0e4"; g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 6) { g.fillStyle = r() < 0.3 ? "#d8d0bc" : "#e8e2d2"; g.fillRect(0, y, 256, 2); }
  for (let i = 0; i < 10; i++) { g.fillStyle = ["#e9c25a", "#9fc4e8", "#f2a0a0"][i % 3]; g.fillRect(r() * 200, r() * 512, 50, 4); }
});
/** a heap of ballots: white slips with little hamster doodles (no text) */
const ballotHeapTex = () => ctex("ballotHeap", 1024, 1024, (g, r) => {
  g.fillStyle = "#e6e0d0"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) {
    const x = r() * 1024, y = r() * 1024, a = r() * 6.28;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = r() < 0.15 ? "#f2e7c8" : "#fbfaf4"; g.strokeStyle = "#8a8070"; g.lineWidth = 2;
    g.fillRect(-36, -24, 72, 48); g.strokeRect(-36, -24, 72, 48);
    g.fillStyle = "#e09a4a"; g.beginPath(); g.arc(8, 0, 11, 0, 7); g.fill();
    g.fillStyle = "#2a2028"; g.fillRect(-28, -14, 16, 3); g.fillRect(-28, -4, 12, 3);
    g.restore();
  }
});
/** studio backdrop: deep blue to violet, soft light circles, a big ring motif */
const studioTex = () => ctex("studioBack", 2048, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#1a1f5a"); gr.addColorStop(1, "#4a2a7a");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 70; i++) { const x = r() * 2048, y = r() * 300, s = 6 + r() * 26; const rg = g.createRadialGradient(x, y, 0, x, y, s); rg.addColorStop(0, "rgba(160,200,255,0.8)"); rg.addColorStop(1, "rgba(160,200,255,0)"); g.fillStyle = rg; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  g.strokeStyle = "rgba(120,190,255,0.55)"; g.lineWidth = 10;
  for (const R of [150, 190]) { g.beginPath(); g.arc(1024, 260, R, 0, 7); g.stroke(); }
  g.fillStyle = "#e2453c"; g.fillRect(0, 440, 2048, 22); g.fillStyle = "#f2f2f2"; g.fillRect(0, 462, 2048, 8);
});
const studioFloorTex = () => ctex("studioFloor", 512, 512, (g) => {
  g.fillStyle = "#23264a"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#343a6a"; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
});
/** portrait for the chamber wall: a mountain landscape in a gold frame */
const paintingTex = () => ctex("painting", 512, 384, (g) => {
  g.fillStyle = "#b8923a"; g.fillRect(0, 0, 512, 384);
  g.fillStyle = "#8fc0e8"; g.fillRect(28, 28, 456, 328);
  g.fillStyle = "#6a7a8a"; g.beginPath(); g.moveTo(28, 300); g.lineTo(170, 110); g.lineTo(300, 260); g.lineTo(380, 150); g.lineTo(484, 280); g.lineTo(484, 356); g.lineTo(28, 356); g.fill();
  g.fillStyle = "#f4f6fa"; g.beginPath(); g.moveTo(170, 110); g.lineTo(140, 150); g.lineTo(200, 150); g.fill();
  g.fillStyle = "#5a9a44"; g.fillRect(28, 300, 456, 56);
});
const stripeTex = () => ctex("barrier", 512, 64, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#d8322b"; g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 64); g.lineTo(i * 64 - 32, 64); g.fill(); }
});
const asphaltTex = () => ctex("asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#77726a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? "#7f7a72" : "#6e6962"; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.fillStyle = "#f2efe6"; g.fillRect(0, 250, 140, 12); g.fillRect(256, 250, 140, 12);
});
const rockTex = () => stoneHD("rockHD", ["#9a948a", "#8a857c", "#a8a296", "#7e7a72"], "#5e5a54");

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
/** simple lattice tower (crane mast) */
const mast = (b: Batch, x: number, z: number, w: number, h: number, m: THREE.Material, step = 2.0) => {
  const t = 0.09;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(b, m, x + sx * w / 2 - t, 0, z + sz * w / 2 - t, x + sx * w / 2 + t, h, z + sz * w / 2 + t);
  for (let y = step; y < h; y += step) for (const s of [-1, 1]) {
    bx(b, m, x - w / 2, y - 0.05, z + s * w / 2 - 0.05, x + w / 2, y + 0.05, z + s * w / 2 + 0.05);
    bx(b, m, x + s * w / 2 - 0.05, y - 0.05, z - w / 2, x + s * w / 2 + 0.05, y + 0.05, z + w / 2);
    const d = new THREE.BoxGeometry(0.07, Math.hypot(w, step), 0.07); d.rotateZ(Math.atan2(w, step) * s);
    b.add(d, m, M4(x, y - step / 2, z + s * w / 2));
  }
};
const cone = (b: Batch, x: number, z: number) => {
  b.add(cyl(0.2, 0.03, 0.62, 16), mat("cone", { color: "#f07a2a" }), M4(x, 0, z));
  b.add(cyl(0.14, 0.1, 0.14, 16), mat("coneBand", { color: "#f4f1ea" }), M4(x, 0.28, z));
  bx(b, mat("coneBase", { color: "#e0652a" }), x - 0.24, 0, z - 0.24, x + 0.24, 0.04, z + 0.24);
};

export type Sets = {
  pile: THREE.Mesh; tower: THREE.Group; hands: THREE.Mesh; banner: THREE.Mesh; wheel: THREE.Group; limo: THREE.Group;
  headlights: THREE.MeshBasicMaterial; windows: THREE.MeshBasicMaterial[]; lampShade: THREE.MeshBasicMaterial; cups: THREE.Group;
};
/** ground height of the town: flat, with the river gorge cut across at GORGE_Z */
export const groundY = (x: number, z: number) => {
  const d = Math.abs(z - GORGE_Z);
  const cut = 1 - THREE.MathUtils.smoothstep(d, GORGE_W - 3, GORGE_W + 2);
  return -10 * cut + 0.6 * Math.sin(x * 0.05) * THREE.MathUtils.smoothstep(Math.hypot(x, z), 90, 160);
};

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
  flat(-4, -GORGE_W - 2 + GORGE_Z + 2 * GORGE_W + 4, 4, -22, cob); // street to the gorge
  flat(22, ROAD[2] - 2.2, 70, ROAD[2] + 2.2, mat("asphalt", { map: rep(asphaltTex(), 1, 1) }), 0.04, 6);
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
  const wood = mat("lectern", { color: "#7a4a2c" });
  bx(b, wood, BIS[0] - 0.4, BAL_Y, BIS[2] - 0.22, BIS[0] + 0.4, BIS[1] - 0.02, BIS[2] + 0.3);
  bx(b, mat("lecternTop", { color: "#5e3820" }), BIS[0] - 0.45, BIS[1] - 0.04, BIS[2] - 0.27, BIS[0] + 0.45, BIS[1], BIS[2] + 0.34);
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
  // voting counter with partitions, ballot box on the counting table
  const counter = mat("counterWood", { color: "#9a6a42" });
  bx(b, counter, POLL[0] - 1.1, 0, POLL[2] - 0.4, POLL[0] + 1.1, 1.0, POLL[2] + 0.4);
  bx(b, mat("counterTop", { color: "#c9a06a" }), POLL[0] - 1.15, 1.0, POLL[2] - 0.45, POLL[0] + 1.15, 1.05, POLL[2] + 0.45);
  for (const s of [-1, 1]) bx(b, mat("booth", { color: "#3f6fb5" }), POLL[0] + s * 1.1 - 0.03, 1.05, POLL[2] - 0.45, POLL[0] + s * 1.1 + 0.03, 1.85, POLL[2] + 0.45);
  bx(b, mat("booth", { color: "#3f6fb5" }), POLL[0] - 1.15, 1.85, POLL[2] - 0.45, POLL[0] + 1.15, 1.92, POLL[2] + 0.45);
  bx(b, mat("curtain", { color: "#c25a5a" }), POLL[0] - 1.1, 1.05, POLL[2] + 1.6, POLL[0] + 1.1, 2.3, POLL[2] + 1.65);
  const table = mat("tableTop", { color: "#8a6a4a" });
  bx(b, table, TALLY[0] - 1.1, 0.76, TALLY[2] - 0.5, TALLY[0] + 1.1, 0.82, TALLY[2] + 0.5);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(b, mat("tableLeg", { color: "#5a4632" }), TALLY[0] + sx * 1.0 - 0.04, 0, TALLY[2] + sz * 0.42 - 0.04, TALLY[0] + sx * 1.0 + 0.04, 0.76, TALLY[2] + sz * 0.42 + 0.04);
  bx(b, mat("ballotBox", { color: "#2f5a9a" }), TALLY[0] - 0.75, 0.82, TALLY[2] - 0.2, TALLY[0] - 0.3, 1.22, TALLY[2] + 0.2);
  bx(b, mat("slot", { color: "#1a1a22" }), TALLY[0] - 0.62, 1.22, TALLY[2] - 0.03, TALLY[0] - 0.43, 1.225, TALLY[2] + 0.03);
  bx(b, mat("crate", { color: "#a8784a" }), SOAP[0] - 0.4, 0, SOAP[2] - 0.35, SOAP[0] + 0.4, 0.6, SOAP[2] + 0.35);
  // the empty bin
  b.add(cyl(0.28, 0.3, 0.8, 24, true), mat("binGreen", { color: "#3f7a4a", side: THREE.DoubleSide }), M4(BIN[0], 0, BIN[2]));
  { const d = new THREE.CircleGeometry(0.27, 24); d.rotateX(-Math.PI / 2); b.add(d, mat("binIn", { color: "#26302a" }), M4(BIN[0], 0.08, BIN[2])); }
  { const t = new THREE.TorusGeometry(0.3, 0.025, 6, 24); t.rotateX(Math.PI / 2); b.add(t, mat("iron", { color: "#2e3238" }), M4(BIN[0], 0.8, BIN[2])); }
  b.add(cyl(0.04, 0.04, 0.5, 8), mat("iron", { color: "#2e3238" }), M4(BIN[0] + 0.33, 0.3, BIN[2]));
  // ---- the roadworks: barrier, cones, a bucket (nothing dug up) ----
  for (const x of [26.5, 29.5, 32.5, 35.5]) cone(b, x, ROAD[2] + 1.5);
  { const bar = mat("barrier", { map: stripeTex() });
    for (const x of [27.5, 31.5]) { bx(b, bar, x, 0.75, ROAD[2] + 2.0, x + 3, 1.0, ROAD[2] + 2.06); for (const e of [0.1, 2.9]) bx(b, mat("iron", { color: "#2e3238" }), x + e - 0.04, 0, ROAD[2] + 1.98, x + e + 0.04, 1.0, ROAD[2] + 2.08); } }
  b.add(cyl(0.2, 0.17, 0.38, 16), mat("bucket", { color: "#e8c040" }), M4(ROAD[0] + 0.6, 0, ROAD[2] + 0.4));
  // ---- the gorge: rocks, the unfinished bridge, the sleeping crane ----
  const rock = mat("rock", { map: rep(rockTex(), 1, 1) });
  const n = GORGE_Z + GORGE_W, s0 = GORGE_Z - GORGE_W;
  bx(b, rock, -3.2, -10, n - 1.5, 3.2, 0.05, n + 2, 3);
  bx(b, rock, -3.2, -10, s0 - 2, 3.2, 0.05, s0 + 1.5, 3);
  const conc = mat("concrete", { color: "#a8a49a" });
  bx(b, conc, -2.6, -0.45, n - 9.2, 2.6, 0.06, n);
  bx(b, conc, -0.6, -10, n - 5.2, 0.6, -0.45, n - 3.8);
  bx(b, conc, -0.6, -10, s0 + 4.4, 0.6, -5.2, s0 + 5.8);
  for (let i = 0; i < 7; i++) b.add(cyl(0.025, 0.025, 0.8, 5), mat("rebar", { color: "#7a4a32" }), M4(-2.2 + i * 0.73, -0.4, n - 9.2, 0, 1, 1, 1, Math.PI / 2 + 0.2 * hh(i)));
  for (let i = 0; i < 40; i++) { const x = (hh(i, 3) - 0.5) * 120, z = GORGE_Z + (hh(i, 4) - 0.5) * 2 * (GORGE_W - 2); const r = 0.6 + 1.6 * hh(i, 5); const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1, 0.6, 1); b.add(g, rock, M4(x, groundY(x, z) + 0.2, z, hh(i, 6) * 3)); }
  const crane = mat("craneYellow", { color: "#e8b02a" });
  const CX0 = -7;
  mast(b, CX0, n + 4, 1.4, 18, crane);
  bx(b, crane, CX0 - 0.4, 18, n + 4 - 1, CX0 + 0.4, 18.6, n + 4 - 24);
  bx(b, crane, CX0 - 0.4, 18, n + 4 + 0.6, CX0 + 0.4, 18.6, n + 4 + 7);
  bx(b, mat("craneWeight", { color: "#8a8680" }), CX0 - 0.7, 16.6, n + 4 + 5, CX0 + 0.7, 18, n + 4 + 7);
  bx(b, mat("craneCab", { color: "#f2f1ea" }), CX0 + 0.4, 16.2, n + 4 - 0.8, CX0 + 1.5, 17.8, n + 4 + 0.8);
  bx(b, mat("craneGlass", { color: "#5a7a9a" }), CX0 + 1.5, 16.9, n + 4 - 0.6, CX0 + 1.55, 17.6, n + 4 + 0.6);
  b.add(cyl(0.02, 0.02, 12, 4), mat("rope", { color: "#3a3236" }), M4(CX0, 6, n + 4 - 21));
  bx(b, conc, CX0 - 0.5, 4.9, n + 4 - 21.5, CX0 + 0.5, 6, n + 4 - 20.5);
  // ---- pines, mountains ----
  for (let i = 0, k = 0; i < 900 && k < 160; i++) {
    const a = hh(i, 7) * 6.28, d = 40 + 260 * hh(i, 8) ** 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 34 && z > -30 && z < 34) continue;
    if (Math.abs(x) < 13 && z < -20 && z > -100) continue;
    if (Math.abs(z - GORGE_Z) < GORGE_W + 1) continue;
    if (z > ROAD[2] - 5 && z < ROAD[2] + 5 && x > 20 && x < 75) continue;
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
  // the phone desk
  bx(k, tw, DESK[0] - 0.8, 0.74, DESK[2] - 0.45, DESK[0] + 0.8, 0.8, DESK[2] + 0.45);
  bx(k, tw, DESK[0] - 0.78, 0, DESK[2] - 0.42, DESK[0] - 0.3, 0.74, DESK[2] + 0.42);
  bx(k, tw, DESK[0] + 0.3, 0, DESK[2] - 0.42, DESK[0] + 0.78, 0.74, DESK[2] + 0.42);
  const red = mat("phoneRed", { color: "#c8322b" });
  { const base = new THREE.CylinderGeometry(0.1, 0.13, 0.09, 20); base.scale(1.3, 1, 1); base.translate(0, 0.045, 0); k.add(base, red, M4(DESK[0] - 0.05, 0.8, DESK[2])); }
  { const h = new THREE.CapsuleGeometry(0.035, 0.22, 6, 12); h.rotateZ(Math.PI / 2); k.add(h, red, M4(DESK[0] - 0.05, 0.93, DESK[2])); }
  k.add(new THREE.TorusGeometry(0.045, 0.012, 6, 16), mat("dial", { color: "#f2f1ea" }), M4(DESK[0] - 0.05, 0.86, DESK[2] - 0.1, 0, 1, 1, 1, -0.6));
  { const c = new THREE.SphereGeometry(1, 16, 8); c.scale(0.2, 0.05, 0.16); k.add(c, mat("cushion", { color: "#c23a44" }), M4(BIS_DESK[0], 0.8, BIS_DESK[2])); }
  k.add(cyl(0.08, 0.08, 0.03, 16), gold, M4(DESK[0] - 0.6, 0.8, DESK[2] + 0.25)); k.add(cyl(0.015, 0.015, 0.4, 6), gold, M4(DESK[0] - 0.6, 0.8, DESK[2] + 0.25));
  const lampShade = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.85, 0.5) });
  { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.18, 20, 1, true), lampShade); sh.position.set(DESK[0] - 0.6, 1.25, DESK[2] + 0.25); sh.layers.set(NOINK); R.add(sh); }
  const cups = new THREE.Group();
  { const cg = cyl(0.04, 0.045, 0.09, 12); const cm = mat("cup", { color: "#f4f1ea" });
    for (const [x, z] of [[-0.6, -2.9], [0.6, -1.5], [-0.6, 0.1], [0.6, 1.3], [-0.55, -1.6]]) { const m = new THREE.Mesh(cg, cm); m.position.set(CX + x, 0.785, CZ + z); m.castShadow = true; cups.add(m); } }
  R.add(cups);
  k.build(R);
  // the paper tower (posable)
  const tower = new THREE.Group();
  { const pm = mat("paperStack", { map: paperTex() });
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(boxGeo(V(-0.22, 0, -0.16), V(0.22, 1, 0.16)), pm); m.position.set((i - 1) * 0.47, 0, 0); m.rotation.y = 0.08 * (i - 1); m.castShadow = true; m.receiveShadow = true; tower.add(m); } }
  tower.position.set(CX, 0.785, CZ + 2.2); R.add(tower);

  // ---- TV studio ----
  const [SX, , SZ] = STU;
  const sb = new Batch();
  { const f = new THREE.PlaneGeometry(30, 30); f.rotateX(-Math.PI / 2); sb.add(f, mat("studioFloor", { map: rep(studioFloorTex(), 6, 6) }), M4(SX, 0, SZ)); }
  sb.build(R, false);
  { const g = new THREE.CylinderGeometry(9, 9, 7, 64, 1, true, -Math.PI * 0.62, Math.PI * 1.24); g.translate(0, 3.5, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: studioTex(), side: THREE.BackSide, color: new THREE.Color(1.15, 1.15, 1.2) }));
    m.position.set(SX, 0, SZ - 3); m.layers.set(NOINK); R.add(m);
    const c = new THREE.Mesh(new THREE.CircleGeometry(9.2, 48), new THREE.MeshBasicMaterial({ color: "#0e1030" })); c.rotation.x = Math.PI / 2; c.position.set(SX, 7, SZ - 3); R.add(c); }
  const st = new Batch();
  const pod = (P: V3, col: string) => {
    bx(st, mat("podBody", { color: "#e8e4dc" }), P[0] - 0.45, 0, P[2] - 0.3, P[0] + 0.45, POD_H, P[2] + 0.3);
    bx(st, mat("pod" + col, { color: col }), P[0] - 0.46, 0.35, P[2] - 0.31, P[0] + 0.46, 0.75, P[2] - 0.29);
    bx(st, mat("podTop", { color: "#3a3a48" }), P[0] - 0.5, POD_H - 0.04, P[2] - 0.34, P[0] + 0.5, POD_H, P[2] + 0.34);
    const s: [number, number][] = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.05 : 0.12; s.push([Math.cos(a) * r, -Math.sin(a) * r]); }
    const sg = new THREE.ShapeGeometry(new THREE.Shape(s.map(([x, y]) => new THREE.Vector2(x, y)))); st.add(sg, mat("starGold", { color: "#f2c443" }), M4(P[0], 0.55, P[2] - 0.315, Math.PI));
  };
  pod(POD_R, "#c8322b"); pod(POD_B, "#2f5a9a");
  st.add(cyl(0.012, 0.012, 0.35, 6), mat("iron", { color: "#2e3238" }), M4(POD_R[0], POD_H, POD_R[2] - 0.2, 0, 1, 1, 1, -0.4));
  { const s = new THREE.SphereGeometry(0.035, 12, 8); s.scale(1, 1.4, 1); st.add(s, mat("micHead", { color: "#2a2a30" }), M4(POD_R[0], POD_H + 0.33, POD_R[2] - 0.33)); }
  { const c = new THREE.SphereGeometry(1, 16, 8); c.scale(0.2, 0.05, 0.16); st.add(c, mat("cushion", { color: "#c23a44" }), M4(POD_B[0], POD_H, POD_B[2])); }
  for (const x of [-4, -1.3, 1.3, 4]) {
    if (Math.abs(x) > 2) st.add(cyl(0.06, 0.06, 5.2, 8), mat("iron", { color: "#2e3238" }), M4(SX + x * 1.6, 0, SZ + 5));
    const can = new THREE.CylinderGeometry(0.18, 0.22, 0.45, 14); can.rotateX(Math.PI / 2 - 0.5); st.add(can, mat("canLight", { color: "#2a2a30" }), M4(SX + x, 4.6, SZ - 4.2));
  }
  bx(st, mat("iron", { color: "#2e3238" }), SX - 5, 4.85, SZ - 4.25, SX + 5, 4.95, SZ - 4.15);
  st.build(R);
  // the hamster wheel (posable): two rims, rungs, a stand
  const wheel = new THREE.Group();
  { const wm = phong("#c9ccd4", 80), r = 0.3;
    for (const z of [-0.07, 0.07]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 48), wm); t.position.z = z; wheel.add(t); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 4), wm); c.rotation.x = Math.PI / 2; c.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); wheel.add(c); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, r, 4), wm); c.position.set(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0.07); c.rotation.z = a - Math.PI / 2; wheel.add(c); }
    wheel.children.forEach((c) => { c.castShadow = true; }); }
  const wheelStand = new THREE.Group();
  { const wm = phong("#9aa0ac", 40);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), wm); l.position.set(s * 0.12, -0.17, 0.1); l.rotation.z = s * 0.45; wheelStand.add(l); }
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), wm); ax.rotation.x = Math.PI / 2; ax.position.z = 0.1; wheelStand.add(ax); }
  const wheelG = new THREE.Group(); wheelG.add(wheel, wheelStand); wheelG.position.set(...WHEEL); wheel.name = "spin"; R.add(wheelG);
  void SZ;

  // ---- posable town things ----
  const pile = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat("ballotHeap", { map: rep(ballotHeapTex(), 2, 1) }));
  pile.position.set(TALLY[0], 0.8, TALLY[2]); pile.castShadow = true; pile.receiveShadow = true; R.add(pile);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.25), new THREE.MeshBasicMaterial({ map: pieTex(), color: new THREE.Color(0.92, 0.9, 0.88) }));
  banner.position.set(0, 9.0, HALL_Z - 0.06); banner.rotation.y = Math.PI; R.add(banner);
  // the black limousine (posable)
  const limo = new THREE.Group();
  const headlights = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.15, 0.9) });
  { const body = phong("#16161c", 90, "#8890a0"), glass = phong("#20283a", 120, "#c0d0ff"), chrome = phong("#d8dce4", 120);
    const lb = new Batch();
    bx(lb, body, -3.0, 0.32, -0.95, 3.0, 1.05, 0.95);
    bx(lb, body, -1.7, 1.05, -0.85, 1.6, 1.6, 0.85);
    bx(lb, glass, -1.6, 1.08, -0.87, 1.5, 1.52, 0.87);
    bx(lb, body, -1.65, 1.08, -0.9, -1.45, 1.55, 0.9); bx(lb, body, -0.1, 1.08, -0.9, 0.1, 1.55, 0.9);
    bx(lb, chrome, 2.98, 0.45, -0.6, 3.05, 0.85, 0.6);
    bx(lb, chrome, -3.05, 0.38, -0.95, 3.05, 0.45, 0.95);
    for (const [x, z] of [[-2.0, -0.9], [-2.0, 0.9], [2.0, -0.9], [2.0, 0.9]]) { const w = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20); w.rotateX(Math.PI / 2); lb.add(w, mat("tyre", { color: "#18181c" }), M4(x, 0.36, z)); const h = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 16); h.rotateX(Math.PI / 2); lb.add(h, chrome, M4(x, 0.36, z)); }
    lb.build(limo);
    for (const z of [-0.6, 0.6]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), headlights); h.position.set(3.06, 0.72, z); h.rotation.y = Math.PI / 2; h.layers.set(NOINK); limo.add(h); }
    for (const z of [-0.7, 0.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4), chrome); p.position.set(2.7, 1.25, z); limo.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), new THREE.MeshBasicMaterial({ map: townFlagTex(), side: THREE.DoubleSide })); f.position.set(2.56, 1.38, z); limo.add(f); } }
  R.add(limo);
  void cone; void BAL_Y;
  return { pile, tower, hands, banner, wheel: wheelG, limo, headlights, windows: [winMat], lampShade, cups };
};
