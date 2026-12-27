// Galletica — procedural 3D models rendered to transparent cut-outs.
// Everything here is generated from code (no external models or textures).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------------------------------------------------------------- utils */
function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const noise = (seed) => new SimplexNoise({ random: rng(seed) });
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const col = (hex) => new THREE.Color(hex);
const TAU = Math.PI * 2;

function fbm2(n, x, y, oct = 3) {
  let a = 0, f = 1, amp = 1, sum = 0;
  for (let i = 0; i < oct; i++) { a += amp * n.noise(x * f, y * f); sum += amp; f *= 2.03; amp *= 0.5; }
  return a / sum;
}
function fbm3(n, x, y, z, oct = 3) {
  let a = 0, f = 1, amp = 1, sum = 0;
  for (let i = 0; i < oct; i++) { a += amp * n.noise3d(x * f, y * f, z * f); sum += amp; f *= 2.03; amp *= 0.5; }
  return a / sum;
}
function icoBase(detail) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  return mergeVertices(g);
}
function setColors(g, arr) { g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); }
function planarUV(g, scale = 1) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * scale; uv[i * 2 + 1] = p.getZ(i) * scale + p.getY(i) * 0.35 * scale; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function sphereUV(g, scale = 1) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv[i * 2] = (x + z * 0.7) * scale; uv[i * 2 + 1] = (y + z * 0.4) * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Tileable fractal noise texture (4D simplex on a torus), used as bump / roughness detail.
const texCache = {};
function noiseTex(key, size, seed, octaves) {
  if (texCache[key]) return texCache[key];
  const n = noise(seed), data = new Float32Array(size * size);
  let mn = Infinity, mx = -Infinity;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i / size) * TAU, v = (j / size) * TAU;
    let s = 0;
    for (const [f, a] of octaves) {
      const R = f / TAU;
      s += a * n.noise4d(Math.cos(u) * R, Math.sin(u) * R, Math.cos(v) * R, Math.sin(v) * R);
    }
    data[j * size + i] = s; if (s < mn) mn = s; if (s > mx) mx = s;
  }
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
  for (let k = 0; k < size * size; k++) {
    const v = ((data[k] - mn) / (mx - mn)) * 255;
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v; img.data[k * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  texCache[key] = t;
  return t;
}
const grainTex = () => noiseTex('grain', 512, 11, [[6, 0.6], [24, 0.5], [96, 0.45], [192, 0.3]]);
const sugarTex = () => noiseTex('sugar', 512, 23, [[48, 0.4], [160, 0.6], [256, 0.5]]);

/* ------------------------------------------------------------ materials */
const M = {
  dough: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, bumpMap: grainTex(), bumpScale: 2.2 }),
  darkChoc: () => new THREE.MeshPhysicalMaterial({ color: col('#3a1c11'), roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
  darkChocFacet: () => new THREE.MeshPhysicalMaterial({ color: col('#3d1e12'), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, flatShading: true }),
  whiteChoc: () => new THREE.MeshPhysicalMaterial({ color: col('#f2e5c9'), roughness: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  whiteChocFacet: () => new THREE.MeshPhysicalMaterial({ color: col('#f3e6cb'), roughness: 0.4, clearcoat: 0.35, flatShading: true }),
  cranberry: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.45 }),
  sugar: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: col('#ffffff'), bumpMap: sugarTex(), bumpScale: 3 }),
  icing: () => new THREE.MeshPhysicalMaterial({ color: col('#fff7ea'), roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.15 }),
  glazeRing: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, bumpMap: grainTex(), bumpScale: 2 }),
  orangeGlaze: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
  heart: () => new THREE.MeshPhysicalMaterial({ color: col('#a3171d'), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
  pecan: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.2, bumpMap: grainTex(), bumpScale: 1.5 }),
};
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

/* ---------------------------------------------------------- chunk / bits */
function blobGeo(seed, detail, amp, freq, sx, sy, sz) {
  const n = noise(seed), g = icoBase(detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + amp * n.noise3d(x * freq, y * freq, z * freq) + amp * 0.35 * n.noise3d(x * freq * 2.7 + 9, y * freq * 2.7, z * freq * 2.7);
    p.setXYZ(i, x * d * sx, y * d * sy, z * d * sz);
  }
  g.computeVertexNormals();
  return g;
}
function cranberryGeo(seed, s = 1) {
  const n = noise(seed), g = icoBase(4), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const a = col('#55071a'), b = col('#801024'), d = col('#33030c'), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w = n.noise3d(x * 3.2, y * 3.2, z * 3.2), w2 = n.noise3d(x * 8 + 4, y * 8, z * 8);
    const dd = 1 + 0.2 * w + 0.1 * w2 - 0.1 * Math.abs(n.noise3d(x * 7, y * 7, z * 7)) + 0.04 * n.noise3d(x * 14, y * 14, z * 14);
    p.setXYZ(i, x * dd * 1.0 * s, y * dd * 0.52 * s, z * dd * 0.78 * s);
    tmp.copy(a).lerp(b, clamp01(0.5 + w * 0.8)).lerp(d, clamp01(-w2 * 0.9));
    c.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  setColors(g, c); g.computeVertexNormals();
  return g;
}

/* -------------------------------------------------------------- cookie */
// A drop cookie: flat bottom, rounded rim, lumpy cracked top, optional bite.
function makeCookie(o = {}) {
  const {
    seed = 1, R = 1, T = 0.25, detail = 80,
    dough = ['#e2ab66', '#c48443', '#8f4d1f'], crack = '#f0cb8f',
    chunks = 16, chunkKinds = ['dark'], bite = null, chunkScale = 1,
  } = o;
  const n = noise(seed), n2 = noise(seed + 101), n3 = noise(seed + 202);
  const g = icoBase(detail), p = g.attributes.position, colors = new Float32Array(p.count * 3);
  const cL = col(dough[0]), cM = col(dough[1]), cD = col(dough[2]), cC = col(crack), tmp = new THREE.Color();
  const biteF = (th) => {
    if (!bite) return 0;
    let d = 0;
    for (const k of [-1, 0, 1]) {
      const c = bite.angle + k * 0.32, dth = Math.atan2(Math.sin(th - c), Math.cos(th - c));
      const w = 0.24;
      if (Math.abs(dth) < w) d = Math.max(d, Math.sqrt(1 - (dth / w) ** 2) * bite.depth * (k === 0 ? 1 : 0.82));
    }
    return d;
  };
  const edgeR = (th) => 1 + 0.045 * n.noise(Math.cos(th) * 1.2 + 5, Math.sin(th) * 1.2 + 5)
    + 0.02 * n.noise(Math.cos(th) * 3.4, Math.sin(th) * 3.4) - biteF(th);
  const top = (x, z, rho) => {
    const base = T * Math.pow(Math.max(0, 1 - Math.pow(rho, 2.3)), 1 / 2.3);
    const w = 1 - smooth(0.72, 1.0, rho) * 0.75;
    const lump = T * (0.24 * fbm2(n2, x * 1.7, z * 1.7, 3) + 0.08 * fbm2(n3, x * 5.2, z * 5.2, 2)) * w;
    const ridge = 1 - Math.abs(n.noise(x * 1.45 + 11, z * 1.45 - 7));
    const ridge2 = 1 - Math.abs(n3.noise(x * 2.6 - 3, z * 2.6 + 8));
    const crackF = Math.max(smooth(0.9, 0.985, ridge), smooth(0.93, 0.99, ridge2) * 0.7) * w;
    return { y: base + lump - T * 0.2 * crackF, crackF, lump };
  };
  const warp = (x, z) => 0.03 * n3.noise(x * 0.6 + 3, z * 0.6 - 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rho = Math.min(1, Math.hypot(x, z)), th = Math.atan2(z, x), er = edgeR(th);
    let yy, crackF = 0, lump = 0;
    if (y >= 0) { const t = top(x, z, rho); yy = t.y; crackF = t.crackF; lump = t.lump; }
    else yy = -T * 0.5 * Math.pow(Math.max(0, 1 - Math.pow(rho, 7)), 1 / 7) + 0.008 * n.noise(x * 3, z * 3);
    p.setXYZ(i, x * er * R, (yy + warp(x, z)) * R, z * er * R);
    // colour
    const edge = smooth(0.6, 1.0, rho);
    const bitten = bite ? smooth(0.0, 0.05, biteF(th)) * smooth(0.82, 0.98, rho) : 0;
    const mott = 0.5 + 0.5 * n2.noise(x * 3.5 + 1, z * 3.5);
    tmp.copy(cL).lerp(cM, clamp01(edge * 0.75 + (y < 0 ? 0.7 : 0) + Math.max(0, -lump / T) * 1.4 + mott * 0.28));
    tmp.lerp(cD, clamp01((rho - 0.9) * 4 * (y < 0 ? 1.4 : 0.6) + (y < -0.2 ? 0.45 : 0)));
    tmp.lerp(cC, crackF * 0.75);
    if (n3.noise(x * 26, z * 26 + y * 9) > 0.7) tmp.lerp(cD, 0.3);
    if (bitten > 0) tmp.lerp(col('#e7c089'), bitten * 0.85).lerp(cM, bitten * 0.25 * (0.5 + 0.5 * n.noise(x * 30, y * 30)));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  setColors(g, colors); g.computeVertexNormals(); planarUV(g, 1.6);
  const group = new THREE.Group();
  group.add(mesh(g, M.dough()));
  // chunks on the surface
  const surf = (X, Z) => {
    const th = Math.atan2(Z, X), er = edgeR(th), x = X / er / R, z = Z / er / R;
    const rho = Math.min(1, Math.hypot(x, z));
    return (top(x, z, rho).y + warp(x, z)) * R;
  };
  const r = rng(seed * 7 + 3), placed = [];
  let tries = 0;
  const mats = { dark: M.darkChoc(), white: M.whiteChoc(), cran: M.cranberry() };
  while (placed.length < chunks && tries++ < 800) {
    const a = r() * TAU, rr = Math.sqrt(r()) * 0.84 * R;
    const X = Math.cos(a) * rr, Z = Math.sin(a) * rr;
    if (bite && biteF(a) > 0 && rr > 0.55 * R) continue;
    if (placed.some((q) => Math.hypot(q[0] - X, q[1] - Z) < 0.24 * R * chunkScale)) continue;
    placed.push([X, Z]);
    const kind = chunkKinds[placed.length % chunkKinds.length];
    const s = (0.085 + r() * 0.06) * R * chunkScale;
    let gg;
    if (kind === 'cran') gg = cranberryGeo(seed * 31 + placed.length, s * 1.05);
    else gg = blobGeo(seed * 13 + placed.length, 2, 0.32, 1.25, s * (0.9 + r() * 0.5), s * (0.55 + r() * 0.3), s * (0.8 + r() * 0.4));
    const m = mesh(gg, mats[kind]);
    m.position.set(X, surf(X, Z) + s * 0.12, Z);
    m.rotation.set((r() - 0.5) * 0.5, r() * TAU, (r() - 0.5) * 0.5);
    group.add(m);
  }
  group.userData.surf = surf;
  return group;
}

/* -------------------------------------------------------------- besito */
function makeBall(o = {}) {
  const { seed = 4, r = 0.42, detail = 48 } = o;
  const n = noise(seed), n2 = noise(seed + 5);
  const g = icoBase(detail), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const sugar = col('#f8f3ea'), sugar2 = col('#efe6d6'), dough = col('#dcb27c'), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let d = 1 + 0.055 * n.noise3d(x * 1.6, y * 1.6, z * 1.6) + 0.02 * n2.noise3d(x * 5, y * 5, z * 5);
    let yy = y * d;
    if (yy < -0.62) yy = -0.62 + (yy + 0.62) * 0.25; // flat-ish base
    p.setXYZ(i, x * d * r, yy * r, z * d * r);
    const bare = smooth(0.42, 0.85, n2.noise3d(x * 2.4 + 3, y * 2.4, z * 2.4)) * 0.55 + (y < -0.5 ? 0.25 : 0);
    tmp.copy(sugar).lerp(sugar2, clamp01(0.5 + 0.5 * n.noise3d(x * 7, y * 7, z * 7)) * 0.6).lerp(dough, bare);
    c.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  setColors(g, c); g.computeVertexNormals(); sphereUV(g, 1.4);
  return mesh(g, M.sugar());
}
function makePecan(seed = 8, s = 1) {
  const n = noise(seed), g = icoBase(28), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const a = col('#9a5a2c'), b = col('#6b3618'), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ridges = Math.sin(x * 11 + n.noise(x * 2, z * 2) * 2.2);
    const groove = Math.exp(-((z / 0.13) ** 2)) * (y > 0 ? 1 : 0.2);
    const d = 1 + 0.07 * ridges * (y > -0.2 ? 1 : 0.3) - 0.22 * groove + 0.04 * n.noise3d(x * 4, y * 4, z * 4);
    p.setXYZ(i, x * d * s, y * d * 0.42 * s, z * d * 0.56 * s);
    tmp.copy(a).lerp(b, clamp01(0.45 - ridges * 0.45 + groove * 0.6));
    c.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  setColors(g, c); g.computeVertexNormals(); sphereUV(g, 1.2);
  return mesh(g, M.pecan());
}

/* ------------------------------------------------------------ abracito */
function makeRing(o = {}) {
  const { seed = 3, R = 0.58, r = 0.2, scale = 1 } = o;
  const n = noise(seed), n2 = noise(seed + 9), n3 = noise(seed + 19);
  const build = () => { let g = new THREE.TorusGeometry(R, r, 64, 200); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.rotateX(-Math.PI / 2); return g; };
  const g = build(), gl = build();
  const p = g.attributes.position, pl = gl.attributes.position;
  const c = new Float32Array(p.count * 3), cl = new Float32Array(pl.count * 3);
  const dough = col('#dfa565'), doughD = col('#b56e2e'), glaze = col('#e57012'), glazeL = col('#f39a35'), tmp = new THREE.Color();
  const shape = (x, y, z) => {
    const u = Math.atan2(z, x), cx = R * Math.cos(u), cz = R * Math.sin(u);
    const lx = x - cx, lz = z - cz, vert = y / r;
    const d = 1 + 0.05 * n.noise3d(x * 2.4, y * 2.4, z * 2.4) + 0.018 * n2.noise3d(x * 7, y * 7, z * 7);
    let ny = y * d * 0.6; if (vert < -0.4) ny *= 0.82;
    return { X: cx + lx * d, Y: ny + 0.02 * n3.noise(x * 0.9, z * 0.9), Z: cz + lz * d, vert, u, lx, lz };
  };
  for (let i = 0; i < p.count; i++) {
    const s0 = shape(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, s0.X * scale, s0.Y * scale, s0.Z * scale);
    tmp.copy(dough).lerp(doughD, clamp01(-s0.vert * 0.7 + 0.25 * n2.noise3d(s0.X * 5, s0.Y * 5, s0.Z * 5) + 0.15));
    c.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  // glaze shell: full torus pushed outward where glazed, sunk inside where not
  for (let i = 0; i < pl.count; i++) {
    const x = pl.getX(i), y = pl.getY(i), z = pl.getZ(i);
    const s0 = shape(x, y, z);
    const edge = s0.vert + 0.28 * n.noise3d(x * 3.2, y * 3.2, z * 3.2) + 0.12 * Math.sin(s0.u * 9 + n2.noise(x, z) * 3);
    const cover = smooth(-0.05, 0.22, edge);
    const nx = Math.cos(s0.u) * (s0.lx * Math.cos(s0.u) + s0.lz * Math.sin(s0.u)) / r, ny = s0.vert;
    const len = Math.hypot(nx, ny) || 1;
    const off = cover > 0.01 ? 0.016 * cover : -0.03;
    const dx = Math.cos(s0.u) * (nx / len) * off, dz = Math.sin(s0.u) * (nx / len) * off, dy = (ny / len) * off;
    pl.setXYZ(i, (s0.X + dx) * scale, (s0.Y + dy) * scale, (s0.Z + dz) * scale);
    tmp.copy(glaze).lerp(glazeL, clamp01(0.5 + 0.6 * n3.noise3d(x * 5, y * 5, z * 5)) * 0.5);
    cl.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  setColors(g, c); g.computeVertexNormals(); planarUV(g, 2.2);
  setColors(gl, cl); gl.computeVertexNormals();
  const group = new THREE.Group();
  group.add(mesh(g, M.glazeRing()), mesh(gl, M.orangeGlaze()));
  return group;
}
function makeOrangeSlice(seed = 2, s = 1) {
  const size = 512, cv = document.createElement('canvas'); cv.width = cv.height = size;
  const x = cv.getContext('2d'), cx = size / 2, R = size / 2;
  x.fillStyle = '#e8700e'; x.beginPath(); x.arc(cx, cx, R, 0, TAU); x.fill();
  x.fillStyle = '#fff1d2'; x.beginPath(); x.arc(cx, cx, R * 0.9, 0, TAU); x.fill();
  const segs = 11;
  for (let k = 0; k < segs; k++) {
    const a0 = (k / segs) * TAU + 0.035, a1 = ((k + 1) / segs) * TAU - 0.035;
    const gr = x.createRadialGradient(cx, cx, R * 0.08, cx, cx, R * 0.84);
    gr.addColorStop(0, '#ffd27a'); gr.addColorStop(0.6, '#f9a42c'); gr.addColorStop(1, '#f08a14');
    x.fillStyle = gr; x.beginPath(); x.moveTo(cx + Math.cos((a0 + a1) / 2) * R * 0.1, cx + Math.sin((a0 + a1) / 2) * R * 0.1);
    x.arc(cx, cx, R * 0.84, a0, a1); x.closePath(); x.fill();
  }
  const r = rng(seed);
  for (let k = 0; k < 900; k++) { // juice vesicles
    const a = r() * TAU, rr = Math.sqrt(r()) * R * 0.8;
    x.fillStyle = `rgba(255,${200 + r() * 55 | 0},${120 + r() * 80 | 0},${0.25 + r() * 0.35})`;
    x.beginPath(); x.ellipse(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr, 3 + r() * 5, 1.5 + r() * 2, a, 0, TAU); x.fill();
  }
  x.fillStyle = '#fff4dc'; x.beginPath(); x.arc(cx, cx, R * 0.07, 0, TAU); x.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = new THREE.CylinderGeometry(0.5 * s, 0.5 * s, 0.07 * s, 96, 1);
  const side = new THREE.MeshPhysicalMaterial({ color: col('#e46c0c'), roughness: 0.5, clearcoat: 0.4 });
  const face = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const m = new THREE.Mesh(g, [side, face, face]); m.castShadow = m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------- cinnamon roll */
function makeRoll(o = {}) {
  const { seed = 5, turns = 3.15, rOut = 0.95, height = 0.5, icing = true } = o;
  const n = noise(seed), n2 = noise(seed + 3);
  const r0 = 0.05, phiMax = turns * TAU, a = (rOut - r0) / phiMax, pitch = TAU * a, w = pitch * 0.97;
  const N = Math.ceil(turns * 150), Mseg = 44, ex = 4.2;
  const pos = [], cols = [], idx = [];
  const top = col('#b9732f'), topL = col('#cf9148'), brown = col('#a35b25'), cinna = col('#5e2c12'), cinnaL = col('#7c3f1d'), inner = col('#e6b67c'), bottom = col('#8a4a1b'), tmp = new THREE.Color();
  const hAt = (t) => height * (1.08 - 0.2 * t);
  for (let i = 0; i <= N; i++) {
    const t = i / N, phi = t * phiMax, rr = r0 + a * phi, cs = Math.cos(phi), sn = Math.sin(phi);
    const tIn = smooth(0, 0.05, t), tOut = 1 - smooth(0.965, 1.0, t) * 0.35;
    const ww = (w / 2) * Math.max(0.06, tIn * tOut), hh = (hAt(t) / 2) * (0.75 + 0.25 * tIn) * (1 - smooth(0.965, 1, t) * 0.25);
    for (let j = 0; j < Mseg; j++) {
      const al = (j / Mseg) * TAU, ca = Math.cos(al), sa = Math.sin(al);
      const lx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / ex) * ww;
      const ly = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / ex) * hh;
      let X = (rr + lx) * cs, Z = (rr + lx) * sn, Y = ly + hh;
      const d = 0.012 * n.noise3d(X * 4.2, Y * 4.2, Z * 4.2) + 0.006 * n2.noise3d(X * 11, Y * 11, Z * 11);
      X += ca * cs * d; Z += ca * sn * d; Y += sa * d * 1.4;
      pos.push(X, Y, Z);
      const lxn = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / ex), lyn = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / ex);
      const outerTurn = smooth(0.8, 0.93, t);
      if (lyn > 0.86) { // top face: golden with a cinnamon band on the inner side = the swirl
        tmp.copy(topL).lerp(top, clamp01(t * 0.8 + 0.25 * n2.noise3d(X * 6, Y * 6, Z * 6)));
        tmp.lerp(brown, outerTurn * 0.45 + smooth(0.55, 1.0, lxn) * 0.3);
        tmp.lerp(cinna, smooth(-0.05, -0.6, lxn) * 0.95 * (1 - outerTurn * 0.3));
      } else if (lyn < -0.8) tmp.copy(bottom);
      else if (lxn < 0) tmp.copy(cinna).lerp(cinnaL, clamp01(0.5 + 0.5 * n.noise3d(X * 9, Y * 9, Z * 9)));
      else tmp.copy(inner).lerp(brown, smooth(0.62, 0.74, t) * 0.85 + clamp01(0.4 - lyn) * 0.1).lerp(col('#c98a4a'), smooth(0.62, 0.74, t) * 0.25 * (0.5 + 0.5 * n2.noise3d(X * 5, Y * 5, Z * 5)));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < Mseg; j++) {
    const a0 = i * Mseg + j, a1 = i * Mseg + ((j + 1) % Mseg), b0 = a0 + Mseg, b1 = a1 + Mseg;
    idx.push(a0, a1, b0, a1, b1, b0);
  }
  // caps
  for (const [ring, flip] of [[0, true], [N, false]]) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < Mseg; j++) { const k = (ring * Mseg + j) * 3; cx += pos[k]; cy += pos[k + 1]; cz += pos[k + 2]; }
    const ci = pos.length / 3; pos.push(cx / Mseg, cy / Mseg, cz / Mseg);
    const k0 = ring * Mseg * 3; cols.push(cols[k0], cols[k0 + 1], cols[k0 + 2]);
    for (let j = 0; j < Mseg; j++) {
      const a0 = ring * Mseg + j, a1 = ring * Mseg + ((j + 1) % Mseg);
      if (flip) idx.push(ci, a1, a0); else idx.push(ci, a0, a1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx); g.computeVertexNormals(); planarUV(g, 2.4);
  const group = new THREE.Group();
  group.add(mesh(g, M.dough()));
  if (icing) {
    const topY = (X, Z) => { const rr = Math.hypot(X, Z); const t = clamp01((rr - r0) / (rOut - r0)); return hAt(t) + 0.004; };
    const r = rng(seed + 77), pts = [];
    const rows = 7;
    for (let k = 0; k < rows; k++) {
      const zz = -0.62 + (k / (rows - 1)) * 1.24, span = Math.sqrt(Math.max(0, 0.72 * 0.72 - zz * zz));
      const side = k % 2 ? 1 : -1;
      pts.push(new THREE.Vector3(side * span * (0.85 + r() * 0.2), 0, zz + (r() - 0.5) * 0.08));
    }
    const rot = 0.6;
    const pts3 = pts.map((v) => { const X = v.x * Math.cos(rot) - v.z * Math.sin(rot), Z = v.x * Math.sin(rot) + v.z * Math.cos(rot); return new THREE.Vector3(X, topY(X, Z), Z); });
    const curve = new THREE.CatmullRomCurve3(pts3, false, 'catmullrom', 0.5);
    // resample so the drizzle hugs the surface
    const dense = curve.getSpacedPoints(220).map((v) => new THREE.Vector3(v.x, topY(v.x, v.z) + 0.012, v.z));
    const c2 = new THREE.CatmullRomCurve3(dense);
    const tg = new THREE.TubeGeometry(c2, 600, 0.03, 14, false);
    // vary the radius slightly for a hand-drizzled look
    const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) { const k = Math.floor(i / 15) / 600; const s = 0.8 + 0.35 * Math.sin(k * 40 + 1.3) * 0.5 + 0.2 * n.noise(k * 9, 1.5); const cp = c2.getPointAt(Math.min(1, k)); tp.setXYZ(i, cp.x + (tp.getX(i) - cp.x) * s, cp.y + (tp.getY(i) - cp.y) * s * 0.75, cp.z + (tp.getZ(i) - cp.z) * s); }
    tg.computeVertexNormals();
    group.add(mesh(tg, M.icing()));
  }
  return group;
}

/* ----------------------------------------------------------- cinnamon */
function makeCinnamon(seed = 6, s = 1) {
  const shape = new THREE.Shape(), pts = [], inner = [];
  const turns = 2.3, steps = 120;
  for (let i = 0; i <= steps; i++) {
    const th = (i / steps) * turns * Math.PI;
    const ro = 0.17 - 0.03 * (th / Math.PI);
    pts.push([Math.cos(th) * ro, Math.sin(th) * ro]);
    inner.push([Math.cos(th) * (ro - 0.024), Math.sin(th) * (ro - 0.024)]);
  }
  shape.moveTo(pts[0][0], pts[0][1]);
  for (const q of pts.slice(1)) shape.lineTo(q[0], q[1]);
  for (const q of inner.reverse()) shape.lineTo(q[0], q[1]);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4 });
  g.center();
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024; const x = cv.getContext('2d');
  x.fillStyle = '#8a4526'; x.fillRect(0, 0, 256, 1024);
  const r = rng(seed);
  for (let k = 0; k < 260; k++) { x.fillStyle = r() > 0.5 ? 'rgba(60,25,10,0.35)' : 'rgba(170,95,55,0.35)'; x.fillRect(r() * 256, r() * 1024, 1 + r() * 3, 30 + r() * 240); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, bumpMap: grainTex(), bumpScale: 1.6 });
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.scale.setScalar(s);
  return o;
}

/* -------------------------------------------------------------- heart */
function makeHeart(s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.55);
  sh.bezierCurveTo(-0.15, -0.38, -0.62, -0.12, -0.62, 0.18);
  sh.bezierCurveTo(-0.62, 0.45, -0.38, 0.6, -0.2, 0.6);
  sh.bezierCurveTo(-0.08, 0.6, 0, 0.5, 0, 0.42);
  sh.bezierCurveTo(0, 0.5, 0.08, 0.6, 0.2, 0.6);
  sh.bezierCurveTo(0.38, 0.6, 0.62, 0.45, 0.62, 0.18);
  sh.bezierCurveTo(0.62, -0.12, 0.15, -0.38, 0, -0.55);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 10, curveSegments: 48 });
  g.center(); g.computeVertexNormals();
  const o = new THREE.Mesh(g, M.heart()); o.castShadow = true; o.scale.setScalar(s);
  return o;
}

/* --------------------------------------------------------------- bowl */
function stripesTexture(vRim) {
  const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = '#fbf1dc'; x.fillRect(0, 0, W, H);
  const yRim = H * (1 - vRim), S = 28, sw = W / S;
  for (let k = 0; k < S; k++) { x.fillStyle = k % 2 ? '#cbb99d' : '#8d191c'; x.fillRect(k * sw, yRim, sw + 1, H - yRim); }
  x.fillStyle = '#8d191c'; x.fillRect(0, yRim - 10, W, 12); // rim band
  const r = rng(99);
  for (let k = 0; k < 2500; k++) { x.fillStyle = `rgba(80,40,20,${r() * 0.06})`; x.fillRect(r() * W, r() * yRim, 2, 2); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function makeBowl() {
  const pts = [];
  pts.push(new THREE.Vector2(0.0001, 0.0));
  pts.push(new THREE.Vector2(0.34, 0.0));
  pts.push(new THREE.Vector2(0.385, 0.01));
  pts.push(new THREE.Vector2(0.4, 0.04));
  pts.push(new THREE.Vector2(0.43, 0.06));
  const outer = new THREE.CubicBezierCurve(new THREE.Vector2(0.45, 0.06), new THREE.Vector2(0.78, 0.07), new THREE.Vector2(0.99, 0.3), new THREE.Vector2(1.0, 0.6));
  for (const v of outer.getPoints(40).slice(1)) pts.push(v);
  const rimIdx = pts.length - 1;
  for (let k = 1; k <= 12; k++) { const a = (k / 12) * Math.PI; pts.push(new THREE.Vector2(0.9775 + Math.cos(a) * 0.0225, 0.6 + Math.sin(a) * 0.024)); }
  const topIdx = rimIdx + 6;
  const inner = new THREE.CubicBezierCurve(new THREE.Vector2(0.955, 0.6), new THREE.Vector2(0.94, 0.3), new THREE.Vector2(0.72, 0.105), new THREE.Vector2(0.3, 0.1));
  for (const v of inner.getPoints(36).slice(1)) pts.push(v);
  pts.push(new THREE.Vector2(0.0001, 0.1));
  const g = new THREE.LatheGeometry(pts, 160);
  const vRim = topIdx / (pts.length - 1);
  const mat = new THREE.MeshPhysicalMaterial({ map: stripesTexture(vRim), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  const group = new THREE.Group(); group.add(m);
  group.userData.innerY = (r) => { // inner surface height at radius r (approx)
    if (r < 0.3) return 0.1;
    const t = clamp01((r - 0.3) / 0.655); return 0.1 + Math.pow(t, 2.4) * 0.5;
  };
  return group;
}
// Pile items inside the bowl.
function fillBowl(bowl, makers, count, seed, { spread = 0.62, lift = 1 } = {}) {
  const r = rng(seed), placed = [];
  const items = [];
  for (let k = 0; k < count; k++) {
    const mk = makers[k % makers.length];
    const it = mk(k);
    const rad = it.userData.rad, half = it.userData.half;
    let best = null;
    for (let tries = 0; tries < 26; tries++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * spread * (1 - k / count * 0.45);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      let support = bowl.userData.innerY(Math.hypot(x, z) + rad * 0.7) + half * 0.9;
      for (const q of placed) { const d = Math.hypot(q.x - x, q.z - z); if (d < (q.rad + rad) * 0.85) support = Math.max(support, q.top + half * 0.6 - (d / (q.rad + rad)) * half * 0.6); }
      const score = support + rr * 0.05;
      if (!best || score < best.score) best = { x, z, y: support, score, a };
    }
    it.position.set(best.x, best.y * lift, best.z);
    const tilt = it.userData.tilt ?? 0.5;
    it.rotation.set((r() - 0.5) * tilt, r() * TAU, (r() - 0.5) * tilt);
    if (it.userData.lean) { // lean flat items toward the bowl wall
      it.rotation.x += Math.cos(best.a) * it.userData.lean * Math.min(1, Math.hypot(best.x, best.z) / spread);
      it.rotation.z -= Math.sin(best.a) * it.userData.lean * Math.min(1, Math.hypot(best.x, best.z) / spread);
    }
    placed.push({ x: best.x, z: best.z, rad, top: best.y + half });
    bowl.add(it); items.push(it);
  }
  return items;
}

/* ------------------------------------------------------------ scenes */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

function stage(obj, { el = 30, az = 20, fov = 24, margin = 1.06, ground = 0.22, envI = 0.75, key = 2.6, rim = 1.8, keyPos = [-2.4, 5.2, 3.0] } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envTex; scene.environmentIntensity = envI;
  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj), sphere = box.getBoundingSphere(new THREE.Sphere());
  const k = new THREE.DirectionalLight(0xfff0de, key);
  k.position.set(sphere.center.x + keyPos[0] * sphere.radius, sphere.center.y + keyPos[1] * sphere.radius, sphere.center.z + keyPos[2] * sphere.radius);
  k.target.position.copy(sphere.center); scene.add(k.target);
  k.castShadow = true; k.shadow.mapSize.set(4096, 4096); k.shadow.bias = -0.0003; k.shadow.normalBias = 0.01; k.shadow.radius = 6;
  const sc = k.shadow.camera, sr = sphere.radius * 1.5;
  sc.left = -sr; sc.right = sr; sc.top = sr; sc.bottom = -sr; sc.near = 0.01; sc.far = sphere.radius * 20; sc.updateProjectionMatrix();
  const rl = new THREE.DirectionalLight(0xffe4c6, rim);
  rl.position.set(sphere.center.x + 3 * sphere.radius, sphere.center.y + 2.2 * sphere.radius, sphere.center.z - 4 * sphere.radius);
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x7a4a2c, 0.35);
  scene.add(k, rl, hemi);
  if (ground > 0) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(sphere.radius * 8, sphere.radius * 8), new THREE.ShadowMaterial({ opacity: ground }));
    pl.rotation.x = -Math.PI / 2; pl.position.y = box.min.y + 0.001; pl.receiveShadow = true; scene.add(pl);
  }
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.01, 100);
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(fov / 2))) * margin;
  const e = THREE.MathUtils.degToRad(el), a = THREE.MathUtils.degToRad(az);
  cam.position.set(sphere.center.x + dist * Math.cos(e) * Math.sin(a), sphere.center.y + dist * Math.sin(e), sphere.center.z + dist * Math.cos(e) * Math.cos(a));
  cam.near = dist / 30; cam.far = dist * 6; cam.lookAt(sphere.center); cam.updateProjectionMatrix();
  return { scene, cam };
}

/* --------------------------------------------------------------- jobs */
const chocCookie = (seed, extra = {}) => makeCookie({ seed, chunks: 15, chunkKinds: ['dark'], ...extra });
const cranCookie = (seed, extra = {}) => makeCookie({ seed, dough: ['#e8b877', '#cf9456', '#9d5a28'], crack: '#f4d59e', chunks: 17, chunkKinds: ['white', 'cran', 'cran'], ...extra });

function stack(cookies, gap, rot) {
  const g = new THREE.Group();
  cookies.forEach((c, i) => { c.position.y = i * gap; c.rotation.set(rot[i][0], rot[i][1], rot[i][2]); g.add(c); });
  return g;
}
function mini(fn, s, rad, half, opts = {}) {
  return (k) => { const o = fn(k); const g = new THREE.Group(); g.add(o); g.scale.setScalar(s); g.userData = { rad: rad * s, half: half * s, ...opts }; return g; };
}

const JOBS = {
  // ---------------------------------------------------------------- products
  'p-intro': { size: 1800, cam: { el: 22, az: 12, fov: 26, ground: 0 }, build: () => {
    const g = new THREE.Group();
    const a = chocCookie(33); a.position.set(-0.55, -0.1, -0.2); a.rotation.set(0.35, 0.4, 0.42);
    const b = cranCookie(32); b.position.set(0.55, 0.62, -0.45); b.rotation.set(0.75, -0.5, -0.38);
    const c = chocCookie(31, { bite: { angle: 0.9, depth: 0.2 } }); c.position.set(-0.05, 1.05, 0.5); c.rotation.set(1.05, 0.25, 0.1);
    g.add(a, b, c); return g; } },
  'p-chocolate': { size: 1800, cam: { el: 20, az: 10, fov: 26, ground: 0 }, build: () => {
    const g = new THREE.Group();
    const a = chocCookie(41, { bite: { angle: 0.5, depth: 0.22 } }); a.rotation.set(0.95, 0.2, -0.18); a.position.set(0.15, 0.45, 0.35);
    const b = chocCookie(42); b.rotation.set(0.25, 1.5, 0.12); b.position.set(-0.35, -0.55, -0.6);
    g.add(a, b); return g; } },
  'p-arandano': { size: 1800, cam: { el: 20, az: -8, fov: 26, ground: 0 }, build: () => {
    const g = new THREE.Group();
    const a = cranCookie(51, { bite: { angle: 2.4, depth: 0.2 } }); a.rotation.set(0.95, -0.3, 0.2); a.position.set(-0.1, 0.45, 0.35);
    const b = cranCookie(52); b.rotation.set(0.25, 0.8, -0.1); b.position.set(0.4, -0.55, -0.6);
    g.add(a, b); return g; } },
  'p-besitos': { size: 1800, cam: { el: 22, az: 15, fov: 26, ground: 0.24 }, build: () => {
    const g = new THREE.Group(), r = 0.42;
    const pos = [[-0.43, 0, 0.25], [0.43, 0, 0.25], [0, 0, -0.5], [0, 0.6, 0.0], [0.9, 0, -0.55]];
    pos.forEach((q, i) => { const b = makeBall({ seed: 60 + i, r: r * (i === 4 ? 0.92 : 1) }); b.position.set(q[0], q[1] + r * 0.9, q[2]); b.rotation.set(i, i * 2, 0); g.add(b); });
    return g; } },
  'p-abracitos': { size: 1800, cam: { el: 28, az: 12, fov: 26, ground: 0 }, build: () => {
    const g = new THREE.Group();
    const a = makeRing({ seed: 71 }); a.position.set(0, 0, 0); a.rotation.set(0.05, 0.2, -0.04);
    const b = makeRing({ seed: 72 }); b.position.set(0.12, 0.42, -0.05); b.rotation.set(-0.14, 1.1, 0.12);
    const c = makeRing({ seed: 73 }); c.position.set(-0.06, 0.86, 0.04); c.rotation.set(0.22, 2.3, -0.1);
    g.add(a, b, c); return g; } },
  'p-roles': { size: 1800, cam: { el: 30, az: 18, fov: 26, ground: 0.26 }, build: () => makeRoll({ seed: 81 }) },
  'p-bowl-galletica': { size: 1800, cam: { el: 26, az: 10, fov: 26, ground: 0.24 }, build: () => {
    const b = makeBowl();
    fillBowl(b, [mini((k) => chocCookie(200 + k, { detail: 40, chunks: 8, chunkScale: 1.25 }), 0.36, 1, 0.22, { tilt: 1.1, lean: 0.6 }),
      mini((k) => cranCookie(300 + k, { detail: 40, chunks: 9, chunkScale: 1.25 }), 0.36, 1, 0.22, { tilt: 1.1, lean: 0.6 })], 15, 5, { spread: 0.6 });
    return b; } },
  'p-bowl-rolitos': { size: 1800, cam: { el: 26, az: 10, fov: 26, ground: 0.24 }, build: () => {
    const b = makeBowl();
    fillBowl(b, [mini((k) => makeRoll({ seed: 400 + k, turns: 2.6 }), 0.33, 0.95, 0.26, { tilt: 0.7, lean: 0.35 })], 10, 9, { spread: 0.55 });
    return b; } },
  'p-bowl-xoxo': { size: 1800, cam: { el: 26, az: 10, fov: 26, ground: 0.24 }, build: () => {
    const b = makeBowl();
    fillBowl(b, [
      (k) => { const o = makeBall({ seed: 500 + k, r: 0.2, detail: 28 }); const g = new THREE.Group(); g.add(o); g.userData = { rad: 0.2, half: 0.19, tilt: 3 }; return g; },
      (k) => { const o = makeRing({ seed: 600 + k, scale: 0.36 }); const g = new THREE.Group(); g.add(o); g.userData = { rad: 0.33, half: 0.08, tilt: 1.0, lean: 0.5 }; return g; },
    ], 16, 13, { spread: 0.6 });
    const h = makeHeart(0.34); h.position.set(0.05, 0.86, 0.12); h.rotation.set(-0.35, 0.25, 0.1); b.add(h);
    return b; } },
  // ------------------------------------------------------------------ pieces
  'f-chunk-a': { size: 700, cam: { el: 35, az: 20, fov: 26, ground: 0, margin: 1.15 }, build: () => mesh(blobGeo(901, 1, 0.3, 1.2, 1, 0.7, 0.85), M.darkChocFacet()) },
  'f-chunk-b': { size: 700, cam: { el: 35, az: -30, fov: 26, ground: 0, margin: 1.15 }, build: () => mesh(blobGeo(902, 1, 0.34, 1.3, 0.9, 0.62, 1), M.darkChocFacet()) },
  'f-white': { size: 700, cam: { el: 35, az: 10, fov: 26, ground: 0, margin: 1.15 }, build: () => mesh(blobGeo(903, 1, 0.38, 1.6, 1, 0.7, 0.85), M.whiteChocFacet()) },
  'f-cran-a': { size: 700, cam: { el: 45, az: 10, fov: 26, ground: 0, margin: 1.15 }, build: () => mesh(cranberryGeo(904, 1), M.cranberry()) },
  'f-cran-b': { size: 700, cam: { el: 60, az: 70, fov: 26, ground: 0, margin: 1.15 }, build: () => mesh(cranberryGeo(905, 1), M.cranberry()) },
  'f-pecan': { size: 700, cam: { el: 50, az: 25, fov: 26, ground: 0, margin: 1.15 }, build: () => makePecan(906, 1) },
  'f-besito': { size: 700, cam: { el: 25, az: 10, fov: 26, ground: 0, margin: 1.12 }, build: () => makeBall({ seed: 907, r: 0.5, detail: 40 }) },
  'f-orange': { size: 700, cam: { el: 48, az: 15, fov: 26, ground: 0, margin: 1.12 }, build: () => { const m = makeOrangeSlice(908, 1); m.rotation.set(0.5, 0, 0.35); return m; } },
  'f-ring': { size: 700, cam: { el: 42, az: 15, fov: 26, ground: 0, margin: 1.12 }, build: () => { const m = makeRing({ seed: 909 }); m.rotation.set(0.35, 0, 0.25); return m; } },
  'f-cinnamon': { size: 700, cam: { el: 30, az: 15, fov: 26, ground: 0, margin: 1.12 }, build: () => { const m = makeCinnamon(910, 1); m.rotation.set(0.25, 0.9, 0.55); return m; } },
  'f-crumb-a': { size: 700, cam: { el: 35, az: 15, fov: 26, ground: 0, margin: 1.15 }, build: () => { const g = blobGeo(911, 4, 0.32, 1.3, 1, 0.8, 0.9); const c = new Float32Array(g.attributes.position.count * 3); const a = col('#d79c58'), b = col('#a25f2a'), t = new THREE.Color(); const n = noise(5); for (let i = 0; i < c.length / 3; i++) { const p = g.attributes.position; t.copy(a).lerp(b, clamp01(0.5 + n.noise3d(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4))); c.set([t.r, t.g, t.b], i * 3); } setColors(g, c); planarUV(g, 2); return mesh(g, M.dough()); } },
  'f-minicookie': { size: 800, cam: { el: 30, az: 15, fov: 26, ground: 0, margin: 1.1 }, build: () => { const c = chocCookie(912, { detail: 60, chunks: 11, chunkScale: 1.1 }); c.rotation.set(0.9, 0.3, -0.2); return c; } },
  'f-minicran': { size: 800, cam: { el: 30, az: 15, fov: 26, ground: 0, margin: 1.1 }, build: () => { const c = cranCookie(913, { detail: 60, chunks: 12, chunkScale: 1.1 }); c.rotation.set(0.9, -0.4, 0.25); return c; } },
  'f-miniroll': { size: 800, cam: { el: 35, az: 15, fov: 26, ground: 0, margin: 1.1 }, build: () => { const c = makeRoll({ seed: 914, turns: 2.7 }); c.rotation.set(0.55, 0.3, -0.25); return c; } },
  'f-heart': { size: 700, cam: { el: 20, az: 15, fov: 26, ground: 0, margin: 1.12 }, build: () => { const h = makeHeart(1); h.rotation.set(-0.1, 0.4, 0.15); return h; } },
};
export const jobNames = Object.keys(JOBS);

export async function renderJob(name, scale = 1) {
  const job = JOBS[name];
  const size = Math.round(job.size * scale);
  renderer.setSize(size, size, false);
  const obj = job.build();
  const { scene, cam } = stage(obj, job.cam || {});
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  return url;
}
