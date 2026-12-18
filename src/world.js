import {
  V, B, G, K, ws, ns, oa, sn, Tl, to, ac, yc, fl, _l, _o, ao, co, rl,
  Cl, Sl, yl, ed, rd, id, gu, Su, tc, ec, vs, p_, _t, f, d, y, _
} from './three-core.js';

export const isMobileDevice = () =>
  matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 760;

// Deterministic PRNG (Mulberry32)
export function m_(seed) {
  let t = seed | 0;
  return function () {
    t = (t + 0x6d2b79f5) | 0;
    let e = Math.imul(t ^ (t >>> 15), 1 | t);
    return (((e = e + Math.imul(e ^ (e >>> 7), 61 | e) ^ e) ^ (e >>> 14)) >>> 0) / 4294967296;
  };
}

const b_ = (a, b, t) => a + (b - a) * t;
export const S_ = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]];

export function C_(n, cell, seed) {
  const r = m_(seed);
  const walls = new Uint8Array(n * n * 4).fill(1);
  const hasWall = (x, z, dir) => walls[(z * n + x) * 4 + dir];
  const setWall = (x, z, dir, val) => {
    walls[(z * n + x) * 4 + dir] = val;
    const [dx, dz, , opp] = S_[dir];
    const nx = x + dx;
    const nz = z + dz;
    if (nx >= 0 && nz >= 0 && nx < n && nz < n) walls[(nz * n + nx) * 4 + opp] = val;
  };

  const visited = new Uint8Array(n * n);
  const stack = [0];
  visited[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const cx = cur % n;
    const cz = (cur / n) | 0;
    const dirs = [];
    for (let dir = 0; dir < 4; dir++) {
      const [dx, dz] = S_[dir];
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx >= 0 && nz >= 0 && nx < n && nz < n && !visited[nz * n + nx]) dirs.push(dir);
    }
    if (!dirs.length) {
      stack.pop();
      continue;
    }
    const pick = dirs[Math.floor(r() * dirs.length)];
    const [dx, dz] = S_[pick];
    const nx = cx + dx;
    const nz = cz + dz;
    setWall(cx, cz, pick, 0);
    visited[nz * n + nx] = 1;
    stack.push(nz * n + nx);
  }

  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      if ((x === 0 && z === 0) || (x === n - 1 && z === 0)) continue;
      let open = 0;
      for (let dir = 0; dir < 4; dir++) if (!hasWall(x, z, dir)) open++;
      if (open === 1 && r() < 0.62) {
        const closed = [];
        for (let dir = 0; dir < 4; dir++) {
          if (hasWall(x, z, dir)) {
            const [dx, dz] = S_[dir];
            const nx = x + dx;
            const nz = z + dz;
            if (nx >= 0 && nz >= 0 && nx < n && nz < n) closed.push(dir);
          }
        }
        if (closed.length) setWall(x, z, closed[Math.floor(r() * closed.length)], 0);
      }
    }
  }

  for (let k = 0; k < n * 2; k++) {
    const x = Math.floor(r() * n);
    const z = Math.floor(r() * n);
    const dir = Math.floor(r() * 4);
    const [dx, dz] = S_[dir];
    const nx = x + dx;
    const nz = z + dz;
    if (nx >= 0 && nz >= 0 && nx < n && nz < n) setWall(x, z, dir, 0);
  }

  const ex = n - 1;
  const ez = n - 1;
  for (let z = ez - 3; z <= ez; z++) {
    for (let x = ex - 3; x <= ex; x++) {
      if (x < 0 || z < 0) continue;
      if ((x - (ex - 1.5)) ** 2 + (z - (ez - 1.5)) ** 2 <= 6.76) {
        if (x + 1 <= ex) setWall(x, z, 1, 0);
        if (z + 1 <= ez) setWall(x, z, 2, 0);
      }
    }
  }
  setWall(0, 0, 0, 0);

  const dist = new Int16Array(n * n).fill(-1);
  const prev = new Int32Array(n * n).fill(-1);
  const queue = [0];
  dist[0] = 0;
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const cx = cur % n;
    const cz = (cur / n) | 0;
    for (let dir = 0; dir < 4; dir++) {
      if (hasWall(cx, cz, dir)) continue;
      const [dx, dz] = S_[dir];
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
      const next = nz * n + nx;
      if (dist[next] < 0) {
        dist[next] = dist[cur] + 1;
        prev[next] = cur;
        queue.push(next);
      }
    }
  }

  const endId = ez * n + ex;
  if (dist[endId] < 0) throw Error('maze unsolvable');
  const path = [];
  for (let cur = endId; cur >= 0; cur = prev[cur]) path.push([cur % n, (cur / n) | 0]);
  path.reverse();
  return { n, cell, walls, sx: 0, sz: 0, ex, ez, dist, path, rnd: r, seed };
}

export function w_(maze, x, z, dir) {
  return maze.walls[(z * maze.n + x) * 4 + dir] !== 0;
}

export function T_(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') };
}

function dilateAlpha(ctx, w, h, passes = 2) {
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  for (let pass = 0; pass < passes; pass++) {
    const copy = new Uint8ClampedArray(data);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const idx = (py * w + px) * 4;
        if (copy[idx + 3] > 8) continue;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = px + ox, ny = py + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = (ny * w + nx) * 4;
            if (copy[ni + 3] > 8) {
              sr += copy[ni];
              sg += copy[ni + 1];
              sb += copy[ni + 2];
              cnt++;
            }
          }
        }
        if (cnt) {
          data[idx] = sr / cnt;
          data[idx + 1] = sg / cnt;
          data[idx + 2] = sb / cnt;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawLeaf(g, cx, cy, len, wid, rot, rng, paletteIdx) {
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  const bend = (rng() - 0.5) * 0.12;
  const pts = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const py = b_(len * 0.5, -len * 0.5, t);
    const shape = Math.sin(Math.PI * t ** 0.82) ** 0.92;
    const ripple = 1 + 0.06 * Math.sin(t * 40 + rng() * 0.2);
    const px = wid * 0.5 * shape * ripple;
    pts.push([px + bend * py * 0.5, py]);
  }
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++) path.lineTo(pts[k][0], pts[k][1]);
  for (let k = pts.length - 1; k >= 0; k--) path.lineTo(-pts[k][0], pts[k][1]);
  path.closePath();
  const palettes = [
    ['#2f5a1d', '#4d7a24', '#7c9a34'],
    ['#28491a', '#3d6520', '#63832c'],
    ['#4a5218', '#7d6f1f', '#b08a2a'],
    ['#43301a', '#6d4c22', '#96702e'],
  ];
  const pal = palettes[paletteIdx];
  const grad = g.createLinearGradient(0, len * 0.45, 0, -len * 0.5);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.5, pal[1]);
  grad.addColorStop(1, pal[2]);
  g.fillStyle = grad;
  g.fill(path);
  g.save();
  g.clip(path);
  const side = rng() < 0.5 ? 1 : -1;
  const shade = g.createLinearGradient(side * wid * 0.5, 0, 0, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.26)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = shade;
  g.fillRect(-wid, -len * 0.6, wid * 2, len * 1.2);
  g.strokeStyle = 'rgba(190,205,120,0.52)';
  g.lineWidth = Math.max(1, wid * 0.028);
  g.beginPath();
  g.moveTo(0, len * 0.46);
  g.quadraticCurveTo(bend * len * 0.3, 0, 0, -len * 0.48);
  g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(10,24,6,0.48)';
  g.lineWidth = 1.2;
  g.stroke(path);
  g.restore();
}

function buildLeafAtlas(seed, mobile, groundStyle = false) {
  // 512px on mobile cuts main-thread startup pixel loop by 4x
  const size = mobile ? 512 : 1024;
  const cell = size / 4;
  const { c, g } = T_(size, size);
  const rng = m_(seed);
  for (let idx = 0; idx < 16; idx++) {
    const cx = (idx % 4) * cell + cell * 0.5;
    const cy = Math.floor(idx / 4) * cell + cell * 0.5;
    g.save();
    g.beginPath();
    g.rect((idx % 4) * cell, Math.floor(idx / 4) * cell, cell, cell);
    g.clip();
    const pal = groundStyle
      ? idx < 4 ? 3 : idx < 8 ? 2 : +(idx < 12)
      : idx < 7 ? 0 : idx < 11 ? 1 : idx < 14 ? 2 : 3;
    const len = cell * ((groundStyle ? 0.72 : 0.8) + rng() * (groundStyle ? 0.2 : 0.14));
    const wid = len * (0.5 + rng() * (groundStyle ? 0.2 : 0.12));
    drawLeaf(g, cx, cy, len, wid, groundStyle ? rng() * Math.PI : (rng() - 0.5) * 0.1, rng, pal);
    g.restore();
  }
  dilateAlpha(g, size, size, mobile ? 1 : 2);
  const tex = new yl(c);
  tex.colorSpace = _t;
  tex.anisotropy = mobile ? 2 : 4;
  tex.generateMipmaps = true;
  tex.minFilter = y;
  tex.magFilter = _;
  return { texture: tex, grid: 4 };
}

function makeFogTexture() {
  const { c, g } = T_(192, 192);
  const grad = g.createRadialGradient(96, 96, 0, 96, 96, 96);
  grad.addColorStop(0, 'rgba(190,205,225,0.42)');
  grad.addColorStop(0.35, 'rgba(170,190,215,0.22)');
  grad.addColorStop(0.7, 'rgba(140,165,195,0.07)');
  grad.addColorStop(1, 'rgba(140,165,195,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 192, 192);
  const tex = new yl(c);
  tex.colorSpace = _t;
  return tex;
}

function makeFlameTexture() {
  const { c, g } = T_(128, 256);
  g.clearRect(0, 0, 128, 256);
  const rng = m_(9);
  const tongue = (x, y0, h, w, alpha, tip) => {
    const grad = g.createLinearGradient(0, y0, 0, y0 - h);
    grad.addColorStop(0, `rgba(255,246,220,${0.95 * alpha})`);
    grad.addColorStop(0.22, `rgba(255,196,80,${0.9 * alpha})`);
    grad.addColorStop(0.55, `rgba(255,120,24,${0.62 * alpha})`);
    grad.addColorStop(0.82, `rgba(190,54,8,${0.26 * alpha})`);
    grad.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    const tx = x + tip;
    g.moveTo(x - w, y0);
    g.bezierCurveTo(x - w * 1.15, y0 - h * 0.45, tx - w * 0.55, y0 - h * 0.8, tx, y0 - h);
    g.bezierCurveTo(tx + w * 0.55, y0 - h * 0.8, x + w * 1.15, y0 - h * 0.45, x + w, y0);
    g.closePath();
    g.fill();
  };
  for (let i = 0; i < 7; i++) tongue(64 + (rng() - 0.5) * 44, 256, 256 * (0.5 + rng() * 0.35), 14 + rng() * 12, 0.35, (rng() - 0.5) * 26);
  for (let i = 0; i < 9; i++) tongue(64 + (rng() - 0.5) * 30, 256, 256 * (0.3 + rng() * 0.5), 5 + rng() * 7, 0.9, (rng() - 0.5) * 22);
  const mask = g.createLinearGradient(0, 0, 0, 256);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.12, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = mask;
  g.fillRect(0, 0, 128, 90);
  g.globalCompositeOperation = 'source-over';
  const tex = new yl(c);
  tex.colorSpace = _t;
  return tex;
}

function makeGlowTexture(inner = 'rgba(255,226,170,1)', mid = 'rgba(255,140,40,0.35)') {
  const { c, g } = T_(128, 128);
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.62, 'rgba(255,90,20,0.08)');
  grad.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new yl(c);
  tex.colorSpace = _t;
  return tex;
}

function makeLeafQuad() {
  const pos = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0];
  const uv = [0.03, 0.02, 0.97, 0.02, 0.97, 0.98, 0.03, 0.98];
  const col = [0.46, 0.52, 0.4, 0.46, 0.52, 0.4, 1, 1, 0.92, 1, 1, 0.92];
  const idx = [0, 1, 2, 0, 2, 3];
  const geo = new _o();
  geo.setAttribute('position', new co(pos, 3));
  geo.setAttribute('uv', new co(uv, 2));
  geo.setAttribute('color', new co(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

let windTimeUniform = null;
let windStrengthUniform = null;
export function m1(t, strength = 1) {
  if (windTimeUniform) windTimeUniform.value = t;
  if (windStrengthUniform) windStrengthUniform.value = strength;
}

function applyWindShader(mat, opts = {}) {
  if (!windTimeUniform) {
    windTimeUniform = { value: 0 };
    windStrengthUniform = { value: 1 };
  }
  const amp = opts.amp ?? 0.08;
  const flutter = opts.flutter ?? 0.02;
  const heightWeight = opts.heightWeight !== false;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.uniforms.uWindStrength = windStrengthUniform;
    shader.uniforms.uSwayAmp = { value: amp };
    shader.uniforms.uFlutter = { value: flutter };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform float uSwayAmp;
        uniform float uFlutter;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 wpos = vec3(0.0);
          #ifdef USE_INSTANCING
            wpos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif
          float wt = uWindTime * uWindStrength;
          float wp = wpos.x * 0.55 + wpos.z * 0.42;
          float gust = sin(wt * 0.85 + wp) * 0.55 + sin(wt * 1.7 + wp * 1.9 + 1.3) * 0.3 + sin(wt * 0.31 + wp * 0.4) * 0.15;
          float hw = ${heightWeight ? 'clamp(position.y, 0.0, 1.5)' : '1.0'};
          float fl = sin(wt * 4.3 + wpos.x * 3.1 + position.y * 5.0) * uFlutter + sin(wt * 7.1 + wpos.z * 4.3) * uFlutter * 0.6;
          transformed.x += (gust * uSwayAmp + fl) * hw;
          transformed.z += (gust * 0.35 * uSwayAmp - fl * 0.5) * hw;
        }`);
  };
  mat.customProgramCacheKey = () => `wind-${amp}-${flutter}-${heightWeight}`;
  return mat;
}

function buildFoliageMaterials(atlas, windOpts, matOpts = {}) {
  const g = atlas.grid;
  const out = [];
  for (let i = 0; i < g * g; i++) {
    const tex = atlas.texture.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1 / g, 1 / g);
    tex.offset.set((i % g) / g, 1 - (Math.floor(i / g) + 1) / g);
    const mat = new Tl({
      map: tex,
      alphaTest: 0.5,
      side: 2,
      roughness: matOpts.roughness ?? 0.76,
      metalness: 0,
      vertexColors: true,
    });
    applyWindShader(mat, windOpts);
    out.push(mat);
  }
  return out;
}

function scatterHedgeLeaves(opts) {
  const { atlas, walls, height, thickness, count, seed } = opts;
  const rng = m_(seed);
  const g = atlas.grid;
  const segs = walls.map((w) => {
    const dx = w.x2 - w.x1, dz = w.z2 - w.z1;
    const len = Math.hypot(dx, dz) || 0.001;
    return { ...w, len, dx: dx / len, dz: dz / len };
  });
  const weights = segs.map((w) => w.len * (w.skipSides ? thickness : 2 * height + thickness));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const buckets = Array.from({ length: g * g }, () => []);
  const dummy = new oa();
  const up = new V(0, 1, 0);
  const norm = new V();
  const q1 = new sn();
  const q2 = new sn();
  const q3 = new sn();
  const patch = opts.patchiness ?? 0.5;
  const sMin = opts.scaleMin ?? 0.07;
  const sMax = opts.scaleMax ?? 0.13;

  let placed = 0, tries = 0;
  while (placed < count && tries < count * 24) {
    tries++;
    let pick = rng() * totalW;
    let si = 0;
    while (si < segs.length - 1 && !((pick -= weights[si]) <= 0)) si++;
    const seg = segs[si];
    const u = rng();
    const px = seg.x1 + seg.dx * seg.len * u;
    const pz = seg.z1 + seg.dz * seg.len * u;
    if (patch > 0 && 0.5 + 0.5 * Math.sin(px * 0.31 + pz * 0.27 + Math.sin(px * 0.11 - pz * 0.29) * 2) < patch * rng()) continue;

    let x = 0, yPos = 0, z = 0, nx = 0, nz = 0, ny = 0;
    const zone = opts.crownOnly ? 2 : rng();
    if (!seg.skipSides && zone < 0.68) {
      const side = rng() < 0.5 ? 1 : -1;
      const sx = -seg.dz * side, sz = seg.dx * side;
      const push = thickness * 0.5 + 0.004 + rng() ** 2.2 * 0.022;
      x = px + sx * push;
      z = pz + sz * push;
      yPos = rng() ** 0.9 * (height - 0.04) + 0.02;
      nx = sx; nz = sz; ny = 0.66;
    } else if (zone < 0.94) {
      x = px + (rng() - 0.5) * thickness;
      z = pz + (rng() - 0.5) * thickness;
      yPos = height + Math.sin(Math.PI * rng()) * 0.13 - 0.05;
      nx = ((x - px) / (thickness * 0.5)) * 0.35;
      nz = ((z - pz) / (thickness * 0.5)) * 0.35;
      ny = 1;
    } else if (opts.crownOnly) {
      const side = rng() < 0.5 ? 1 : -1;
      const sx = -seg.dz * side, sz = seg.dx * side;
      x = px + sx * (thickness * 0.5 * (0.5 + rng() * 0.6));
      z = pz + sz * (thickness * 0.5 * (0.5 + rng() * 0.6));
      yPos = height + rng() ** 1.6 * 0.26;
      nx = sx; nz = sz; ny = 0.22 + rng() * 0.34;
    } else {
      const side = rng() < 0.5 ? 1 : -1;
      const sx = -seg.dz * side, sz = seg.dx * side;
      x = px + sx * (thickness * 0.5 + (rng() - 0.5) * 0.09);
      z = pz + sz * (thickness * 0.5 + (rng() - 0.5) * 0.09);
      yPos = height + (rng() - 0.35) * 0.14;
      nx = sx * 0.5; nz = sz * 0.5; ny = 0.95;
    }

    const ang = rng() * Math.PI * 2;
    norm.set(nx * (1 - ny * 0.35) + Math.cos(ang) * 0.15, ny * 0.9 + rng() * 0.16, nz * (1 - ny * 0.35) + Math.sin(ang) * 0.15).normalize();
    dummy.position.set(x, yPos, z);
    q1.setFromUnitVectors(up, norm);
    q2.setFromAxisAngle(norm, (rng() - 0.5) * 0.9);
    q3.copy(q2).multiply(q1);
    dummy.quaternion.copy(q3);
    const sc = sMin + rng() ** 1.4 * (sMax - sMin);
    dummy.scale.set(sc * (0.8 + rng() * 0.28), sc, sc);
    dummy.updateMatrix();
    const bi = Math.floor(rng() * g * g);
    buckets[bi].push({ m: dummy.matrix.clone(), c: new G().setHSL(0.27 + (rng() - 0.5) * 0.05, 0.32 + rng() * 0.14, 0.46 + rng() * 0.16) });
    placed++;
  }

  const mats = buildFoliageMaterials(atlas, { amp: opts.amp ?? 0.05, flutter: opts.flutter ?? 0.022, heightWeight: opts.windHeight ?? true });
  const quad = makeLeafQuad();
  const group = new ws();
  for (let i = 0; i < buckets.length; i++) {
    const list = buckets[i];
    if (!list.length) continue;
    const inst = new rl(quad, mats[i], list.length);
    for (let j = 0; j < list.length; j++) {
      inst.setMatrixAt(j, list[j].m);
      inst.setColorAt(j, list[j].c);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }
  return { group, count: placed };
}

function scatterGroundLeaves(maze, wallSegs, thickness, cell, n, half, mobile) {
  const atlas = buildLeafAtlas(777, mobile, true);
  const g = atlas.grid;
  const rng = m_(maze.seed * 3 + 5);
  // Mobile LOD: 5,200 leaves on mobile vs 16,000 on desktop (down from 34,000)
  const targetCount = mobile ? 5200 : 16000;
  const buckets = Array.from({ length: g * g }, () => []);
  const segs = wallSegs.map((w) => {
    const dx = w.x2 - w.x1, dz = w.z2 - w.z1;
    const len = Math.hypot(dx, dz) || 0.001;
    return { ...w, len, dx: dx / len, dz: dz / len };
  });
  const lens = segs.map((s) => s.len);
  const totalLen = lens.reduce((a, b) => a + b, 0);
  const dummy = new oa();

  let placed = 0, tries = 0;
  while (placed < targetCount && tries < targetCount * 16) {
    tries++;
    let px, pz;
    if (rng() < 0.68) {
      let pick = rng() * totalLen;
      let si = 0;
      while (si < segs.length - 1 && !((pick -= lens[si]) <= 0)) si++;
      const s = segs[si];
      const u = rng();
      const side = rng() < 0.5 ? 1 : -1;
      const off = thickness * 0.5 - 0.1 + rng() ** 1.7 * 1.5;
      px = s.x1 + s.dx * s.len * u + -s.dz * side * off;
      pz = s.z1 + s.dz * s.len * u + s.dx * side * off;
    } else {
      px = -half - 1 + rng() * ((n - 0.5) * cell + 2);
      pz = -half - 14 + rng() * ((n - 0.5) * cell + 15);
    }

    let blocked = false;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const rx = px - s.x1, rz = pz - s.z1;
      const along = rx * s.dx + rz * s.dz;
      if (!(along < -0.1 || along > s.len + 0.1) && Math.abs(rx * -s.dz + rz * s.dx) < thickness * 0.5 + 0.02) {
        blocked = true;
        break;
      }
    }
    if (blocked || px < -half - 1 || pz < -half - 14 || pz > (n - 0.5) * cell + 1) continue;

    dummy.position.set(px, 0.012 + rng() * 0.03 + rng() ** 3 * 0.05, pz);
    dummy.rotation.set(-Math.PI / 2 + (rng() - 0.5) * 0.5, 0, 0);
    dummy.rotation.z = rng() * Math.PI * 2;
    const sc = 0.12 + rng() ** 1.4 * 0.18;
    dummy.scale.set(sc * (0.8 + rng() * 0.5), sc, sc);
    dummy.updateMatrix();
    buckets[Math.floor(rng() * g * g)].push({
      m: dummy.matrix.clone(),
      c: new G().setHSL(0.09 + rng() * 0.08, 0.3 + rng() * 0.35, 0.35 + rng() * 0.3),
    });
    placed++;
  }

  const group = new ws();
  const quad = new K(1, 1);
  for (let i = 0; i < buckets.length; i++) {
    const list = buckets[i];
    if (!list.length) continue;
    const tex = atlas.texture.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1 / g, 1 / g);
    tex.offset.set((i % g) / g, 1 - (Math.floor(i / g) + 1) / g);
    const inst = new rl(
      quad,
      new Tl({
        map: tex,
        alphaTest: 0.45,
        side: 2,
        roughness: 0.82,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      list.length
    );
    for (let j = 0; j < list.length; j++) {
      inst.setMatrixAt(j, list[j].m);
      inst.setColorAt(j, list[j].c);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }
  return group;
}

// Shared WebP texture assets (95% smaller than original base64 PNGs)
export function loadGameTextures() {
  const mkSurface = () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const tex = new yl(c);
    tex.wrapS = tex.wrapT = 1002;
    tex.colorSpace = _t;
    tex.anisotropy = isMobileDevice() ? 2 : 4;
    return tex;
  };

  const paving = mkSurface();
  const hedges = mkSurface();

  const photo = new Image();
  photo.decoding = 'async';
  const atlas = new yl(photo);
  atlas.colorSpace = _t;
  atlas.anisotropy = isMobileDevice() ? 2 : 4;

  const nightImage = new Image();
  nightImage.decoding = 'async';
  const nightMap = new yl(nightImage);
  nightMap.colorSpace = _t;

  const pHarry = new Image();
  const pVold = new Image();
  const portraits = [new yl(pHarry), new yl(pVold)];
  portraits.forEach((p) => { p.colorSpace = _t; });

  const tiles = new Image();
  tiles.decoding = 'async';

  const loadImg = (img, src, onDone) =>
    new Promise((resolve) => {
      img.onload = () => {
        if (onDone) onDone();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = src;
    });

  const ready = Promise.all([
    loadImg(photo, './assets/textures/atlas.webp', () => { atlas.needsUpdate = true; }),
    loadImg(pHarry, './assets/textures/portrait_harry.webp', () => { portraits[0].needsUpdate = true; }),
    loadImg(pVold, './assets/textures/portrait_voldemort.webp', () => { portraits[1].needsUpdate = true; }),
    loadImg(nightImage, './assets/textures/night_sky.webp', () => { nightMap.needsUpdate = true; }),
    loadImg(tiles, './assets/textures/tiles.webp', () => {
      const h = tiles.height / 2;
      for (const [mat, idx] of [[paving, 0], [hedges, 1]]) {
        mat.image.getContext('2d').drawImage(tiles, 0, idx * h + 4, tiles.width, h - 8, 0, 0, 1024, 512);
        mat.needsUpdate = true;
      }
    }),
  ]);

  return { atlas, portraits, nightMap, paving, hedges, ready };
}

function buildMazeGeometry(maze, textures, mobile) {
  const { n, cell } = maze;
  const group = new ws();
  const colliders = [];
  const segments = [];
  const half = cell / 2;
  const thick = 0.66;
  const height = 2.65;
  const uvScale = 2.6;
  const rawWalls = [];

  for (let r = 0; r <= n; r++) {
    let start = -1;
    for (let c = 0; c <= n; c++) {
      const wall = c < n && ((r > 0 && w_(maze, c, r - 1, 2)) || (r < n && w_(maze, c, r, 0)));
      if (wall && start < 0) start = c;
      if (!wall && start >= 0) {
        rawWalls.push({ x1: (start - 0.5) * cell, z1: (r - 0.5) * cell, x2: (c - 0.5) * cell, z2: (r - 0.5) * cell });
        start = -1;
      }
    }
  }
  for (let c = 0; c <= n; c++) {
    let start = -1;
    for (let r = 0; r <= n; r++) {
      const wall = r < n && ((c > 0 && w_(maze, c - 1, r, 1)) || (c < n && w_(maze, c, r, 3)));
      if (wall && start < 0) start = r;
      if (!wall && start >= 0) {
        rawWalls.push({ x1: (c - 0.5) * cell, z1: (start - 0.5) * cell, x2: (c - 0.5) * cell, z2: (r - 0.5) * cell });
        start = -1;
      }
    }
  }
  rawWalls.push({ x1: -half, z1: -half, x2: -half, z2: -half - 13 });
  rawWalls.push({ x1: half, z1: -half, x2: half, z2: -half - 13 });
  rawWalls.push({ x1: -half, z1: -half - 13, x2: half, z2: -half - 13 });

  const pos = [], norm = [], uv = [], col = [], idx = [];
  const rng = m_(maze.seed + 101);
  let u0 = 0, v0 = 0, tint = 1;

  function quad(a, b, c, dPt, nx, ny, nz, sBot = 1, sTop = 1) {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...dPt);
    for (let k = 0; k < 4; k++) norm.push(nx, ny, nz);
    const wLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const hLen = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    uv.push(u0, v0, u0 + wLen / uvScale, v0, u0 + wLen / uvScale, v0 + hLen / uvScale, u0, v0 + hLen / uvScale);
    col.push(0.55 * sBot * tint, 0.62 * sBot * tint, 0.5 * sBot * tint);
    col.push(0.55 * sBot * tint, 0.62 * sBot * tint, 0.5 * sBot * tint);
    col.push(0.98 * sTop * tint, sTop * tint, 0.92 * sTop * tint);
    col.push(0.98 * sTop * tint, sTop * tint, 0.92 * sTop * tint);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  for (const seg of rawWalls) {
    const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const tx = dx / len, tz = dz / len;
    const nx = -tz, nz = tx;
    const ox = nx * thick * 0.5, oz = nz * thick * 0.5;
    const p1 = [seg.x1 + ox, seg.z1 + oz];
    const p2 = [seg.x2 + ox, seg.z2 + oz];
    const p3 = [seg.x2 - ox, seg.z2 - oz];
    const p4 = [seg.x1 - ox, seg.z1 - oz];
    u0 = rng() * 4;
    v0 = rng() * 4;
    tint = 0.88 + rng() * 0.24;
    const topShade = 0.86 + rng() * 0.22;
    quad([p1[0], 0, p1[1]], [p2[0], 0, p2[1]], [p2[0], height, p2[1]], [p1[0], height, p1[1]], nx, 0, nz, 1, topShade);
    quad([p3[0], 0, p3[1]], [p4[0], 0, p4[1]], [p4[0], height, p4[1]], [p3[0], height, p3[1]], -nx, 0, -nz, 1, topShade);
    quad([p4[0], 0, p4[1]], [p1[0], 0, p1[1]], [p1[0], height, p1[1]], [p4[0], height, p4[1]], -tx, 0, -tz, 1, topShade);
    quad([p2[0], 0, p2[1]], [p3[0], 0, p3[1]], [p3[0], height, p3[1]], [p2[0], height, p2[1]], tx, 0, tz, 1, topShade);
    quad([p1[0], height, p1[1]], [p2[0], height, p2[1]], [p3[0], height, p3[1]], [p4[0], height, p4[1]], 0, 1, 0, 0.8, 0.8);
    segments.push({ x1: seg.x1, z1: seg.z1, x2: seg.x2, z2: seg.z2 });
    colliders.push({
      minX: Math.min(p1[0], p2[0], p3[0], p4[0]),
      maxX: Math.max(p1[0], p2[0], p3[0], p4[0]),
      minZ: Math.min(p1[1], p2[1], p3[1], p4[1]),
      maxZ: Math.max(p1[1], p2[1], p3[1], p4[1]),
    });
  }

  const hedgeGeo = new _o();
  hedgeGeo.setAttribute('position', new co(pos, 3));
  hedgeGeo.setAttribute('normal', new co(norm, 3));
  hedgeGeo.setAttribute('uv', new co(uv, 2));
  hedgeGeo.setAttribute('color', new co(col, 3));
  hedgeGeo.setIndex(idx);

  textures.hedges.repeat.set(0.92, 1.84);
  const hedgeMesh = new ns(
    hedgeGeo,
    new Tl({
      map: textures.hedges,
      bumpMap: textures.hedges,
      bumpScale: 0.012,
      roughness: 0.87,
      metalness: 0,
      color: 0x93b399,
      vertexColors: true,
    })
  );
  hedgeMesh.frustumCulled = false;
  group.add(hedgeMesh);

  // Mobile-friendly foliage budgets (down from 70,000 -> ~14k mobile / ~38k desktop)
  const leafAtlas = buildLeafAtlas(1234, mobile, false);
  const scaleF = mobile ? 0.22 : 0.56;
  group.add(scatterHedgeLeaves({ atlas: leafAtlas, walls: segments, height, thickness: thick, count: Math.round(38000 * scaleF), seed: maze.seed + 11, patchiness: 0.3, scaleMin: mobile ? 0.05 : 0.036, scaleMax: mobile ? 0.088 : 0.068, amp: 0.008, flutter: 0.004 }).group);
  group.add(scatterHedgeLeaves({ atlas: leafAtlas, walls: segments, height, thickness: thick * 1.01, count: Math.round(12000 * scaleF), seed: maze.seed + 23, patchiness: 0.25, scaleMin: 0.06, scaleMax: 0.095, amp: 0.011, flutter: 0.005 }).group);
  group.add(scatterHedgeLeaves({ atlas: leafAtlas, walls: segments, height, thickness: thick, count: Math.round(20000 * scaleF), seed: maze.seed + 37, patchiness: 0, scaleMin: 0.095, scaleMax: 0.165, amp: 0.024, flutter: 0.012, crownOnly: true }).group);

  // Paving ground (dead i1()/a1() procedural noise removed!)
  const minX = -half - 14;
  const maxX = (n - 0.5) * cell + 14;
  const minZ = -half - 27;
  const maxZ = (n - 0.5) * cell + 14;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  textures.paving.repeat.set(spanX / 3.4, spanZ / 1.7);
  const ground = new ns(
    new K(spanX, spanZ, 1, 1),
    new Tl({ map: textures.paving, bumpMap: textures.paving, bumpScale: 0.036, roughness: 0.54, metalness: 0.08, color: 0xbbbcc6 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  group.add(ground);

  group.add(scatterGroundLeaves(maze, rawWalls, thick, cell, n, half, mobile));

  // Mist sprites (fewer on mobile for less alpha overdraw)
  const fogMat = new ac({ map: makeFogTexture(), transparent: true, depthWrite: false, opacity: 0.5, color: 0x9fb4cc, fog: false });
  const mists = [];
  const fogRng = m_(maze.seed + 77);
  const fogCount = mobile ? 22 : 42;
  for (let i = 0; i < fogCount; i++) {
    const sp = new yc(fogMat.clone());
    const alphaSeed = fogRng();
    const bx = -half - 2 + fogRng() * ((n - 1) * cell + 4);
    const bz = -half - 4 + fogRng() * ((n - 1) * cell + 21);
    sp.position.set(bx, 0.35 + fogRng() * 1.5, bz);
    const sz = 4.5 + fogRng() * 7;
    sp.scale.set(sz, sz * 0.55, 1);
    sp.material.opacity = 0.06 + alphaSeed * 0.1;
    group.add(sp);
    mists.push({ sp, baseX: bx, baseZ: bz, ph: fogRng() * 100, sp2: 0.05 + fogRng() * 0.12 });
  }

  const bounds = { minX: -half - thick, maxX: (n - 0.5) * cell + thick, minZ: -half - 13 - thick, maxZ: (n - 0.5) * cell + thick };

  return {
    group,
    colliders,
    segments,
    cellToWorld: (cx, cz) => [cx * cell, cz * cell],
    entrance: [0, -half - 7.15],
    startYaw: Math.PI,
    groundY: 0,
    insideHedge(px, pz, pad = 0) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        if (px > b.minX - pad && px < b.maxX + pad && pz > b.minZ - pad && pz < b.maxZ + pad) return true;
      }
      return false;
    },
    bounds,
    update(dt, time, camPos) {
      for (const m of mists) {
        m.sp.position.x = m.baseX + Math.sin(time * m.sp2 + m.ph) * 2.6 + ((time * 0.25) % 3);
        m.sp.position.z = m.baseZ + Math.cos(time * m.sp2 * 0.7 + m.ph * 1.3) * 2.2;
        const dist = Math.hypot(camPos.x - m.sp.position.x, camPos.z - m.sp.position.z);
        const fade = Math.min(1, Math.max(0, (dist - 1.5) / 4));
        m.sp.material.opacity = (0.05 + 0.09 * (0.5 + 0.5 * Math.sin(time * 0.3 + m.ph))) * fade;
      }
    },
  };
}

function buildGoblet(x, z) {
  const group = new ws();
  const profile = [
    [0, 0], [0.42, 0], [0.44, 0.05], [0.34, 0.12], [0.14, 0.2], [0.09, 0.34], [0.1, 0.5],
    [0.16, 0.58], [0.1, 0.64], [0.1, 0.68], [0.2, 0.74], [0.36, 0.84], [0.44, 1],
    [0.46, 1.14], [0.44, 1.2], [0.4, 1.2], [0.39, 1.1], [0.35, 0.96], [0.26, 0.84], [0.1, 0.78], [0, 0.77],
  ].map(([px, py]) => new B(px, py));

  const cup = new ns(
    new Cl(profile, 32),
    new Tl({ color: 0xb98a34, metalness: 0.92, roughness: 0.32, emissive: 0x4a2a08, emissiveIntensity: 0.55, side: 2 })
  );
  cup.scale.setScalar(0.9);
  group.add(cup);

  const emberDisc = new ns(new Sl(0.3, 18), new to({ color: 0xff7a1c }));
  emberDisc.rotation.x = -Math.PI / 2;
  emberDisc.position.y = 0.9;
  group.add(emberDisc);

  const flameTex = makeFlameTexture();
  flameTex.wrapS = flameTex.wrapT = f;
  const flames = [];
  const flameGeo = new K(1.1, 1.9);
  flameGeo.translate(0, 0.95, 0);
  for (let i = 0; i < 5; i++) {
    const mat = new to({ map: flameTex, transparent: true, depthWrite: false, blending: 2, side: 2, color: 0xffb14a, opacity: 0.9, fog: false });
    const mesh = new ns(flameGeo, mat);
    mesh.position.y = 0.92;
    mesh.rotation.y = (i / 5) * Math.PI;
    const h = 0.8 + (i % 3) * 0.12;
    mesh.scale.set(h, h, h);
    group.add(mesh);
    flames.push({ mesh, mat, ph: i * 1.7, h });
  }

  const count = 72;
  const arr = new Float32Array(count * 3);
  const spd = new Float32Array(count);
  const ph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = (Math.random() - 0.5) * 0.6;
    arr[i * 3 + 1] = 1 + Math.random() * 3;
    arr[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    spd[i] = 0.25 + Math.random() * 0.5;
    ph[i] = Math.random() * 10;
  }
  const sparkGeo = new _o();
  sparkGeo.setAttribute('position', new ao(arr, 3));
  group.add(new _l(sparkGeo, new fl({ color: 0xffa040, size: 0.055, transparent: true, opacity: 0.9, blending: 2, depthWrite: false, sizeAttenuation: true, fog: false })));

  const light = new ed(0xff8a30, 26, 22, 1.7);
  light.position.set(0, 1.5, 0);
  group.add(light);

  const auraMat = new ac({ map: makeGlowTexture('rgba(255,222,160,0.95)', 'rgba(255,138,40,0.34)'), color: 0xffffff, transparent: true, opacity: 0.25, blending: 2, depthWrite: false, fog: false });
  const aura = new yc(auraMat);
  aura.scale.set(6, 6, 1);
  aura.position.y = 1.6;
  group.add(aura);

  group.position.set(x, 0, z);
  return {
    group,
    light,
    position: new V(x, 0, z),
    update(time) {
      light.intensity = 24 + Math.sin(time * 7.3) * 2.4 + Math.sin(time * 13.1) * 1.6 + Math.sin(time * 3.1) * 2.5;
      light.color.setHSL(0.065 + 0.015 * Math.sin(time * 5), 0.95, 0.55);
      for (const flm of flames) {
        const sc = flm.h * (0.85 + 0.18 * Math.sin(time * 6.3 + flm.ph) + 0.08 * Math.sin(time * 11 + flm.ph));
        flm.mesh.scale.set(sc, sc * (1 + 0.1 * Math.sin(time * 4.1 + flm.ph)), sc);
        flm.mesh.rotation.y += 0.004;
        flm.mat.opacity = 0.75 + 0.2 * Math.sin(time * 8.5 + flm.ph);
      }
      const p = sparkGeo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        p[i * 3 + 1] += spd[i] * 0.016;
        p[i * 3] += Math.sin(time * 1.3 + ph[i]) * 0.0025;
        p[i * 3 + 2] += Math.cos(time * 1.1 + ph[i]) * 0.0025;
        if (p[i * 3 + 1] > 5.5) {
          p[i * 3 + 1] = 1 + Math.random() * 0.3;
          p[i * 3] = (Math.random() - 0.5) * 0.5;
          p[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
        }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      auraMat.opacity = 0.18 + 0.08 * Math.sin(time * 3.3) + 0.04 * Math.sin(time * 9.1);
      aura.scale.setScalar(5.5 + Math.sin(time * 2.1) * 0.6);
    },
  };
}

// Ambient environment audio (wind, owls, rustle, footsteps)
export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.windBus = null;
    this.windLowpass = null;
    this.rustleBus = null;
    this.started = false;
    this.noise = [];
    this.windTarget = 1;
    this.windNow = 1;
    this.t = 0;
  }

  start(sharedCtx = null) {
    if (this.started) return;
    this.started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = sharedCtx || new AC();
      const t = this.ctx;
      this.master = t.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(t.destination);
      this.master.gain.exponentialRampToValueAtTime(0.68, t.currentTime + 2.0);

      const mkNoise = (sec, brown) => {
        const len = Math.floor(t.sampleRate * sec);
        const buf = t.createBuffer(1, len, t.sampleRate);
        const ch = buf.getChannelData(0);
        let acc = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          if (brown) {
            acc = (acc + 0.02 * w) / 1.02;
            ch[i] = acc * 3.5;
          } else {
            ch[i] = w;
          }
        }
        return buf;
      };
      const nBrown1 = mkNoise(4, true);
      const nWhite = mkNoise(2.5, false);
      const nPink = (() => {
        const len = Math.floor(t.sampleRate * 3);
        const buf = t.createBuffer(1, len, t.sampleRate);
        const ch = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.963 * b1 + w * 0.2965164;
          b2 = 0.57 * b2 + w * 1.0526913;
          ch[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
        }
        return buf;
      })();
      this.noise = [nBrown1, nBrown1, nWhite, nPink];

      this.windBus = t.createGain();
      this.windBus.gain.value = 0.52;
      this.windBus.connect(this.master);

      this.rustleBus = t.createGain();
      this.rustleBus.gain.value = 0.48;
      this.rustleBus.connect(this.master);

      const addWind = (buf, freq, q, gainVal, lfoFreq) => {
        const src = t.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp = t.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = freq;
        lp.Q.value = q;
        const g = t.createGain();
        g.gain.value = gainVal;
        src.connect(lp).connect(g).connect(this.windBus);
        src.start(0, Math.random() * 1.5);
        const lfo = t.createOscillator();
        lfo.frequency.value = lfoFreq;
        const lg = t.createGain();
        lg.gain.value = freq * 0.35;
        lfo.connect(lg).connect(lp.frequency);
        lfo.start();
        return lp;
      };
      this.windLowpass = addWind(nBrown1, 340, 0.6, 0.24, 0.05);
      addWind(nPink, 580, 0.5, 0.12, 0.064);

      const addRustle = (buf, freq, gainVal) => {
        const src = t.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const hp = t.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 900;
        const bp = t.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = 0.8;
        const g = t.createGain();
        g.gain.value = gainVal;
        src.connect(hp).connect(bp).connect(g).connect(this.rustleBus);
        src.start(0, Math.random());
      };
      addRustle(nWhite, 3800, 0.04);
      addRustle(nPink, 5200, 0.035);

      const scheduleCritter = () => {
        setTimeout(() => {
          if (this.ctx && this.ctx.state === 'running') {
            if (Math.random() < 0.65) this.owl();
          }
          scheduleCritter();
        }, 14000 + Math.random() * 20000);
      };
      scheduleCritter();
    } catch (err) {
      console.warn('ambient audio init failed', err);
    }
  }

  resume() {
    try {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    } catch {}
  }

  owl() {
    const t = this.ctx;
    if (!t || !this.master) return;
    const now = t.currentTime + 0.1;
    for (let i = 0; i < 2; i++) {
      const osc = t.createOscillator();
      osc.type = 'sine';
      const g = t.createGain();
      const freq = 330 + Math.random() * 55;
      osc.frequency.setValueAtTime(freq, now + i * 1.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.84, now + i * 1.05 + 0.55);
      g.gain.setValueAtTime(0.0001, now + i * 1.05);
      g.gain.linearRampToValueAtTime(0.04, now + i * 1.05 + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 1.05 + 0.8);
      osc.connect(g).connect(this.master);
      osc.start(now + i * 1.05);
      osc.stop(now + i * 1.05 + 0.9);
    }
  }

  setWind(v) {
    this.windTarget = v;
  }

  update(dt) {
    if (!this.ctx || !this.windBus) return;
    this.t += dt;
    this.windNow += (this.windTarget - this.windNow) * Math.min(1, dt * 0.7);
    const now = this.ctx.currentTime;
    try {
      const sway = 0.8 + 0.22 * Math.sin(this.t * 0.37) + 0.12 * Math.sin(this.t * 0.93 + 1.2);
      this.windBus.gain.setTargetAtTime(0.5 * this.windNow * sway, now, 0.4);
      this.rustleBus.gain.setTargetAtTime(0.4 + 0.4 * this.windNow, now, 0.3);
    } catch {}
  }

  footstep(vol = 1) {
    const t = this.ctx;
    if (!t || !this.master) return;
    try {
      const now = t.currentTime;
      const buf = this.noise[2];
      if (!buf) return;
      const src = t.createBufferSource();
      src.buffer = buf;
      const bp = t.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2100 + Math.random() * 1700;
      bp.Q.value = 0.6;
      const g = t.createGain();
      const dur = 0.11 + Math.random() * 0.06;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 * vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp).connect(g).connect(this.master);
      src.start(now, Math.random() * (buf.duration - 0.35), dur + 0.04);

      const thump = t.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(92 + Math.random() * 18, now);
      thump.frequency.exponentialRampToValueAtTime(44, now + 0.09);
      const tg = t.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.linearRampToValueAtTime(0.08 * vol, now + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      thump.connect(tg).connect(this.master);
      thump.start(now);
      thump.stop(now + 0.13);
    } catch {}
  }

  swell() {
    const t = this.ctx;
    if (!t || !this.master) return;
    try {
      const now = t.currentTime;
      const osc = t.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(52, now);
      osc.frequency.exponentialRampToValueAtTime(96, now + 1.1);
      osc.frequency.exponentialRampToValueAtTime(42, now + 3.2);
      const g = t.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 3.8);
    } catch {}
  }
}

const EYE_H = 1.68;
const PLAYER_R = 0.42;

export class MazeWorld {
  constructor(canvas, journey, textures, callbacks = {}) {
    this.canvas = canvas;
    this.journey = journey;
    this.textures = textures;
    this.cb = callbacks;
    this.mobile = isMobileDevice();

    this.pos = new V();
    this.yaw = 0;
    this.pitch = 0;
    this.yawT = 0;
    this.pitchT = 0;
    this.vel = new B();
    this.bobT = 0;
    this.bobAmt = 0;
    this.started = false;
    this.won = false;
    this.paused = false;
    this.time = 0;
    this.frames = 0;
    this.last = 0;
    this.raf = 0;
    this.hudT = 0;
    this.lastFrameAt = 0;
    this.watchdog = 0;
    this.keys = new Set();
    this.moveTouchId = null;
    this.lookTouchId = null;
    this.stickBase = { x: 0, y: 0 };
    this.stickVec = { x: 0, y: 0 };
    this.lookLast = { x: 0, y: 0 };
    this.joyEl = null;
    this.joyKnobEl = null;
    this.perfAcc = 0;
    this.perfN = 0;

    // Disable MSAA on mobile for +30% GPU performance
    const renderer = new p_({
      canvas,
      antialias: !this.mobile,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: false,
    });
    this.dprCap = this.mobile ? 1.15 : 1.35;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    renderer.setPixelRatio(this.dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = _t;
    renderer.toneMapping = 4;
    renderer.toneMappingExposure = 1.34;
    this.renderer = renderer;

    const scene = new tc();
    scene.background = new G(0x05070d);
    scene.fog = new ec(0x070b14, 0.038);
    this.scene = scene;

    const camera = new vs(74, window.innerWidth / window.innerHeight, 0.05, 400);
    camera.rotation.order = 'YXZ';
    this.camera = camera;
    scene.add(camera);

    const sizes = [8, 11, 15];
    const seeds = [3127, 9135, 64731];
    this.maze = C_(sizes[journey], 4, seeds[journey]);
    this.world = buildMazeGeometry(this.maze, textures, this.mobile);
    scene.add(this.world.group);

    const [gx, gz] = this.world.cellToWorld(this.maze.ex, this.maze.ez);
    this.goblet = buildGoblet(gx, gz);
    scene.add(this.goblet.group);

    scene.add(new gu(0x3a5a96, 0x131c10, 0.92));
    scene.add(new id(0x22305e, 0.62));
    const moon = new rd(0xa9c0ee, 1.55);
    moon.position.set(-38, 60, -30);
    scene.add(moon);
    const rim = new rd(0x6d80b0, 0.5);
    rim.position.set(30, 40, 35);
    scene.add(rim);

    const torch = new Su(0xffd9a0, 88, 30, Math.PI / 4.2, 0.75, 1.5);
    torch.position.set(0, 0, 0.1);
    const target = new oa();
    target.position.set(0, 0, -1);
    this.torchTarget = target;
    camera.add(target);
    camera.add(torch);
    torch.target = target;
    this.torch = torch;
    torch.color.setHex([0xffdc97, 0xa7eaff, 0xffbaa2][journey]);
    scene.fog.color.setHex([0x0b211b, 0x152443, 0x301728][journey]);

    const camGlow = new ed(0xffcf95, 1.4, 9.5, 1.9);
    camGlow.position.set(0, -0.15, -0.3);
    camera.add(camGlow);

    this.audio = new AmbientAudio();
    this.pos.set(0, 0, this.world.entrance[1]);
    this.yaw = this.world.startYaw;
    this.pitch = -0.03;
    this.yawT = this.yaw;
    this.pitchT = this.pitch;

    this.loop = () => {
      if (!this.started) return;
      this.raf = requestAnimationFrame(this.loop);
      const now = performance.now();
      this.lastFrameAt = now;
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt > 0.08) dt = 0.08;
      this.adaptQuality(dt);
      this.tick(dt);
      this.renderer.render(this.scene, this.camera);
      this.frames++;
    };

    this.bindInput();
  }

  isTouch() {
    return matchMedia('(pointer: coarse)').matches;
  }

  bindInput() {
    const el = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    el.addEventListener('click', () => {
      if (!this.paused && this.started && !this.isTouch() && !this.nativeMouse && document.pointerLockElement !== el) {
        el.requestPointerLock?.()?.catch?.(() => {});
      }
    });
    document.addEventListener('pointerlockchange', () => {
      document.body.classList.toggle('locked', document.pointerLockElement === el);
    });
    document.addEventListener('mousemove', (e) => {
      if (this.paused || this.phase === 4) return;
      if ((document.pointerLockElement === el || (e.buttons & 1) || e.target === el) && (e.movementX || e.movementY)) {
        this.manualUntil = this.time + 1.45;
      }
      if (document.pointerLockElement === el) {
        this.yawT -= e.movementX * 0.0022;
        this.pitchT = Math.max(-1.04, Math.min(0.54, this.pitchT - e.movementY * 0.0022));
      } else if (this.started && !this.isTouch() && ((e.buttons & 1) || (e.target === el && !this.nativeMouse))) {
        this.yawT -= e.movementX * 0.003;
        this.pitchT = Math.max(-1.04, Math.min(0.54, this.pitchT - e.movementY * 0.003));
      }
    });

    el.addEventListener('touchstart', (e) => {
      for (const touch of Array.from(e.changedTouches)) {
        const leftHalf = touch.clientX < window.innerWidth * 0.5;
        if (leftHalf && this.moveTouchId === null) {
          this.moveTouchId = touch.identifier;
          this.stickBase.x = touch.clientX;
          this.stickBase.y = touch.clientY;
          this.stickVec.x = 0;
          this.stickVec.y = 0;
          this.showJoy(touch.clientX, touch.clientY);
        } else if (!leftHalf && this.lookTouchId === null) {
          this.lookTouchId = touch.identifier;
          this.lookLast.x = touch.clientX;
          this.lookLast.y = touch.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });

    el.addEventListener('touchmove', (e) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.identifier === this.moveTouchId) {
          const dx = touch.clientX - this.stickBase.x;
          const dy = touch.clientY - this.stickBase.y;
          const dist = Math.hypot(dx, dy) || 1;
          const norm = Math.min(1, dist / 64);
          const mag = norm < 0.12 ? 0 : (norm - 0.12) / 0.88;
          this.stickVec.x = (dx / dist) * mag;
          this.stickVec.y = -(dy / dist) * mag;
          this.moveJoyKnob((dx / dist) * norm * 64, (dy / dist) * norm * 64);
        } else if (touch.identifier === this.lookTouchId && this.phase !== 4) {
          this.manualUntil = this.time + 1.45;
          const dx = touch.clientX - this.lookLast.x;
          const dy = touch.clientY - this.lookLast.y;
          this.lookLast.x = touch.clientX;
          this.lookLast.y = touch.clientY;
          this.yawT -= dx * Math.min(0.009, 4.5 / window.innerWidth);
          this.pitchT = Math.max(-1.04, Math.min(0.54, this.pitchT - dy * Math.min(0.006, 2.9 / window.innerHeight)));
        }
      }
      e.preventDefault();
    }, { passive: false });

    const clearTouch = (e) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.identifier === this.moveTouchId) {
          this.moveTouchId = null;
          this.stickVec.x = 0;
          this.stickVec.y = 0;
          this.hideJoy();
        }
        if (touch.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    el.addEventListener('touchend', clearTouch);
    el.addEventListener('touchcancel', clearTouch);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    });
  }

  ensureJoy() {
    if (this.joyEl) return;
    const base = document.createElement('div');
    base.id = 'joy';
    const knob = document.createElement('div');
    knob.className = 'joy-knob';
    base.appendChild(knob);
    document.body.appendChild(base);
    this.joyEl = base;
    this.joyKnobEl = knob;
  }

  showJoy(x, yPos) {
    this.ensureJoy();
    this.joyEl.style.left = `${x}px`;
    this.joyEl.style.top = `${yPos}px`;
    this.joyEl.style.display = 'block';
    this.joyKnobEl.style.transform = 'translate(-50%,-50%)';
  }

  moveJoyKnob(x, yPos) {
    if (this.joyKnobEl) this.joyKnobEl.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${yPos}px))`;
  }

  hideJoy() {
    if (this.joyEl) this.joyEl.style.display = 'none';
  }

  start(sharedAudioCtx = null) {
    if (this.started) return;
    this.started = true;
    this.audio.start(sharedAudioCtx);
    this.audio.resume();
    this.last = performance.now();
    this.lastFrameAt = this.last;
    this.loop();
    this.watchdog = window.setInterval(() => {
      if (!this.started || document.visibilityState !== 'visible') return;
      const now = performance.now();
      if (now - this.lastFrameAt > 350) {
        const dt = Math.min(0.08, (now - this.last) / 1000);
        this.last = now;
        this.lastFrameAt = now;
        this.tick(dt);
        this.renderer.render(this.scene, this.camera);
      }
    }, 150);
  }

  stop() {
    this.started = false;
    cancelAnimationFrame(this.raf);
    if (this.watchdog) {
      window.clearInterval(this.watchdog);
      this.watchdog = 0;
    }
  }

  collideAxis(px, pz) {
    const col = this.world.colliders;
    for (let i = 0; i < col.length; i++) {
      const b = col[i];
      if (px > b.minX - PLAYER_R && px < b.maxX + PLAYER_R && pz > b.minZ - PLAYER_R && pz < b.maxZ + PLAYER_R) return true;
    }
    return false;
  }

  movePlayer(dx, dz) {
    const nx = this.pos.x + dx;
    if (!this.collideAxis(nx, this.pos.z)) this.pos.x = nx;
    const nz = this.pos.z + dz;
    if (!this.collideAxis(this.pos.x, nz)) this.pos.z = nz;
    const b = this.world.bounds;
    this.pos.x = Math.max(b.minX - 0.3, Math.min(b.maxX + 0.3, this.pos.x));
    this.pos.z = Math.max(b.minZ - 0.3, Math.min(b.maxZ + 0.3, this.pos.z));
  }

  adaptQuality(dt) {
    if (dt > 0.08) return;
    this.perfAcc += dt;
    this.perfN++;
    if (this.perfN < 40) return;
    const avg = this.perfAcc / this.perfN;
    this.perfAcc = 0;
    this.perfN = 0;
    const minDpr = 0.68;
    if (avg > 0.024 && this.dpr > minDpr) {
      this.dpr = Math.max(minDpr, this.dpr - 0.14);
      this.renderer.setPixelRatio(this.dpr);
    } else if (avg < 0.015 && this.dpr < this.dprCap) {
      this.dpr = Math.min(this.dprCap, this.dpr + 0.08);
      this.renderer.setPixelRatio(this.dpr);
    }
  }

  tick(dt) {
    this.time += dt;
    const k = 1 - Math.exp(-18 * dt);
    this.yaw += (this.yawT - this.yaw) * k;
    this.pitch += (this.pitchT - this.pitch) * k;
    this.updateInput(dt);
    const spd = this.vel.length();
    if (spd > 0.2) {
      this.bobT += dt * (spd > 4 ? 10.5 : 7.6);
      this.bobAmt += (1 - this.bobAmt) * Math.min(1, dt * 6);
    } else {
      this.bobAmt += (0 - this.bobAmt) * Math.min(1, dt * 5);
    }
    const by = Math.sin(this.bobT) * 0.024 * this.bobAmt;
    const bx = Math.cos(this.bobT * 0.5) * 0.012 * this.bobAmt;
    this.camera.position.set(this.pos.x, EYE_H + by, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bobT * 0.5) * 0.0028 * this.bobAmt);
    this.camera.translateX(bx);
    const targetFov = 74 + Math.min(4, spd * 0.7);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4);
    this.camera.updateProjectionMatrix();

    this.torch.intensity = 38 + Math.sin(this.time * 9.3) * 4 + Math.sin(this.time * 17.1) * 2.5;
    m1(this.time, 0.85 + 0.25 * Math.sin(this.time * 0.31) + 0.12 * Math.sin(this.time * 0.77 + 1.4));
    this.world.update(dt, this.time, this.camera.position);
    this.goblet.update(this.time);
    this.audio.setWind(0.8 + 0.45 * Math.sin(this.time * 0.23) + 0.2 * Math.sin(this.time * 0.61));
    this.audio.update(dt);

    const dist = Math.hypot(this.pos.x - this.goblet.position.x, this.pos.z - this.goblet.position.z);
    if (this.foeHP <= 0 && !this.won && dist < 1.75) {
      this.won = true;
      this.audio.swell();
      this.cb.onWin?.();
    }
    this.hudT += dt;
    if (this.hudT > 0.12) {
      this.hudT = 0;
      this.cb.onHud?.({ running: this.started, distance: Math.max(0, dist), time: this.time, nearGoblet: dist < 7 });
    }
  }

  updateInput(dt) {
    if (this.phase === 4) {
      this.vel.set(0, 0);
      return;
    }
    let sx = 0, sz = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) sz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) sz -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) sx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) sx += 1;
    if (this.moveTouchId !== null) {
      sx += this.stickVec.x;
      sz += this.stickVec.y;
    }
    const len = Math.hypot(sx, sz);
    if (len > 1) {
      sx /= len;
      sz /= len;
    }
    const stickMag = this.moveTouchId === null ? 0 : Math.hypot(this.stickVec.x, this.stickVec.y);
    const sprint = k.has('ShiftLeft') || k.has('ShiftRight') || stickMag > 0.88;
    const maxSpd = sprint ? (this.battle ? 3.9 : 4.25) : 1.7;
    const ang = this.freeAngle ?? this.yaw;
    const sn = Math.sin(ang), cs = Math.cos(ang);
    const vx = (cs * sx - sn * sz) * maxSpd;
    const vz = (-sn * sx - cs * sz) * maxSpd;
    const blend = 1 - Math.exp(-(len > 0.01 ? (sprint ? 6.8 : 9.8) : 12.8) * dt);
    this.vel.x += (vx - this.vel.x) * blend;
    this.vel.y += (vz - this.vel.y) * blend;
    if (Math.abs(this.vel.x) > 0.001 || Math.abs(this.vel.y) > 0.001) {
      this.movePlayer(this.vel.x * dt, this.vel.y * dt);
    }
  }
}
