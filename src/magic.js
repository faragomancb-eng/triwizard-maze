import {
  V, K, ws, ns, oa, Tl, to, ac, yc, fl, _l, _o, ao, rl, wl, as, yl, ed, rd, _t
} from './three-core.js';
import { m_, w_, S_, T_ } from './world.js';

const sin = Math.sin;
const cos = Math.cos;
const pi = Math.PI;
const tau = pi * 2;
const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
const vec = (...v) => new V(...v);

const fmtFa = (n) => Math.round(n).toLocaleString('fa-IR');
const vibrate = (pattern) => {
  try { navigator.vibrate?.(pattern); } catch {}
};

function put(p, o, x = 0, y = 0, z = 0) { p.add(o); o.position.set(x, y, z); return o; }
function group(p, ...pos) { return put(p, new ws(), ...pos); }
function fabric(hex, roughness = 0.76, metalness = 0) { return new Tl({ color: hex, roughness, metalness, side: 2 }); }
function flat(color) { return new to({ color, side: 2 }); }
function mesh(p, geo, mat, ...pos) { return put(p, new ns(geo, mat), ...pos); }

const sphere = new wl(1, 18, 13);
const tiny = new wl(1, 10, 8);
function oval(p, m, x, y, z, a, b, c) {
  const o = mesh(p, a < 0.038 ? tiny : sphere, m, x, y, z);
  o.scale.set(a, b, c);
  return o;
}

function grid(p, m, n, h, fn) {
  const geo = new _o();
  const pts = [], idx = [], uv = [];
  for (let j = 0; j <= h; j++) {
    for (let i = 0; i <= n; i++) {
      pts.push(...fn(i / n, j / h));
      uv.push(i / n, j / h);
      const k = j * (n + 1) + i;
      if (i && j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  }
  geo.setAttribute('position', new ao(new Float32Array(pts), 3));
  geo.setAttribute('uv', new ao(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(p, geo, m);
}

function coat(p, m, rows, pleats = 0, N = 22) {
  return grid(p, m, N, rows.length - 1, (u, v) => {
    const [y, w, d, z = 0, x = 0] = rows[Math.round(v * (rows.length - 1))];
    const a = u * tau;
    const b = 1 + pleats * sin(10 * a + 0.5 * v);
    return [x + w * sin(a) * b, y, z + d * cos(a) * b];
  });
}

function rod(p, m, a, b, r, q = r) {
  const base = vec(...a);
  const delta = vec(...b).sub(base);
  const o = coat(p, m, [[0, 0, 0], [0, r, r], [delta.length(), q, q], [delta.length(), 0, 0]], 0, 8);
  o.position.copy(base);
  o.quaternion.setFromUnitVectors(vec(0, 1, 0), delta.normalize());
  return o;
}

function makeCanvasTex(draw, size = 256) {
  const { c, g } = T_(size, size);
  draw(g, size);
  const t = new yl(c);
  t.colorSpace = _t;
  return t;
}

const haloTex = makeCanvasTex((g, s) => {
  const a = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  a.addColorStop(0, '#fff');
  a.addColorStop(0.22, '#ffffff78');
  a.addColorStop(0.6, '#ffffff20');
  a.addColorStop(1, '#fff0');
  g.fillStyle = a;
  g.fillRect(0, 0, s, s);
});

function halo(p, color, r, x = 0, y = 0, z = 0, opacity = 0.8) {
  const o = put(p, new yc(new ac({ map: haloTex, color, depthWrite: false, transparent: true, blending: 2, opacity })), x, y, z);
  o.scale.set(r, r, 1);
  return o;
}

function buildHuman(scene, bad, journey, textures, mobile) {
  const { atlas, portraits } = textures;
  const root = group(scene);
  const hips = group(root);
  const torso = group(hips, 0, 0.96, 0);
  const head = group(torso, 0, 0.657, 0.016);
  head.scale.setScalar(1.069);

  const skin = fabric(bad ? 0x744636 : 0x915739, 0.58);
  const cloth = fabric(bad ? [0x213931, 0x342449, 0x4e1728][journey] : 0x123550);
  const dark = fabric(0x101320);
  const leather = fabric(0x372021, 0.56);
  const gold = fabric(0xb98c51, 0.35, 0.46);
  const black = fabric(0x100d0d);
  const light = flat(bad ? 0xff5239 : 0x61fff9);
  const rng = m_(bad ? 511 : 78);

  const photoMat = (color = 0xffffff, rough = 0.86) => {
    const m = fabric(color, rough);
    m.map = atlas;
    return m;
  };
  const uvMap = (obj, fn) => {
    const uv = obj.geometry.attributes.uv;
    const pos = obj.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const [x, y] = fn(uv.getX(i), uv.getY(i), pos.getX(i), pos.getY(i), pos.getZ(i));
      uv.setXY(i, x / 1254, 1 - y / 1254);
    }
    uv.needsUpdate = true;
    return obj;
  };
  const tailoring = (p, m, rows, x, y, width, height, folds = 0.02) => {
    const o = coat(p, m, rows, folds, mobile ? 18 : 26);
    return uvMap(o, (u, v) => [x + width * u, y + height * (1 - v)]);
  };

  const darkLord = bad && journey === 2;
  const portrait = !bad || darkLord;
  const face = photoMat(darkLord ? 0xffffff : bad ? 0xffffff : 0xebe0dc, 0.9);
  const baseX = bad ? 951 : 334;
  const eyeY = bad ? 224 : 232;
  if (portrait) face.map = portraits[darkLord ? 1 : 0];

  const section = [
    [-102, 0.004, 0.011, -0.025], [-61, 0.073, 0.082, -0.026], [-15, 0.09, 0.107, -0.022],
    [60, 0.092, 0.111, -0.017], [145, 0.086, 0.112, -0.012], [205, 0.082, 0.106, -0.009],
    [235, 0.081, 0.102, -0.008], [264, 0.083, 0.103, -0.007], [306, 0.079, 0.1, -0.004],
    [350, 0.074, 0.092, 0.003], [393, 0.069, 0.087, 0.009], [428, 0.065, 0.081, 0.015],
    [461, 0.055, 0.071, 0.026], [496, 0.041, 0.054, 0.046], [517, 0.028, 0.039, 0.06],
    [532, 0.012, 0.017, 0.073], [536, 0.001, 0.002, 0.08],
  ];
  if (darkLord) {
    section.splice(
      0, 6,
      [-102, 0.0001, 0.0001, -0.024], [-96, 0.026, 0.032, -0.024], [-82, 0.043, 0.056, -0.024],
      [-52, 0.063, 0.081, -0.022], [-10, 0.079, 0.096, -0.018], [49, 0.087, 0.108, -0.015],
      [129, 0.089, 0.111, -0.012], [201, 0.085, 0.105, -0.009]
    );
  }

  // Mobile-optimized skull subdivision (4x fewer vertices than 132x128 with identical portrait quality)
  const skU = mobile ? 66 : 96;
  const skV = mobile ? 62 : 88;
  const skull = grid(head, face, skU, skV, (u, v) => {
    const y = 536 - 638 * v;
    const a = (u - 0.5) * tau;
    let j = 1;
    while (y > section[j][0] && j < section.length - 1) j++;
    const lo = section[j - 1], hi = section[j];
    const q = (y - lo[0]) / (hi[0] - lo[0]);
    const interp = (k) => lo[k] * (1 - q) + hi[k] * q;
    const x = interp(1) * sin(a);
    let z = interp(3) + interp(2) * cos(a);
    const X = x * 2460, Y = y - eyeY;
    const E = (h, k, b, d) => Math.exp(-(((Math.abs(X) - h) / b) ** 2 + ((Y - k) / d) ** 2));
    if (cos(a) > 0) {
      z += Math.pow(cos(a), 0.7) * (
        0.008 * E(87, -34, 58, 23) - 0.007 * E(86, 1, 50, 20) + 0.006 * E(106, 57, 59, 41)
        + (darkLord ? 0.002 : 0.013) * E(0, 58, 25, 71) + (darkLord ? 0.003 : 0.021) * E(0, 100, 31, 30)
        + (darkLord ? 0.003 : 0.008) * E(35, 110, 21, 16) + 0.004 * E(0, 175, 67, 13)
        + 0.004 * E(0, 198, 58, 17) + 0.006 * E(0, 252, 61, 34) - 0.003 * E(0, 222, 65, 14)
      );
    }
    return [x, (eyeY - y) * 0.000395, z];
  });

  uvMap(skull, (u, v, x) => {
    const a = (u - 0.5) * tau;
    let b = 536 - 638 * v;
    let px = baseX + x * 2460;
    if (portrait) {
      let xx = x * (darkLord ? 1320 : 1350);
      let yy = darkLord ? 212 + (b - 224) * (b < 224 ? 0.458 : 0.615) : 220 + (b - 232) * 0.517;
      if (darkLord) {
        const k = clamp((Math.abs(a) - 1.23) / 1.0, 0, 1);
        const taper = clamp((yy - 325) / 85, 0, 1);
        xx = clamp(xx, -104 + 29 * taper, 104 - 29 * taper);
        xx *= 1 - 0.36 * clamp((158 - yy) / 91, 0, 1) ** 1.6;
        const U = 260 + xx * (1 - k) + k * 46 * sin(a);
        const W = yy * (1 - k) + (124 + 17 * cos(a) + 12 * sin(v * pi)) * k;
        return [1254 * U / 534, 1254 * clamp(W, 76, 395) / 574];
      }
      if (Math.abs(a) > 1.53) yy = clamp(yy, 92, 298);
      const taper = clamp((yy - 279) / 93, 0, 1);
      const U = 182 + clamp(xx, -103 + 31 * taper, 103 - 31 * taper);
      return [1254 * U / 350, 1254 * clamp(yy, 72, 374) / 467];
    }
    if (Math.abs(a) > pi * 0.51) {
      px = baseX + Math.sign(x) * Math.min(175, 150 + Math.abs(cos(a)) * 18);
      b = clamp(b, 45, 405);
    }
    return [px, clamp(b, 4, 530)];
  });

  const neck = coat(torso, photoMat(0xb49787), [[0.452, 0.082, 0.07], [0.532, 0.065, 0.066], [0.596, 0.055, 0.056], [0.69, 0.054, 0.064]]);
  uvMap(neck, (u, v) => [baseX + sin(u * tau) * 98, 606 - v * 64]);
  if (portrait) {
    neck.material = face;
    uvMap(neck, (u, v) => darkLord
      ? [1254 * (261 + 42 * sin(u * tau)) / 534, 1254 * (431 - 30 * v) / 574]
      : [1254 * (182 + 45 * sin(u * tau)) / 350, 1254 * (401 - 21 * v) / 467]);
  }

  for (const s of [-1, 1]) {
    const ear = grid(head, face, 12, 16, (u, v) => {
      const a = u * tau, b = (v - 0.5) * pi;
      return [s * (0.081 + 0.015 * sin(a) * cos(b) + 0.006 * sin(b)), -0.018 + 0.03 * sin(b), 0.003 + 0.018 * cos(a) * cos(b)];
    });
    uvMap(ear, (u, v) => portrait
      ? (darkLord
        ? [1254 * (270 + s * (117 + 12 * sin(tau * u))) / 534, 1254 * (298 - 66 * v) / 574]
        : [1254 * (183 + s * (107 + 5 * sin(tau * u))) / 350, 1254 * (265 - 49 * v) / 467])
      : [baseX + s * (194 + 20 * sin(tau * u)), (bad ? 330 : 352) - 136 * v]);
  }

  if (!bad) {
    const iron = fabric(0x261f23, 0.3, 0.51);
    const glass = new to({ color: 0x8fbfdc, opacity: 0.044, transparent: true, depthWrite: false, side: 2 });
    for (const s of [-1, 1]) {
      const x = s * 0.0381;
      grid(head, iron, 36, 6, (u, v) => {
        const t = tau * u, k = tau * v, r = 0.0247 + 0.00085 * cos(k);
        return [x + r * cos(t), -0.0127 + r * sin(t), 0.102 + 0.00085 * sin(k) - s * 0.0075 * cos(t)];
      });
      oval(head, glass, x, -0.0127, 0.102, 0.024, 0.024, 0.0008).rotation.y = s * 0.22;
      rod(head, iron, [s * 0.062, -0.011, 0.095], [s * 0.076, -0.009, 0.081], 0.0015);
      rod(head, iron, [s * 0.076, -0.009, 0.081], [s * 0.088, 0.002, 0.003], 0.0015);
      rod(head, iron, [s * 0.088, 0.002, 0.003], [s * 0.088, -0.015, -0.012], 0.0015);
    }
    rod(head, iron, [-0.015, -0.007, 0.111], [0, -0.005, 0.114], 0.00125);
    rod(head, iron, [0, -0.005, 0.114], [0.015, -0.007, 0.111], 0.00125);
  }

  const skinUV = skull.geometry.attributes.uv;
  const skinPos = skull.geometry.attributes.position;
  const zones = [];
  for (let i = 0; i < skinUV.count; i++) {
    const x = skinPos.getX(i), y = skinPos.getY(i), z = skinPos.getZ(i);
    if (z < 0.034) continue;
    const d = Math.abs(x) - 0.035;
    const h = y - (darkLord ? 0.0004 : 0);
    const eye = Math.exp(-((d / 0.016) ** 4 + (h / 0.0072) ** 4));
    const iris = Math.exp(-((d / 0.009) ** 4 + (h / 0.006) ** 4));
    const brow = Math.exp(-((d / 0.021) ** 2 + ((h - 0.017) / 0.006) ** 2));
    const mouth = Math.exp(-((x / 0.03) ** 4 + ((y + 0.071) / 0.009) ** 2));
    if (eye + mouth + brow > 0.001) zones.push([i, x, y, z, skinUV.getX(i), skinUV.getY(i), eye, iris, brow, mouth]);
  }
  let blinkAt = bad ? 1.82 : 2.42;
  let blinkStart = -3;
  let exprTick = 0;
  function express(t, focus, hit) {
    if (mobile && (++exprTick % 2 !== 0)) return;
    if (t >= blinkAt || blinkAt - t > 7) { blinkStart = t; blinkAt = t + 2.65 + Math.random() * 3.25; }
    const b = clamp((t - blinkStart) / 0.195, 0, 1);
    const shut = Math.max(sin(pi * b) ** 2, hit * 0.75);
    const glance = (0.0013 * sin(t * 0.9) + 0.0014 * Math.tanh(6 * sin(t * 1.34))) * (1 - focus * 0.88);
    const lift = 0.0018 * focus + 0.0008 * sin(t * 1.45);
    const jMul = darkLord ? 2.46 : 2.97;
    const kMul = darkLord ? 2.68 : 3.86;
    for (const [i, , y, , u, v, eye, iris, brow, mouth] of zones) {
      const close = (y > -0.002 ? 1 : -1) * 0.011 * shut * eye;
      skinUV.setXY(i, u - glance * iris * kMul, v + (close + lift * brow * 0.59 + 0.00065 * iris * sin(t * 1.3)) * jMul);
      skinPos.setY(i, y - lift * brow * 0.52 + mouth * ((y + 0.071) * (0.105 * focus + 0.42 * hit) - 0.001 * focus));
    }
    skinPos.needsUpdate = skinUV.needsUpdate = true;
  }

  if (!darkLord) {
    const hairMat = photoMat(bad ? 0x998884 : 0x947f71, 0.8);
    const hairCap = grid(head, hairMat, mobile ? 38 : 56, mobile ? 16 : 22, (u, v) => {
      const a = (u - 0.5) * tau;
      const low = 0.115 - 0.18 * Math.pow((1 - cos(a)) / 2, 0.65);
      const h = low + (0.162 - low) * v;
      const rad = Math.max(Math.sqrt(Math.max(0.0001, 1 - ((h - 0.034) / 0.13) ** 2)), (1 - v) * 0.92);
      const b = 0.013 * sin(13 * a + v * 5) + 0.012 * sin(17 * a - v * 7);
      return [(0.107 + b) * rad * sin(a), h, -0.018 + (0.126 + b) * rad * cos(a)];
    });
    uvMap(hairCap, (u, v) => [(bad ? 700 : 100) + Math.abs(sin(u * 13)) * 104, 10 + 127 * v]);

    const strandCount = mobile ? 68 : 112;
    const segs = mobile ? 10 : 14;
    const sides = mobile ? 4 : 5;
    const vertices = [], indices = [], coord = [];
    for (let i = 0; i < strandCount; i++) {
      const a = (i / strandCount) * tau - pi;
      const back = (1 - cos(a)) / 2;
      const side = Math.abs(sin(a));
      const R = rng(), S = rng();
      let end = 0.085 - 0.19 * back - 0.015 * R - 0.029 * side;
      if (!bad && a > -0.51 && a < 0.27) end -= 0.038 * R;
      if (bad) end += 0.019 * (1 - back);
      const start = 0.132 + 0.027 * S;
      const phase = rng() * tau;
      const swirl = 0.24 * (rng() - 0.5);
      for (let j = 0; j <= segs; j++) {
        const v = j / segs;
        const h = start + (end - start) * v;
        const rad = Math.sqrt(Math.max(0.04, 1 - ((h - 0.034) / 0.136) ** 2));
        const th = a + (1 - v) * 0.64 + swirl * sin(v * 6 + phase) + 0.065 * sin(v * 10 + phase);
        const width = 0.007 + 0.012 * S;
        const x = sin(th) * (0.096 + 0.013 * R + 0.006 * sin(v * 10 + phase)) * rad;
        const z = cos(th) * (0.119 + 0.012 * S + 0.009 * sin(v * 8 + phase)) * rad - 0.016;
        for (let k = 0; k <= sides; k++) {
          const b = (k / sides) * tau;
          const r = width * (0.12 + Math.pow(1 - v, 0.6)) * (0.61 + 0.39 * sin(v * pi));
          const index = vertices.length / 3;
          vertices.push(x + r * sin(b), h + 0.004 * sin(phase + v * 7), z + r * cos(b));
          coord.push(((bad ? 696 : 95) + R * 68 + (60 * k) / sides) / 1254, 1 - (14 + 114 * v) / 1254);
          if (j && k) indices.push(index - sides - 2, index - sides - 1, index, index - sides - 2, index, index - 1);
        }
      }
    }
    const geo = new _o();
    geo.setAttribute('position', new ao(new Float32Array(vertices), 3));
    geo.setAttribute('uv', new ao(new Float32Array(coord), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(head, geo, hairMat);

    if (bad) {
      for (const s of [-1, 1]) {
        if (journey === 0) for (let j = 0; j < 3; j++) rod(head, gold, [s * 0.083, 0.035, 0.015], [s * (0.167 - 0.022 * j), 0.247 - j * 0.026, -0.053 + j * 0.06], 0.014, 0.0001);
        if (journey === 2) for (let k = 0; k < 3; k++) rod(head, gold, [s * 0.036 * k, 0.096, 0.091 - k * 0.019], [s * 0.053 * k, 0.228 - 0.037 * k, 0.046], 0.02, 0.001);
      }
      if (journey !== 1) {
        coat(head, gold, [[0.073, 0.111, 0.126, -0.011], [0.091, 0.112, 0.128, -0.011]]);
        oval(head, light, 0, 0.08, 0.119, 0.011, 0.018, 0.007);
      } else {
        oval(head, cloth, 0, 0.032, -0.084, 0.153, 0.181, 0.148);
        for (const s of [-1, 1]) oval(head, cloth, 0.11 * s, -0.01, -0.022, 0.038, 0.169, 0.119).rotation.z = s * 0.19;
        oval(head, cloth, 0, 0.148, 0.012, 0.149, 0.056, 0.113);
      }
    }
  }

  let wool = photoMat(bad ? [0x8db8a0, 0xaa8ec9, 0xdb7979][journey] : 0xf2f5ff);
  let jacket = photoMat(bad ? 0xdac6c0 : 0xffffff);
  if (darkLord) {
    jacket = fabric(0x10282b, 0.91);
    wool.color.setHex(0x508d88);
    gold.color.setHex(0x295253);
    leather.color.setHex(0x122426);
  }

  const chest = coat(torso, jacket, [
    [-0.047, 0.173, 0.12], [0.04, 0.154, 0.11], [0.13, 0.149, 0.107], [0.23, 0.162, 0.119],
    [0.335, 0.19, 0.126], [0.403, 0.208, 0.115], [0.451, 0.215, 0.097], [0.47, 0.188, 0.092],
    [0.491, 0.131, 0.079], [0.511, 0.078, 0.071], [0.521, 0.064, 0.064],
  ], 0.014, mobile ? 28 : 48);
  uvMap(chest, (u, v, x, y, z) => [clamp((z < 0 ? 309 : 325) + x * 1360, 22, 608), clamp(628 + (0.506 - y) * 1070, 632, 1248)]);

  const belt = fabric(0x2b1911);
  coat(torso, belt, [[-0.027, 0.172, 0.124], [0.023, 0.165, 0.119]]);
  for (const s of [-1, 1]) {
    rod(torso, gold, [s * 0.034, -0.023, 0.126], [s * 0.034, 0.024, 0.126], 0.004);
    rod(torso, gold, [-0.034, s * 0.023, 0.126], [0.034, s * 0.023, 0.126], 0.004);
  }
  tailoring(torso, wool, [[-0.142, 0.19, 0.169, -0.016], [-0.104, 0.184, 0.149, -0.013], [-0.061, 0.178, 0.128], [-0.019, 0.169, 0.122]], 655, 827, 65, 360, 0.038);
  for (const s of [-1, 1]) {
    const lapel = grid(torso, wool, 14, 16, (u, v) => {
      const a = s * (0.29 + u * 2.9), d = 1 - v;
      return [sin(a) * (0.078 + d * 0.153), 0.563 - d * 0.146 - 0.02 * sin(u * pi), cos(a) * (0.088 + d * 0.043) - 0.009];
    });
    uvMap(lapel, (u, v) => [665 + 86 * u, 805 + 290 * (1 - v)]);
  }
  const scarf = coat(torso, jacket, [[0.499, 0.079, 0.08], [0.511, 0.081, 0.081], [0.533, 0.072, 0.075], [0.549, 0.067, 0.07], [0.557, 0.064, 0.066], [0.56, 0.056, 0.057]], 0.037);
  uvMap(scarf, (u, v) => [321 + 29 * sin(tau * u * 3), 880 - 96 * v]);
  const high = grid(torso, wool, 26, 8, (u, v) => {
    const a = 0.95 + u * (tau - 1.9), s = 0.095 - 0.008 * sin(v * pi);
    return [s * sin(a), 0.481 + v * (0.078 - 0.046 * cos(a)), s * cos(a) - 0.009];
  });
  uvMap(high, (u, v) => [646 + 100 * u, 965 - 247 * v]);

  const robeU = mobile ? 24 : 36;
  const robeV = mobile ? 12 : 16;
  let robe = null;
  if (darkLord) {
    robe = grid(hips, fabric(0x102325, 0.86), robeU, robeV, (u, v) => [u, v, 0]);
    robe.frustumCulled = false;
  }

  const limbs = [];
  for (const s of [-1, 1]) {
    const leg = group(hips, s * 0.093, 0.91);
    const knee = group(leg, 0, -0.439);
    const arm = group(torso, s * 0.197, 0.415);
    const elbow = group(arm, 0, -0.301);
    coat(leg, dark, [[-0.465, 0.058, 0.058], [-0.33, 0.073, 0.081], [-0.15, 0.085, 0.103], [0, 0.087, 0.1], [0.041, 0.072, 0.08]], 0.025);
    oval(leg, dark, 0, -0.43, 0, 0.064, 0.072, 0.076);
    coat(knee, leather, [[-0.397, 0.055, 0.074], [-0.303, 0.048, 0.062], [-0.16, 0.071, 0.082, -0.014], [-0.066, 0.069, 0.073], [0, 0.061, 0.061]]);
    coat(knee, gold, [[-0.102, 0.073, 0.081], [-0.09, 0.074, 0.082]]);

    const foot = group(knee, 0, -0.39);
    oval(foot, leather, 0, 0.004, 0.015, 0.057, 0.068, 0.091);
    oval(foot, leather, 0, -0.027, 0.068, 0.063, 0.049, 0.124);
    coat(foot, black, [[-0.086, 0.058, 0.128, 0.052], [-0.077, 0.064, 0.135, 0.052], [-0.061, 0.065, 0.135, 0.052]], 0, 16);
    oval(foot, leather, 0, -0.039, 0.135, 0.06, 0.032, 0.064);

    tailoring(arm, wool, [
      [-0.326, 0.055, 0.059], [-0.29, 0.072, 0.074], [-0.269, 0.069, 0.069], [-0.22, 0.068, 0.076],
      [-0.177, 0.075, 0.077], [-0.149, 0.071, 0.075], [-0.09, 0.074, 0.083], [-0.044, 0.075, 0.086],
      [-0.006, 0.078, 0.089], [0.022, 0.07, 0.078], [0.042, 0.053, 0.068], [0.061, 0.029, 0.032], [0.064, 0.003, 0.003],
    ], 651, 804, 76, 370, 0.048);
    oval(arm, dark, 0, -0.296, 0, 0.06, 0.067, 0.063);
    tailoring(elbow, wool, [
      [-0.252, 0.044, 0.05], [-0.219, 0.053, 0.057], [-0.166, 0.06, 0.065], [-0.088, 0.068, 0.072],
      [-0.064, 0.072, 0.075], [-0.053, 0.067, 0.07], [-0.027, 0.073, 0.074], [0.002, 0.059, 0.061],
    ], 647, 801, 89, 358, 0.06);
    tailoring(elbow, jacket, [[-0.269, 0.046, 0.049], [-0.21, 0.055, 0.06]], 130, 700, 53, 37, 0.01);
    for (const d of [0.214, 0.249]) coat(elbow, gold, [[-d, 0.055, 0.061], [-d - 0.004, 0.055, 0.061]]);
    oval(elbow, leather, 0, -0.302, 0.005, 0.044, 0.068, 0.045);
    for (let j = 0; j < 4; j++) oval(elbow, leather, -s * 0.021, -0.282 - j * 0.017, 0.03, 0.023, 0.009, 0.024);
    oval(elbow, leather, -s * 0.033, -0.283, 0.001, 0.018, 0.038, 0.021);
    limbs.push({ leg, knee, foot, arm, elbow, s });
  }

  const grip = group(limbs[0].elbow, 0, -0.32, 0);
  rod(grip, leather, [0, 0, -0.106], [0, 0, 0.39], 0.019, 0.006);
  for (const d of [-0.09, 0.08, 0.1, 0.37]) rod(grip, gold, [0, 0, d], [0, 0, d + 0.019], d > 0.3 ? 0.01 : 0.022);
  const tip = group(grip, 0, 0, 0.4);
  oval(tip, light, 0, 0, 0, 0.018, 0.018, 0.018);
  halo(tip, bad ? 0xff5321 : 0x57ffff, 0.24);

  const capeU = mobile ? 16 : 24;
  const capeV = mobile ? 12 : 18;
  const cm = darkLord ? fabric(0x10292d) : photoMat(bad ? [0x91dcac, 0xcda8ef, 0xf2716a][journey] : 0xffffff);
  const cape = grid(torso, cm, capeU, capeV, (u, v) => [u, v, 0]);
  const attr = cape.geometry.attributes.position;
  uvMap(cape, (u, v) => [642 + u * 596, 653 + (1 - v) * 585]);

  const shade = mesh(root, new K(1.25, 1.2), new to({ map: haloTex, transparent: true, color: 0x000000, opacity: 0.95, depthWrite: false }), 0, 0.021, 0);
  shade.rotation.x = -pi / 2;

  const guard = mesh(
    root,
    new wl(1.12, 16, 12),
    new to({ color: bad ? 0xff5867 : 0x60eaff, wireframe: true, transparent: true, opacity: 0.14, depthWrite: false, blending: 2 }),
    0, 1, 0
  );
  guard.visible = false;
  const rune = halo(root, bad ? 0xff3100 : 0x68e7ff, 1, 0, 1.4, 0, 0.12);

  const scale = bad ? 1.09 : 1;
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const blend = (x, y, k) => x + (y - x) * k;
  const delta = (a) => Math.atan2(sin(a), cos(a));
  const last = vec(), down = vec(0, -1, 0);
  const lenA = 0.439, lenB = 0.39;
  let first = true, prevYaw = 0, dx = 0, dz = 0, rate = 0, run = 0, lean = 0, twist = 0, aimMix = 0, drop = -0.015, phase = 0.585, active = false, back = 0, strafe = 0;

  for (const l of limbs) {
    l.anchor = vec();
    l.goal = vec();
    l.planted = false;
    l.was = 0;
    l.toe = 0;
    l.heading = 0;
    l.patch = mesh(root, new K(0.33, 0.48), new to({ map: haloTex, transparent: true, color: 0, depthWrite: false, opacity: 0.9 }), 0, 0.014, 0);
    l.patch.rotation.x = -pi / 2;
  }

  let clothFrame = 0;
  const char = {
    root, torso, head, tip, guard,
    phase: 0, walk: 0, cast: 0, hurt: 0, speed: 0, bob: 0, onStep: null,
    reset() {
      first = true; active = false; this.walk = 0; run = rate = dx = dz = twist = lean = 0; phase = 0.585;
      for (const l of limbs) l.planted = false;
    },
    animate(t, dt, ignored, aim) {
      dt = clamp(dt, 0.0001, 0.08);
      const pos = root.position, yaw = root.rotation.y, cs = cos(yaw), sn = sin(yaw);
      if (first || Math.hypot(pos.x - last.x, pos.z - last.z) > 1.1) {
        last.copy(pos); prevYaw = yaw; first = false;
        for (const l of limbs) l.planted = false;
      }
      const vx = (pos.x - last.x) / (scale * dt);
      const vz = (pos.z - last.z) / (scale * dt);
      const speed = Math.hypot(vx, vz);
      const turn = clamp(delta(yaw - prevYaw) / dt, -8, 8);
      last.copy(pos); prevYaw = yaw;
      const ease = (k) => 1 - Math.exp(-dt * k);
      const old = rate;
      rate = blend(rate, speed, ease(18));
      this.speed = rate;
      lean = blend(lean, clamp((rate - old) / dt, -8, 8) * 0.013, ease(8));
      twist = blend(twist, turn, ease(9));
      const effort = Math.max(rate, Math.abs(twist) * 0.122);
      const pivot = clamp((Math.abs(twist) - 0.5) / 3, 0, 1);
      const walking = smooth(effort / 0.67);
      if (!active && effort > 0.1) { phase = 0.583; active = true; for (const l of limbs) l.planted = false; }
      if (effort < 0.045 && this.walk < 0.03) active = false;
      this.walk = blend(this.walk, walking, ease(walking > this.walk ? 15 : 12));
      run = blend(run, smooth((rate - 1.72) / 1.82), ease(10));
      const w = this.walk;
      const period = blend(1.32 - 0.355 * clamp(effort / 1.56, 0, 1), 0.57, run);
      const duty = blend(0.583, 0.306, run);
      if (active) phase = (phase + dt / period) % 1;
      this.phase = phase * tau;
      const localX = vx * cs - vz * sn;
      const localZ = vz * cs + vx * sn;
      dx = blend(dx, localX, ease(23));
      dz = blend(dz, localZ, ease(23));
      back = blend(back, clamp(dz / Math.max(0.7, rate), -1, 1), ease(15));
      strafe = blend(strafe, clamp(dx / Math.max(0.7, rate), -1, 1), ease(15));
      const half = Math.min(0.432, period * duty * 0.5 * rate);
      const swingZ = half * back, swingX = half * strafe;
      const stride = cos(tau * (phase - 0.042));
      const weight = sin(tau * (phase - 0.034));
      const sway = w * weight;
      express(t, aimMix, this.hurt);
      const breathing = sin(t * (bad ? 1.95 : 2.26) + Number(bad));
      const pelvicYaw = (0.108 + 0.075 * run) * w * stride * back;
      const shift = -sway * (0.034 - 0.021 * run) + 0.008 * breathing * (1 - w);
      const height = blend(-0.019 + 0.002 * breathing, blend(-0.043 - 0.027 * cos(2 * tau * (phase - 0.026)), -0.055 - 0.044 * cos(2 * tau * (phase - 0.112)), run), w);
      let minHeight = 0.05;

      for (const l of limbs) {
        const s = l.s;
        const p = (phase + (s > 0 ? 0.5 : 0)) % 1;
        const on = p < duty;
        const frac = p / duty;
        const q = clamp((p - duty) / (1 - duty), 0, 1);
        const lateral = s * (0.096 + 0.043 * Math.abs(strafe) + 0.045 * Number(aim) - 0.024 * run);
        const idleZ = s * 0.053;
        const toeOff = blend(0.57, 0.91, run) * Math.max(0, back);
        const heel = -0.205 * (1 - run) * Math.max(0, back);
        let angle = on
          ? heel * (1 - smooth(frac / 0.22)) + toeOff * smooth((frac - 0.69) / 0.31)
          : blend(toeOff, heel, smooth(q)) + 0.28 * sin(pi * q) * back;
        angle *= w;
        const lift = (0.087 + run * 0.166 + 0.034 * pivot) * w * sin(pi * q) ** 2 * (1.15 - 0.45 * q);
        let width = lateral, front = idleZ * (1 - w) - (0.048 + 0.038 * run) * back * w;
        let mx = 1 - 2 * frac, mz = mx;
        if (!on) {
          const bend = (2 * (1 - duty)) / duty;
          mx = 2 * smooth(q) - 1;
          mz = mx - bend * q * (1 - q) * (1 - 2 * q) * (1 - 0.48 * sin(pi * q));
          width += s * 0.043 * sin(pi * q) * w;
          front -= run * 0.105 * Math.sin(pi * q) * Math.max(0, back);
        }
        width += swingX * mx;
        front += swingZ * mz;
        let px = pos.x + scale * (width * cs + front * sn);
        let pz = pos.z + scale * (-width * sn + front * cs);
        const planted = on && active && effort > 0.09;
        if (planted) {
          if (!l.planted) {
            l.heading = yaw + s * 0.075;
            l.anchor.set(px, 0, pz);
            if (l.was > 0.64 && w > 0.3 && this.onStep) this.onStep(w, run);
          }
          const ex = l.anchor.x - px, ez = l.anchor.z - pz;
          const d = Math.hypot(ex, ez);
          const slack = scale * (0.085 + 0.065 * run);
          if (d > slack) { l.anchor.x = px + (ex * slack) / d; l.anchor.z = pz + (ez * slack) / d; }
          px = l.anchor.x; pz = l.anchor.z;
        } else {
          l.heading = yaw + s * 0.075;
        }
        l.planted = planted; l.was = p;
        const X = (px - pos.x) / scale, Z = (pz - pos.z) / scale;
        const lx = X * cs - Z * sn, lz = X * sn + Z * cs;
        const edge = angle > 0 ? 0.171 : -0.068;
        const roll = 0.086 * sin(angle) + edge * (1 - cos(angle));
        const heightFoot = 0.086 * cos(angle) + edge * sin(angle) + lift;
        const footYaw = clamp(delta(l.heading - yaw), -0.55, 0.55);
        l.goal.set(lx + roll * sin(footYaw), heightFoot, lz + roll * cos(footYaw));
        l.toe = angle; l.fYaw = footYaw;
        l.leg.position.set(s * 0.09, 0.91 + s * 0.012 * sway, -s * 0.09 * pelvicYaw);
        const lateralReach = l.goal.x - (l.leg.position.x + shift);
        const fore = l.goal.z - l.leg.position.z;
        let enough = l.goal.y + Math.sqrt(Math.max(0.2, (lenA + lenB - 0.004) ** 2 - lateralReach ** 2 - fore ** 2)) - l.leg.position.y;
        if (!on && q < 0.97) {
          const spare = Math.max(0, height - enough) * smooth((1 - q) / 0.19) * smooth(q / 0.08);
          l.goal.y += spare; enough += spare;
        }
        minHeight = Math.min(minHeight, enough);
        l.patch.position.set(lx, 0.014, lz + 0.048);
        l.patch.material.opacity = clamp(1 - 4.6 * lift, 0.09, 0.94);
      }

      drop = blend(drop, Math.min(height, minHeight), ease(32));
      drop = Math.max(-0.138, Math.min(drop, minHeight + 0.004));
      hips.position.set(shift, drop, 0);
      this.bob = drop + 0.03;

      for (const l of limbs) {
        const { leg, knee, foot, s } = l;
        const axis = l.goal.clone().sub(hips.position).sub(leg.position);
        const d = clamp(axis.length(), 0.18, lenA + lenB - 0.0001);
        axis.normalize();
        const pole = vec(s * 0.114 + strafe * 0.22, 0, 1);
        pole.addScaledVector(axis, -pole.dot(axis)).normalize();
        const along = (lenA ** 2 - lenB ** 2 + d * d) / (2 * d);
        const thigh = axis.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, lenA ** 2 - along ** 2)));
        const calf = axis.clone().multiplyScalar(d).sub(thigh);
        leg.quaternion.setFromUnitVectors(down, thigh.normalize());
        knee.quaternion.setFromUnitVectors(down, calf.normalize());
        foot.rotation.set(l.toe, l.fYaw, 0, 'YXZ');
        foot.quaternion.premultiply(knee.quaternion.clone().invert());
        knee.quaternion.premultiply(leg.quaternion.clone().invert());
      }

      this.cast = Math.max(0, this.cast - dt * 3.17);
      this.hurt = Math.max(0, this.hurt - dt * 4);
      aimMix = blend(aimMix, aim ? 1 : 0, ease(11));
      const spell = sin(this.cast * pi);
      const reach = Math.max(aimMix * 0.82, spell);
      const swing = cos(tau * (phase - 0.097)) * w;
      const chestX = 0.018 + 0.036 * w + 0.203 * run + lean - 0.27 * this.hurt + 0.009 * breathing;
      const chestY = -pelvicYaw * 0.42 - 0.115 * swing * back + 0.19 * reach + 0.039 * twist;
      const chestZ = -0.036 * sway - 0.083 * strafe * w - clamp(twist, -3, 3) * 0.027 * w;
      torso.rotation.set(chestX, chestY, chestZ, 'YXZ');
      head.rotation.set(-0.78 * chestX + 0.018 * breathing, -chestY * 0.87 + twist * 0.052 + 0.046 * sin(t * 0.83) * (1 - w), -0.8 * chestZ + 0.012 * sin(t * 1.37));
      grip.rotation.x = 0.41 + reach * 1.17 + 0.24 * run;
      for (const { s, arm, elbow } of limbs) {
        const cast = s < 0 ? reach : 0;
        const side = s * back * swing;
        const elbowBend = 0.25 + 0.2 * w + 0.68 * run - 0.095 * side + 0.037 * breathing;
        const swingArm = -side * (0.37 + 0.46 * run) + 0.11 + 0.22 * run - 0.08 * chestX;
        arm.rotation.set(blend(swingArm, -1.54 - chestX, cast), s * 0.085 - 0.1 * strafe * w, s * (0.079 + spell * 0.114 + 0.081 * run + 0.045 * Math.abs(strafe)));
        elbow.rotation.set(-blend(elbowBend, 0.045, cast), 0, -s * (0.069 + 0.13 * run) * (1 - cast));
      }

      const strideU = capeU + 1;
      for (let i = 0; i < attr.count; i++) {
        const u = (i % strideU) / (capeU * 0.5) - 1;
        const v = 1 - Math.floor(i / strideU) / capeV;
        attr.setXYZ(
          i,
          u * (0.216 + v * 0.158) + v * v * (0.043 * sin(t * 2 + v * 3) - 0.16 * strafe * w - 0.054 * twist) + 0.057 * v * w * sin(phase * tau - v * 2.4),
          0.491 - v * (bad ? 1.14 - 0.17 * run : 1.065 - 0.158 * run) + v * 0.033 * cos(u * 10 + t * 2),
          -0.102 - 0.188 * v - 0.045 * (1 - u * u) - 0.036 * sin(v * pi) - (0.176 + 0.193 * run) * w * v * v + 0.035 * v * w * cos(2 * phase * tau - v * 2) + (0.012 + 0.024 * v) * sin(15 * u + v * 2 + t * 1.7) - 0.043 * v * sin(t * 3 + v * 6)
        );
      }
      attr.needsUpdate = true;
      const updateNormals = !mobile || (++clothFrame % 2 === 0);
      if (updateNormals) cape.geometry.computeVertexNormals();
      cape.frustumCulled = false;

      if (robe) {
        const clothAttr = robe.geometry.attributes.position;
        const rStride = robeU + 1;
        for (let i = 0; i < clothAttr.count; i++) {
          const a = ((i % rStride) / robeU) * tau;
          const v = 1 - Math.floor(i / rStride) / robeV;
          const b = 1 + (0.039 + 0.048 * v) * sin(a * 13 + 2 * v + 0.7 * sin(t));
          const extra = w * (0.5 + 0.5 * sin(phase * tau * 2)) * 0.17;
          clothAttr.setXYZ(
            i,
            (0.16 + 0.13 * v) * b * sin(a),
            0.964 - v * (0.884 - 0.035 * w) + 0.017 * v * cos(a * 9 + t * 1.5),
            (0.121 + (0.132 + extra) * v) * cos(a) * b - 0.072 * v * v + 0.085 * sin(phase * tau) * v * v * w
          );
        }
        clothAttr.needsUpdate = true;
        if (updateNormals) robe.geometry.computeVertexNormals();
      }
      guard.rotation.y = t * 0.6;
      rune.material.opacity = 0.12 + 0.6 * this.hurt;
    },
  };

  if (bad) root.scale.setScalar(1.09);
  return char;
}

function buildLandscape(w, textures) {
  const { scene, mobile } = w;
  const seed = m_(w.maze.seed + 183);
  const skyGeo = new wl(160, mobile ? 44 : 72, mobile ? 28 : 48);
  const uv = skyGeo.attributes.uv;
  const cols = [];
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const angle = (v - 0.5) * pi;
    const a = (u * 2 + 0.895) % 2;
    const level = angle * 0.96 + 0.224;
    uv.setXY(i, a > 1 ? 2 - a : a, clamp(level, 0.001, 0.999));
    const fade = clamp(1 - Math.max(0, level - 0.81) / 0.55, 0.04, 1);
    cols.push(0.83 * fade, 0.89 * fade, fade);
  }
  skyGeo.setAttribute('color', new ao(new Float32Array(cols), 3));
  const bg = mesh(scene, skyGeo, new to({ map: textures.nightMap, vertexColors: true, side: 1, fog: false, depthWrite: false, toneMapped: false }));
  bg.renderOrder = -100;

  const bronzed = fabric(0x5b3821, 0.44, 0.47);
  const golden = fabric(0xc9904f, 0.49, 0.56);
  const metal = fabric(0x22262d, 0.74, 0.32);
  const flame = flat(0xffce74);
  flame.toneMapped = false;

  const walls = w.world.segments;
  const lamps = [], firelights = [], grass = [], shade = [], shades = [];
  const tileGeo = new as(1, 1, 1);

  function lamp(x, z, wallX, wallZ) {
    const p = group(scene, x, 1.95, z);
    p.rotation.y = Math.atan2(wallX, wallZ);
    mesh(p, tileGeo, bronzed, 0, 0, -0.18).scale.set(0.11, 0.47, 0.095);
    mesh(p, tileGeo, golden, 0, 0.22, -0.07).scale.set(0.035, 0.036, 0.29);
    coat(p, bronzed, [[-0.36, 0.001, 0.001], [-0.245, 0.074, 0.074], [-0.19, 0.135, 0.135], [-0.157, 0.125, 0.125]], 0, 6);
    coat(p, metal, [[0.105, 0.148, 0.148], [0.142, 0.148, 0.148], [0.25, 0.038, 0.038], [0.304, 0.001, 0.001]], 0, 6);
    coat(p, flame, [[-0.161, 0.085, 0.085], [0.106, 0.111, 0.111]], 0, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      rod(p, metal, [0.09 * sin(a), -0.175, 0.09 * cos(a)], [0.12 * sin(a), 0.12, 0.12 * cos(a)], 0.01);
    }
    const aura = halo(p, 0xff9e3d, 1.64, 0, 0, 0.07, 0.75);
    const pool = mesh(p, new K(3.3, 3.4), new to({ map: haloTex, color: 0xff9136, transparent: true, depthWrite: false, opacity: 0.3, blending: 2 }), 0, -1.89, 0.65);
    pool.rotation.x = -pi / 2;
    lamps.push({ p, aura, offset: seed() * tau });
  }

  const cell = w.maze.cell;
  lamp(1.38, -5.6, -1, 0);
  lamp(-1.38, -2.7, 1, 0);
  for (let j = 1; j < w.maze.path.length - 3; j += 3) {
    const [x, z] = w.maze.path[j];
    for (const d of [1, 3, 0, 2]) {
      if (w_(w.maze, x, z, d)) {
        const [a, b] = S_[d];
        lamp(x * cell + a * 1.38, z * cell + b * 1.38, -a, -b);
        break;
      }
    }
  }
  const stop = w.center;
  for (const i of [-1, 1]) {
    lamp(stop + i * 3.6, stop + 7.38, 0, -1);
    lamp(stop + 7.38, stop + i * 3.6, -1, 0);
  }
  for (let i = 0; i < 2; i++) firelights.push(put(scene, new ed(0xffac53, 5, 5.25, 1.72)));

  const paths = [];
  const grassDensity = mobile ? 3 : 6;
  for (const { x1, z1, x2, z2 } of walls) {
    const d = Math.hypot(x2 - x1, z2 - z1);
    if (!d) continue;
    const ax = (x2 - x1) / d, az = (z2 - z1) / d;
    for (const sign of [-1, 1]) {
      const dx = az * sign, dz = -ax * sign;
      const px = x1 + dx * 0.316, pz = z1 + dz * 0.316;
      const qx = x2 + dx * 0.316, qz = z2 + dz * 0.316;
      shade.push(px, 0.014, pz, qx, 0.014, qz, qx + dx, 0.014, qz + dz, px, 0.014, pz, qx + dx, 0.014, qz + dz, px + dx, 0.014, pz + dz);
      shades.push(0, 0, 0, 0.85, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0);
      const num = Math.ceil(d / 0.82);
      for (let j = 0; j < num; j++) {
        paths.push([px + (ax * d * (j + 0.5)) / num, pz + (az * d * (j + 0.5)) / num, ax ? d / num - 0.018 : 0.235, ax ? 0.235 : d / num - 0.018]);
      }
      for (let j = 0; j < d * grassDensity; j++) {
        const k = d * seed(), out = 0.11 + seed() * 0.16;
        const gx = px + dx * out + ax * k, gz = pz + dz * out + az * k;
        for (let b = 0; b < 4; b++) {
          const xx = gx + seed() * 0.13, zz = gz + seed() * 0.13, h = 0.045 + seed() * 0.19;
          grass.push(xx, 0, zz, xx + 0.011, 0.005, zz + 0.015, xx + (seed() - 0.5) * 0.16, h, zz + (seed() - 0.5) * 0.13);
        }
      }
    }
  }

  const contact = new _o();
  contact.setAttribute('position', new ao(new Float32Array(shade), 3));
  contact.setAttribute('color', new ao(new Float32Array(shades), 4));
  const edge = mesh(scene, contact, new to({ vertexColors: true, transparent: true, side: 2, depthWrite: false, blending: 1, fog: false }));
  edge.renderOrder = -2;

  const blades = new _o();
  blades.setAttribute('position', new ao(new Float32Array(grass), 3));
  blades.computeVertexNormals();
  const lawn = mesh(scene, blades, fabric(0x496523));

  const stone = fabric(0x736b64);
  stone.map = textures.paving;
  stone.bumpMap = textures.paving;
  stone.bumpScale = 0.017;
  const kerb = new rl(tileGeo, stone, paths.length);
  const unit = new oa();
  paths.forEach(([x, z, a, b], i) => {
    unit.position.set(x, 0.052, z);
    unit.scale.set(a, 0.106 + seed() * 0.055, b);
    unit.rotation.y = (seed() - 0.5) * 0.034;
    unit.updateMatrix();
    kerb.setMatrixAt(i, unit.matrix);
  });
  kerb.instanceMatrix.needsUpdate = true;
  scene.add(kerb);

  const speckCount = mobile ? 70 : 116;
  const specks = new _o();
  specks.setAttribute('position', new ao(new Float32Array(3 * speckCount), 3));
  const pollen = put(scene, new _l(specks, new fl({ map: haloTex, size: 0.086, color: 0xffcf6b, transparent: true, blending: 2, opacity: 0.87, depthWrite: false })));
  pollen.frustumCulled = false;

  let counter = 0;
  let near = [];
  w.drawWorld = (time, intro = false) => {
    bg.position.copy(w.camera.position);
    if (counter++ % 6 === 0 || !near.length) {
      for (const L of lamps) {
        L.d = L.p.position.distanceTo(w.camera.position);
        L.p.visible = L.d < (w.quality < 0.6 ? 12 : 20);
      }
      near = lamps.filter((L) => L.p.visible).sort((a, b) => a.d - b.d);
      lawn.visible = w.quality > 0.28;
    }
    for (let i = 0; i < firelights.length; i++) {
      const l = firelights[i], m = near[i];
      if (!m) { l.intensity = 0; continue; }
      const q = 0.92 + 0.1 * sin(time * 9.2 + m.offset) + 0.055 * cos(time * 17.12 + m.offset);
      l.position.copy(m.p.position);
      l.intensity = q * 6.2 * clamp((10 - m.d) / 3, 0, 1);
      m.aura.material.opacity = q * 0.92;
    }
    const pos = specks.attributes.position;
    const origin = intro ? w.hero.root.position : w.pos;
    for (let i = 0; i < pos.count; i++) {
      const x = origin.x + ((i * 4.578 + time * 0.075 - (origin.x % 11) + 22) % 11) - 5.5;
      const z = origin.z + ((i * 7.09 - (origin.z % 11) + time * 0.12 + 22) % 11) - 5.5;
      pos.setXYZ(i, x + 0.32 * sin(i + time), 0.16 + ((i * 1.845 + time * 0.18) % 3.85), z + 0.18 * cos(i + time));
    }
    pos.needsUpdate = true;
  };
}

function buildArena(w) {
  const { center, scene, mobile } = w;
  const a = makeCanvasTex((g, s) => {
    g.translate(s / 2, s / 2);
    g.strokeStyle = '#ffdd99';
    g.lineWidth = 2;
    for (const r of [138, 150, 350, 364, 429, 453, 480]) { g.beginPath(); g.arc(0, 0, r, 0, tau); g.stroke(); }
    for (let j = 0; j < 12; j++) {
      g.rotate(pi / 6);
      g.beginPath(); g.moveTo(0, 440); g.lineTo(-120, 160); g.lineTo(120, 160); g.closePath(); g.stroke();
      g.beginPath(); g.arc(0, 398, 22, 0, tau); g.stroke();
      g.fillStyle = '#fff'; g.fillRect(-6, 392, 12, 12);
    }
  }, mobile ? 512 : 1024);

  const seal = mesh(scene, new K(14, 14), new to({ map: a, transparent: true, opacity: 0.67, depthWrite: false, blending: 2 }), center, 0.034, center);
  seal.rotation.x = -pi / 2;

  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      if (i === 1 && j === 1) continue;
      const base = group(scene, center + 6 * i, 0, center + 6 * j);
      coat(base, fabric(0x373245), [[0, 0.48, 0.48], [0.25, 0.48, 0.48], [0.45, 0.28, 0.28], [1.6, 0.22, 0.22], [1.81, 0.42, 0.42], [1.94, 0.39, 0.39]]);
      const col = flat(0xffb853);
      for (const y of [0.27, 1.65, 1.88]) coat(base, col, [[y, 0.4, 0.4], [y + 0.028, 0.4, 0.4]]);
      oval(base, col, 0, 2.17, 0, 0.125, 0.298, 0.125);
      halo(base, 0xff8123, 3.5, 0, 2.2, 0);
    }
  }

  const starCount = mobile ? 240 : 480;
  const particles = new Float32Array(3 * starCount);
  for (let i = 0; i < particles.length; i += 3) {
    particles[i] = Math.random() * 18 - 9;
    particles[i + 1] = Math.random() * 7;
    particles[i + 2] = Math.random() * 18 - 9;
  }
  const geom = new _o();
  geom.setAttribute('position', new ao(particles, 3));
  w.stars = put(scene, new _l(geom, new fl({ map: haloTex, size: 0.077, color: 0xffc573, transparent: true, opacity: 0.84, blending: 2, depthWrite: false })), center, 0, center);
  w.starCount = starCount;
  w.seal = seal;
}

function buildFinale(w) {
  const b = (w.fxGroup = group(w.scene));
  const mark = makeCanvasTex((g) => {
    const a = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    a.addColorStop(0, '#ff24002a');
    a.addColorStop(0.84, '#ff130093');
    a.addColorStop(1, '#ff120000');
    g.fillStyle = a; g.beginPath(); g.arc(128, 128, 123, 0, tau); g.fill();
    g.strokeStyle = '#ffaf6d'; g.lineWidth = 4;
    for (const r of [110, 122]) { g.beginPath(); g.arc(128, 128, r, 0, tau); g.stroke(); }
    g.translate(128, 128);
    for (let i = 0; i < 12; i++) {
      g.rotate(pi / 6);
      g.beginPath(); g.moveTo(-8, 106); g.lineTo(0, 81); g.lineTo(8, 106); g.stroke();
    }
  });

  w.pools = Array.from({ length: 4 }, () => {
    const pool = group(b);
    const ring = mesh(pool, new K(4.75, 4.75), new to({ map: mark, transparent: true, depthWrite: false, blending: 2 }), 0, 0.075, 0);
    ring.rotation.x = -pi / 2;
    const flame = halo(pool, 0xff471e, 4, 0, 0.35, 0);
    flame.visible = false;
    pool.visible = false;
    return { pool, ring, flame };
  });

  w.portal = group(b);
  w.portal.visible = false;
  halo(w.portal, 0x59ffda, 3.6, 0, 1.15, 0);
  for (let j = 0; j < 16; j++) {
    const a = (j * pi) / 8;
    const m = oval(w.portal, flat(0xb1ffd6), 0.76 * cos(a), 1 + 0.92 * sin(a), 0, 0.013, 0.114, 0.013);
    m.rotation.z = a;
  }

  w.duel = group(b);
  w.duel.visible = false;
  w.joint = group(w.duel);
  halo(w.joint, 0xffdc8e, 2.2);
  halo(w.joint, 0xffffff, 0.67);
  w.spark = put(w.joint, new ed(0xffd488, 3, 5, 2));

  w.streams = [0xff3217, 0x17ff7e].map((col) => {
    const strands = [0, 1, 2].map((i) =>
      grid(w.duel, new to({ color: i ? col : 0xffefce, side: 2, blending: 2, transparent: true, depthWrite: false }), 6, 24, () => [0, 0, 0])
    );
    for (const o of strands) o.frustumCulled = false;
    const pulse = halo(w.duel, col, 0.8);
    const beads = Array.from({ length: 8 }, () => halo(w.duel, col, 0.78, 0, 0, 0, 0.48));
    return { strands, beads, pulse };
  });

  const geom = new _o();
  geom.setAttribute('position', new ao(new Float32Array(3 * 84), 3));
  w.sparks = put(w.joint, new _l(geom, new fl({ map: haloTex, color: 0xffe295, transparent: true, depthWrite: false, blending: 2, size: 0.047 })));
  w.sparks.frustumCulled = false;
  w.phaseTime = 0; w.evaded = 0; w.blastDelay = 0; w.sceneTime = 0;
}

export function createMagicController({ music, say, onClashUI, onBattleStart, onLose, onPerfectParry }) {
  // Organic spell foley (filtered air whoosh + sub-bass impact, zero synth beeps)
  function sfx(w, kind) {
    const a = w.audio.ctx;
    if (!a || !w.audio.master) return;
    const now = a.currentTime;
    const noiseBuf = w.audio.noise?.[2];

    const burst = (freq, q, dur, vol, hp = false) => {
      if (!noiseBuf) return;
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const flt = a.createBiquadFilter();
      flt.type = hp ? 'highpass' : 'bandpass';
      flt.frequency.setValueAtTime(freq, now);
      flt.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.42), now + dur);
      flt.Q.value = q;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt).connect(g).connect(w.audio.master);
      src.start(now, Math.random() * 1.2, dur + 0.04);
    };

    const sub = (startF, endF, dur, vol) => {
      const o = a.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(startF, now);
      o.frequency.exponentialRampToValueAtTime(endF, now + dur);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g).connect(w.audio.master);
      o.start(now);
      o.stop(now + dur + 0.02);
    };

    if (kind === 'cast') { burst(1900, 1.4, 0.22, 0.16); sub(125, 58, 0.16, 0.09); }
    else if (kind === 'enemy_cast') { burst(780, 1.8, 0.3, 0.18); sub(98, 42, 0.26, 0.14); }
    else if (kind === 'shield') { burst(620, 2.2, 0.38, 0.14); sub(140, 88, 0.34, 0.12); }
    else if (kind === 'parry') { burst(2600, 1.1, 0.32, 0.24); sub(160, 44, 0.36, 0.24); }
    else if (kind === 'hit') { burst(520, 0.9, 0.28, 0.22); sub(110, 34, 0.32, 0.22); }
    else if (kind === 'vanish') { burst(950, 1.6, 0.65, 0.18); sub(90, 38, 0.55, 0.14); }
    else if (kind === 'lumos') { burst(2400, 2.4, 0.2, 0.09, true); }
    else if (kind === 'clash') { burst(1100, 1.3, 0.5, 0.18); sub(84, 52, 0.45, 0.18); }
  }

  function fx(w, p, color, size) {
    const o = halo(w.scene, color, size, p.x, p.y, p.z);
    w.effects.push({ o, t: 0.38, size });
  }

  function recycle(w, o) {
    w.scene.remove(o);
    o.traverse((n) => { if (n.material) n.material.dispose(); });
  }

  function shoot(w, bad, type, offset = 0) {
    const actor = bad ? w.foe : w.hero;
    const col = bad ? 0xff412b : type === 1 ? 0xffae24 : 0x41efff;
    const p = actor.tip.getWorldPosition(vec());
    const aim = (bad ? w.pos : w.foe.root.position).clone();
    aim.y = 1.17;
    const d = aim.sub(p).normalize();
    if (!bad && !w.battle) d.set(sin(w.facing) * cos(w.pitch), sin(w.pitch), cos(w.facing) * cos(w.pitch));
    d.applyAxisAngle(vec(0, 1, 0), offset);

    const o = group(w.scene, p.x, p.y, p.z);
    const r = bad ? 0.156 : 0.102;
    oval(o, flat(0xfff7da), 0, 0, 0, r, r, r);
    halo(o, col, 1.55);
    const trailCount = w.mobile ? 5 : 8;
    for (let j = 1; j <= trailCount; j++) {
      halo(o, col, 0.75 - j * 0.07, -d.x * j * 0.13, -d.y * j * 0.13, -d.z * j * 0.13, 0.73 - j * 0.08);
    }
    w.bolts.push({ o, bad, type, d, col, t: 2.5, speed: bad ? 6 + w.journey * 1.15 : 14 });
    actor.cast = 1;
    sfx(w, bad ? 'enemy_cast' : 'cast');
  }

  function vanish(w) {
    const f = w.foe.root.position, p = w.pos, c = w.center;
    w.vanish = 1.55; w.foe.root.visible = false; w.stun = 0; w.portal.visible = true;
    w.enemyX = w.enemyZ = 0;
    fx(w, f.clone().add(vec(0, 1, 0)), 0x6afbd3, 5);
    const a = Math.atan2(p.x - c, p.z - c) + pi + (w.blinks % 2 ? 1.12 : -1.12);
    w.portal.position.set(c + 4.7 * sin(a), 0, c + 4.7 * cos(a));
    w.blinks++;
    w.bolts.forEach((o) => { o.t = -1; });
    sfx(w, 'vanish');
    say('رد سبز را دنبال کن، ولدمورت برمی‌گردد', 1.6);
  }

  function startClash(w) {
    w.phase = 4; w.stun = w.shield = w.vanish = 0;
    w.foe.root.visible = true; w.portal.visible = false;
    for (const { pool } of w.pools) pool.visible = false;
    w.bolts.forEach((b) => { b.t = -1; });
    w.foe.guard.visible = w.hero.guard.visible = false;
    w.foeHP = 26; w.power = 0.25; w.sceneTime = 0; w.charge = false; w.cycle = -1;
    w.firstPos = w.pos.clone(); w.secondPos = w.foe.root.position.clone();
    w.cd.fill(0); w.attack = 0.5; w.zoom = 3.35;
    w.keys.delete('KeyW'); w.keys.delete('KeyS'); w.keys.delete('KeyA'); w.keys.delete('KeyD');
    onClashUI({ visible: false });
    music.setMode('clash', w.journey);
    say('پرتوها قفل شدند. استوپفای را نگه دار', 1.4);
    sfx(w, 'clash');
    vibrate([30, 50, 70]);
  }

  function collision(w, dt) {
    const c = w.center;
    const t = (w.sceneTime += dt);
    const f = w.foe.root.position;
    const step = clamp(t / 1.05, 0, 1);
    const k = step * step * (3 - 2 * step);
    w.pos.copy(w.firstPos).lerp(vec(c, 0, c - 3.25), k);
    f.copy(w.secondPos).lerp(vec(c, 0, c + 3.25), k);
    if (t < 1.06) return;

    w.duel.visible = true;
    const held = w.keys.has('Space') || w.keys.has('Digit1') || w.held || w.mouseHeld;
    const cycle = (t - 1.06) / 1.78;
    const q = cycle % 1;
    if (w.cycle !== Math.floor(cycle)) {
      w.cycle = Math.floor(cycle);
      w.charge = false;
      sfx(w, 'clash');
    }
    if (q > 0.42 && q < 0.92 && held && !w.charge) {
      w.charge = true;
      w.power += 0.25;
      sfx(w, 'parry');
      w.foe.hurt = 0.64;
      vibrate(25);
    }
    if (q >= 0.94 && !w.charge) {
      w.charge = true;
      w.power = Math.max(0.08, w.power - 0.09);
      w.hp = Math.max(0, w.hp - 12);
      w.stats.hitsTaken++;
      w.stats.minHp = Math.min(w.stats.minHp, w.hp);
      w.hero.hurt = 1;
      sfx(w, 'hit');
      vibrate([40, 30, 60]);
    }

    w.focus += (w.power - w.focus) * (1 - Math.exp(-dt * 6));
    music.setClashTension?.(w.focus);
    onClashUI({
      visible: true,
      focus: w.focus,
      wave: 1 - q,
      text: held ? `نگه دار (${fmtFa(Math.round(100 * w.focus))}٪)` : 'استوپفای یا Space را نگه دار',
    });

    const j = w.joint.position.set(c + 0.043 * sin(19 * t), 1.37 + 0.083 * sin(11 * t), c + 3.56 * (w.focus - 0.5));
    w.spark.intensity = 3 + 2 * sin(12 * t);
    for (let id = 0; id < 2; id++) {
      const start = (id ? w.foe : w.hero).tip.getWorldPosition(vec());
      const { strands, beads, pulse } = w.streams[id];
      for (let n = 0; n < 3; n++) {
        const at = strands[n].geometry.attributes.position;
        for (let m = 0; m <= 24; m++) {
          const u = m / 24;
          const ang = u * 21 - t * 10 + pi * n;
          const off = n ? 0.078 * sin(pi * u) : 0;
          const r = n ? 0.018 : 0.03;
          const x = start.x + (j.x - start.x) * u + off * cos(ang);
          const y = start.y + (j.y - start.y) * u + off * sin(ang);
          const z = start.z + (j.z - start.z) * u;
          for (let v = 0; v <= 6; v++) at.setXYZ(m * 7 + v, x + r * cos((v * pi) / 3), y + r * sin((v * pi) / 3), z);
        }
        at.needsUpdate = true;
      }
      beads.forEach((b, i) => b.position.copy(start).lerp(j, (i + 0.5) / beads.length));
      pulse.position.copy(start).lerp(j, (q * 1.98) % 1);
    }

    const pos = w.sparks.geometry.attributes.position;
    for (let i = 0; i < 84; i++) {
      const u = (t * 1.7 + i * 0.382) % 1;
      pos.setXYZ(i, u * cos(i * 31), u * (sin(i * 34) + 0.43) - u * u * 0.52, u * cos(i * 21));
    }
    pos.needsUpdate = true;

    if (w.focus > 0.987 && w.hp > 0) {
      w.foeHP = 0; w.phase = 5; w.battle = w.locked = false;
      w.foeGlow.intensity = 0; w.duel.visible = false; w.goblet.group.visible = true;
      onClashUI({ visible: false });
      w.hero.cast = 1; w.foe.hurt = 1;
      w.audio.swell();
      music.playVictoryFanfare?.();
      fx(w, f.clone().add(vec(0, 1, 0)), 0xffca65, 6);
      w.yaw = w.yawT = pi; w.pitch = w.pitchT = -0.13; w.reach = w.zoom;
      w.held = w.mouseHeld = false; w.keys.clear(); w.cd[0] = 1.25;
      say('ولدمورت شکست خورد! به سوی جام آتش برو', 6);
      vibrate([60, 40, 120]);
    }
  }

  function finalUpdate(w, dt) {
    w.phaseTime += dt;
    if (w.phase === 1 && w.foeHP <= 182) { w.phase = 2; w.phaseTime = 0; w.blinks = 0; vanish(w); }
    if (w.phase === 2) {
      if (w.vanish > 0) {
        w.vanish = Math.max(0, w.vanish - dt);
        w.portal.rotation.y = w.time * 4;
        if (w.vanish === 0) {
          w.foe.root.position.copy(w.portal.position);
          w.foe.root.visible = true;
          w.foe.reset();
          w.portal.visible = false;
          w.attack = 2.15;
          sfx(w, 'vanish');
          fx(w, w.foe.root.position.clone().add(vec(0, 1, 0)), 0x5effda, 3);
        }
      } else if (w.foeHP <= 100) {
        w.phase = 3; w.phaseTime = 0; w.blastDelay = 0.32; w.attack = 3.2; w.stun = 0;
        say('از حلقه‌های قرمز بیرون برو', 2.2);
      } else if (w.phaseTime > 5.9 && w.blinks < 3) {
        w.phaseTime = 0; vanish(w);
      }
    }
    if (w.phase === 3) {
      w.blastDelay -= dt;
      if (w.blastDelay <= 0) {
        w.blastDelay = 4.2; w.exploded = false;
        sfx(w, 'enemy_cast');
        w.pools.forEach(({ pool, flame }, i) => {
          const a = w.time * 0.55 + (i * tau) / 3;
          if (i === 0) pool.position.copy(w.pos);
          else pool.position.set(w.center + 4.25 * sin(a), 0, w.center + 4.25 * cos(a));
          pool.visible = true; flame.visible = false;
        });
        say('از دایره‌های قرمز بیرون برو یا پروتگو بگیر', 1.95);
      }
      for (const { pool, ring, flame } of w.pools) {
        ring.material.opacity = 0.74 + 0.24 * sin(w.time * 9);
        ring.rotation.z = w.time * 0.82;
        if (w.blastDelay < 1.47) pool.visible = false;
        flame.scale.setScalar(2 + Math.max(0, w.blastDelay - 1.47) * 5);
      }
      if (w.blastDelay <= 2.04 && !w.exploded) {
        w.exploded = true; w.evaded++;
        sfx(w, 'hit');
        for (const { pool, flame } of w.pools) {
          flame.visible = true;
          fx(w, pool.position.clone().add(vec(0, 0.48, 0)), 0xff4a1d, 4);
        }
        if (w.shield <= 0 && w.pools.some(({ pool }) => pool.position.distanceTo(w.pos) < 2.19)) {
          w.hp = Math.max(0, w.hp - 20);
          w.stats.hitsTaken++;
          w.stats.minHp = Math.min(w.stats.minHp, w.hp);
          w.hero.hurt = 1;
          vibrate([45, 30, 45]);
        }
      }
      if (w.evaded && w.foeHP <= 26 && w.exploded && w.blastDelay < 1.46 && w.hp > 0) startClash(w);
    }
    if (w.phase === 4) collision(w, dt);
  }

  function spell(w, i) {
    if (w.phase === 4 || (w.vanish > 0 && i < 2)) return;
    if (!w.started || w.paused || w.won || w.hp <= 0 || w.cd[i] > 0) return;
    if (i === 3) {
      w.luminous = !w.luminous;
      w.cd[3] = 0.4;
      sfx(w, 'lumos');
      say(w.luminous ? 'لوموس' : 'نور خاموش شد', 1.0);
      vibrate(12);
      return;
    }
    if (i === 2) {
      w.shield = 1.45;
      w.shieldAt = w.time;
      w.cd[2] = 4.4;
      sfx(w, 'shield');
      say('پروتگو', 1.0);
      vibrate(18);
      return;
    }
    if (w.castWait > 0) return;
    w.cd[i] = i === 0 ? 0.52 : 5.4;
    w.castWait = 0.27;
    w.stats.spellsCast++;
    if (w.battle) {
      w.facing = Math.atan2(w.foe.root.position.x - w.pos.x, w.foe.root.position.z - w.pos.z);
      w.hero.root.rotation.y = w.facing;
    }
    shoot(w, false, i);
    vibrate(i === 1 ? 24 : 10);
    if (i === 1) say('اکسپلیارموس!', 1.1);
  }

  function fight(w, dt) {
    const t = w.time, c = w.center, f = w.foe.root.position, h = w.pos;
    const dist = Math.hypot(h.x - c, h.z - c);

    w.stars.rotation.y = 0.037 * t;
    w.seal.material.opacity = 0.53 + 0.19 * sin(t * 1.6);
    w.cd = w.cd.map((a) => Math.max(0, a - dt));
    w.shield -= dt; w.castWait -= dt; w.stun -= dt; w.immunity -= dt; w.message -= dt;
    if (w.hitStop > 0) w.hitStop = Math.max(0, w.hitStop - dt);

    if (dist < 7.25 && w.foeHP > 0 && !w.battle) {
      w.freeAngle = null;
      w.battle = true; w.locked = true; w.attack = 2.6; w.pitchT = -0.27;
      music.setMode('duel', w.journey);
      onBattleStart?.();
      say('با پروتگو ورد قرمز را برگردان', 2.4);
      sfx(w, 'clash');
      vibrate([30, 40, 30]);
    }

    w.hero.guard.visible = w.shield > 0;
    w.foe.tip.scale.setScalar(w.battle && w.attack < 0.7 && w.stun <= 0 ? 3.2 + sin(t * 27) : 1);
    w.hero.tip.scale.setScalar(w.luminous ? 2.1 : 1);

    let run = 0;
    if (w.battle && w.journey === 2) finalUpdate(w, dt);

    if (w.battle) {
      const ang = Math.atan2(h.x - f.x, h.z - f.z);
      w.foe.root.rotation.y += clamp(Math.atan2(sin(ang - w.foe.root.rotation.y), cos(ang - w.foe.root.rotation.y)) * (1 - Math.exp(-12 * dt)), -dt * 8, dt * 8);
      const dx = h.x - c, dz = h.z - c, len = Math.hypot(dx, dz);
      if (len > 7.4) { h.x = c + (dx * 7.4) / len; h.z = c + (dz * 7.4) / len; }
      if (w.locked && w.time > w.manualUntil && w.vanish <= 0 && w.phase !== 4) {
        const delta = Math.atan2(sin(ang - w.yawT), cos(ang - w.yawT));
        w.yawT += clamp(delta * (1 - Math.exp(-dt * 6)), -dt * 3.4, dt * 3.4);
        w.pitchT += (-0.19 - w.pitchT) * (1 - Math.exp(-dt * 4));
      }
      w.foe.guard.visible = w.phase < 3 && w.vanish <= 0 && w.journey > 0 && w.stun <= 0 && w.attack > 0.92 && w.attack < 1.6;
      if (w.stun <= 0 && w.vanish <= 0 && w.phase !== 4) {
        w.attack -= dt;
        const dir = t * (0.39 + w.journey * 0.085);
        let tx = c + sin(dir) * 4.3, tz = c + cos(dir) * 3.8;
        if (Math.hypot(h.x - f.x, h.z - f.z) < 3) { tx = f.x - sin(ang) * 2; tz = f.z - cos(ang) * 2; }
        const vx = tx - f.x, vz = tz - f.z;
        const d = Math.max(0.01, Math.hypot(vx, vz));
        run = Math.min(d, 1.4 + w.journey * 0.4);
        const ease = 1 - Math.exp(-dt * 7);
        w.enemyX = (w.enemyX || 0) * (1 - ease) + (vx / d) * run * ease;
        w.enemyZ = (w.enemyZ || 0) * (1 - ease) + (vz / d) * run * ease;
        f.x = clamp(f.x + w.enemyX * dt, c - 5.4, c + 5.4);
        f.z = clamp(f.z + w.enemyZ * dt, c - 5.4, c + 5.4);
        if (w.attack <= 0) {
          shoot(w, true, 0);
          if (w.journey === 2 && w.phase === 2 && w.volley++ % 2 === 0) {
            shoot(w, true, 0, -0.22);
            shoot(w, true, 0, 0.22);
          }
          w.attack = w.phase === 3 ? 3.7 : 2.65 - w.journey * 0.36;
        }
      }
      w.foeGlow.intensity = w.vanish > 0 ? 0 : w.attack < 0.7 && w.stun <= 0 ? 10 + 4 * sin(t * 24) : 1.2;
      w.foeGlow.position.copy(f);
      w.foeGlow.position.y = 1.67;
    }

    w.foe.animate(t, dt, run, w.battle && w.stun <= 0 && (w.attack < 0.8 || w.phase === 4));
    w.foe.torso.rotation.x += w.stun > 0 ? 0.32 : 0;
    if (w.foeHP <= 0) {
      w.foe.root.position.y -= dt * 1.7;
      if (w.foe.root.position.y < -2.4) w.foe.root.visible = false;
    }

    w.bolts = w.bolts.filter((b) => {
      const p = b.o.position;
      const dest = b.bad ? h : f;
      p.addScaledVector(b.d, dt * b.speed);
      b.t -= dt;
      const hit = (b.bad || (w.battle && w.vanish <= 0 && w.phase !== 4)) && Math.hypot(p.x - dest.x, p.z - dest.z) < (b.bad && w.shield > 0 ? 1.3 : 0.63);
      if (b.t < 0) { recycle(w, b.o); return false; }

      if (hit) {
        if (b.bad && w.shield > 0) {
          const isPerfect = (w.time - (w.shieldAt || 0)) < 0.55;
          w.stats.reflected++;
          if (isPerfect) {
            w.stats.perfectParries++;
            w.hitStop = 0.14;
            sfx(w, 'parry');
            fx(w, p, 0xffe484, 4.6);
            say('برگشت دقیق!', 1.2);
            vibrate([22, 24, 45]);
            onPerfectParry?.();
          } else {
            sfx(w, 'shield');
            say('ورد برگشت', 1.0);
            vibrate(25);
          }
          b.d.copy(f).sub(p);
          b.d.y = 1.21 - p.y;
          b.d.normalize();
          b.bad = false;
          b.speed = isPerfect ? 16.5 : 13.5;
          b.t = 2;
          b.type = isPerfect ? 3 : 2;
          return true;
        }
        if (b.bad && w.immunity <= 0) {
          w.hp = Math.max(0, w.hp - 20);
          w.stats.hitsTaken++;
          w.stats.minHp = Math.min(w.stats.minHp, w.hp);
          w.immunity = 0.66;
          w.hero.hurt = 1;
          sfx(w, 'hit');
          vibrate([40, 25, 40]);
        }
        if (!b.bad) {
          if (b.type === 1) {
            w.stun = 2.6; w.foe.guard.visible = false; w.attack = 1.25;
            say('خلع سلاح شد', 1.5);
          }
          if (!w.foe.guard.visible || b.type >= 2) {
            const dmg = b.type === 3 ? 52 : b.type === 2 ? 42 : b.type === 1 ? 17 : 22;
            const floorHP = w.journey === 2 ? [0, 182, 100, 26][w.phase] || 0 : 0;
            w.foeHP = Math.max(floorHP, w.foeHP - dmg);
            w.foe.hurt = 1;
            sfx(w, 'hit');
            if (!w.foeHP) {
              w.battle = w.locked = false;
              w.foeGlow.intensity = 0; w.foe.guard.visible = false; w.goblet.group.visible = true;
              w.audio.swell();
              music.playVictoryFanfare?.();
              say('برو سمت جام آتش', 6);
              w.bolts.forEach((k) => { k.t = -1; });
              w.foe.tip.scale.setScalar(1);
              vibrate([50, 35, 90]);
            }
          } else {
            say('سپر حریف را با اکسپلیارموس بشکن', 1.3);
          }
        }
      }

      if (hit || b.t <= 0 || w.collideAxis(p.x, p.z)) {
        fx(w, p, b.col, hit ? 3 : 1.4);
        recycle(w, b.o);
        return false;
      }
      return true;
    });

    w.effects = w.effects.filter((e) => {
      e.t -= dt;
      e.o.scale.setScalar(e.size * (1.3 - e.t * 2));
      e.o.material.opacity = Math.max(0, e.t * 3);
      if (e.t > 0) return true;
      recycle(w, e.o);
      return false;
    });

    if (w.hp === 0) onLose?.();
  }

  function updateView(w, dt) {
    const h = w.pos, cam = w.camera, angle = w.yaw;
    const pitch = clamp(w.pitch, -1.04, 0.54);
    const movedX = h.x - w.hero.root.position.x;
    const movedZ = h.z - w.hero.root.position.z;
    const actual = Math.hypot(movedX, movedZ) / Math.max(dt, 0.0001);
    w.hero.root.position.copy(h);

    const cameraHeading = angle + pi;
    let target = w.battle && (w.locked || w.phase === 4)
      ? Math.atan2(w.foe.root.position.x - h.x, w.foe.root.position.z - h.z)
      : w.freeAngle != null
        ? (actual > 0.14 ? Math.atan2(movedX, movedZ) : w.facing)
        : cameraHeading;

    if (w.freeAngle == null && !w.battle && actual > 0.18) {
      target += clamp(Math.atan2(sin(Math.atan2(movedX, movedZ) - target), cos(Math.atan2(movedX, movedZ) - target)), -0.22, 0.22)
        * Math.abs(w.stickVec.x || Number(w.keys.has('KeyA') || w.keys.has('KeyD')));
    }

    const da = Math.atan2(sin(target - w.facing), cos(target - w.facing));
    w.facing += clamp(da * (1 - Math.exp(-14 * dt)), -dt * 9.5, dt * 9.5);
    w.hero.root.rotation.y = w.facing;
    w.hero.animate(w.time, dt, actual, w.battle);
    const velocity = w.hero.speed;

    const smooth = 1 - Math.exp(-dt * 4.6);
    w.follow += ((w.battle ? 1 : 0) - w.follow) * smooth;
    w.cruise += (clamp((velocity - 1.6) / 2.55, 0, 1) - w.cruise) * smooth;
    const radius = w.zoom > 2 ? w.zoom + 0.49 * w.cruise - 0.91 * w.follow : w.zoom;
    const aspect = innerWidth / innerHeight;
    const shoulder = (0.105 + 0.218 * w.follow) * Math.min(1, aspect);
    const dx = sin(angle) * cos(pitch) + cos(angle) * shoulder;
    const dz = cos(angle) * cos(pitch) - sin(angle) * shoulder;

    let dist = 0.025;
    for (; dist < radius; dist += 0.05) {
      if (w.world.insideHedge(h.x + dx * dist, h.z + dz * dist, 0.235) || 1.13 - sin(pitch) * dist < 0.3) break;
    }
    const space = Math.max(0, Math.min(radius, dist - 0.055));
    w.reach = Math.min(space, w.reach + (space - w.reach) * (1 - Math.exp(-dt * 7)));
    const close = clamp((1.53 - w.reach) / 1.15, 0, 1);
    const base = 1.15 + 0.16 * w.follow + 0.53 * close + 0.07 * Number(radius > 0 && radius < 2);
    const point = base + w.hero.bob * (0.13 + 0.19 * close);

    cam.position.set(h.x + dx * w.reach, point - sin(pitch) * w.reach, h.z + dz * w.reach);
    cam.rotation.set(pitch, angle + shoulder * 0.5 * (1 - close), w.hero.hurt * 0.022 * sin(w.time * 44));
    cam.fov = (radius === 0 ? 76 : radius < 2 ? 48 : 59) + w.cruise * 5 + close * 13;
    cam.updateProjectionMatrix();

    w.hero.root.visible = w.reach > 0.27;
    const opacity = clamp((w.reach - 0.27) / 0.44, 0, 1);
    if (w.opacity !== opacity) {
      w.opacity = opacity;
      if (!w.heroSurfaces) {
        w.heroSurfaces = new Set();
        w.hero.root.traverse((m) => { if (m.material && !m.material.transparent) w.heroSurfaces.add(m.material); });
      }
      for (const m of w.heroSurfaces) {
        if (m.transparent !== (opacity < 1)) { m.transparent = opacity < 1; m.needsUpdate = true; }
        m.opacity = opacity;
      }
    }

    if (w.phase === 4) {
      const previous = cam.position.clone();
      const before = cam.quaternion.clone();
      const oldFov = cam.fov;
      const c = w.center, a = w.sceneTime;
      const span = Math.min(7.2, 4.96 + 0.42 * Math.max(0, 1 / aspect - 1));
      cam.position.set(c + span, 1.42 + 0.58 * cos(a * 0.71), c - 1.3 + 1.06 * sin(a * 0.56));
      cam.lookAt(c, 1.22, c);
      let blend = clamp(a / 0.89, 0, 1);
      blend = blend * blend * (3 - 2 * blend);
      cam.fov = oldFov * (1 - blend) + blend * clamp((2 * Math.atan(3.64 / (span * aspect)) * 180) / pi + 9, 49, 116);
      cam.position.lerp(previous, 1 - blend);
      cam.quaternion.slerp(before, 1 - blend);
      cam.updateProjectionMatrix();
      w.hero.root.visible = true;
      if (w.heroSurfaces) for (const m of w.heroSurfaces) { m.transparent = false; m.opacity = 1; }
      w.opacity = 1;
    }

    w.torch.intensity = w.luminous ? 91 : 20;
    w.torch.position.set(0, 0.52, -w.reach - 0.2);
    w.torchTarget.position.set(0, -0.1, -w.reach - 6);
    w.fill.position.copy(h);
    w.fill.position.y = 2.62; w.fill.position.x += 0.88; w.fill.position.z += 0.57;
    w.fill.intensity = w.luminous ? 5 : 1.85;
  }

  function install(w, textures) {
    const c = (w.center = (w.maze.n - 2.5) * 4);
    Object.assign(w, {
      phase: 1, vanish: 0, manualUntil: 0, follow: 0, cruise: 0, focus: 0,
      held: false, mouseHeld: false, orbitHold: false, quality: 1, hitStop: 0,
      hp: 100, foeHP: 132 + w.journey * 66, maxFoeHP: 132 + w.journey * 66,
      stun: 0, shield: 0, shieldAt: 0, attack: 2, castWait: 0, immunity: 0,
      cd: [0, 0, 0, 0], bolts: [], effects: [], volley: 0, facing: 0,
      zoom: 3.35, reach: 3.35, locked: false, battle: false, message: 0,
      stats: { reflected: 0, perfectParries: 0, spellsCast: 0, hitsTaken: 0, minHp: 100 },
    });

    w.hero = buildHuman(w.scene, false, w.journey, textures, w.mobile);
    w.hero.onStep = (power, run) => w.audio.footstep((0.48 + 0.32 * power + 0.28 * run) * (0.91 + Math.random() * 0.15));
    w.foe = buildHuman(w.scene, true, w.journey, textures, w.mobile);
    w.foe.root.position.set(c, 0, c + 3);
    w.foe.root.rotation.y = pi;
    w.goblet.group.visible = false;

    w.fill = put(w.scene, new ed(0xffd9b3, 3, 8, 1.8));
    w.foeGlow = put(w.scene, new ed(0xff3621, 1, 7, 2), c, 1.6, c + 3);
    put(w.scene, new rd(0x91caff, 2.1), -4, 7, 2);

    buildArena(w);
    if (w.journey === 2) buildFinale(w);
    buildLandscape(w, textures);

    // Dynamic mobile quality scaler
    const leaves = [];
    w.world.group.traverse((o) => { if (o.isInstancedMesh && o.count > 50) leaves.push([o, o.count]); });
    let total = 0, count = 0, level = w.mobile ? 1 : 0;
    const applyQuality = () => {
      w.quality = [1, 0.72, 0.48, 0.32][level];
      for (const [o, n] of leaves) o.count = Math.round(n * w.quality);
      w.stars.geometry.setDrawRange(0, Math.round(w.starCount * (0.3 + 0.7 * w.quality)));
      const ratio = Math.max(0.68, Math.min(devicePixelRatio || 1, w.dprCap) * [1, 1, 0.86, 0.72][level]);
      if (ratio !== w.dpr) { w.dpr = ratio; w.renderer.setPixelRatio(ratio); }
    };
    applyQuality();
    w.adaptQuality = (d) => {
      if (!w.started || w.paused || document.hidden) return;
      total += d; count++;
      if (count >= 36) {
        const avg = total / count; count = total = 0;
        if (avg > 0.032 && level < 3) { level++; applyQuality(); }
        else if (avg < 0.02 && level > 0) { level--; applyQuality(); }
      }
    };

    const oldTick = w.tick.bind(w);
    w.tick = (rawDt) => {
      if (w.paused || w.won) return;
      const dt = w.hitStop > 0 ? rawDt * 0.22 : rawDt;
      if (w.keys.has('KeyQ') || w.keys.has('KeyE')) {
        w.manualUntil = w.time + 1.45;
        w.yawT += ((+w.keys.has('KeyQ')) - (+w.keys.has('KeyE'))) * dt * 2.28;
      }
      if (w.lookTouchId !== null || w.orbitHold) w.manualUntil = w.time + 1.45;
      w.pitchT = clamp(w.pitchT, -1.04, 0.54);
      oldTick(dt);
      if (w.won) return;
      fight(w, dt);
      updateView(w, dt);
      w.drawWorld(w.time);
      if (w.keys.has('Space') || w.held || w.mouseHeld) spell(w, 0);
    };
  }

  return { install, spell, updateView };
}
