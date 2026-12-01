import * as THREE from 'three';

/*
  UAV, laboratory and composite layup for the hero story (stages 4-7).
  Lab coordinates: nose towards +x, wingspan along z, up is +y.
  The same analytic geometry drives the solid aircraft, its wireframe skeleton
  and the surface the carbon cloth drapes onto, so all three always line up.
*/

export const PLAT_Y = -1.0; // studio floor (the aircraft stands on its gear)
export const CLOTH_Y = 2.05; // height the flat cloth hangs at before it drops (just clear of the fin)
export const CLOTH_W = 21.25; // along z (span)  — matches the woven sheet (17 x 1.25)
export const CLOTH_L = 8.75; // along x (length) — matches the woven sheet (7 x 1.25)

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const win = (p, a, b) => clamp01((p - a) / (b - a));

// ---------------- geometry: a sporty light aircraft (low wing, bubble canopy, swept fin, tricycle gear) ----------------
const XN = 3.3; // nose
const XT = -3.3; // tail
// fuselage stations: x, half-width, half-height above / below the centre line, centre-line height
// (slim, long pointed nose, tapering into a slender tail cone)
const FUS = [
  [3.3, 0.02, 0.02, 0.02, 0.02],
  [3.2, 0.15, 0.14, 0.16, 0.02],
  [3.0, 0.27, 0.26, 0.29, 0.02],
  [2.6, 0.35, 0.34, 0.37, 0.02],
  [1.9, 0.4, 0.38, 0.41, 0.02],
  [1.1, 0.41, 0.38, 0.41, 0.03],
  [0.3, 0.37, 0.34, 0.36, 0.06],
  [-0.7, 0.29, 0.27, 0.27, 0.12],
  [-1.7, 0.2, 0.2, 0.17, 0.19],
  [-2.6, 0.13, 0.15, 0.1, 0.25],
  [-3.1, 0.08, 0.11, 0.06, 0.29],
  [-3.3, 0.02, 0.05, 0.02, 0.31],
];
function fusSec(x) {
  const n = FUS.length;
  if (x >= FUS[0][0]) x = FUS[0][0];
  if (x <= FUS[n - 1][0]) x = FUS[n - 1][0];
  let i = 0;
  while (i < n - 2 && x < FUS[i + 1][0]) i += 1;
  const t = (FUS[i][0] - x) / (FUS[i][0] - FUS[i + 1][0]);
  const p0 = FUS[Math.max(0, i - 1)];
  const p1 = FUS[i];
  const p2 = FUS[i + 1];
  const p3 = FUS[Math.min(n - 1, i + 2)];
  const cr = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return { w: Math.max(0.01, cr(1)), hT: Math.max(0.01, cr(2)), hB: Math.max(0.01, cr(3)), yc: cr(4) };
}
const PE = 0.85; // superellipse: a full, slightly square section
function fusPt(x, th) {
  const f = fusSec(x);
  const s = Math.sin(th);
  const c = Math.cos(th);
  return [x, f.yc + (s >= 0 ? f.hT : f.hB) * Math.sign(s) * Math.pow(Math.abs(s), PE), f.w * Math.sign(c) * Math.pow(Math.abs(c), PE)];
}
function fusTop(x, z) {
  const f = fusSec(x);
  const u = Math.min(1, Math.abs(z) / f.w);
  return f.yc + f.hT * Math.pow(Math.max(0, 1 - Math.pow(u, 2 / PE)), PE / 2);
}
// bubble canopy (glass from x0 to xg) flowing into a long spine fairing that runs back towards the fin
const CAN = { x0: 1.95, xp: 1.15, xg: -0.4, x1: -2.5 };
function canShape(x) {
  if (x >= CAN.x0 || x <= CAN.x1) return null;
  if (x > CAN.xp) {
    const f = Math.sin((Math.PI / 2) * ((CAN.x0 - x) / (CAN.x0 - CAN.xp)));
    return { h: 0.4 * Math.pow(f, 0.8), w: 0.32 * Math.pow(f, 0.4) };
  }
  const g = (CAN.xp - x) / (CAN.xp - CAN.x1);
  return { h: 0.4 * Math.pow(1 - g, 1.7), w: 0.32 * Math.pow(1 - g, 0.55) };
}
function canTop(x, z) {
  const c = canShape(x);
  if (!c || Math.abs(z) >= c.w) return null;
  return fusTop(x, z) - 0.015 + c.h * Math.sqrt(1 - (z / c.w) ** 2);
}

const thick = (xc, t) => 5 * t * (0.2969 * Math.sqrt(Math.max(0, xc)) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
const WING = { ext: 0.05, half: 4.5, y: -0.22, dihedral: 0.045, t: 0.14, chord: (a) => 1.2 - 0.45 * a, le: (a) => 1.0 - 0.1 * a };
const HTAIL = { ext: 0.03, half: 1.45, y: 0.22, dihedral: 0, t: 0.1, chord: (a) => 0.6 - 0.12 * a, le: (a) => -2.55 - 0.04 * a };
const FIN = { y0: 0.28, y1: 2.0, t: 0.1, chord: (h) => 0.95 - 0.22 * h, le: (h) => -2.05 - 0.32 * h };

// top height of a lifting surface at (x, z), or null
function surfaceTop(S, x, z) {
  const a = Math.abs(z) / S.half;
  let c;
  let le;
  let tf = 1;
  if (a <= 1) {
    c = S.chord(a);
    le = S.le(a);
  } else {
    // the rounded tip (as tipLoops)
    const dz = Math.abs(z) - S.half;
    if (!S.ext || dz > S.ext) return null;
    const ph = Math.asin(Math.min(1, dz / S.ext));
    const k = 1 - Math.cos(ph);
    const c1 = S.chord(1);
    le = S.le(1) - c1 * 0.42 * k;
    c = Math.max(0.02, le - (S.le(1) - c1 + c1 * 0.3 * k));
    tf = Math.cos(ph);
  }
  const xc = (le - x) / c;
  if (xc < 0 || xc > 1) return null;
  return S.y + S.dihedral * Math.abs(z) + thick(xc, S.t) * c * tf;
}

// highest point of the aircraft above (x, z), or null where the cloth meets nothing
function supportTop(x, z) {
  let h = null;
  const take = (v) => { if (v !== null && (h === null || v > h)) h = v; };
  if (x >= XT && x <= XN && Math.abs(z) < fusSec(x).w) take(fusTop(x, z));
  take(canTop(x, z));
  take(surfaceTop(WING, x, z));
  take(surfaceTop(HTAIL, x, z));
  if (Math.abs(z) < 0.07) {
    for (let k = 24; k >= 0; k -= 1) {
      const hk = k / 24;
      const c = FIN.chord(hk);
      const le = FIN.le(hk);
      if (x <= le && x >= le - c) { take(FIN.y0 + hk * (FIN.y1 - FIN.y0)); break; }
    }
  }
  return h;
}

// closed aerofoil loop for one section of a lifting surface (tf: thickness factor, 0 closes a tip)
function aeroLoop(S, z, le, c, tf, n) {
  const yb = S.y + S.dihedral * Math.abs(z);
  const pts = [];
  for (let k = 0; k <= n; k += 1) {
    const s = k / n;
    const xc = (1 + Math.cos(s * Math.PI * 2)) / 2;
    const yt = thick(xc, S.t) * c * tf;
    pts.push([le - xc * c, yb + (s < 0.5 ? yt : -0.55 * yt), z]);
  }
  return pts;
}
function wingLoop(S, a, side, n, tf = 1) {
  return aeroLoop(S, side * a * S.half, S.le(a), S.chord(a), tf, n);
}
// rounded tip beyond the last rib: the leading edge rolls back, the chord and thickness run out to a thin edge
function tipLoops(S, side, ext, n) {
  const c1 = S.chord(1);
  const le1 = S.le(1);
  const out = [];
  for (let j = 1; j <= 7; j += 1) {
    const ph = (j / 7) * (Math.PI / 2);
    const k = 1 - Math.cos(ph);
    const le = le1 - c1 * 0.42 * k;
    const te = le1 - c1 + c1 * 0.3 * k;
    out.push(aeroLoop(S, side * (S.half + ext * Math.sin(ph)), le, Math.max(0.02, le - te), Math.max(0, Math.cos(ph)), n));
  }
  return out;
}
function finLoop(h, n, tf = 1) {
  const c = FIN.chord(h);
  const le = FIN.le(h);
  const y = FIN.y0 + h * (FIN.y1 - FIN.y0);
  const pts = [];
  for (let k = 0; k <= n; k += 1) {
    const s = k / n;
    const xc = (1 + Math.cos(s * Math.PI * 2)) / 2;
    const zt = thick(xc, FIN.t) * c * tf;
    pts.push([le - xc * c, y, s < 0.5 ? zt : -zt]);
  }
  return pts;
}

function loft(sections) {
  const n = sections[0].length;
  const pos = [];
  const uv = [];
  const idx = [];
  sections.forEach((sec, i) => sec.forEach((p, k) => { pos.push(...p); uv.push(i / (sections.length - 1), k / (n - 1)); }));
  for (let i = 0; i < sections.length - 1; i += 1) {
    for (let k = 0; k < n - 1; k += 1) {
      const a = i * n + k;
      const b = a + n;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const rodBetween = (p0, p1, r, mat) => {
  const a = new THREE.Vector3(...p0);
  const b = new THREE.Vector3(...p1);
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 14), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

// ---------------- the finished aircraft (solid) ----------------
// mat(part): 'fus' | 'wing' | 'htail' | 'fin' | 'canopy' | 'frame' | 'prop' | 'gear' | 'tyre' | 'stripe'
export function buildUavSolid(mat) {
  const group = new THREE.Group();
  // fuselage (seam underneath)
  const secs = [];
  for (let i = 0; i <= 110; i += 1) {
    const x = XN - (i / 110) * (XN - XT);
    const ring = [];
    for (let k = 0; k <= 56; k += 1) ring.push(fusPt(x, -Math.PI / 2 + (k / 56) * Math.PI * 2));
    secs.push(ring);
  }
  group.add(new THREE.Mesh(loft(secs), mat('fus')));
  // canopy bubble + frame
  {
    const shell = (xa, xb, n, part) => {
      const cs = [];
      for (let i = 0; i <= n; i += 1) {
        const x = xa - (i / n) * (xa - xb);
        const c = canShape(x) || { h: 0, w: 0.001 };
        const ring = [];
        for (let k = 0; k <= 32; k += 1) {
          const th = (k / 32) * Math.PI;
          const z = c.w * Math.cos(th);
          ring.push([x, fusTop(x, z) - 0.015 + c.h * Math.sin(th), z]);
        }
        cs.push(ring);
      }
      return new THREE.Mesh(loft(cs), mat(part));
    };
    group.add(shell(CAN.x0 - 0.001, CAN.xg, 48, 'canopy'), shell(CAN.xg, CAN.x1 + 0.001, 60, 'fus'));
    const edge = (side) => {
      const pts = [];
      for (let i = 0; i <= 40; i += 1) {
        const x = CAN.x0 - (i / 40) * (CAN.x0 - CAN.xg);
        const c = canShape(x) || { w: 0 };
        const z = side * c.w;
        pts.push(new THREE.Vector3(x, fusTop(x, z) - 0.005, z));
      }
      return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.011, 8), mat('frame'));
    };
    group.add(edge(1), edge(-1));
    // windscreen bow
    const xb = CAN.xp + 0.05;
    const cb = canShape(xb);
    const bow = [];
    for (let k = 0; k <= 24; k += 1) {
      const th = (k / 24) * Math.PI;
      const z = cb.w * Math.cos(th);
      bow.push(new THREE.Vector3(xb, fusTop(xb, z) - 0.015 + cb.h * Math.sin(th) + 0.004, z));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bow), 40, 0.013, 8), mat('frame')));
    const cg = canShape(CAN.xg);
    const aft = [];
    for (let k = 0; k <= 24; k += 1) {
      const th = (k / 24) * Math.PI;
      const z = cg.w * Math.cos(th);
      aft.push(new THREE.Vector3(CAN.xg, fusTop(CAN.xg, z) - 0.015 + cg.h * Math.sin(th) + 0.003, z));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aft), 40, 0.012, 8), mat('frame')));
  }
  // lifting surfaces with closed square tips
  const surf = (S, stations, part, ext) => {
    const ss = tipLoops(S, -1, ext, 56).reverse();
    for (let i = 0; i <= stations; i += 1) {
      const a = -1 + (2 * i) / stations;
      ss.push(wingLoop(S, Math.abs(a), Math.sign(a) || 1, 56));
    }
    ss.push(...tipLoops(S, 1, ext, 56));
    return new THREE.Mesh(loft(ss), mat(part));
  };
  group.add(surf(WING, 64, 'wing', WING.ext), surf(HTAIL, 24, 'htail', HTAIL.ext));
  // wing-tip navigation lights: red to port (-z), green to starboard (+z)
  [].forEach(([sd, part]) => {
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), mat(part));
    nav.position.set(WING.le(1) - 0.3 * WING.chord(1), WING.y + WING.dihedral * (WING.half + 0.14) + 0.01, sd * (WING.half + 0.14));
    group.add(nav);
  });
  // cockpit: two seats side by side, an instrument panel with its screens, under a glare shield
  {
    const add = (geo, part, x, y, z, rz = 0) => {
      const m = new THREE.Mesh(geo, mat(part));
      m.position.set(x, y, z);
      m.rotation.z = rz;
      group.add(m);
      return m;
    };
    [-1, 1].forEach((sd) => {
      add(new THREE.BoxGeometry(0.07, 0.3, 0.18), 'interior', 0.32, 0.3, sd * 0.12, 0.38);
      add(new THREE.BoxGeometry(0.06, 0.09, 0.13), 'interior', 0.25, 0.47, sd * 0.12, 0.38);
      add(new THREE.BoxGeometry(0.3, 0.06, 0.18), 'interior', 0.5, 0.16, sd * 0.12);
      add(new THREE.BoxGeometry(0.01, 0.07, 0.1), 'screen', 1.105, 0.44, sd * 0.11, -0.35);
    });
    add(new THREE.BoxGeometry(0.05, 0.15, 0.46), 'interior', 1.13, 0.43, 0, -0.35);
    add(new THREE.BoxGeometry(0.2, 0.025, 0.5), 'interior', 1.2, 0.52, 0);
  }
  const finSecs = [];
  for (let i = 0; i <= 14; i += 1) finSecs.push(finLoop(i / 14, 48));
  finSecs.push(finLoop(1, 48, 0));
  group.add(new THREE.Mesh(loft(finSecs), mat('fin')));
  // pinstripe along the lower flank, sweeping up towards the tail
  [1, -1].forEach((side) => {
    const pts = [];
    for (let i = 0; i <= 24; i += 1) {
      const u = i / 24;
      const x = 0.75 - u * 3.3;
      const p = fusPt(x, -0.62 + 0.62 * u);
      const f = fusSec(x);
      pts.push(new THREE.Vector3(x, f.yc + (p[1] - f.yc) * 1.012, side * p[2] * 1.012));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.012, 8), mat('stripe')));
  });
  // landing gear
  const gear = mat('gear');
  const wheel = (x, y, z, r) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, r * 0.28, 18, 40), mat('tyre')));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.46, r * 0.5, 24), gear);
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
    g.position.set(x, y, z);
    group.add(g);
  };
  const nwY = PLAT_Y + 0.17;
  group.add(rodBetween([2.38, -0.3, 0], [2.48, nwY + 0.2, 0], 0.035, gear));
  [-1, 1].forEach((s) => group.add(rodBetween([2.48, nwY + 0.2, s * 0.08], [2.5, nwY, s * 0.08], 0.018, gear)));
  group.add(rodBetween([2.48, nwY + 0.2, -0.08], [2.48, nwY + 0.2, 0.08], 0.02, gear));
  wheel(2.5, nwY, 0, 0.17);
  const mwY = PLAT_Y + 0.2;
  [-1, 1].forEach((s) => {
    group.add(rodBetween([0.45, -0.3, s * 0.85], [0.36, mwY, s * 1.22], 0.045, gear));
    wheel(0.36, mwY, s * 1.3, 0.2);
  });
  // propeller: spinner + two twisted blades
  const prop = new THREE.Group();
  prop.position.x = XN - 0.06;
  // rounded spinner (bullet profile)
  const sp = [];
  for (let k = 0; k <= 24; k += 1) {
    const u = k / 24;
    sp.push(new THREE.Vector2(Math.max(0.001, 0.15 * Math.pow(1 - u, 0.55)), u * 0.46));
  }
  const spinner = new THREE.Mesh(new THREE.LatheGeometry(sp, 40), mat('prop'));
  spinner.rotation.z = -Math.PI / 2;
  spinner.position.x = 0.03;
  prop.add(spinner);
  [0, 1, 2].forEach((bi) => {
    const hub = new THREE.Group();
    hub.rotation.x = (bi * Math.PI * 2) / 3 + 0.25;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.12, 1, 12, 1), mat('blade'));
    const pa = blade.geometry.attributes.position;
    for (let k = 0; k < pa.count; k += 1) {
      const y = pa.getY(k);
      const u = (y + 0.5) / 1.0;
      const tw = 0.6 - 0.65 * u;
      const w = 1 - 0.5 * u * u;
      const z = pa.getZ(k) * w;
      const x = pa.getX(k);
      pa.setXYZ(k, x * Math.cos(tw) - z * Math.sin(tw), y, x * Math.sin(tw) + z * Math.cos(tw));
    }
    blade.geometry.computeVertexNormals();
    blade.position.set(0.1, 0.55, 0);
    hub.add(blade);
    prop.add(hub);
  });
  group.add(prop);
  return { group, prop };
}

// ---------------- wireframe skeleton ----------------
export function buildUavWire(material) {
  const segs = [];
  const line = (pts, closed) => {
    for (let k = 0; k < pts.length - 1; k += 1) segs.push(...pts[k], ...pts[k + 1]);
    if (closed) segs.push(...pts[pts.length - 1], ...pts[0]);
  };
  // fuselage frames + longerons
  const ringN = 20;
  const frames = [];
  for (let i = 0; i <= 16; i += 1) {
    const x = XN - 0.12 - (i / 16) * (XN - XT - 0.24);
    const ring = [];
    for (let k = 0; k < ringN; k += 1) ring.push(fusPt(x, (k / ringN) * Math.PI * 2));
    frames.push(ring);
    line(ring, true);
  }
  for (let k = 0; k < ringN; k += 4) line(frames.map((f) => f[k]), false);
  // canopy arches
  [0.15, 0.32, 0.55, 0.78].forEach((s) => {
    const x = CAN.x0 - s * (CAN.x0 - CAN.x1);
    const c = canShape(x);
    const pts = [];
    for (let k = 0; k <= 12; k += 1) {
      const th = (k / 12) * Math.PI;
      const z = c.w * Math.cos(th);
      pts.push([x, fusTop(x, z) - 0.015 + c.h * Math.sin(th), z]);
    }
    line(pts, false);
  });
  // wing + tail ribs and spars
  const ribs = (S, count) => {
    for (let i = 0; i <= count; i += 1) {
      const a = i / count;
      [1, -1].forEach((sd) => { if (a > 0 || sd === 1) line(wingLoop(S, a, sd, 24), false); });
    }
    [0, 0.3, 0.65].forEach((xcS) => {
      [1, -1].forEach((sd) => {
        const pts = [];
        for (let i = 0; i <= count; i += 1) {
          const a = i / count;
          const c = S.chord(a);
          pts.push([S.le(a) - xcS * c, S.y + S.dihedral * a * S.half + thick(xcS, S.t) * c * 0.2, sd * a * S.half]);
        }
        line(pts, false);
      });
    });
  };
  ribs(WING, 8);
  ribs(HTAIL, 3);
  for (let i = 0; i <= 5; i += 1) line(finLoop(i / 5, 18), false);
  [0, 0.4].forEach((xcS) => {
    const pts = [];
    for (let i = 0; i <= 5; i += 1) { const h = i / 5; pts.push([FIN.le(h) - xcS * FIN.chord(h), FIN.y0 + h * (FIN.y1 - FIN.y0), 0]); }
    line(pts, false);
  });
  // gear legs
  const nwY = PLAT_Y + 0.17;
  line([[2.38, -0.3, 0], [2.48, nwY + 0.2, 0], [2.5, nwY, 0]], false);
  [-1, 1].forEach((s) => line([[0.45, -0.3, s * 0.85], [0.36, PLAT_Y + 0.2, s * 1.22]], false));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  const wire = new THREE.LineSegments(geo, material);
  return { wire, count: segs.length / 3 };
}

// ---------------- studio: black glossy floor (reflection shows through) and a faint pool of light ----------------
export function buildLab() {
  const group = new THREE.Group();
  // drawn first and without depth: the faint reflection (drawn later) shows on it, the aircraft stays in front
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorMat);
  floor.renderOrder = -1;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = PLAT_Y;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(200,205,220,0.16)');
  grd.addColorStop(0.5, 'rgba(160,165,185,0.06)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const poolTex = new THREE.CanvasTexture(c);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.2, PLAT_Y + 0.003, 0);
  pool.renderOrder = -0.9;
  // the aircraft's soft shadow (texture rows run nose -> tail, columns +z -> -z)
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: aircraftShadow(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  shadowMat.map.colorSpace = THREE.NoColorSpace;
  shadowMat.alphaMap = null;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(SH_W, SH_L), shadowMat);
  shadow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
  shadow.position.set(0, PLAT_Y + 0.005, 0);
  shadow.renderOrder = -0.8;
  // tight contact shadows under the three tyres
  const cc = document.createElement('canvas');
  cc.width = 64;
  cc.height = 64;
  const cg = cc.getContext('2d');
  const cgr = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
  cgr.addColorStop(0, 'rgba(0,0,0,1)');
  cgr.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  cgr.addColorStop(1, 'rgba(0,0,0,0)');
  cg.fillStyle = cgr;
  cg.fillRect(0, 0, 64, 64);
  const contactMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cc), transparent: true, opacity: 0, depthWrite: false, color: 0x000000 });
  [[2.5, 0, 0.42], [0.36, 1.3, 0.5], [0.36, -1.3, 0.5]].forEach(([x, z, r]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.6, r), contactMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, PLAT_Y + 0.006, z);
    m.renderOrder = -0.75;
    group.add(m);
  });
  group.add(floor, pool, shadow);
  const spot = new THREE.SpotLight(0xf4f6ff, 0, 40, 0.42, 0.95, 0);
  spot.position.set(0.5, 11, 2);
  spot.target.position.set(0, PLAT_Y, 0);
  group.add(spot, spot.target);
  return { group, mats: [floorMat, poolMat], spot, floorMat, shadowMat, contactMat };
}

export const topAt = (x, z) => supportTop(x, z);
export const fusHalfWidth = (x) => fusSec(x).w;

// soft shadow of the aircraft on the studio floor (top-view silhouette, blurred); covers x, z in [-SH_L/2, SH_L/2] x [-SH_W/2, SH_W/2]
export const SH_L = 8.4;
export const SH_W = 10.6;
export function aircraftShadow(blur = 6) {
  const w = 256;
  const h = 224;
  let a = new Float32Array(w * h);
  for (let r = 0; r < h; r += 1) {
    const x = SH_L / 2 - (r / (h - 1)) * SH_L;
    for (let c = 0; c < w; c += 1) {
      const z = SH_W / 2 - (c / (w - 1)) * SH_W;
      a[r * w + c] = supportTop(x, z) !== null ? 1 : 0;
    }
  }
  const box = (src, dx, dy) => {
    const out = new Float32Array(w * h);
    for (let r = 0; r < h; r += 1) {
      for (let c = 0; c < w; c += 1) {
        let s = 0;
        let n = 0;
        for (let k = -blur; k <= blur; k += 1) {
          const rr = r + k * dy;
          const cc = c + k * dx;
          if (rr < 0 || cc < 0 || rr >= h || cc >= w) continue;
          s += src[rr * w + cc];
          n += 1;
        }
        out[r * w + c] = s / n;
      }
    }
    return out;
  };
  for (let i = 0; i < 3; i += 1) a = box(box(a, 1, 0), 0, 1);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) {
    img.data[i * 4 + 3] = Math.round(255 * Math.min(1, a[i] * 1.3));
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

// ---------------- cut pattern: the aircraft's exact top-view outline, in cloth uv (1 inside, 0 outside) ----------------
export function footprintMask(w = 640, h = 264) {
  const data = new Uint8Array(w * h * 4);
  for (let r = 0; r < h; r += 1) {
    const x = CLOTH_L / 2 - (r / (h - 1)) * CLOTH_L; // uv v -> x
    for (let c = 0; c < w; c += 1) {
      const z = CLOTH_W / 2 - (c / (w - 1)) * CLOTH_W; // uv u -> z
      const inside = Math.abs(z) < 4.7 && x > XT - 0.1 && x < XN + 0.1 && supportTop(x, z) !== null;
      const o = (r * w + c) * 4;
      data[o] = data[o + 1] = data[o + 2] = inside ? 255 : 0;
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------- carbon cloth: flat -> draped (loose) -> vacuum (tight) ----------------
export function buildCloth(material, membraneMaterial, small) {
  const nx = small ? 120 : 170; // along z
  const nz = small ? 50 : 72; // along x
  const geo = new THREE.PlaneGeometry(1, 1, nx, nz); // positions are written below
  const mGeo = new THREE.PlaneGeometry(1, 1, nx, nz);
  const N = (nx + 1) * (nz + 1);
  const X = new Float32Array(N);
  const Z = new Float32Array(N);
  const tight = new Float32Array(N);
  const loose = new Float32Array(N);
  const fold = new Float32Array(N);
  const dropDelay = new Float32Array(N);
  const vacDelay = new Float32Array(N);
  const H = new Float32Array(N);
  const idx = (i, j) => j * (nx + 1) + i;
  // PlaneGeometry vertex order: rows top->bottom (j), columns left->right (i); uv u = i/nx, v = 1 - j/nz
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx;
      const v = 1 - j / nz;
      const n = idx(i, j);
      Z[n] = CLOTH_W / 2 - u * CLOTH_W; // fabric local x -> -z
      X[n] = CLOTH_L / 2 - v * CLOTH_L; // fabric local y -> -x
      const h = supportTop(X[n], Z[n]);
      H[n] = h === null ? -1e9 : h;
      tight[n] = h === null ? PLAT_Y + 0.02 : h + 0.03;
    }
  }
  // loose drape: the cloth tents down from every support point (chamfer distance sweep)
  const dz = CLOTH_W / nx;
  const dx = CLOTH_L / nz;
  const dd = Math.hypot(dx, dz);
  const g = 0.55; // the edges fall away in soft, shallow folds
  loose.set(H);
  const relax = (i, j, i2, j2, d) => {
    if (i2 < 0 || j2 < 0 || i2 > nx || j2 > nz) return;
    const a = idx(i, j);
    const v = loose[idx(i2, j2)] - g * d;
    if (v > loose[a]) loose[a] = v;
  };
  for (let pass = 0; pass < 2; pass += 1) {
    for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) {
      relax(i, j, i - 1, j, dz); relax(i, j, i, j - 1, dx); relax(i, j, i - 1, j - 1, dd); relax(i, j, i + 1, j - 1, dd);
    }
    for (let j = nz; j >= 0; j -= 1) for (let i = nx; i >= 0; i -= 1) {
      relax(i, j, i + 1, j, dz); relax(i, j, i, j + 1, dx); relax(i, j, i + 1, j + 1, dd); relax(i, j, i - 1, j + 1, dd);
    }
  }
  const D = new Float32Array(N);
  for (let n = 0; n < N; n += 1) D[n] = H[n] > -1e8 ? 0 : 1e9;
  const relaxD = (i, j, i2, j2, d) => {
    if (i2 < 0 || j2 < 0 || i2 > nx || j2 > nz) return;
    const a = idx(i, j);
    const v = D[idx(i2, j2)] + d;
    if (v < D[a]) D[a] = v;
  };
  for (let pass = 0; pass < 2; pass += 1) {
    for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) {
      relaxD(i, j, i - 1, j, dz); relaxD(i, j, i, j - 1, dx); relaxD(i, j, i - 1, j - 1, dd); relaxD(i, j, i + 1, j - 1, dd);
    }
    for (let j = nz; j >= 0; j -= 1) for (let i = nx; i >= 0; i -= 1) {
      relaxD(i, j, i + 1, j, dz); relaxD(i, j, i, j + 1, dx); relaxD(i, j, i + 1, j + 1, dd); relaxD(i, j, i - 1, j + 1, dd);
    }
  }
  const alphaData = new Uint8Array(N * 4);
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const a = D[idx(i, j)] === 0 ? 1 : 0.97 * clamp01(1 - D[idx(i, j)] / 3);
      const r = nz - j; // texture row = uv v
      const o = (r * (nx + 1) + i) * 4;
      alphaData[o] = alphaData[o + 1] = alphaData[o + 2] = Math.round(a * 255);
      alphaData[o + 3] = 255;
    }
  }
  const alphaTex = new THREE.DataTexture(alphaData, nx + 1, nz + 1, THREE.RGBAFormat);
  alphaTex.magFilter = THREE.LinearFilter;
  alphaTex.minFilter = THREE.LinearFilter;
  alphaTex.needsUpdate = true;

  const port = [-CLOTH_L / 2, CLOTH_W / 2]; // vacuum port at one corner
  const maxPort = Math.hypot(CLOTH_L, CLOTH_W);
  for (let n = 0; n < N; n += 1) {
    loose[n] = Math.max(loose[n], PLAT_Y + 0.02);
    const sag = clamp01((loose[n] - Math.max(H[n], PLAT_Y)) / 1.4) + (H[n] < -1e8 ? 0.35 : 0);
    fold[n] = 0.16 * Math.min(1, sag) * (Math.sin(Z[n] * 2.1 + X[n] * 0.6) * 0.7 + Math.sin(Z[n] * 4.3 - X[n] * 1.7) * 0.3);
    dropDelay[n] = 0.45 * clamp01((CLOTH_Y - loose[n]) / (CLOTH_Y - PLAT_Y));
    vacDelay[n] = 0.5 * (Math.hypot(X[n] - port[0], Z[n] - port[1]) / maxPort);
  }
  const mesh = new THREE.Mesh(geo, material);
  const membrane = new THREE.Mesh(mGeo, membraneMaterial);
  mesh.frustumCulled = false;
  membrane.frustumCulled = false;

  const pos = geo.attributes.position.array;
  const mpos = mGeo.attributes.position.array;
  let last = '';
  // drapeK 0 flat -> 1 loose on the aircraft; vacK 0 loose -> 1 tight (air drawn out from the port)
  const set = (drapeK, vacK) => {
    const key = `${drapeK.toFixed(3)}|${vacK.toFixed(3)}`;
    if (key === last) return;
    last = key;
    for (let n = 0; n < N; n += 1) {
      const kd = ease(win(drapeK, dropDelay[n], dropDelay[n] + 0.55));
      const kv = ease(win(vacK, vacDelay[n], vacDelay[n] + 0.5));
      const draped = loose[n] + fold[n] * (1 - kv) + (tight[n] - loose[n]) * kv;
      const y = CLOTH_Y + (draped - CLOTH_Y) * kd;
      // hanging cloth pulls in a touch towards the aircraft
      const pull = kd * (1 - kv) * Math.min(0.25, Math.max(0, (CLOTH_Y - y) * 0.03));
      pos[n * 3] = X[n] * (1 - pull * 0.15);
      pos[n * 3 + 1] = y;
      pos[n * 3 + 2] = Z[n] * (1 - pull * 0.1);
      // the membrane sits just above, a little looser until the air is drawn out
      mpos[n * 3] = pos[n * 3];
      mpos[n * 3 + 1] = y + 0.05 + 0.18 * (1 - kv) * kd;
      mpos[n * 3 + 2] = pos[n * 3 + 2];
    }
    geo.attributes.position.needsUpdate = true;
    mGeo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    mGeo.computeVertexNormals();
  };
  // wrap: the flat cloth settles onto the frame from the spine outwards and pulls tight to its shape;
  // where nothing supports it, it hangs in soft folds (trimmed away later with the alpha map)
  const wrapDelay = new Float32Array(N);
  for (let n = 0; n < N; n += 1) {
    wrapDelay[n] = 0.42 * clamp01(Math.abs(Z[n]) / (CLOTH_W / 2)) + 0.1 * clamp01(Math.abs(X[n]) / (CLOTH_L / 2));
  }
  let lastW = '';
  const wrap = (k, time) => {
    const key = `${k.toFixed(4)}|${(time * 30).toFixed(0)}`;
    if (key === lastW) return;
    lastW = key;
    for (let n = 0; n < N; n += 1) {
      const kd = ease(win(k, wrapDelay[n], wrapDelay[n] + 0.5));
      const target = H[n] > -1e8 ? H[n] + 0.025 : loose[n] + fold[n];
      // a soft ripple runs out through the cloth while it settles
      const rip = 0.12 * Math.sin(Math.abs(Z[n]) * 1.3 - k * 14 + X[n] * 0.4) * kd * (1 - kd) * 4;
      pos[n * 3] = X[n];
      pos[n * 3 + 1] = CLOTH_Y + (target - CLOTH_Y) * kd + rip;
      pos[n * 3 + 2] = Z[n];
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  set(0, 0);
  return { mesh, membrane, set, wrap, alphaTex };
}
