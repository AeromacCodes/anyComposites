import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildUavSolid, buildUavWire, buildLab, buildCloth, footprintMask, topAt, fusHalfWidth, CLOTH_Y, CLOTH_W, CLOTH_L, PLAT_Y } from './heroForgeUav';
import { buildLoom, buildLoomArt, buildStreams, LOOM } from './heroForgeLoom';
import './HeroForge.css';

/*
  Loading cinematic: carbon bond -> carbon fibre UAV, one continuous timeline (~12 s).
    1 bond      a single carbon bond multiplies into a 3D graphite lattice (stacked layers)
    2 light     the bonds release as ribbons of light (aurora curtains) that arc into a loom
    3 weave     the light runs as warp through the heddles and reed; weft shoots across, carbon twill comes out
    4 skeleton  the cloth lifts into a dark lab while a wireframe UAV draws itself on the platform
    5 layup     the cloth drops over the airframe and hangs loose
    6 vacuum    a clear membrane covers it; air is drawn out from one corner, folds pull tight, the laminate cures
    7 reveal    membrane and skeleton go, the finished carbon UAV remains; the camera pulls back
    8 hero      a short hold, then the hero headline (handled by the page via onFinish)
*/

// timeline (seconds)
const T = {
  grow: [0, 2.4], //       1  bonds form and multiply outward; the lattice fills the screen
  glow: [2.8, 3.4], //     1  bloom comes up with the purple wave
  stream: [3.0, 9.9], //   1  a wave from the left: hexagons light up purple, then mid-wave turn into fibre lines ...
  release: 2.2,
  track: [7.0, 8.4], //    ... the lines flow on the same screen until here
  top: [7.0, 9.6], //      2  the camera rises off the lattice and settles straight above the lines (top view)
  loomIn: [8.3, 9.9], //   2  a static loom appears around the lines (top view)
  weave: [9.9, 13.3], //      (the lines reach the reed at weave[0] - 0.2)
  cloth: [9.7, 13.8], //   2  past the reed the lines come out as finished carbon-fibre cloth, flowing to fill the screen
  lift: [13.9, 15.6], //   3  the same cloth, now resting over the UAV frame: the camera rises off it (no cut)
  cut: [15.1, 16.0], //    3  a laser cuts the aircraft's exact outline out of the cloth; the excess falls away
  drape: [15.9, 16.9], //  3  the frame has filled in as a mould; the ply drops onto it and forms over it, top first
  bag: [16.9, 17.6], //    3  a vacuum bag (clear film) comes down over the part, loose and wrinkled; the hose runs in
  vacuum: [17.6, 18.8], // 3  the pump pulls it tight in a wave from the port outwards; the weave presses through
  cure: [18.9, 19.8], //   3  a cure line sweeps nose -> tail: dry fabric turns to hard, glossy laminate
  debag: [19.8, 20.3], //  3  the bag is peeled off
  finish: [20.2, 21.2], // 3  clear coat + livery sweep: canopy, gear, propeller fitted
  reveal: [20.8, 22.6], // 3  hero: camera glides low (three-quarter front), propeller spins up to a blur
};
const END = 23.6;
// scene preview: ?scene=N loops one scene (for judging each scene on a real screen)
const SCENES = {
  1: [0, 7.0], // bond: lattice forms, glows purple, its bonds unzip into lines that flow (one shot)
  2: [7.0, 13.8], // loom: lines run to the end, top view, static loom, carbon cloth flows out and fills the screen
  3: [13.8, END], // studio: cloth wraps the UAV frame -> cured, glossy finished aircraft (hero shot)
};
// scene 2 engineering callouts: [title, detail, window (s)]
const CALLOUTS = [
  ['12K CARBON TOW', '12,000 filaments · 7 µm each', [9.3, 10.35]],
  ['TENSION ROLLERS', 'tows held flat and taut', [11.95, 12.9]],
  ['HEDDLES', 'lift the 0° warp: 2 up, 2 down', [10.25, 11.2]],
  ['90° WEFT', 'inserted across, beaten in by the reed', [11.1, 12.05]],
  ['2×2 TWILL', 'woven carbon fabric · 200 g/m²', [12.8, 13.8]],
  // scene 3 (anchored in the studio, not on the cloth)
  ['PLY CUT', 'CNC-nested to the airframe outline', [15.25, 16.25], 'cut'],
  ['VACUUM BAG', 'peel ply · breather · nylon film', [17.0, 17.75], 'bag'],
  ['VACUUM', '0.00 bar', [17.7, 18.85], 'vac'],
  ['CURE', '120 °C · 6 bar · resin to hard laminate', [18.95, 19.85], 'cure'],
  ['FINISH', 'de-bagged, clear coat, fitted out', [20.25, 21.15], 'finish'],
];
// weaving rhythm: picks per second (slow enough to read the weave, then production speed)
const PICK_SLOW = 1.7;
const PICK_FAST = 46;
const WEAVE_GO = 9.95; // first pick
const WEAVE_RAMP = [11.3, 12.1];
// scene 2 -> 3 handover: the loom slows to rest while the camera settles on the middle of the woven cloth
const HAND = [12.9, 13.8];
const DISSOLVE = [13.8, 14.35];
// screen direction: material always travels left -> right. The lattice sits far left of the loom.
const LAT_X = -34;
const BG = 0x050607;

const CELL = 0.5;
const COLS = 34;
const ROWS = 14;
const SHEET_W = COLS * CELL;
const SHEET_H = ROWS * CELL;
const SHEET_ROT = new THREE.Euler(-0.6, 0.22, 0.04);

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const span = (t, [a, b]) => clamp01((t - a) / (b - a));
const win = (p, a, b) => clamp01((p - a) / (b - a));

function twillTexture() {
  const cells = 8;
  const px = 64;
  const c = document.createElement('canvas');
  c.width = cells * px;
  c.height = cells * px;
  const g = c.getContext('2d');
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < cells; j += 1) {
      const horizontal = (i + j) % 4 < 2;
      const x = i * px;
      const y = j * px;
      const grad = horizontal ? g.createLinearGradient(0, y, 0, y + px) : g.createLinearGradient(x, 0, x + px, 0);
      grad.addColorStop(0, '#0b0c0e');
      grad.addColorStop(0.5, horizontal ? '#4a4e56' : '#24272c');
      grad.addColorStop(1, '#0b0c0e');
      g.fillStyle = grad;
      g.fillRect(x, y, px, px);
      g.globalAlpha = 0.08;
      g.fillStyle = '#ffffff';
      for (let k = 6; k < px; k += 7) {
        if (horizontal) g.fillRect(x, y + k, px, 1);
        else g.fillRect(x + k, y, 1, px);
      }
      g.globalAlpha = 1;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/* ---------------- scene 2: carbon-fibre cloth woven from the threads ----------------
  Fine 2x2 twill whose tow width equals the warp-thread pitch, so every purple thread becomes one tow.
  Anisotropic finish: warp and weft floats catch the light differently (the real carbon "flip").
  A gentle drape travels with the cloth; it glows purple where it forms at the reed, then turns carbon. */
const TOW = 0.1; // = warp-thread pitch: every yarn is one tow of the cloth
const CARBON_TILE = 20 * TOW; // the scanned carbon twill tile holds 20 tows
// scanned carbon-fibre twill (ambientCG Fabric004, CC0): colour, normal, roughness
function carbonPhotoMaps() {
  const loader = new THREE.TextureLoader();
  const url = (n) => `${import.meta.env.BASE_URL}textures/carbon/${n}.jpg`;
  const ld = (n, srgb) => {
    const t = loader.load(url(n));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  return { map: ld('color', true), normalMap: ld('normal', false), roughnessMap: ld('roughness', false), tile: CARBON_TILE };
}

/* ---------------- scene 2: the warp yarns: real flattened carbon tows made of fine filaments ----------------
  Each yarn sits exactly on one warp thread (pitch TOW). The light hands over to the yarn at xStart;
  the yarn feeds forward into the reed at the same speed as the cloth. */
function yarnFibreMaps() {
  const W = 256; // along the yarn
  const H = 128; // around the yarn
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cc = mk();
  const nc = mk();
  const ci = cc.getContext('2d').createImageData(W, H);
  const ni = nc.getContext('2d').createImageData(W, H);
  // every filament is a row: its own brightness and a slight sideways tilt (normal across the yarn)
  const fb = Float32Array.from({ length: H }, () => 0.55 + 0.45 * Math.random());
  const ft = Float32Array.from({ length: H }, () => (Math.random() - 0.5) * 0.9);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const o = (y * W + x) * 4;
      // filaments are long, with the odd break in brightness along their length
      const along = 0.9 + 0.1 * Math.sin(x * 0.07 + y * 1.7) * Math.sin(x * 0.013 + y);
      const v = fb[y] * along;
      ci.data[o] = v * 255;
      ci.data[o + 1] = v * 255;
      ci.data[o + 2] = v * 255;
      ci.data[o + 3] = 255;
      const ny = ft[y];
      const nz = Math.sqrt(1 - ny * ny);
      ni.data[o] = 128;
      ni.data[o + 1] = (ny * 0.5 + 0.5) * 255;
      ni.data[o + 2] = (nz * 0.5 + 0.5) * 255;
      ni.data[o + 3] = 255;
    }
  }
  cc.getContext('2d').putImageData(ci, 0, 0);
  nc.getContext('2d').putImageData(ni, 0, 0);
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(cc, true), normalMap: tex(nc, false) };
}

// polished steel guide rollers lying on the tow sheet (axis across the cloth), with end bearings
function buildRollers(xs, half, z, xHeddle) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 8;
  const g = c.getContext('2d');
  for (let x = 0; x < 512; x += 1) {
    const v = 150 + 40 * Math.sin(x * 0.05) + 30 * Math.random();
    g.fillStyle = `rgb(${v},${v},${v + 6})`;
    g.fillRect(x, 0, 1, 8);
  }
  g.fillStyle = 'rgb(40,42,46)';
  for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 3, 8); // fine seams: the spin is visible
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const steel = new THREE.MeshStandardMaterial({
    color: 0x5c6169, map: tex, metalness: 1, roughness: 0.45, envMapIntensity: 0.3, transparent: true, opacity: 0,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x202328, metalness: 0.7, roughness: 0.4, transparent: true, opacity: 0 });
  const R = 0.13;
  const group = new THREE.Group();
  const spinners = [];
  xs.forEach((x) => {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(R, R, half * 2 + 0.3, 48, 1), steel);
    roll.position.set(x, 0, z + R + 0.01);
    group.add(roll);
    spinners.push(roll);
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.35, R * 1.35, 0.16, 32), dark);
      b.position.set(x, s * (half + 0.26), z + R + 0.01);
      group.add(b);
    });
  });
  // heddles: two thin steel shafts across the warp (one per shed group), and a fine eye on every yarn
  const heddles = [];
  [-0.07, 0.07].forEach((dx, i) => {
    const h = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, half * 2 + 0.5, 0.05), dark);
    h.add(bar);
    const n = Math.round((half * 2) / TOW / 2);
    const eyes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 0.36), steel, n);
    const m = new THREE.Matrix4();
    for (let j = 0; j < n; j += 1) eyes.setMatrixAt(j, m.makeTranslation(0, -half + (j * 2 + i + 0.5) * TOW, -0.16));
    h.add(eyes);
    h.position.set(xHeddle + dx, 0, z + 0.2);
    group.add(h);
    heddles.push(h);
  });
  group.visible = false;
  const set = (k, feed, lift = [0, 0]) => {
    heddles[0].position.z = z + 0.2 + lift[0];
    heddles[1].position.z = z + 0.2 + lift[1];
    steel.opacity = k;
    dark.opacity = k;
    steel.transparent = k < 1;
    dark.transparent = k < 1;
    group.visible = k > 0.001;
    spinners.forEach((m) => { m.rotation.y = -feed / R; });
  };
  const dispose = () => { tex.dispose(); steel.dispose(); dark.dispose(); group.traverse((o) => o.geometry && o.geometry.dispose()); };
  return { group, set, dispose, R };
}

function buildYarns(xStart, xEnd, half, z) {
  const n = Math.round((half * 2) / TOW);
  const SEG = 60; // along
  const RAD = 10; // around
  const hw = TOW * 0.44; // half-width across: a hairline gap between tows keeps the shed crisp
  const ht = TOW * 0.07; // half-thickness: a flat tow, not a round rod
  const len = xEnd - xStart;
  const pos = [];
  const nor = [];
  const uv = [];
  const ks = [];
  const idx = [];
  for (let k = 0; k < n; k += 1) {
    const yc = -half + (k + 0.5) * TOW;
    const b0 = pos.length / 3;
    for (let i = 0; i <= SEG; i += 1) {
      const x = xStart + (i / SEG) * len;
      for (let a = 0; a <= RAD; a += 1) {
        const th = (a / RAD) * Math.PI * 2;
        const cy = Math.cos(th);
        const sz = Math.sin(th);
        pos.push(x, yc + cy * hw, z + sz * ht);
        const nl = Math.hypot(cy / hw, sz / ht);
        nor.push(0, cy / hw / nl, sz / ht / nl);
        uv.push(((x - xStart) / 0.6) + k * 0.37, a / RAD);
        ks.push(k);
      }
    }
    for (let i = 0; i < SEG; i += 1) {
      for (let a = 0; a < RAD; a += 1) {
        const p = b0 + i * (RAD + 1) + a;
        const q = p + RAD + 1;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aK', new THREE.Float32BufferAttribute(ks, 1));
  geo.setIndex(idx);
  const { map, normalMap } = yarnFibreMaps();
  // shed: uShed 0..1 opening, uPick = pick number (sets which yarns go up), uXH heddle x, uXF fell x
  const uni = {
    uX0: { value: xStart }, uOp: { value: 0 }, uWipe: { value: -1e3 }, uShed: { value: 0 }, uPick: { value: 0 }, uXH: { value: xEnd - 0.85 }, uXF: { value: xEnd },
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x101116, map, normalMap, normalScale: new THREE.Vector2(1.0, 1.0),
    metalness: 0, roughness: 0.34, specularIntensity: 0.3, envMapIntensity: 0.08,
    transparent: true, depthWrite: true,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aK;
        uniform float uShed;
        uniform float uPick;
        uniform float uXH;
        uniform float uXF;
        varying float vYX;
        varying float vLift;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vYX = position.x;
        {
          // 2x2 twill: two warp yarns up, two down; the pattern steps one yarn every pick
          float up = mod(aK + uPick, 4.0) < 2.0 ? 1.0 : -1.0;
          float x = position.x;
          float env = x < uXH ? smoothstep(uXH - 0.55, uXH, x) : clamp((uXF - x) / (uXF - uXH), 0.0, 1.0);
          transformed.z += up * uShed * 0.17 * env;
          vLift = up * uShed * env;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vYX;\nvarying float vLift;\nuniform float uX0;\nuniform float uOp;\nuniform float uWipe;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // the light is still in the yarn where it materialises, then it is plain carbon
          float g = 1.0 - smoothstep(uX0 + 0.2, uX0 + 1.6, vYX);
          totalEmissiveRadiance += vec3(0.5, 0.32, 1.0) * g * (0.07 + 0.45 * diffuseColor.r);
          // the shed: lifted warp catches the light, the lowered warp drops into shadow
          totalEmissiveRadiance += vec3(0.42, 0.4, 0.55) * max(vLift, 0.0) * (0.08 + 0.9 * diffuseColor.r);
        }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb *= 1.0 - 0.75 * max(-vLift, 0.0);
        // the yarn materialises left -> right behind a soft front
        gl_FragColor.a *= uOp * smoothstep(uWipe, uWipe - 0.35, vYX) * smoothstep(uX0, uX0 + 1.0, vYX);`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  // feed: the filaments travel forward with the cloth
  const set = (opacity, feed, shed = 0, pick = 0, wipe = 1e3) => {
    uni.uWipe.value = wipe;
    uni.uShed.value = shed;
    uni.uPick.value = pick;
    uni.uOp.value = opacity;
    mesh.visible = opacity > 0.001;
    const off = -(feed / 0.6) % 1;
    map.offset.x = off;
    normalMap.offset.x = off;
  };
  const dispose = () => { geo.dispose(); mat.dispose(); map.dispose(); normalMap.dispose(); };
  return { mesh, set, dispose };
}

function buildCarbonCloth(xStart, half) {
  const LEN = 30;
  const width = half * 2;
  const { map, normalMap, roughnessMap, tile } = carbonPhotoMaps();
  const maps = [map, normalMap, roughnessMap];
  maps.forEach((m) => m.repeat.set(LEN / tile, width / tile));
  const uni = { uFront: { value: -LEN / 2 }, uSoft: { value: 0.5 }, uD: { value: 0 }, uTime: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x8c8c94, map, normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap,
    metalness: 0.1, roughness: 1.0, specularIntensity: 0.18, envMapIntensity: 0.42,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  });
  const L2 = (LEN / 2).toFixed(2);
  const H2 = (half * half).toFixed(3);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uD;
        uniform float uTime;
        varying vec2 vCl;
        // gentle drape that travels with the cloth (zero at the reed)
        float clothZ(vec2 p) {
          float c = p.x + ${L2};
          float m = c - uD;
          float k = smoothstep(0.4, 3.0, c);
          return k * (0.16 * sin(m * 0.55 + uTime * 0.5) + 0.06 * sin(m * 1.3 - uTime * 0.4 + p.y * 0.6) + 0.06 * p.y * p.y / ${H2});
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        {
          float h0 = clothZ(position.xy);
          float hx = clothZ(position.xy + vec2(0.02, 0.0));
          float hy = clothZ(position.xy + vec2(0.0, 0.02));
          objectNormal = normalize(vec3(-(hx - h0) / 0.02, -(hy - h0) / 0.02, 1.0));
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += clothZ(position.xy);
        vCl = position.xy;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vCl;
        uniform float uFront;
        uniform float uSoft;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // where it forms at the reed the cloth still glows purple (strongest on the floats), then turns carbon
          float c = vCl.x + ${L2};
          float fe = 1.0 - smoothstep(0.0, 1.9, c);
          totalEmissiveRadiance += vec3(0.5, 0.32, 1.0) * fe * (0.03 + 2.5 * dot(diffuseColor.rgb, vec3(0.333)));
        }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.a *= smoothstep(uFront, uFront - uSoft, vCl.x);`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(LEN, width, 220, 36), mat);
  mesh.position.set(xStart + LEN / 2, 0, 0);
  mesh.visible = false;
  mesh.frustumCulled = false;
  // d: how far the cloth has come out past the reed (the weave travels with it)
  const set = (d, time) => {
    uni.uFront.value = d - LEN / 2;
    uni.uSoft.value = Math.min(0.5, Math.max(0.02, d * 0.25));
    uni.uD.value = d;
    uni.uTime.value = time;
    const off = -((d / tile) % 1);
    maps.forEach((m) => { m.offset.x = off; });
  };
  const dispose = () => { maps.forEach((m) => m.dispose()); mat.dispose(); mesh.geometry.dispose(); };
  return { mesh, set, dispose };
}

/* ---------------- 1 -> 2: full-screen lattice that rolls into a tube and thins into a filament ---------------- */
function buildLattice({ core, bond, cloud }) {
  const b = 0.8;
  const halfW = 10;
  const H = 9.2; // sheet height = tube circumference
  const atoms = [];
  const map = new Map();
  const add = (x, y) => {
    const k = `${x.toFixed(2)},${y.toFixed(2)}`;
    if (map.has(k)) return map.get(k);
    if (Math.abs(x) > halfW || Math.abs(y) > H / 2) return -1;
    map.set(k, atoms.length);
    atoms.push(new THREE.Vector3(x, y, 0));
    return atoms.length - 1;
  };
  const bonds = new Set();
  for (let i = -9; i <= 9; i += 1) {
    for (let j = -5; j <= 5; j += 1) {
      const cx = i * Math.sqrt(3) * b + (Math.abs(j) % 2) * (Math.sqrt(3) / 2) * b;
      const cy = j * 1.5 * b;
      const ring = [];
      for (let k = 0; k < 6; k += 1) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        ring.push(add(cx + b * Math.cos(a), cy + b * Math.sin(a)));
      }
      for (let k = 0; k < 6; k += 1) {
        const p = ring[k];
        const q = ring[(k + 1) % 6];
        if (p >= 0 && q >= 0) bonds.add(p < q ? `${p}-${q}` : `${q}-${p}`);
      }
    }
  }
  const list = [...bonds].map((s) => s.split('-').map(Number));
  // graphite: LAYERS stacked sheets (AB stacking), each a little behind and offset from the one in front
  const LAYERS = 3;
  const GAP = 1.9; // interlayer spacing (scaled up from 3.35 A so the depth reads)
  const LAG = 0.9; // each deeper layer starts growing this many bond-hops later
  const layerOff = (l) => new THREE.Vector3(0, (l % 2) * b, -l * GAP);
  const offs = Array.from({ length: LAYERS }, (_, l) => layerOff(l));
  const dim = (l) => Math.pow(0.42, l);
  const nA = atoms.length;
  const nB = list.length;
  const atomMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 28, 18), core, nA * LAYERS);
  const bondMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 16), bond, nB * LAYERS);

  const Rf = H / (2 * Math.PI);
  const pts = atoms.map(() => new THREE.Vector3());
  // growth: start from the atom nearest the centre; bonds draw outward one hop at a time
  // (breadth-first over the bond graph). Atoms with no bonds are never shown.
  const nbr = atoms.map(() => []);
  list.forEach(([p0, r0]) => { nbr[p0].push(r0); nbr[r0].push(p0); });
  let root = 0;
  atoms.forEach((a, i) => { if (a.lengthSq() < atoms[root].lengthSq() && nbr[i].length) root = i; });
  const depth = atoms.map(() => -1);
  depth[root] = 0;
  const queue = [root];
  for (let h = 0; h < queue.length; h += 1) {
    const i = queue[h];
    nbr[i].forEach((j) => { if (depth[j] < 0) { depth[j] = depth[i] + 1; queue.push(j); } });
  }
  const maxDepth = Math.max(...depth);
  const steps = maxDepth + 1;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const ea = new THREE.Vector3();
  const eb = new THREE.Vector3();
  // colours: settled core / bond, and the brighter "just formed" flash
  const coreC = new THREE.Color(0x9aa1ab);
  const bondC = new THREE.Color(0xc8cdd4);
  const flashC = new THREE.Color(0xffffff);
  const glowC = new THREE.Color(0xa58bff); // purple
  const glowHot = glowC.clone().multiplyScalar(2.2); // glowing purple (catches the bloom)
  const col = new THREE.Color();
  const fresh = (age) => (age < 0 ? 0 : Math.pow(1 - clamp01(age / 1.2), 2));
  const tintCore = (age) => col.copy(coreC).lerp(flashC, fresh(age));
  const tint = (age) => col.copy(bondC).lerp(flashC, fresh(age));
  const lc = new THREE.Color();
  const setSettled = () => {
    for (let l = 0; l < LAYERS; l += 1) {
      atoms.forEach((_, i) => atomMesh.setColorAt(l * nA + i, lc.copy(coreC).multiplyScalar(dim(l))));
      list.forEach((_, i) => bondMesh.setColorAt(l * nB + i, lc.copy(bondC).multiplyScalar(dim(l))));
    }
  };
  setSettled();

  // electron clouds: a faint frosted shell around each atom (lit, no glow)
  const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 32, 20), cloud, atoms.length);
  clouds.renderOrder = 2;
  let settled = false;

  // roll: 0 flat sheet -> 1 closed tube along x;  thin: radial scale 1 -> ~0
  // rel: release clock in bond-hops (bonds unzip into light in the order they grew); < 0 = not releasing
  // fx (scene 1): { m: per-atom 0..1 hexagons -> threads, flow: 0..1, time }. Each zigzag chain of atoms pulls
  // straight into a line, the short links between chains fade, the atoms shrink into it: hexagons become threads.
  const chainOf = (y) => Math.floor((y - 0.25 * b) / (1.5 * b));
  const threadPt = (i, fx, out) => {
    out.copy(pts[i]);
    if (!fx) return out;
    const mm = fx.m[i];
    const c = chainOf(out.y);
    out.y += (c * 1.5 * b + 0.75 * b - out.y) * mm;
    // once a thread, a slow wave travels along it to the right
    out.z += 0.22 * fx.flow * mm * Math.sin(out.x * 0.75 - fx.time * 2.0 + c * 1.3);
    return out;
  };
  // release order: left -> right across the screen (in bond-hops, same units as the growth clock)
  const xMinA = Math.min(...atoms.map((a) => a.x));
  const xSpanA = Math.max(...atoms.map((a) => a.x)) - xMinA || 1;
  const relKey = atoms.map((a) => ((a.x - xMinA) / xSpanA) * steps);
  // rel: release clock in bond-hops (null = not releasing); glowAll: purple glow over the whole lattice
  const pose = (roll, thin, grow = 1, thick = 1, back = 1, rel = null, fx = null, glowAll = 0) => {
    const R = Rf / Math.max(roll, 0.0001);
    atoms.forEach((a, i) => {
      const th = a.y / R;
      const y = R * Math.sin(th);
      const z = R * (Math.cos(th) - 1) + Rf * roll;
      pts[i].set(a.x, y * thin, z * thin);
    });
    const s = Math.max(0.0001, Math.min(1, thin * 1.6) * thick);
    const tg0 = grow * (steps + LAG * (LAYERS - 1)); // growth clock in bond-hops
    for (let l = 0; l < LAYERS; l += 1) {
      const o = offs[l];
      const tg = tg0 - l * LAG;
      const dl = dim(l);
      pts.forEach((p0, i) => {
        // an atom forms when the bond reaching it arrives
        let k = (depth[i] < 0 ? 0 : grow >= 1 ? 1 : ease(clamp01((tg - depth[i]) / 0.4))) * (l ? back : 1);
        if (rel !== null) {
          k *= 1 - ease(clamp01((rel - relKey[i] - l * 0.4) / 0.8));
          atomMesh.setColorAt(l * nA + i, col.copy(coreC).lerp(glowHot, Math.max(glowAll, ease(clamp01((rel - relKey[i] + 4.5) / 3.5)))).multiplyScalar(dl));
        }
        mid.copy(p0).add(o);
        if (fx) {
          threadPt(i, fx, mid).add(o);
          k *= 1 - 0.75 * fx.m[i];
          atomMesh.setColorAt(l * nA + i, col.copy(coreC).multiplyScalar(dl));
        }
        atomMesh.setMatrixAt(l * nA + i, m.compose(mid, q.identity(), one.setScalar(Math.max(0.0001, s * k))));
        if (grow < 1) atomMesh.setColorAt(l * nA + i, tintCore(tg - depth[i]).multiplyScalar(dl));
        if (l === 0) clouds.setMatrixAt(i, m.compose(p0, q.identity(), one.setScalar(Math.max(0.0001, s * k))));
      });
      list.forEach(([p0, r0], i) => {
        // a bond draws itself from the atom that formed first towards the next one
        const [p, r] = depth[p0] <= depth[r0] ? [p0, r0] : [r0, p0];
        const start = depth[p] === depth[r] ? depth[p] + 0.35 : depth[p]; // ring-closing bonds start a little later
        let k = (depth[p] < 0 ? 0 : grow >= 1 ? 1 : clamp01((tg - start) / (depth[p] === depth[r] ? 0.65 : 1))) * (l ? back : 1);
        let from = p;
        let to = r;
        if (rel !== null) {
          // the bond glows, then pulls away to its right end: the line of light carries on from there
          const key = Math.min(relKey[p], relKey[r]);
          {
            k *= 1 - ease(clamp01((rel - key - l * 0.4 + 0.1) / 0.75)); // gone with its atoms: no stray bars
            from = pts[p].x >= pts[r].x ? p : r;
            to = from === p ? r : p;
          }
          bondMesh.setColorAt(l * nB + i, col.copy(bondC).lerp(glowHot, Math.max(glowAll, ease(clamp01((rel - key + 4.5) / 3.5)))).multiplyScalar(dl));
        }
        ea.copy(pts[from]);
        eb.copy(pts[to]);
        let sc = s;
        if (fx) {
          threadPt(from, fx, ea);
          threadPt(to, fx, eb);
          const mA = fx.m[from];
          const mB = fx.m[to];
          if (Math.abs(pts[from].x - pts[to].x) < 0.05) {
            k *= 1 - Math.max(mA, mB); // the link between two chains lets go
          } else {
            sc = s * (1 - 0.3 * Math.min(mA, mB)); // chain bonds slim down into the thread
          }
          // a glint runs along each finished thread
          const c = chainOf(pts[from].y);
          const glint = Math.pow(0.5 + 0.5 * Math.sin((ea.x + eb.x) * 0.28 - fx.time * 3.0 + c * 2.1), 10) * fx.flow * Math.min(mA, mB);
          bondMesh.setColorAt(l * nB + i, col.copy(bondC).lerp(glowC, glint).multiplyScalar(dl));
        }
        dir.subVectors(eb, ea);
        const len = Math.max(0.0001, dir.length() * k);
        q.setFromUnitVectors(up, dir.normalize());
        mid.copy(ea).add(o).addScaledVector(dir, len / 2);
        bondMesh.setMatrixAt(l * nB + i, m.compose(mid, q, one.set(k > 0 ? sc : 0.0001, len, k > 0 ? sc : 0.0001)));
        if (grow < 1) bondMesh.setColorAt(l * nB + i, tint(tg - start).multiplyScalar(dl));
      });
    }
    atomMesh.instanceMatrix.needsUpdate = true;
    bondMesh.instanceMatrix.needsUpdate = true;
    clouds.instanceMatrix.needsUpdate = true;
    if (rel !== null || fx) {
      settled = false;
      atomMesh.instanceColor.needsUpdate = true;
      bondMesh.instanceColor.needsUpdate = true;
    } else if (grow < 1 || !settled) {
      if (grow >= 1) {
        setSettled();
        settled = true;
      } else settled = false;
      atomMesh.instanceColor.needsUpdate = true;
      bondMesh.instanceColor.needsUpdate = true;
    }
  };
  const group = new THREE.Group();
  clouds.visible = false;
  group.add(clouds, bondMesh, atomMesh);
  pose(0, 1);
  // front-layer bonds, left atom -> right atom, with their release key (left -> right)
  const frontBonds = list.map(([p0, r0]) => {
    const [p, r] = atoms[p0].x <= atoms[r0].x ? [p0, r0] : [r0, p0];
    return { p: atoms[p], r: atoms[r], start: Math.min(relKey[p], relKey[r]) };
  }).filter((bd, i) => depth[list[i][0]] >= 0 && depth[list[i][1]] >= 0);
  // the carbon threads the hexagons turn into: one per zigzag chain per layer (lattice-local, straight along x)
  const threads = [];
  for (let l = 0; l < LAYERS; l += 1) {
    const byChain = new Map();
    atoms.forEach((a) => {
      const c = chainOf(a.y);
      const e = byChain.get(c) || { x0: Infinity, x1: -Infinity, n: 0 };
      e.x0 = Math.min(e.x0, a.x);
      e.x1 = Math.max(e.x1, a.x);
      e.n += 1;
      byChain.set(c, e);
    });
    byChain.forEach((e, c) => {
      if (e.n >= 6) threads.push({ layer: l, y: c * 1.5 * b + 0.75 * b + offs[l].y, z: offs[l].z, x0: e.x0, x1: e.x1 });
    });
  }
  return { group, pose, rootPos: atoms[root].clone(), atoms, offs, bonds: frontBonds, steps, threads };
}

/* ---------------- woven twill: warp tows + individual weft tows ---------------- */
function towGeometry(centre, along, across, zAt, length) {
  const halfW = 0.225;
  const halfT = 0.045;
  const segL = Math.round(8 * (length / CELL));
  const segA = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let k = 0; k <= segL; k += 1) {
    const t = (k / segL) * length;
    const z = zAt(t / CELL);
    for (let a = 0; a <= segA; a += 1) {
      const th = (a / segA) * Math.PI * 2;
      const w = Math.cos(th) * halfW;
      const h = Math.sin(th) * halfT;
      positions.push(centre.x + along.x * t + across.x * w, centre.y + along.y * t + across.y * w, z + h);
      uvs.push((t / CELL) * 0.5, a / segA);
    }
  }
  for (let k = 0; k < segL; k += 1) {
    for (let a = 0; a < segA; a += 1) {
      const p = k * (segA + 1) + a;
      const q = p + segA + 1;
      indices.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFabric(warpMat, weftMat) {
  const A = 0.06;
  const x0 = -SHEET_W / 2;
  const y0 = -SHEET_H / 2;
  const over = (i, j) => ((i + j) % 4 < 2 ? 1 : -1);
  const sample = (stateAt, n, u) => {
    const f0 = u - 0.5;
    const i0 = Math.floor(f0);
    const f = f0 - i0;
    const a = stateAt(Math.max(0, Math.min(n - 1, i0)));
    const b = stateAt(Math.max(0, Math.min(n - 1, i0 + 1)));
    return A * (a + (b - a) * ((1 - Math.cos(Math.PI * f)) / 2));
  };
  const group = new THREE.Group();
  const warps = [];
  for (let j = 0; j < ROWS; j += 1) {
    warps.push(new THREE.Mesh(towGeometry(new THREE.Vector3(x0, y0 + (j + 0.5) * CELL, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0),
      (u) => sample((i) => over(i, j), COLS, u), SHEET_W), warpMat));
    group.add(warps[j]);
  }
  const wefts = [];
  for (let i = 0; i < COLS; i += 1) {
    const mesh = new THREE.Mesh(towGeometry(new THREE.Vector3(x0 + (i + 0.5) * CELL, y0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0),
      (u) => sample((j) => -over(i, j), ROWS, u), SHEET_H), weftMat);
    wefts.push(mesh);
    group.add(mesh);
  }
  const geos = [...warps, ...wefts].map((m) => ({ geo: m.geometry, base: m.geometry.attributes.position.array.slice() }));
  return { group, warps, wefts, geos };
}

export default function HeroForge({ className = '', play = true, onFinish, scrollRef = null }) {
  const mountRef = useRef(null);
  const playRef = useRef(play);
  const finishRef = useRef(onFinish);
  playRef.current = play;
  finishRef.current = onFinish;
  const [done, setDone] = useState(false);
  const skipRef = useRef(false);
  const cueRef = useRef(null);
  const calloutRefs = useRef([]);

  useEffect(() => {
    const mount = mountRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.innerWidth < 700;

    const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || navigator.connection?.saveData;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      // no WebGL: skip straight to the hero
      setDone(true);
      finishRef.current?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const fog = new THREE.Fog(BG, 4, 16);
    scene.fog = fog;

    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-4, 6, 8);
    const rim = new THREE.DirectionalLight(0x3d8bff, 4.5);
    rim.position.set(6, 2, -6);
    const rim2 = new THREE.DirectionalLight(0x6aa8ff, 1.4);
    rim2.position.set(-7, -3, -4);
    scene.add(key, rim, rim2, new THREE.AmbientLight(0x1a2230, 0.6));

    const towProps = { color: 0x22252b, metalness: 0.45, roughness: 0.34, anisotropy: 0.85, clearcoat: 0.25, side: THREE.DoubleSide };
    const warpMat = new THREE.MeshPhysicalMaterial(towProps);
    const weftMat = new THREE.MeshPhysicalMaterial(towProps);
    const twill = twillTexture();
    twill.repeat.set(COLS / 8, ROWS / 8);
    // woven cloth during layup: dry fabric first, cured laminate later
    // scene 3: the same scanned carbon twill as the woven cloth, tiled at the right scale on every part
    const photo = carbonPhotoMaps();
    const tiled = (ru, rv) => {
      const m = {};
      ['map', 'normalMap', 'roughnessMap'].forEach((k) => {
        m[k] = photo[k].clone();
        m[k].repeat.set(ru, rv);
      });
      return m;
    };
    const CARBON_LAB_TILE = 0.55; // lab units per tile of the scan
    const clothMat = new THREE.MeshPhysicalMaterial({
      color: 0x8c8c94, ...tiled(21.25 / CARBON_LAB_TILE, 8.75 / CARBON_LAB_TILE), normalScale: new THREE.Vector2(0.4, 0.4),
      metalness: 0.1, roughness: 1, specularIntensity: 0.18, clearcoat: 0, clearcoatRoughness: 0.06, envMapIntensity: 0.42,
      transparent: true, side: THREE.DoubleSide,
    });
    // finished aircraft livery (as the reference): glossy black carbon fuselage, silver wings + tail,
    // smoked bubble canopy, chrome gear, red pinstripe
    // the cure line: world x of a sweep from nose to tail. 'finish' shows behind it (towards the nose),
    // 'dry' ahead of it; a thin purple-white glow rides the line. 'dry' also has a loose -> tight shrink.
    const sweepU = {
      uSweep: { value: 100 }, uLoose: { value: 1 }, uDryA: { value: 0 },
      uCutX: { value: 100 }, uSheetY: { value: CLOTH_Y }, uOff: { value: new THREE.Vector2() },
      uBagY: { value: CLOTH_Y }, uVacR: { value: -1 }, uPort: { value: new THREE.Vector3() }, uBagA: { value: 0 },
      uBagLift: { value: 0 }, uCureX: { value: 100 }, uMouldA: { value: 0 },
    };
    const ACCENT = 'vec3(0.62, 0.48, 1.0)'; // the purple of the fibre light, used for every glow in the film
    // livery (object space): swooshes rising aft from the wing root across the black carbon; dark bands on the fin
    const f4 = (n) => n.toFixed(4);
    const band = (v, a, b, e) => `(smoothstep(${f4(a - e)}, ${f4(a + e)}, ${v}) * (1.0 - smoothstep(${f4(b - e)}, ${f4(b + e)}, ${v})))`;
    const LIVERY = {
      fus: `float v = vOP.x + 1.9 * vOP.y; float span = smoothstep(-3.0, -2.5, vOP.x) * (1.0 - smoothstep(1.4, 1.9, vOP.x));
        float side = smoothstep(0.02, 0.14, abs(vOP.z));
        float s1 = ${band('v', -0.95, -0.05, 0.04)} * span * side;
        float s2 = ${band('v', 0.12, 0.36, 0.03)} * span * side;
        float s3 = ${band('v', 0.5, 0.62, 0.02)} * span * side;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.68), 0.85 * s1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.31, 0.34), 0.8 * s2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.77, 0.8), 0.85 * s3);`,
      fin: `float v = vOP.x + 0.75 * vOP.y;
        float d1 = ${band('v', -1.95, -1.7, 0.015)};
        float d2 = ${band('v', -1.6, -1.53, 0.012)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.04, 0.05), 0.92 * d1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.29, 0.32), 0.85 * d2);`,
    };
    // panel lines, hinge gaps and control surfaces (object space), per part
    const PANEL = {
      wing: `float a = abs(vOP.z) / 4.5; float c = 1.2 - 0.45 * a; float xc = (1.0 - 0.1 * a - vOP.x) / c;
        float hg = abs(xc - 0.74) * c; ln = max(ln, step(0.13, a) * step(a, 0.96) * (1.0 - smoothstep(0.0, 0.005 + fwidth(hg), hg)));
        float ct = min(min(abs(a - 0.11), abs(a - 0.5)), abs(a - 0.96)) * 4.5; ln = max(ln, step(0.74, xc) * (1.0 - smoothstep(0.0, 0.005 + fwidth(ct), ct)));
        float sp = abs(xc - 0.2) * c; ln = max(ln, 0.4 * step(0.13, a) * step(a, 0.99) * (1.0 - smoothstep(0.0, 0.004 + fwidth(sp), sp)));`,
      htail: `float a = abs(vOP.z) / 1.45; float c = 0.6 - 0.12 * a; float xc = (-2.55 - 0.04 * a - vOP.x) / c;
        float hg = abs(xc - 0.62) * c; ln = max(ln, step(0.05, a) * step(a, 0.97) * (1.0 - smoothstep(0.0, 0.005 + fwidth(hg), hg)));
        float ct = abs(a - 0.97) * 1.45; ln = max(ln, step(0.62, xc) * (1.0 - smoothstep(0.0, 0.005 + fwidth(ct), ct)));`,
      fin: `float h = (vOP.y - 0.28) / 1.72; float c = 0.95 - 0.22 * h; float xc = (-2.05 - 0.32 * h - vOP.x) / c;
        float hg = abs(xc - 0.62) * c; ln = max(ln, step(0.06, h) * step(h, 0.97) * (1.0 - smoothstep(0.0, 0.005 + fwidth(hg), hg)));
        float ct = abs(h - 0.97) * 1.72; ln = max(ln, step(0.62, xc) * (1.0 - smoothstep(0.0, 0.005 + fwidth(ct), ct)));`,
      fus: `float d1 = abs(vOP.x - 2.5); float d2 = abs(vOP.x + 2.15);
        ln = max(ln, 0.85 * (1.0 - smoothstep(0.0, 0.005 + fwidth(d1), d1)));
        ln = max(ln, 0.6 * (1.0 - smoothstep(0.0, 0.004 + fwidth(d2), d2)));`,
    };
    const withSweep = (m, kind, part = '') => {
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, sweepU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vWX;\nvarying float vWY;\nvarying vec3 vOP;\nuniform float uLoose;\nuniform float uVacR;\nuniform vec3 uPort;')
          .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
            vWX = (modelMatrix * vec4(transformed, 1.0)).x;
            vWY = (modelMatrix * vec4(transformed, 1.0)).y;
            vOP = position;`);
        if (kind === 'dry' || kind === 'bag') {
          const level = kind === 'dry' ? 'uSheetY' : 'uBagY';
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uSheetY;\nuniform float uBagY;\nuniform float uBagLift;\nuniform vec2 uOff;')
            .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
              // a sheet laid down onto the airframe: every point starts on the flat sheet (straight above itself)
              // and is laid onto the surface as the sheet comes down; tops land first, sides wrap down after
              vec3 restN = objectNormal;
              float dS = ${level} - ${kind === 'dry' ? '0.03' : '0.05'} * (1.0 - objectNormal.y) - position.y; // > 0: still on the sheet
              float onSheet = smoothstep(0.0, 0.25, dS);
              // the vacuum front: tight within uVacR of the port, loose outside it
              float dP = distance(position, uPort);
              float loose = smoothstep(uVacR - 0.9, uVacR, dP);
              float front = exp(-pow((dP - uVacR) / 0.35, 2.0));
              ${kind === 'bag' ? `objectNormal += loose * (1.0 - onSheet) * 0.75 * vec3(cos(position.x * 9.0 + position.z * 2.3) + 0.5 * cos(position.x * 17.0 - position.z * 11.0), 0.0, cos(position.z * 6.5 - position.x * 3.1) - 0.5 * cos(position.x * 17.0 - position.z * 11.0));` : ''}
              objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), onSheet));`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              transformed.y = position.y + 0.5 * (dS + sqrt(dS * dS + 0.004));
              ${kind === 'dry' ? `{
                // dry fabric once laid down: stands off the surface in soft wrinkles until the vacuum pulls it tight
                float wr = 0.6 + 0.4 * sin(position.x * 4.0 + position.z * 1.7) * sin(position.z * 3.1 - position.x * 1.3);
                transformed += restN * (1.0 - onSheet) * (0.035 * wr * loose + 0.01 * sin((dP - uVacR) * 30.0) * front);
              }` : `{
                // the bag: a loose film in folds and pleats; pulled down in a wave from the port; then peeled off
                float fold = sin(position.x * 9.0 + position.z * 2.3) * sin(position.z * 6.5 - position.x * 3.1);
                float fold2 = 0.5 * sin(position.x * 17.0 - position.z * 11.0);
                transformed += restN * (1.0 - onSheet) * (0.014 + loose * (0.045 + 0.028 * fold + 0.012 * fold2) + 0.014 * sin((dP - uVacR) * 28.0) * front);
                transformed += (restN * 0.3 + vec3(0.0, 1.4, 0.0)) * uBagLift * uBagLift;
              }`}
              ${kind === 'dry' ? `{
                // the weave keeps the cloth's own coordinates (its flat pattern): identical to the sheet it was cut from
                vec2 pl = vec2((${(CLOTH_W / 2).toFixed(4)} - position.z) / ${CARBON_LAB_TILE.toFixed(4)}, (${(CLOTH_L / 2).toFixed(4)} - position.x) / ${CARBON_LAB_TILE.toFixed(4)}) + uOff;
                vMapUv = pl;
                vNormalMapUv = pl;
                vRoughnessMapUv = pl;
              }` : ''}`);
        }
        // the finish sweep: a thin clear-coat line (white with the accent)
        const glow = `gl_FragColor.rgb += mix(vec3(1.0), ${ACCENT}, 0.35) * 1.3 * exp(-pow((vWX - uSweep) / 0.06, 2.0));`;
        const fresnel = 'float fr = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));';
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vWX;\nvarying float vWY;\nvarying vec3 vOP;\nuniform float uSweep;\nuniform float uDryA;\nuniform float uCutX;\nuniform float uCureX;\nuniform float uBagA;\nuniform float uBagLift;\nuniform float uMouldA;')
          .replace('#include <clipping_planes_fragment>', {
            dry: '#include <clipping_planes_fragment>\nif (vWX > uSweep || vWX < uCutX) discard;',
            bag: '#include <clipping_planes_fragment>',
            mould: '#include <clipping_planes_fragment>',
          }[kind] || '#include <clipping_planes_fragment>\nif (vWX < uSweep) discard;');
        if (kind === 'dry') {
          // the cure: behind the line the dry fabric turns into hard laminate: darker, glossy, clear-coated by resin
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <color_fragment>', `#include <color_fragment>
              float curedK = smoothstep(uCureX - 0.04, uCureX + 0.04, vWX);
              diffuseColor.rgb *= mix(1.0, 0.5, curedK);`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, curedK);')
            .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= curedK;');
        }
        if (kind === 'finish' && LIVERY[part]) {
          sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { ${LIVERY[part]} }`);
        }
        if (kind === 'finish' && PANEL[part]) {
          sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { float ln = 0.0; ${PANEL[part]} diffuseColor.rgb *= 1.0 - 0.82 * ln; }`);
        }
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', {
          dry: `#include <dithering_fragment>
            gl_FragColor.a *= uDryA;
            gl_FragColor.rgb += ${ACCENT} * 2.2 * exp(-pow((vWX - uCureX) / 0.08, 2.0));`,
          // clear film: almost invisible face-on, bright along folds and edges (fresnel); highlights stay
          bag: `#include <dithering_fragment>
            ${fresnel}
            float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1));
            gl_FragColor.a = clamp(uBagA * (1.0 - uBagLift) * (0.04 + 0.45 * pow(fr, 2.6) + 0.75 * smoothstep(0.2, 0.85, lum)), 0.0, 1.0);`,
          mould: `#include <dithering_fragment>
            ${fresnel}
            gl_FragColor.a = uMouldA * (0.25 + 0.75 * pow(fr, 1.6));`,
          finish: `#include <dithering_fragment>\n${glow}`,
          // the floor reflection: faint, blurred by distance below the floor
          refl: `#include <dithering_fragment>\n${glow}\ngl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.0)) * 0.6;
gl_FragColor.a *= 0.16 * smoothstep(-2.2, -1.0, vWY);`,
        }[kind]);
      };
      m.customProgramCacheKey = () => `sweep-${kind}-${part}`;
    };
    // dry woven carbon skin (the same fabric as the woven cloth), covering every surface of the airframe
    const dryMat = new THREE.MeshPhysicalMaterial({
      color: 0x8c8c94, ...tiled(1, 1), normalScale: new THREE.Vector2(0.4, 0.4),
      metalness: 0.1, roughness: 1, specularIntensity: 0.18, envMapIntensity: 0.42, side: THREE.DoubleSide, transparent: false,
      clearcoat: 1, clearcoatRoughness: 0.06,
    });
    withSweep(dryMat, 'dry');
    const hiddenMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    // parts that are fitted after the laminate is made (not laid up)
    const FITTED = ['gear', 'tyre', 'prop', 'blade', 'stripe', 'frame', 'interior', 'screen', 'spat', 'navR', 'navG'];
    const dryPart = (part) => (FITTED.includes(part) ? hiddenMat : dryMat);
    // the vacuum bag: clear nylon film with a faint cool tint, glossy
    const bagMat = new THREE.MeshPhysicalMaterial({
      color: 0x16171e, metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1,
      envMapIntensity: 1.7, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    withSweep(bagMat, 'bag');
    const bagPart = (part) => (FITTED.includes(part) ? hiddenMat : bagMat);
    // the mould: the frame fills in with a smooth, glassy tool surface the ply is laid onto
    const mouldMat = new THREE.MeshPhysicalMaterial({
      color: 0x9aa0b4, metalness: 0.2, roughness: 0.25, envMapIntensity: 1.2, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    withSweep(mouldMat, 'mould');
    const mouldPart = (part) => (FITTED.includes(part) ? hiddenMat : mouldMat);
    const finishMats = {};
    const finishMat = (part) => {
      if (finishMats[part]) return finishMats[part];
      const silver = { color: 0xc9ccd2, metalness: 0.35, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 };
      const chrome = { color: 0xd6dae0, metalness: 1, roughness: 0.16, envMapIntensity: 1.2 };
      const P = {
        fus: {
          color: 0x2a2a30, ...tiled(2.9 / CARBON_LAB_TILE, 6.6 / CARBON_LAB_TILE), normalScale: new THREE.Vector2(0.25, 0.25),
          metalness: 0.3, roughness: 0.85, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.0,
        },
        wing: silver,
        htail: silver,
        fin: silver,
        canopy: { color: 0x0b0d12, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8, base: 0.74 },
        frame: chrome,
        gear: chrome,
        prop: { color: 0x0d0d10, metalness: 0.3, roughness: 0.22, clearcoat: 1, envMapIntensity: 1 },
        blade: { color: 0x0d0d10, metalness: 0.3, roughness: 0.22, clearcoat: 1, envMapIntensity: 1 },
        interior: { color: 0x1a1b20, metalness: 0.1, roughness: 0.8, envMapIntensity: 0.4 },
        screen: { color: 0x05060a, emissive: 0x6a4cff, emissiveIntensity: 0.9, roughness: 0.2, envMapIntensity: 0.5 },
        spat: { color: 0x0c0c0f, metalness: 0.4, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1 },
        navR: { color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 2.6 },
        navG: { color: 0x002208, emissive: 0x2aff7a, emissiveIntensity: 2.6 },
        tyre: { color: 0x0b0b0c, metalness: 0, roughness: 0.75, envMapIntensity: 0.3 },
        stripe: { color: 0xb0121a, metalness: 0.2, roughness: 0.3, clearcoat: 1, envMapIntensity: 0.8 },
      }[part];
      const { base: op = 1, ...props } = P;
      const m = new THREE.MeshPhysicalMaterial({ ...props, side: THREE.DoubleSide, transparent: op < 1, opacity: op });
      m.userData.base = op;
      withSweep(m, 'finish', part);
      finishMats[part] = m;
      return m;
    };
    const membraneMat = new THREE.MeshPhysicalMaterial({
      color: 0x9fb0c6, metalness: 0, roughness: 0.18, clearcoat: 0.5, envMapIntensity: 0.35, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const twillSolid = twill.clone();
    twillSolid.repeat.set(12, 4);
    twillSolid.needsUpdate = true;
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: twillSolid, bumpMap: twillSolid, bumpScale: 0.8, metalness: 0.15, roughness: 0.32,
      clearcoat: 0.75, clearcoatRoughness: 0.18, envMapIntensity: 0.55, transparent: true, opacity: 0,
    });
    const wireMat = new THREE.LineBasicMaterial({ color: 0xe6ecf5, transparent: true, opacity: 0.85 });

    // carbon lattice: thin metallic silver with soft white highlights
    const graphite = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.75, roughness: 0.32, envMapIntensity: 0.9 });
    const bondLight = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.28, envMapIntensity: 0.9 });
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0x8d9bb0, metalness: 0, roughness: 0.5, envMapIntensity: 0.4, transparent: true, opacity: 0.085, depthWrite: false,
    });
    const lattice = buildLattice({ core: graphite, bond: bondLight, cloud: cloudMat });
    lattice.group.position.x = LAT_X;
    const fabric = buildFabric(warpMat, weftMat);
    // the woven sheet lives in "part"; it later lifts into the lab, flat above the aircraft
    const part = new THREE.Group();
    part.add(fabric.group);
    const qSheet = new THREE.Quaternion().setFromEuler(SHEET_ROT);
    const qFlat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)),
    );
    part.quaternion.copy(qSheet);
    part.updateMatrixWorld(true);

    // loom + light streams (in the cloth's local space); the cloth is clipped at the fell line while weaving
    const loom = buildLoom();
    // one light line per released bond: bonds are taken from the front layer, bucketed by height into the warp rows
    const relEuler = new THREE.Euler(-1.05 * 0.38, 0.32 * 0.38 + Math.sin(T.stream[0] * 0.55) * 0.12, 0.38 * 0.38);
    const specs = [];
    {
      const toLocal = (v) => part.worldToLocal(v.clone().applyEuler(relEuler).add(lattice.group.position));
      const perRow = small ? 26 : 48; // dense: bonds are reused when a row runs out
      const cand = lattice.bonds
        .filter((bd) => Math.abs(bd.r.x - bd.p.x) > 0.3 && Math.abs(bd.p.x + bd.r.x) / 2 < 10 && Math.abs(bd.p.y + bd.r.y) / 2 < 4.4)
        .sort((u, v) => (u.p.y + u.r.y) - (v.p.y + v.r.y));
      for (let j = 0; j < ROWS; j += 1) {
        const bucket = cand.slice(Math.floor((j / ROWS) * cand.length), Math.floor(((j + 1) / ROWS) * cand.length));
        let pool = [];
        for (let k = 0; k < perRow && bucket.length; k += 1) {
          if (!pool.length) pool = [...bucket];
          const bd = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
          specs.push({ row: j, p: toLocal(bd.p), r: toLocal(bd.r), release: (bd.start / lattice.steps) * T.release });
        }
      }
    }
    const streams = buildStreams(specs, ROWS, (j) => -SHEET_H / 2 + (j + 0.5) * CELL);
    const latLocalX = part.worldToLocal(new THREE.Vector3(LAT_X, 0, 0)).x;
    const ndcP = new THREE.Vector3();
    // soft depth haze behind the river of light
    const hazeTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 64, 0, 128, 64, 128);
      grd.addColorStop(0, 'rgba(120,110,255,1)');
      grd.addColorStop(0.45, 'rgba(70,90,200,0.45)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 128);
      return new THREE.CanvasTexture(c);
    })();
    const hazeMat = new THREE.MeshBasicMaterial({
      map: hazeTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), hazeMat);
    haze.position.set(LAT_X + 6, -0.5, -7);
    haze.visible = false;
    scene.add(haze);
    const latW = new THREE.Vector3(LAT_X, 0, 0);
    // scene 1 (new design): hexagons -> threads, same shot
    const fx = { m: new Float32Array(lattice.atoms.length), flow: 0, time: 0 };
    part.add(loom.group, loom.weftLine, streams.lines);
    const CLOTH_HALF = SHEET_H / 2; // the cloth is exactly as wide as the warp sheet
    const carbon = buildCarbonCloth(LOOM.xFell, CLOTH_HALF);
    carbon.mesh.position.z = streams.zFlow - 0.01;
    const loomArt = buildLoomArt(streams.zFlow, CLOTH_HALF);
    // the weft: a spark shuttling across at the reed, laying each pick
    const shuttleMat = new THREE.ShaderMaterial({
      uniforms: { uY: { value: 0 }, uA: { value: 0 }, uHalf: { value: CLOTH_HALF } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uY; uniform float uA; uniform float uHalf;
        void main() {
          float y = (vUv.y - 0.5) * 2.0 * uHalf;
          float spark = exp(-pow((y - uY) / 0.3, 2.0));
          float across = exp(-pow((vUv.x - 0.5) / 0.2, 2.0));
          gl_FragColor = vec4(vec3(0.55, 0.38, 1.0) * (0.22 + 0.75 * spark) * across * uA, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    // the shuttle spark rides the head of the weft yarn
    const weft = new THREE.Mesh(new THREE.PlaneGeometry(0.14, CLOTH_HALF * 2), shuttleMat);
    weft.position.set(LOOM.xFell, 0, streams.zFlow + 0.03);
    weft.visible = false;
    // the weft yarn itself: a flat carbon tow laid across the open shed
    const weftYarnMat = new THREE.MeshStandardMaterial({
      color: 0x1b1c21, metalness: 0.3, roughness: 0.38, emissive: 0x2a1c5a, emissiveIntensity: 0.6,
    });
    const weftYarn = new THREE.Mesh(new THREE.BoxGeometry(TOW * 0.9, 1, TOW * 0.12), weftYarnMat);
    weftYarn.visible = false;
    // a soft light from downstream: the sheen rolls across the weave as it moves
    const sheenLight = new THREE.DirectionalLight(0xe8e4ff, 0);
    scene.add(sheenLight, sheenLight.target);
    const YARN_X = LOOM.xFell - 2.7; // where the light becomes yarn
    const HEDDLE_X = LOOM.xFell - 0.85;
    const yarns = buildYarns(YARN_X, LOOM.xFell + 0.02, CLOTH_HALF, streams.zFlow);
    streams.opts.xYarn = YARN_X;
    const rollers = buildRollers([YARN_X + 0.6, YARN_X + 1.05], CLOTH_HALF, streams.zFlow, HEDDLE_X);
    part.add(carbon.mesh, loomArt.lines, weft, weftYarn, yarns.mesh, rollers.group);
    // the loom's cloth table past the reed (brushed steel) and its breast beam: the woven cloth slides out over it,
    // so the screen beyond the fell is machine, not an empty void
    const brushTex = (() => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#6c6f78';
      g.fillRect(0, 0, 1024, 128);
      for (let k = 0; k < 900; k += 1) {
        const y = Math.random() * 128;
        const v = 90 + Math.floor(Math.random() * 70);
        g.strokeStyle = `rgba(${v},${v},${v + 6},${0.25 + Math.random() * 0.35})`;
        g.lineWidth = 0.5 + Math.random();
        g.beginPath();
        const x0 = Math.random() * 1024;
        g.moveTo(x0, y);
        g.lineTo(x0 + 120 + Math.random() * 500, y);
        g.stroke();
      }
      const tx = new THREE.CanvasTexture(c);
      tx.wrapS = THREE.RepeatWrapping;
      tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(6, 8);
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    })();
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3a3d45, map: brushTex, metalness: 0.75, roughness: 0.4, envMapIntensity: 1.0, transparent: true, opacity: 0, depthWrite: false });
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(30, 2 * CLOTH_HALF + 1.6), bedMat);
    bed.position.set(LOOM.xFell + 15.1, 0, streams.zFlow - 0.1);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x8a8e98, metalness: 1, roughness: 0.32, envMapIntensity: 0.9, transparent: true, opacity: 0, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2 * CLOTH_HALF + 1.6, 40), beamMat);
    beam.position.set(LOOM.xFell + 0.55, 0, streams.zFlow - 0.17);
    bed.visible = false;
    beam.visible = false;
    bed.renderOrder = -2;
    beam.renderOrder = -2;
    part.add(bed, beam);
    // picks woven by story time t (integral of the pick rate: slow, then production speed)
    const picksAt = (t) => {
      if (t <= WEAVE_GO) return 0;
      const N = 80;
      const dt = (t - WEAVE_GO) / N;
      let p = 0;
      for (let i = 0; i < N; i += 1) {
        const ti = WEAVE_GO + (i + 0.5) * dt;
        p += (PICK_SLOW + (PICK_FAST - PICK_SLOW) * ease(span(ti, WEAVE_RAMP))) * (1 - ease(span(ti, HAND))) * dt;
      }
      return p;
    };
    // ---- scene 2 -> 3 handover: the woven cloth (part space) is laid exactly onto the scene-3 cloth (lab space).
    //      The camera is part-relative, so the picture does not change when the part is moved; the two cloths
    //      share weave scale, orientation and phase, so one dissolves into the other invisibly.
    const D_END = TOW * picksAt(T.lift[0]);
    const xMid = LOOM.xFell + D_END / 2;
    const S_MATCH = CARBON_LAB_TILE / CARBON_TILE;
    const pMatch = new THREE.Vector3(xMid, 0, streams.zFlow - 0.04).multiplyScalar(S_MATCH).applyQuaternion(qFlat).negate();
    pMatch.y += CLOTH_Y;
    {
      // texture phase of the scene-3 cloth = phase of the woven cloth at rest
      const offU = (xMid - LOOM.xFell - D_END) / CARBON_TILE - CLOTH_W / (2 * CARBON_LAB_TILE);
      const offV = CLOTH_HALF / CARBON_TILE - CLOTH_L / (2 * CARBON_LAB_TILE);
      [clothMat.map, clothMat.normalMap, clothMat.roughnessMap].forEach((m) => m.offset.set(offU, offV));
    }
    carbon.mesh.renderOrder = 5;
    // anchor points of the callouts (cloth-local)
    const calloutAt = [
      new THREE.Vector3(YARN_X + 0.35, CLOTH_HALF * 0.12, streams.zFlow),
      new THREE.Vector3(YARN_X + 1.05, -CLOTH_HALF * 0.22, streams.zFlow + 2 * rollers.R),
      new THREE.Vector3(HEDDLE_X, -CLOTH_HALF * 0.3, streams.zFlow + 0.2),
      new THREE.Vector3(LOOM.xFell - 0.12, -CLOTH_HALF * 0.05, streams.zFlow),
      new THREE.Vector3(LOOM.xFell + 2.6, CLOTH_HALF * 0.35, streams.zFlow),
    ];
    const cP = new THREE.Vector3();
    const tmpA = new THREE.Vector3();
    const fellLocal = new THREE.Plane(new THREE.Vector3(1, 0, 0), -(LOOM.xFell - 0.02));
    const fellPlane = new THREE.Plane();
    warpMat.clippingPlanes = [fellPlane];
    weftMat.clippingPlanes = [fellPlane];
    const lab = buildLab();
    const uavParts = buildUavSolid(finishMat);
    const uav = uavParts.group;
    // the polished floor's reflection: the same aircraft mirrored under the floor
    // the reflection gets dimmer copies of the livery (the studio highlights are very bright)
    const reflMats = {};
    const reflMat = (part) => {
      if (!reflMats[part]) {
        const m = finishMat(part).clone();
        m.transparent = true;
        m.depthWrite = false;
        m.side = THREE.BackSide; // mirrored: only the outer surface, one layer
        m.userData.base = 1;
        withSweep(m, 'refl');
        reflMats[part] = m;
      }
      return reflMats[part];
    };
    const uavRefl = buildUavSolid(reflMat);
    uavRefl.group.scale.y = -1;
    uavRefl.group.position.y = 2 * PLAT_Y;
    uavRefl.group.visible = false;
    const dry = buildUavSolid(dryPart);
    const dryRefl = buildUavSolid(dryPart);
    dryRefl.group.scale.y = -1;
    dryRefl.group.position.y = 2 * PLAT_Y;
    dry.group.visible = false;
    dryRefl.group.visible = false;
    // the skin must face outwards everywhere (the lofts of the fuselage, canopy and fin are wound inwards):
    // the loose fabric then stands off the frame instead of sinking into it, and the ply's top layer stays on top
    const outward = (grp, mat) => grp.traverse((m) => {
      if (!m.isMesh || m.material !== mat) return;
      const g = m.geometry;
      g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new THREE.Vector3());
      const long = g.boundingBox.max.x - g.boundingBox.min.x > 3;
      const p = g.attributes.position;
      const n = g.attributes.normal;
      let out = 0;
      for (let i = 0; i < p.count; i += 1) {
        out += Math.sign((long ? 0 : (p.getX(i) - c.x) * n.getX(i)) + (p.getY(i) - c.y) * n.getY(i) + (p.getZ(i) - c.z) * n.getZ(i));
      }
      if (out >= 0) return;
      const ix = g.index.array;
      for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; }
      g.index.needsUpdate = true;
      for (let i = 0; i < n.array.length; i += 1) n.array[i] = -n.array[i];
      n.needsUpdate = true;
    });
    outward(dry.group, dryMat);
    const bag = buildUavSolid(bagPart);
    outward(bag.group, bagMat);
    bag.group.visible = false;
    const mould = buildUavSolid(mouldPart);
    mould.group.visible = false;
    // vacuum port on the right wing root, and its hose running off to the pump
    const portPos = new THREE.Vector3(0.42, topAt(0.42, 1.55) + 0.01, 1.55);
    sweepU.uPort.value.copy(portPos);
    const portMat = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd3, metalness: 1, roughness: 0.22, envMapIntensity: 1.1, transparent: true });
    const hoseMat = new THREE.MeshPhysicalMaterial({ color: 0x141519, metalness: 0, roughness: 0.42, clearcoat: 0.6, envMapIntensity: 0.6, transparent: true });
    const port = new THREE.Group();
    {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.035, 36), portMat);
      base.position.y = 0.02;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.13, 24), portMat);
      stem.position.y = 0.1;
      port.add(base, stem);
      port.position.copy(portPos);
    }
    const hoseCurve = new THREE.CatmullRomCurve3([
      [0, 0.16, 0], [0.05, 0.42, 0.45], [0.2, 0.42, 1.2], [0.4, -0.1, 2.0], [0.6, PLAT_Y - portPos.y + 0.05, 2.9], [1.2, PLAT_Y - portPos.y + 0.05, 4.6], [2.4, PLAT_Y - portPos.y + 0.05, 8.0],
    ].map(([x, y, z]) => new THREE.Vector3(portPos.x + x, portPos.y + y, portPos.z + z)));
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 200, 0.034, 12), hoseMat);
    port.visible = false;
    hose.visible = false;
    // spinning propeller: the blades blur into a faint disc of streaks
    const discTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 128, 20, 128, 128, 128);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.2, 'rgba(255,255,255,0.18)');
      grd.addColorStop(0.85, 'rgba(255,255,255,0.1)');
      grd.addColorStop(0.95, 'rgba(255,255,255,0.22)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let k = 0; k < 26; k += 1) {
        g.lineWidth = 1 + (k % 3);
        g.beginPath();
        const r = 30 + ((k * 37) % 95);
        g.arc(128, 128, r, k, k + 1.2 + (k % 4) * 0.5);
        g.stroke();
      }
      return new THREE.CanvasTexture(c);
    })();
    const discMat = new THREE.MeshBasicMaterial({ map: discTex, color: 0xb8bcc6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.07, 72), discMat);
    disc.rotation.y = Math.PI / 2;
    disc.position.x = 0.1;
    uavParts.prop.add(disc);
    scene.add(dry.group, dryRefl.group, bag.group, mould.group, port, hose);
    // studio lightbox: black room with softboxes -> long, crisp reflections on the clear coat and metal
    const studioEnv = (() => {
      const es = new THREE.Scene();
      es.background = new THREE.Color(0x000000);
      const box = (w, h, pos, k) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(k), side: THREE.DoubleSide }));
        m.position.set(...pos);
        m.lookAt(0, 0, 0);
        es.add(m);
        return m;
      };
      box(16, 2.2, [0, 9, 1], 3.2); // long overhead strip
      box(7, 7, [-10, 4, 6], 1.6); // big soft key, front left
      box(12, 0.9, [0, 3, -11], 4.5); // thin rim strip behind
      box(3, 6, [10, 2, -4], 1.4); // small kicker, right
      const tex = pmrem.fromScene(es, 0.02).texture;
      es.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      return tex;
    })();
    // the cure: a light sweeps over the part
    const cureLight = new THREE.PointLight(0xffffff, 0, 3.2, 2);
    scene.add(cureLight);
    // studio rim lights (white, from behind)
    const studioRimL = new THREE.DirectionalLight(0xffffff, 0);
    studioRimL.position.set(-8, 5, -7);
    const studioRimR = new THREE.DirectionalLight(0xffffff, 0);
    studioRimR.position.set(9, 4, -5);
    const studioKey = new THREE.DirectionalLight(0xffffff, 0);
    studioKey.position.set(-3, 9, 7);
    scene.add(studioRimL, studioRimR, studioKey, uavRefl.group);
    const skeleton = buildUavWire(wireMat);
    const cloth = buildCloth(clothMat, membraneMat, small);
    // the excess cloth is trimmed back to the airframe as the vacuum pulls it tight
    clothMat.alphaMap = cloth.alphaTex;
    const cutMask = footprintMask(small ? 448 : 640, small ? 185 : 264);
    sweepU.uOff.value = clothMat.map.offset;
    clothMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, sweepU, { uMask: { value: cutMask } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vWX;\nvarying vec2 vCUv;\nuniform float uCutX;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vWX = position.x;
          vCUv = uv;
          { float s = clamp((position.x - uCutX) / 2.2, 0.0, 1.0); transformed.y -= 2.6 * s * s; }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vWX;\nvarying vec2 vCUv;\nuniform float uCutX;\nuniform sampler2D uMask;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float mk = texture2D(uMask, vCUv).r;
          float cutS = clamp((vWX - uCutX) / 2.2, 0.0, 1.0);
          if (mk > 0.5 && vWX > uCutX) discard; // the cut ply stays (drawn by the skin), the excess drops`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.a *= 1.0 - cutS;
          // the laser: a hot point where it cuts, a cooling purple kerf behind it
          float edge = smoothstep(0.08, 0.4, mk) * (1.0 - smoothstep(0.6, 0.92, mk)); // the outline only
          gl_FragColor.rgb += vec3(0.75, 0.6, 1.0) * edge * (3.2 * exp(-pow((vWX - uCutX) / 0.12, 2.0)) + 0.9 * step(uCutX, vWX) * (1.0 - cutS));`);
    };
    clothMat.customProgramCacheKey = () => 'cloth-cut';
    cloth.membrane.visible = false;
    membraneMat.alphaMap = cloth.alphaTex;
    clothMat.alphaTest = 0.001;
    membraneMat.alphaTest = 0.001;
    lab.group.visible = false;
    uav.visible = false;
    skeleton.wire.visible = false;
    skeleton.wire.renderOrder = -0.5; // drawn first: the cloth and the ply cover the frame physically
    cloth.mesh.visible = false;
    cloth.membrane.visible = false;
    scene.add(lattice.group, part, lab.group, uav, skeleton.wire, cloth.mesh, cloth.membrane);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.4, 0.88);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grainPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.03 }, uVig: { value: 0 }, uTilt: { value: 0 },
        uFocus: { value: 0.5 }, uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVig; uniform float uTilt; uniform float uFocus; uniform vec2 uRes; varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          // depth of field: the floor in front and the dark behind go soft, the aircraft band stays sharp
          float b = uTilt * smoothstep(0.14, 0.48, abs(vUv.y - uFocus));
          if (b > 0.001) {
            vec2 px = b * 7.0 / uRes;
            vec4 acc = c;
            acc += texture2D(tDiffuse, vUv + px * vec2(1.0, 0.0)); acc += texture2D(tDiffuse, vUv - px * vec2(1.0, 0.0));
            acc += texture2D(tDiffuse, vUv + px * vec2(0.0, 1.0)); acc += texture2D(tDiffuse, vUv - px * vec2(0.0, 1.0));
            acc += texture2D(tDiffuse, vUv + px * vec2(0.7, 0.7)); acc += texture2D(tDiffuse, vUv - px * vec2(0.7, 0.7));
            acc += texture2D(tDiffuse, vUv + px * vec2(0.7, -0.7)); acc += texture2D(tDiffuse, vUv - px * vec2(0.7, -0.7));
            c = acc / 9.0;
          }
          vec2 d = vUv - 0.5;
          c.rgb *= 1.0 - uVig * dot(d, d) * 2.2;
          c.rgb += (hash(floor(vUv * uRes) + fract(uTime * 7.31) * 97.0) - 0.5) * uGrain;
          gl_FragColor = c;
        }`,
    });
    composer.addPass(grainPass);

    let baseZ = 15;
    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      grainPass.uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
      composer.setSize(w, h);
      camera.aspect = w / h;
      const halfW = SHEET_W * 0.46;
      baseZ = Math.max(11, halfW / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
      camera.updateProjectionMatrix();
      const pr = renderer.getPixelRatio();
      streams.setResolution(w * pr, h * pr, pr);
    };
    resize();
    window.addEventListener('resize', resize);

    const focus = new THREE.Vector3();
    const tmpP = new THREE.Vector3();

    let finished = false;
    const camFront = new THREE.Vector3();
    const camOrbit = new THREE.Vector3();
    const lookAt = new THREE.Vector3();
    const topLook = new THREE.Vector3();
    const topCam = new THREE.Vector3();
    const topUp = new THREE.Vector3();
    const labTarget = new THREE.Vector3(0, -0.35, 0);

    const atomX = lattice.atoms.map((a) => a.x);
    const minAX = Math.min(...atomX);
    const spanAX = Math.max(...atomX) - minAX || 1;

    const frame = (t, time) => {
      if (t < T.lift[0]) {
        part.quaternion.copy(qSheet);
        part.position.set(0, 0, 0);
        part.scale.setScalar(1);
      } else {
        part.quaternion.copy(qFlat);
        part.position.copy(pMatch);
        part.scale.setScalar(S_MATCH);
      }
      part.updateMatrixWorld(true);
      // ---- camera: starts close on the lattice, eases back as the material is built up (kept oblique for depth)
      const growK = span(t, T.grow);
      const shot = ease(growK); // 0 macro on the first atom -> 1 full-screen lattice
      const tilt = 1 - 0.62 * shot;
      lattice.group.rotation.set(-1.05 * tilt, 0.32 * tilt + Math.sin(Math.min(t, T.stream[0]) * 0.55) * 0.12, 0.38 * tilt);
      focus.copy(lattice.rootPos).applyEuler(lattice.group.rotation).multiplyScalar(tilt);
      focus.x += LAT_X;
      // portrait: frame the lattice to the screen height so it fills the view
      const fitH = 3.3 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const latZ = Math.min(baseZ, fitH / 0.72);
      const dist = THREE.MathUtils.lerp(1.6, latZ * 0.72, Math.pow(shot, 1.6));
      camera.position.set(focus.x, focus.y + 0.35 * tilt, focus.z + dist);
      lookAt.copy(focus);
      // scenes 2-3: one tracking shot that travels right with the material:
      //   lattice -> along the river of light -> warp beam -> close on the reed -> along the cloth to its centre
      const weaveP = span(t, T.weave);
      const s0 = T.stream[0];
      // ---- 2. the camera rises off the lattice, travels right with the lines and settles straight above the loom.
      //      Top view: the loom on the left/top, the cloth filling the rest. Portrait screens turn the view so the
      //      material runs top -> bottom and the cloth spans the full width.
      const outK = 0;
      const topK = ease(span(t, T.top));
      camera.up.set(0, 1, 0);
      if (topK > 0 && t < T.cure[1]) {
        const tt = Math.min(t, T.lift[0]);
        const portrait = camera.aspect < 1;
        const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const tanAlong = portrait ? tanH : tanH * camera.aspect;
        const tanAcross = portrait ? tanH * camera.aspect : tanH;
        const tilt = 0.32; // look a little downstream: depth, and light rolling over the cloth
        const ha = Math.atan(tanAlong);
        // close enough that even the far edge of the screen is filled by the cloth
        const R = ((CLOTH_HALF - 0.1) * Math.cos(tilt + ha)) / (Math.cos(tilt) * tanAcross);
        const h = R * Math.cos(tilt);
        // the reed sits a little before the middle: yarns + rollers on one side, the cloth on the other
        const tx = LOOM.xFell - h * Math.tan(tilt + Math.atan(-0.3 * tanAlong)) + h * Math.tan(tilt);
        // close on the weaving while it runs in slow motion, then pull back as production speeds up
        const closeK = ease(span(tt, [8.9, 10.0])) * (1 - ease(span(tt, [WEAVE_RAMP[0] - 0.1, WEAVE_RAMP[1] + 0.3])));
        // handover: glide along the cloth to its middle and settle closer, until the frame is all carbon
        const handK = ease(span(tt, HAND));
        const zoom = Math.min(0.75, Math.max(0.3, (D_END / 2 - 0.6) / (R * tanAlong)));
        // close-up framed so the fell sits near the right edge: yarn, rollers and heddles fill the screen (no empty side)
        const lx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(tx, LOOM.xFell - 2.25, closeK), xMid, handK);
        const rr = R * (1 - 0.42 * closeK) * THREE.MathUtils.lerp(1, zoom, handK);
        part.localToWorld(topLook.set(lx, 0, streams.zFlow));
        part.localToWorld(topCam.set(lx - rr * Math.sin(tilt), 0, streams.zFlow + rr * Math.cos(tilt)));
        topUp.set(portrait ? -1 : 0, portrait ? 0 : 1, 0).applyQuaternion(part.quaternion);
        camera.position.lerp(topCam, topK);
        lookAt.lerp(topLook, ease(span(t, [T.top[0] + 0.3, T.top[1]])));
        camera.up.lerp(topUp, topK).normalize();
        // sheen light: mirrored across the view, from downstream
        part.localToWorld(sheenLight.position.set(lx + 20 * Math.sin(tilt), 5, streams.zFlow + 20 * Math.cos(tilt)));
        part.localToWorld(sheenLight.target.position.set(lx, 0, streams.zFlow));
      }
      camera.lookAt(lookAt);
      // scattered on the left of the screen -> coordinated on the right: measure the screen in cloth-local x
      streams.opts.tighten = ease(span(t, [T.stream[0] + T.release * 0.6, T.track[0] + 0.4]));
      streams.opts.hand = ease(span(t, T.track)); // lines keep their grouped flow until the camera follows them
      hazeMat.opacity = 0.05 * ease(span(t, [T.stream[0] + 0.4, T.stream[0] + T.release + 0.6])) * (1 - ease(span(t, T.track)));
      haze.visible = hazeMat.opacity > 0.001;
      if (haze.visible) haze.lookAt(camera.position);
      if (t < T.track[0]) {
        camera.updateMatrixWorld();
        const zN = ndcP.copy(latW).project(camera).z;
        const xAt = (nx) => part.worldToLocal(ndcP.set(nx, 0, zN).unproject(camera)).x;
        streams.opts.sx0 = xAt(-0.75);
        streams.opts.sx1 = xAt(0.45);
      }
      fog.near = THREE.MathUtils.lerp(2.2, 60, shot);
      fog.far = THREE.MathUtils.lerp(9, 140, shot);
      key.position.set(THREE.MathUtils.lerp(-9, -4, shot), 6, 8);
      const glow = ease(span(t, T.glow)) * (1 - outK);
      bloom.strength = (t < T.stream[0] + T.release * 0.7 ? 0.14 : 0.3) * glow;
      bloom.threshold = t < T.stream[0] + T.release * 0.5 || t > T.loomIn[0] ? 0.97 : 0.85;
      // no bloom in the lab: the anisotropic weave under the spot light can blow it out
      bloom.enabled = t < T.lift[0] && glow > 0.001;

      // ---- 1. same shot: the hexagons glow purple, then left -> right each bond unzips into its line of light
      const glowAll = 0; // the purple glow travels with the wave (in pose), the lattice ahead of it stays silver
      bondLight.emissive.setRGB(0.42, 0.3, 1).multiplyScalar(0.16 * glowAll);
      graphite.emissive.setRGB(0.42, 0.3, 1).multiplyScalar(0.08 * glowAll);
      const relT = t >= T.stream[0] - 0.8 ? ((t - T.stream[0]) / T.release) * lattice.steps : null;
      lattice.group.visible = t < T.stream[0] + T.release + 1.0;
      if (lattice.group.visible) lattice.pose(0, 1, growK < 1 ? Math.pow(growK, 1.7) : 1, 1, 1, relT, null, glowAll);

      // ---- 2. light curtains: drawn from the lattice to the fell, then consumed into the cloth as it is woven
      const streamOn = t >= T.stream[0] && t < T.lift[0];
      streams.lines.visible = streamOn;
      if (streamOn) {
        streams.update(time, (ln) => ({
          // runs on past the end so the soft leading edge clears the reed: the lines reach the cloth
          head: 1.15 * (1 - Math.pow(1 - span(t, [T.stream[0] + ln.release, T.weave[0] - 0.2]), 2)),
          tail: 0,
        }), 0, 1);
      }

      // ---- 3. the loom: heddles open the shed, the weft shoots across, the reed beats it in, the cloth advances
      const loomK = t < T.lift[0] ? ease(span(t, T.loomIn)) : 0;
      loom.setOpacity(0);
      loomArt.setOpacity(loomK);
      loom.group.position.z = 0;
      loom.setState(0, LOOM.xFell);
      loom.setWeft(LOOM.xFell, 0, 0);

      // ---- 2. at the reed the weft shuttles across and the threads lock into cloth, which flows on out
      // one pick: shed opens (0-.3) -> weft shoots across (.15-.6) -> reed beats it in (.6-.78)
      //           -> shed closes and the cloth takes one pick (.75-1). Slow first, then production speed.
      const weaving = t >= WEAVE_GO && t < T.lift[0];
      const P = picksAt(t);
      const pick = Math.floor(P);
      const ph = P - pick;
      const shed = (weaving ? ease(win(ph, 0, 0.3)) * (1 - ease(win(ph, 0.72, 1))) : 0)
        * (1 - 0.8 * ease(span(t, WEAVE_RAMP))); // at speed: a small, even flutter
      const ins = win(ph, 0.15, 0.6);
      const beat = ease(win(ph, 0.6, 0.78)) * (1 - ease(win(ph, 0.8, 0.98)));
      const d = TOW * (pick + ease(win(ph, 0.78, 1))); // cloth woven so far
      const clothOn = t >= T.cloth[0] && t < T.lift[0];
      const dissolveK = ease(span(t, DISSOLVE));
      carbon.mesh.visible = (clothOn && d > 0.001) || (t >= T.lift[0] && dissolveK < 1);
      if (clothOn) carbon.set(d, time);
      else if (t >= T.lift[0]) carbon.set(D_END, time);
      carbon.mesh.material.opacity = 1 - dissolveK;
      carbon.mesh.material.depthTest = t < T.lift[0];
      const tc = t - T.cloth[0];
      sheenLight.intensity = clothOn ? 0.7 * ease(clamp01(tc / 1.2)) : 0;
      if (t >= T.lift[0]) sheenLight.intensity = 0.8 * (1 - ease(span(t, [T.lift[0] + 0.3, T.lift[1]])));
      const fast = ease(span(t, WEAVE_RAMP)); // at speed the weft is a blur: show it as a streak only
      {
        const yarnK = t < T.lift[0] ? ease(span(t, T.loomIn)) : 0;
        // the materialise front sweeps from the light to the reed; parts appear as it reaches them
        const wipe = THREE.MathUtils.lerp(YARN_X - 0.4, LOOM.xFell + 0.6, yarnK);
        yarns.set(t < T.lift[0] ? 1 : 0, d, shed, pick, wipe);
        const up = (pick % 4 < 2 ? 1 : -1) * 0.17 * shed;
        rollers.set(t < T.lift[0] ? clamp01((wipe - (YARN_X + 0.45)) / 0.35) : 0, d, [up, -up]);
        streams.opts.yarn = yarnK;
        if (t < T.lift[0]) sheenLight.intensity = Math.max(sheenLight.intensity, 0.8 * yarnK);
      }
      // the reed beats the weft into the fell
      loomArt.lines.position.x = -0.32 * (1 - beat);
      // the weft yarn: pulled across the open shed from alternating sides, then beaten to the fell
      {
        const dir = pick % 2 ? -1 : 1;
        const head = -CLOTH_HALF + 2 * CLOTH_HALF * ins;
        const len = Math.max(0.001, head + CLOTH_HALF);
        weftYarn.visible = weaving && ins > 0 && ph < 0.95 && fast < 0.98;
        weftYarn.scale.y = len;
        weftYarn.position.set(LOOM.xFell - 0.3 + 0.3 * ease(win(ph, 0.6, 0.78)), dir * (-CLOTH_HALF + len / 2), streams.zFlow);
        weftYarnMat.opacity = 1 - fast;
        weftYarnMat.transparent = fast > 0;
        shuttleMat.uniforms.uY.value = dir * head;
        shuttleMat.uniforms.uA.value = weaving ? (ins > 0 && ins < 1 ? 1 : 0.25) * (1 - 0.6 * fast) + 0.35 * fast : 0;
        weft.position.x = weftYarn.position.x;
        weft.visible = shuttleMat.uniforms.uA.value > 0.001;
      }

      fabric.group.visible = false;
      {
        const bk = ease(span(t, [T.loomIn[0], T.loomIn[1]])) * (1 - ease(span(t, [HAND[0], HAND[1]])));
        bedMat.opacity = bk;
        beamMat.opacity = bk;
        bed.visible = bk > 0.002 && t < T.lift[0];
        beam.visible = bed.visible;
      }
      fellPlane.copy(fellLocal);
      fellPlane.applyMatrix4(part.matrixWorld);

      // =================== scene 3: the cloth wraps the UAV frame and becomes the finished aircraft ===================
      const s3 = t >= T.lift[0];
      const riseLab = ease(span(t, [T.lift[0] + 0.5, T.lift[1]]));
      const riseK = ease(span(t, T.lift));
      lab.group.visible = s3;
      lab.mats.forEach((m) => { m.opacity = m === lab.floorMat ? 1 : riseLab; });
      lab.spot.intensity = s3 ? 2.2 * riseLab : 0;
      // the frame draws itself under the floating cloth, then goes as the part cures
      const drawK = ease(span(t, [T.cut[0] - 0.3, T.cut[1] + 0.1]));
      skeleton.wire.visible = s3 && drawK > 0;
      skeleton.wire.geometry.setDrawRange(0, Math.floor((skeleton.count * drawK) / 2) * 2);
      // the real process: laser cut -> layup on the mould -> vacuum bag -> pump down -> cure -> de-bag -> finish
      // ---- cut: nose -> tail at a steady pace, carrying on past the tail while the last excess falls
      const cutV = (3.75 + 3.65) / (T.cut[1] - T.cut[0]);
      sweepU.uCutX.value = t < T.cut[0] ? 100 : 3.75 - cutV * (t - T.cut[0]);
      cloth.mesh.visible = s3 && t < T.cut[1] + 0.6;
      clothMat.alphaTest = 0.001;
      clothMat.opacity = 1;
      clothMat.depthWrite = true;
      sweepU.uDryA.value = 1;
      // ---- the frame fills in as the mould surface while the ply is cut; the ply covers it as it is laid
      sweepU.uMouldA.value = 0.24 * ease(span(t, [T.cut[0] + 0.2, T.cut[1]])) * (1 - ease(span(t, [T.drape[0] + 0.5, T.drape[1]])));
      mould.group.visible = s3 && sweepU.uMouldA.value > 0.002;
      // ---- layup: the ply comes down onto the mould
      sweepU.uSheetY.value = THREE.MathUtils.lerp(CLOTH_Y, PLAT_Y - 0.1, ease(span(t, T.drape)));
      // ---- vacuum bag: the film comes down loose over the part, the hose is connected; the pump pulls it tight
      //      in a wave running out from the port (the fabric under it tightens with it), then it's peeled off
      sweepU.uBagY.value = THREE.MathUtils.lerp(CLOTH_Y + 0.4, PLAT_Y - 0.1, ease(span(t, T.bag)));
      sweepU.uBagA.value = ease(span(t, [T.bag[0], T.bag[0] + 0.35]));
      const vacP = span(t, T.vacuum);
      sweepU.uVacR.value = t < T.vacuum[0] ? -1 : -0.3 + 7.6 * ease(vacP);
      sweepU.uBagLift.value = ease(span(t, T.debag));
      bag.group.visible = s3 && t >= T.bag[0] && t < T.debag[1];
      const hoseK = ease(span(t, [T.bag[0] + 0.25, T.vacuum[0]]));
      const hoseA = 1 - ease(span(t, [T.debag[0], T.debag[0] + 0.35]));
      port.visible = s3 && hoseK > 0 && hoseA > 0;
      hose.visible = port.visible;
      hose.geometry.setDrawRange(0, Math.floor((hose.geometry.index.count * hoseK) / 3) * 3);
      portMat.opacity = hoseA * ease(span(t, [T.bag[0] + 0.2, T.bag[0] + 0.45]));
      hoseMat.opacity = hoseA;
      port.position.y = portPos.y + 1.2 * sweepU.uBagLift.value ** 2;
      // ---- cure: the line turns the dry fabric into glossy laminate
      const cureP = span(t, T.cure);
      sweepU.uCureX.value = t < T.cure[0] ? 100 : THREE.MathUtils.lerp(3.8, -3.9, ease(cureP));
      // ---- finish: clear coat + livery, fitted out (canopy glass, gear, propeller)
      const finP = span(t, T.finish);
      sweepU.uSweep.value = t < T.finish[0] ? 100 : THREE.MathUtils.lerp(3.85, -3.95, ease(finP));
      dry.group.visible = s3 && t >= T.cut[0] && finP < 1;
      dryRefl.group.visible = false;
      uav.visible = s3 && t >= T.finish[0];
      uavRefl.group.visible = uav.visible;
      // the frame is covered by the ply as it forms; then it's gone
      skeleton.wire.visible = skeleton.wire.visible && t < T.drape[1];
      wireMat.opacity = 0.85 * (1 - ease(span(t, [T.drape[0] + 0.4, T.drape[1]])));
      // cure light rides the line
      cureLight.color.setRGB(0.75, 0.62, 1.0);
      cureLight.position.set(sweepU.uCureX.value, 1.0, 0.5);
      cureLight.intensity = s3 && cureP > 0 && cureP < 1 ? 10 * Math.sin(Math.PI * cureP) : 0;
      // shadow: soft under the part; tight tyre contact once it stands on its gear
      lab.shadowMat.opacity = s3 ? 0.6 * riseLab : 0;
      lab.contactMat.opacity = 0.9 * ease(span(t, [T.finish[0] + 0.4, T.finish[1]]));
      // propeller: spins up after the fit-out; the blades blur into a disc
      {
        const tt = Math.max(0, t - (T.finish[1] - 0.3));
        const ang = 0 * tt; // the propeller stays still
        const spd = (70 * (tt * tt + 1.8 * tt)) / ((tt + 0.9) ** 2);
        uavParts.prop.rotation.x = ang;
        uavRefl.prop.rotation.x = ang;
        const blur = 0 * spd;
        [finishMats.blade, reflMats.blade].forEach((m) => {
          if (!m) return;
          m.opacity = (m === finishMats.blade ? 1 : 0.16) * (1 - 0.94 * blur);
          m.transparent = true;
          m.depthWrite = blur < 0.5;
        });
        discMat.opacity = 0.28 * blur;
      }

      // ---- scene 3 camera: from straight above the cloth (screen full of carbon) rise to a high three-quarter view,
      //      drift round while it wraps, then glide down to a low three-quarter front hero shot
      if (s3) {
        // portrait: look more along the span (the wings foreshorten) and come closer, so the aircraft fills the screen
        const portrait = clamp01((1.2 - camera.aspect) / 0.7);
        const fit = Math.pow(Math.max(1, 1.55 / camera.aspect), 0.85 - 0.12 * portrait);
        const heroK = ease(span(t, [T.reveal[0] - 0.6, T.reveal[1] + 0.3]));
        const az = THREE.MathUtils.lerp(0.95, 0.56, heroK) + 0.12 * span(t, [T.lift[0], T.reveal[0]]) - 0.06 * span(t, [T.reveal[1], END]) + 0.1 * portrait;
        const el = THREE.MathUtils.lerp(0.7, 0.24, heroK);
        const wide = clamp01((camera.aspect - 1.85) / 0.5); // short, wide windows: a little smaller so the fin clears the headline
        const R = fit * THREE.MathUtils.lerp(12.5, (11.2 + 0.6 * portrait + 1.6 * wide) * (1 - 0.04 * portrait), heroK) * (1 - 0.06 * ease(span(t, T.drape))) * (1 - 0.13 * Math.sin(Math.PI * span(t, [T.bag[0], T.cure[1]])));
        const tgtY = THREE.MathUtils.lerp(0.3, -0.45, heroK);
        camOrbit.set(R * Math.cos(el) * Math.sin(az), R * Math.sin(el) + tgtY, R * Math.cos(el) * Math.cos(az));
        // start exactly where scene 2 ended (its camera is still computed above), then rise and swing round
        camFront.copy(camera.position);
        camera.position.lerpVectors(camFront, camOrbit, riseK);
        lookAt.lerp(tmpP.set(0, tgtY, 0), riseK);
        camera.up.lerp(tmpP.set(0, 1, 0), ease(span(t, [T.lift[0], T.lift[0] + 1.2]))).normalize();
        camera.lookAt(lookAt);
        fog.near = 200;
        fog.far = 400;
      }
      // hero framing: the aircraft drops into the lower part of the frame so the headline has clear space above it
      {
        const frameK = s3 ? ease(span(t, [T.reveal[0], T.reveal[1] + 0.4])) : 0;
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        const offY = (camera.aspect < 1 ? 0.05 + 0.1 * clamp01((camera.aspect - 0.46) / 0.15) : 0.25) * frameK;
        if (offY > 0.0005) camera.setViewOffset(w, h, 0, -offY * h, w, h);
        else if (camera.view && camera.view.enabled) camera.clearViewOffset();
        grainPass.uniforms.uFocus.value = 0.5 - offY;
        grainPass.uniforms.uTilt.value = 0.85 * frameK;
        grainPass.uniforms.uVig.value = s3 ? 0.35 * riseLab : 0;
        grainPass.uniforms.uTime.value = time;
      }

      // scene 2: low, moody light so the carbon reads black with highlights (full lights again for the lab)
      {
        const dim = 0.82 * ease(span(t, T.top));
        key.intensity = 2.4 * (1 - dim);
        rim.intensity = 4.5;
        rim2.intensity = 1.4;
        rim.intensity *= 1 - dim;
        rim2.intensity *= 1 - dim;
        scene.environmentIntensity = 0.95 * (1 - 0.6 * dim);
        // scene 3 studio: low-key, white rims from behind, a soft key from above
        const st = ease(span(t, [T.lift[0] + 0.3, T.lift[1]])); // the studio light comes up as the camera rises
        key.intensity *= 1 - st;
        rim.intensity *= 1 - st;
        rim2.intensity *= 1 - st;
        studioRimL.intensity = 3.2 * st;
        studioRimR.intensity = 2.4 * st;
        studioKey.intensity = 1.0 * st;
        scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, 0.9, st);
        scene.environment = t >= T.lift[0] + 0.8 ? studioEnv : envTex;
      }

      // ---- 2. engineering callouts follow their anchor on screen
      {
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        camera.updateMatrixWorld();
        const cutAt = THREE.MathUtils.clamp(sweepU.uCutX.value, -3.0, 3.05);
        const cureAt = THREE.MathUtils.clamp(sweepU.uCureX.value, -2.9, 3.0);
        const anchor3 = (key) => {
          if (key === 'cut') return tmpA.set(cutAt, CLOTH_Y, -fusHalfWidth(cutAt));
          if (key === 'bag') return tmpA.set(0.2, (topAt(0.2, -2.3) || 0) + 0.13, -2.3);
          if (key === 'vac') return tmpA.copy(portPos).setY(portPos.y + 0.24);
          if (key === 'cure') return tmpA.set(cureAt, (topAt(cureAt, 0) || 0) + 0.04, 0);
          return tmpA.set(0.5, (topAt(0.5, 3.3) || 0) + 0.02, 3.3);
        };
        CALLOUTS.forEach(([, , [w0, w1], key], i) => {
          const el = calloutRefs.current[i];
          if (!el) return;
          const k = ease(clamp01((t - w0) / 0.3)) * (1 - ease(clamp01((t - (w1 - 0.3)) / 0.3)));
          if (k <= 0.001) { el.style.opacity = '0'; return; }
          if (key) {
            cP.copy(anchor3(key)).project(camera);
            if (key === 'vac') {
              const em = el.querySelector('em');
              const bar = 0.95 * ease(vacP);
              if (em) em.textContent = `\u2212${bar.toFixed(2)} bar \u00b7 ${vacP >= 1 ? 'consolidated' : 'pumping down'}`;
            }
          } else part.localToWorld(cP.copy(calloutAt[i])).project(camera);
          const sx = (cP.x * 0.5 + 0.5) * w;
          const sy = (0.5 - cP.y * 0.5) * h;
          const off = cP.z > 1 || sx < 8 || sx > w - 8 || sy < 70 || sy > h - 8;
          el.style.opacity = off ? '0' : String(k);
          el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
          el.classList.toggle('is-left', sx > w * (w < 700 ? 0.45 : 0.6));
        });
      }

      // the headline shows at the end of the film, and goes again when the film is scrolled back
      const nowDone = t >= T.reveal[1] + 0.1;
      if (nowDone !== finished) {
        finished = nowDone;
        setDone(nowDone);
        finishRef.current?.(nowDone);
      }
      composer.render();
    };

    let raf;
    let running = false;
    const sceneRange = SCENES[new URLSearchParams(window.location.search).get('scene')];
    let story = sceneRange ? sceneRange[0] : 0;
    // on load the bonds form on their own (real time); scrolling takes over once the lattice is complete
    const GROW_END = T.grow[1];
    let intro = 0;
    let time = 0;
    let last = 0;
    // scroll-driven: the page scroll through the hero runway sets the story time (eased, so it glides)
    const STORY_LEN = T.reveal[1] + 0.4;
    const scrollProgress = () => {
      const el = scrollRef?.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const dist = el.offsetHeight - window.innerHeight;
      return dist > 0 ? clamp01(-r.top / dist) : 1;
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      time += dt;
      const sp = sceneRange ? null : scrollProgress();
      if (sp !== null) {
        // the bond formation plays by itself from the first atom; the scroll then drives the rest.
        // the last part of the runway holds the finished shot + headline
        intro = Math.min(GROW_END, intro + dt);
        const scrollT = GROW_END + Math.min(1, sp / 0.84) * (STORY_LEN - GROW_END);
        const target = sp > 0.0005 ? Math.max(intro, scrollT) : intro;
        if (target === intro && story <= intro + 0.002) story = intro;
        else {
          story += (target - story) * (1 - Math.exp(-dt * 2));
          if (Math.abs(target - story) < 0.002) story = target;
        }
        if (cueRef.current) cueRef.current.style.opacity = String(1 - clamp01(sp * 25));
      } else {
        if (skipRef.current) { skipRef.current = false; story = Math.max(story, T.reveal[1] + 0.05); }
        if (playRef.current) story = Math.min(END + 1, story + dt);
      }
      if (sceneRange && story > sceneRange[1]) story = sceneRange[0];
      frame(story, time);
      if (running) raf = requestAnimationFrame(loop);
    };

    const still = reduce || lowPower;
    if (still) {
      // no film: the runway collapses to a normal hero
      if (scrollRef?.current) scrollRef.current.classList.add('is-still');
      frame(END + 1, 0);
      setDone(true);
      finishRef.current?.();
    }

    const io = new IntersectionObserver(([entry]) => {
      if (still) return;
      if (entry.isIntersecting && !running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!entry.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(mount);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
      loom.dispose();
      streams.dispose();
      carbon.dispose();
      yarns.dispose();
      rollers.dispose();
      weftYarnMat.dispose();
      loomArt.dispose();
      shuttleMat.dispose();
      hazeTex.dispose();
      hazeMat.dispose();
      [graphite, bondLight, cloudMat, warpMat, weftMat, clothMat, membraneMat, carbonMat, wireMat, ...lab.mats].forEach((m) => m.dispose());
      twillSolid.dispose();
      twill.dispose();
      envTex.dispose();
      studioEnv.dispose();
      dryMat.dispose();
      cutMask.dispose();
      discTex.dispose();
      brushTex.dispose();
      lab.shadowMat.map.dispose();
      lab.contactMat.map.dispose();
      hiddenMat.dispose();
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className={`hero-forge ${done ? 'is-done' : ''} ${className}`}>
      <div ref={mountRef} className="hero-forge__canvas" aria-hidden="true" />
      {!done && (
        <div className="hero-forge__callouts" aria-hidden="true">
          {CALLOUTS.map(([title, detail], i) => (
            <div key={title} ref={(el) => { calloutRefs.current[i] = el; }} className="hero-forge__callout">
              <span className="hf-dot" />
              <span className="hf-line" />
              <span className="hf-label">
                <b>{title}</b>
                <em>{detail}</em>
              </span>
            </div>
          ))}
        </div>
      )}
      {!done && scrollRef && (
        <div ref={cueRef} className="hero-forge__scroll-cue" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
      )}
    </div>
  );
}
