import * as THREE from 'three';

/*
  Stage 2-3 of the hero cinematic: the lattice bonds release as ribbons of light (aurora curtains)
  that arc over into a carbon-fibre loom. Inside the loom the light runs as warp over the yellow
  warp beam, through two heddle frames (which open the shed) and the reed; the cloth itself is the
  existing woven fabric, revealed past the fell line as it is woven.

  Everything here lives in the cloth's local space ("part"): x = warp direction, y = across the
  cloth, z = cloth normal. The finished cloth spans x in [-SHEET_W/2, SHEET_W/2]; the loom sits to
  its left so the whole cloth has passed the reed when weaving ends.
*/

export const LOOM = {
  xBack: -14.6, // warp beam (yellow roller)
  xHeddleA: -12.3,
  xHeddleB: -11.6,
  xFell: -9.0, // reed / fell line: woven cloth exists only for x > xFell
  halfY: 4.4,
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function buildLoom() {
  const group = new THREE.Group();
  const mk = (color, metalness, roughness) => new THREE.MeshStandardMaterial({
    color, metalness, roughness, envMapIntensity: 0.5, transparent: true, opacity: 0,
  });
  const plate = mk(0x0c0d10, 0.35, 0.5);
  const dark = mk(0x1a1d22, 0.6, 0.4);
  const alu = mk(0x4a5058, 0.75, 0.45);
  const yellow = mk(0x4a3a20, 0.3, 0.6);
  const wire = mk(0x50575f, 0.8, 0.4);
  const screen = mk(0x2a3038, 0.2, 0.25);
  const red = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 1.4, transparent: true, opacity: 0 });
  const mats = [plate, dark, alu, yellow, wire, screen, red];

  const box = (mat, sx, sy, sz, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const roller = (mat, r, len, x, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), mat); // cylinder axis = y = across the cloth
    m.position.set(x, 0, z);
    group.add(m);
    return m;
  };
  const { halfY, xBack, xFell } = LOOM;
  const W = halfY * 2 + 0.4;

  // frame: two black side plates on aluminium extrusion rails
  [-1, 1].forEach((s) => {
    box(plate, 7.8, 0.2, 2.7, -12.0, s * (halfY + 0.2), -0.55);
    box(alu, 8.8, 0.28, 0.28, -12.0, s * (halfY + 0.2), -2.05);
    box(alu, 0.28, 0.28, 2.3, -15.6, s * (halfY + 0.2), -0.9);
    box(alu, 0.28, 0.28, 2.3, -8.4, s * (halfY + 0.2), -0.9);
  });
  box(alu, 0.26, W + 0.2, 0.26, -15.6, 0, -2.05);
  box(alu, 0.26, W + 0.2, 0.26, -8.4, 0, -2.05);
  // control panel on the near side plate (screen + red indicator), as on the reference machine
  box(dark, 2.2, 0.08, 1.4, -12.6, -(halfY + 0.34), -0.3);
  box(screen, 1.2, 0.06, 0.7, -12.9, -(halfY + 0.4), -0.25);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), red);
  lamp.position.set(-11.9, -(halfY + 0.42), 0.05);
  group.add(lamp);

  // warp beam (yellow) + shaft, a guide roller, and the breast beam the cloth runs over
  roller(yellow, 0.36, W - 0.2, xBack, -0.38);
  roller(alu, 0.09, W + 0.6, xBack, -0.38);
  roller(alu, 0.16, W - 0.2, -13.5, -0.2);
  box(alu, 0.34, W, 0.3, -8.35, 0, -0.2);

  // heddle frames: top/bottom bars, side bars, and a row of heddle wires
  const heddle = (x) => {
    const g = new THREE.Group();
    g.position.x = x;
    box(dark, 0.12, W, 0.16, 0, 0, 1.0, g);
    box(dark, 0.12, W, 0.16, 0, 0, -1.0, g);
    [-1, 1].forEach((s) => box(dark, 0.12, 0.16, 2.16, 0, s * (halfY + 0.05), 0, g));
    const n = 44;
    const wires = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 1.9), wire, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i += 1) wires.setMatrixAt(i, m.makeTranslation(0, -halfY + 0.2 + (i / (n - 1)) * (halfY * 2 - 0.4), 0));
    g.add(wires);
    group.add(g);
    return g;
  };
  const frameA = heddle(LOOM.xHeddleA);
  const frameB = heddle(LOOM.xHeddleB);

  // reed: a fine comb between two bars, on a dark sley
  const reed = new THREE.Group();
  box(alu, 0.14, W, 0.18, 0, 0, 0.85, reed);
  box(alu, 0.14, W, 0.18, 0, 0, -0.85, reed);
  box(dark, 0.5, W, 0.3, -0.1, 0, -1.15, reed);
  {
    const n = 120;
    const dents = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.012, 1.55), wire, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i += 1) dents.setMatrixAt(i, m.makeTranslation(0, -halfY + 0.1 + (i / (n - 1)) * (halfY * 2 - 0.2), 0));
    reed.add(dents);
  }
  reed.position.x = xFell;
  group.add(reed);

  // weft insertion: a bright line shot across the open shed at the fell
  const weftGeo = new THREE.BufferGeometry();
  weftGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -halfY, 0, 0, halfY, 0], 3));
  const weftMat = new THREE.LineBasicMaterial({
    color: 0xd8ecff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const weftLine = new THREE.Line(weftGeo, weftMat);
  weftLine.frustumCulled = false;

  const setOpacity = (k) => {
    mats.forEach((mat) => { mat.opacity = k; mat.transparent = k < 1; mat.depthWrite = k > 0.5; });
    group.visible = k > 0.001;
  };
  const setState = (shed, reedX) => {
    frameA.position.z = shed;
    frameB.position.z = -shed;
    reed.position.x = reedX;
  };
  const setWeft = (x, progress, alpha) => {
    const p = weftGeo.attributes.position.array;
    p[0] = x; p[1] = -halfY; p[2] = 0.03;
    p[3] = x; p[4] = -halfY + progress * halfY * 2; p[5] = 0.03;
    weftGeo.attributes.position.needsUpdate = true;
    weftMat.opacity = alpha;
    weftLine.visible = alpha > 0.001;
  };
  setOpacity(0);
  setWeft(xFell, 0, 0);

  const dispose = () => {
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    mats.forEach((m) => m.dispose());
    weftGeo.dispose();
    weftMat.dispose();
  };
  return { group, weftLine, setOpacity, setState, setWeft, dispose };
}

/*
  Minimal loom drawn in fine silver lines (seen from above): side rails, warp beam, two heddle frames
  with their heddle eyes, and the reed with its dents. Lives in the cloth's local space at depth z.
*/
export function buildLoomArt(z, halfY) {
  const pts = [];
  const seg = (x0, y0, x1, y1) => pts.push(x0, y0, z + 0.02, x1, y1, z + 0.02);
  const { xFell } = LOOM;
  const x0 = xFell - 0.16;
  // two thin bars and a dent between every pair of warp threads (pitch 0.1)
  seg(x0, -halfY - 0.12, x0, halfY + 0.12);
  seg(xFell, -halfY - 0.12, xFell, halfY + 0.12);
  for (let y = -halfY; y <= halfY + 1e-6; y += 0.1) seg(x0, y, xFell, y);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xb4a6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  const setOpacity = (k) => { mat.opacity = 0.7 * k; lines.visible = k > 0.001; };
  const dispose = () => { geo.dispose(); mat.dispose(); };
  return { lines, setOpacity, dispose };
}

/*
  Light lines: one line per released bond. A line starts as its bond (first atom -> second atom),
  keeps going in that direction and bends into a wide river of light that flows across the screen,
  flows left -> right and comes down onto the warp beam from behind (flow part, u in [0, UC]);
  then it runs straight through the loom to the fell as warp (loom part, u in [UC, 1]).
  Lines feeding the same warp yarn share their arc, so they move together like an aurora curtain.
*/
const NC = 104; // points on the flow part
const NL = 40; // points on the loom part
const NP = NC + NL;
const UC = (NC - 1) / (NP - 1);

// controlled palette: purple where a line leaves its bond -> cool blue-white in the river
// saturated only (no white): violet at the bond -> deep purple / indigo / blue in the river
// one single colour for every line (no mix)
const PURPLE = [0.5, 0.32, 1.0];
const RIVER = [PURPLE];

/*
  Glowing strands with real width: each line is a camera-facing ribbon (2 vertices per point) expanded
  in screen space. Width follows perspective (near strands wider, far strands thinner) and the ribbon
  has a soft profile (bright core, soft edges) so the bundle reads as volume rather than hairlines.
*/
const strandVert = /* glsl */ `
attribute vec3 aDir;
attribute float aSide;
attribute float aWidth;
attribute vec3 aCol;
uniform vec2 uRes;
uniform float uScale;
varying vec3 vCol;
varying float vSide;
void main() {
  vec4 c0 = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec4 c1 = projectionMatrix * modelViewMatrix * vec4(position + aDir, 1.0);
  vec2 s0 = c0.xy / c0.w * uRes * 0.5;
  vec2 s1 = c1.xy / c1.w * uRes * 0.5;
  vec2 d = s1 - s0;
  float l = length(d);
  vec2 n = l > 1e-5 ? vec2(-d.y, d.x) / l : vec2(0.0, 1.0);
  float w = clamp(aWidth * uScale / max(c0.w, 0.1), 0.7, 14.0);
  c0.xy += n * w * aSide / (uRes * 0.5) * c0.w;
  // thin strands get dimmer rather than thinner than a pixel
  vCol = aCol * clamp(aWidth * uScale / max(c0.w, 0.1) / 0.7, 0.25, 1.0);
  vSide = aSide;
  gl_Position = c0;
}
`;
const strandFrag = /* glsl */ `
varying vec3 vCol;
varying float vSide;
void main() {
  float a = exp(-vSide * vSide * 2.6);
  gl_FragColor = vec4(vCol * a * 0.75, 1.0);
}
`;

/*
  specs: [{ row, p, r, release }] in the cloth's local space; p -> r is the bond (left atom -> right atom),
  release in seconds after the stream starts. rowY(j): across-position of warp yarn j.
*/
export function buildStreams(specs, rows, rowY) {
  const n = specs.length;
  const V = n * NP * 2;
  const pos = new Float32Array(V * 3);
  const dirA = new Float32Array(V * 3);
  const colA = new Float32Array(V * 3);
  const widA = new Float32Array(V);
  const sideA = new Float32Array(V);
  for (let v = 0; v < V; v += 1) sideA[v] = v % 2 ? 1 : -1;
  const idx = new Uint32Array(n * (NP - 1) * 6);
  let ii = 0;
  for (let s = 0; s < n; s += 1) {
    for (let i = 0; i < NP - 1; i += 1) {
      const a = (s * NP + i) * 2;
      idx[ii++] = a; idx[ii++] = a + 1; idx[ii++] = a + 2;
      idx[ii++] = a + 1; idx[ii++] = a + 3; idx[ii++] = a + 2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dirA, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(colA, 3));
  geo.setAttribute('aWidth', new THREE.BufferAttribute(widA, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(sideA, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: strandVert,
    fragmentShader: strandFrag,
    uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uScale: { value: 22 } },
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new THREE.Mesh(geo, mat);
  lines.frustumCulled = false;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const { xBack } = LOOM;
  const groups = Array.from({ length: rows }, (_, j) => ({
    y: rowY(j),
    lift: 1.4 + (j / rows) * 0.9 + rnd(-0.15, 0.15),
    colour: RIVER[j % RIVER.length],
    phase: j * 0.37, // rows move together as one combed sheet; streaks run in a steady diagonal rhythm
    delay: (j / rows) * 0.35,
  }));
  const tmp = new THREE.Vector3();
  const F = new THREE.Vector3(1, 0, 0.22).normalize();
  const data = specs.map((sp) => {
    const g = groups[sp.row];
    const spread = rnd(-0.2, 0.2); // across its warp tow
    let lead;
    if (sp.lead) lead = sp.lead.map((v) => v.clone());
    else {
      // always leave the bond heading right (no loop back across the screen)
      const [p0, r0] = sp.r.x >= sp.p.x ? [sp.p, sp.r] : [sp.r, sp.p];
      const d = tmp.subVectors(r0, p0).normalize().clone();
      lead = [p0.clone(), r0.clone(), r0.clone().addScaledVector(d, 0.3 * Math.max(0, d.dot(F))).addScaledVector(F, 0.9)];
    }
    const last = lead[lead.length - 1];
    const a2 = last.clone().addScaledVector(F, 2.8);
    a2.y += (g.y - a2.y) * 0.3;
    const river = new THREE.Vector3(Math.max(a2.x + 2.5, xBack - 6.5), g.y * 0.95 + rnd(-0.12, 0.12), g.lift);
    const pts = [
      ...lead,
      a2,
      river,
      new THREE.Vector3(xBack - 2.6, g.y + spread, 1.0),
      new THREE.Vector3(xBack - 0.9, g.y + spread, 0.45),
      new THREE.Vector3(xBack - 0.02, g.y + spread, -0.01),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const base = curve.getSpacedPoints(NC - 1);
    let leadLen = 0;
    for (let i = 1; i < lead.length; i += 1) leadLen += lead[i].distanceTo(lead[i - 1]);
    const calm = sp.lead ? Math.min(0.8, leadLen / curve.getLength()) : 0;
    return {
      row: sp.row, release: sp.release, base, spread, calm, bright: rnd(0.65, 1), j0: 0.6 / curve.getLength(), j1: 2.6 / curve.getLength(),
      // scatter: a loose, curling wander of its own on the left of the screen
      sy: rnd(1.0, 2.8) * (Math.random() < 0.5 ? -1 : 1), sz: rnd(1.0, 2.6) * (Math.random() < 0.5 ? -1 : 1),
      fy: rnd(1.6, 5.5), fz: rnd(1.6, 5.5), qy: rnd(0, Math.PI * 2), qz: rnd(0, Math.PI * 2),
      // volume: place inside the ribbon's bundle (across and in depth)
      // grouped: each row is a tight bundle of parallel lines
      oy: (rnd(-1, 1) + rnd(-1, 1)) * 0.09, oz: (rnd(-1, 1) + rnd(-1, 1)) * 0.3,
      // a small per-strand offset so streaks in a row are close but not identical
      sp: rnd(-0.05, 0.05),
    };
  });

  // the shared depth plane of the grouped flow: where the lines leave the lattice
  const zFlow = specs.length ? specs.reduce((a, sp) => a + (sp.r ? sp.r.z : 0), 0) / specs.length : 0;
  // where the grouped flow converges and hands back (by position, so every line in a band bends together)
  const xLead = specs.reduce((a, sp) => Math.max(a, sp.r ? sp.r.x : -1e9), -1e9);
  const xConv0 = xLead + 3;
  const xConv1 = xBack - 5;
  // each band starts at the mean height of its own bonds (so lines run straight out of the lattice)
  const bandY = groups.map((g, j) => {
    const own = specs.filter((sp) => sp.row === j && sp.r);
    return own.length ? own.reduce((a, sp) => a + sp.r.y, 0) / own.length : g.y * 0.95;
  });
  // spread the bands evenly over the whole height (keeping their order), lines evenly inside each band
  {
    const order = bandY.map((y, j) => j).sort((a, b) => bandY[a] - bandY[b]);
    const lo = Math.min(...bandY);
    const hi = Math.max(...bandY);
    const pad = (hi - lo) * 0.12;
    const step = (hi - lo + 2 * pad) / rows;
    order.forEach((j, k) => { bandY[j] = lo - pad + (k + 0.5) * step; });
    data.forEach((d) => { d.oy = (Math.random() * 2 - 1) * step * 0.5; d.oz = (Math.random() * 2 - 1) * 0.25; });
  }
  // each line starts exactly at its bond and eases into its band
  data.forEach((d) => { d.p0 = d.base[0].clone(); });
  // inside the loom each row is a fine, evenly spaced sheet of warp threads
  groups.forEach((g, j) => {
    const own = data.filter((d) => d.row === j);
    const TH = 5; // threads per row: the lines of a row gather into a few crisp warp threads
    own.forEach((d, k) => { d.spread = ((Math.floor((k / own.length) * TH) + 0.5) / TH - 0.5) * 0.5; d.share = TH / Math.max(1, own.length); });
  });
  // the flow converges smoothly onto the warp rows, in its own depth plane (no climb onto the beam)
  const xConvA = xConv0 - 4;
  const xConvB = xBack - 0.3;

  const P = new Float32Array(NP * 3); // one strand's points (to build tangents)
  const C = new Float32Array(NP * 3);
  const Wd = new Float32Array(NP);
  /*
    state(line) -> { head, tail }: in u (0..1); the line is drawn for tail <= u <= head.
    shed: heddle offset; loomAlpha: fade of the loom part.
    opts.sx0/sx1: x range (cloth-local) over which lines go from scattered to coordinated
    opts.tighten: 0..1 the coordinated river draws together and brightens
  */
  const update = (time, state, shed, loomAlpha) => {
    const { xHeddleA, xHeddleB, xFell } = LOOM;
    const tight = opts.tighten;
    let o = 0;
    data.forEach((s) => {
      const g = groups[s.row];
      const st = state(s, g.delay);
      const xh = s.row % 2 ? xHeddleB : xHeddleA;
      const zrow = (s.row % 2 ? -1 : 1) * shed;
      const [cr, cg, cb] = g.colour;
      for (let i = 0; i < NP; i += 1) {
        const u = i / (NP - 1);
        let x;
        let y;
        let z;
        let b;
        let r0;
        let g0;
        let b0;
        let wd = 1;
        if (i < NC) {
          const v = i / (NC - 1);
          const q = s.base[i];
          x = q.x;
          // grouped flow: soon after leaving its bond, each line joins its row's band. All bands lie in one
          // depth plane and share one wave along x, so the lines run parallel in groups and never cross.
          // Near the loom they hand back to their base path.
          const join = 1;
          const fan = smooth(s.p0.x, s.p0.x + 5, q.x); // 0 at the bond -> 1 inside the band
          const wave = Math.sin(q.x * 0.11 - time * 0.45) * 0.5 + Math.sin(q.x * 0.05 - time * 0.25 + 1.3) * 0.3; // slow, smooth swell
          // further right the bands converge smoothly onto the warp rows: straight, evenly spaced threads at the beam
          const conv = smooth(xConvA, xConvB, q.x);
          const free = 1 - conv;
          const fy = (bandY[s.row] + s.oy + wave * (0.85 + 0.15 * Math.sin(g.phase))) * free + (g.y + s.spread) * conv;
          const fz = zFlow + (s.oz + Math.sin(q.x * 0.12 - time * 0.7) * 0.25) * free;
          const by = s.p0.y + (fy - s.p0.y) * fan;
          const bz = s.p0.z + (fz - s.p0.z) * smooth(s.p0.x, s.p0.x + 3, q.x);
          y = q.y + (by - q.y) * join;
          z = q.z + (bz - q.z) * join;
          const tube = join;
          // no scatter: the lines flow as grouped, combed bundles across the whole screen
          const ord = smooth(opts.sx0, opts.sx1, q.x);
          // the coordinated river draws together over time (denser, brighter)
          const tk = tight * ord * tube;
          y *= 1 - 0.1 * tk * free;
          // precise streaks: thin, sharp, evenly paced, moving in rhythm along each row
          // soft, long shimmer (no bright blobs travelling along the line)
          const pulse = Math.pow(0.5 + 0.5 * Math.sin((u * 1.5 - time * 0.2) * Math.PI * 2 + g.phase + s.sp), 3);
          b = (0.5 + 0.6 * pulse) * s.bright * (1 + 0.3 * tk);
          b *= 0.55 + 0.45 * clamp01(0.5 + (tube * s.oz) / 1.6); // depth: front strands brighter
          wd = 0.32; // thin, like the yarns in the loom
          // purple where it leaves the bond -> blue-white river
          const m0 = 1 - smooth(s.calm, s.calm + 0.16, v);
          r0 = cr + (PURPLE[0] - cr) * m0;
          g0 = cg + (PURPLE[1] - cg) * m0;
          b0 = cb + (PURPLE[2] - cb) * m0;
          b *= 1 + 0.4 * m0;
        } else {
          const v = (i - NC + 1) / NL;
          x = xBack + (xFell - xBack) * v;
          y = g.y + s.spread + 0.03 * Math.sin(x * 2.6 - time * 2.0 + s.sp * 60) * (1 - smooth(xFell - 2.2, xFell - 0.15, x));
          z = zFlow + (x < xh ? zrow * ((x - xBack) / (xh - xBack)) : zrow * (1 - (x - xh) / (xFell - xh)));
          const pulse = Math.pow(0.5 + 0.5 * Math.sin((x * 0.9 - time * 1.1) * Math.PI * 2 * 0.25 + s.spread * 9), 4);
          b = (0.45 + 0.55 * pulse) * (1 + 0.8 * smooth(0.75, 1.0, v)) * s.bright * loomAlpha * Math.min(1.4, s.share * 4.5);
          // the light hands over to the real yarn
          b *= 1 - opts.yarn * smooth(opts.xYarn + 0.2, opts.xYarn + 1.4, x);
          [r0, g0, b0] = PURPLE;
          wd = 0.32;
        }
        // drawn between tail and head; the leading end fades in softly (no bright head)
        const vis = smooth(st.head + 0.001, st.head - 0.12, u) * smooth(st.tail - 0.001, st.tail + 0.03, u);
        const k = (i < NC ? 0.7 : 0.4) * b * vis;
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
        C[i * 3] = k * r0; C[i * 3 + 1] = k * g0; C[i * 3 + 2] = k * b0;
        Wd[i] = vis > 0.001 ? wd : 0;
      }
      for (let i = 0; i < NP; i += 1) {
        const i0 = Math.max(0, i - 1) * 3;
        const i1 = Math.min(NP - 1, i + 1) * 3;
        const dx = P[i1] - P[i0];
        const dy = P[i1 + 1] - P[i0 + 1];
        const dz = P[i1 + 2] - P[i0 + 2];
        for (let side = 0; side < 2; side += 1) {
          const v3 = o * 3;
          pos[v3] = P[i * 3]; pos[v3 + 1] = P[i * 3 + 1]; pos[v3 + 2] = P[i * 3 + 2];
          dirA[v3] = dx; dirA[v3 + 1] = dy; dirA[v3 + 2] = dz;
          colA[v3] = C[i * 3]; colA[v3 + 1] = C[i * 3 + 1]; colA[v3 + 2] = C[i * 3 + 2];
          widA[o] = Wd[i];
          o += 1;
        }
      }
    });
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aDir.needsUpdate = true;
    geo.attributes.aCol.needsUpdate = true;
    geo.attributes.aWidth.needsUpdate = true;
  };

  const opts = { sx0: -1e9, sx1: -1e9 + 1, tighten: 0, hand: 1, yarn: 0, xYarn: 1e9 };
  const setResolution = (w, h, pr) => {
    mat.uniforms.uRes.value.set(w, h);
    mat.uniforms.uScale.value = 15 * pr;
  };
  const dispose = () => { geo.dispose(); mat.dispose(); };
  return { lines, update, UC, opts, setResolution, dispose, zFlow };
}
