// Minimal .glb loader for our assets: static pieces, skinned characters and their animations.
import { M } from './engine.js';

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

export async function loadGLB(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  const buf = await res.arrayBuffer(), view = new DataView(buf);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLength)));
  const bin = buf.slice(28 + jsonLength);
  const glb = { json, bin, image: null };
  if (json.images?.length) {
    const bv = json.bufferViews[json.images[0].bufferView];
    glb.image = await createImageBitmap(new Blob([new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength)], { type: json.images[0].mimeType }));
  }
  return glb;
}

function read(glb, index) {
  const a = glb.json.accessors[index], bv = glb.json.bufferViews[a.bufferView];
  const n = SIZES[a.type], T = TYPES[a.componentType], size = T.BYTES_PER_ELEMENT;
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n*size;
  const out = new Float32Array(a.count*n), view = new DataView(glb.bin);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  const scale = a.normalized ? 1/NORM[a.componentType] : 1;
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i*n+k] = view[get](start + i*stride + k*size, true)*scale;
  return out;
}

const srgb = v => Math.pow(v, 1/2.2);
function material(glb, index) {
  const m = glb.json.materials[index], p = m.pbrMetallicRoughness || {};
  const base = (p.baseColorFactor || [1,1,1,1]).slice(0, 3).map(srgb);
  const textured = !!p.baseColorTexture;
  const strength = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
  const e = m.emissiveFactor || [0,0,0];
  const lit = strength > 1.5 && Math.max(...e) > 0.1 && !textured;   // lamps, glow strips, sign letters
  return {
    color: lit ? e.map(srgb) : base,
    glow: lit ? Math.min(0.9, strength*0.15) : 0,
    gloss: Math.max(0.05, 1 - (p.roughnessFactor ?? 0.6)),
    metal: (p.metallicFactor ?? 0) > 0.5 || m.name === 'Gold_Dome' ? 1 : 0,
    textured,
    tint: /^(Suit_White|Skirt)$/.test(m.name),
  };
}

export function nodeMatrix(n) {
  if (n.matrix) return new Float32Array(n.matrix);
  return compose(n.translation || [0,0,0], n.rotation || [0,0,0,1], n.scale || [1,1,1]);
}
function compose([tx,ty,tz], [x,y,z,w], [sx,sy,sz]) {
  return new Float32Array([
    (1-2*(y*y+z*z))*sx, 2*(x*y+z*w)*sx, 2*(x*z-y*w)*sx, 0,
    2*(x*y-z*w)*sy, (1-2*(x*x+z*z))*sy, 2*(y*z+x*w)*sy, 0,
    2*(x*z+y*w)*sz, 2*(y*z-x*w)*sz, (1-2*(x*x+y*y))*sz, 0,
    tx, ty, tz, 1]);
}

// Vertex layout: position 3, normal 3, colour+glow 4, gloss/metal/flag 3, uv 2 (+ joints 4, weights 4)
function pushPrimitive(glb, prim, matrix, out, skinned) {
  const pos = read(glb, prim.attributes.POSITION), nrm = read(glb, prim.attributes.NORMAL);
  const uv = prim.attributes.TEXCOORD_0 != null ? read(glb, prim.attributes.TEXCOORD_0) : null;
  const joints = skinned ? read(glb, prim.attributes.JOINTS_0) : null;
  const weights = skinned ? read(glb, prim.attributes.WEIGHTS_0) : null;
  const idx = prim.indices != null ? read(glb, prim.indices) : null;
  const mat = material(glb, prim.material), count = idx ? idx.length : pos.length/3;
  const m = matrix;
  // normals need the inverse scale
  const s = m && [0,4,8].map(c => m[c]**2 + m[c+1]**2 + m[c+2]**2);
  for (let j = 0; j < count; j++) {
    const i = idx ? idx[j] : j;
    let p = [pos[i*3], pos[i*3+1], pos[i*3+2]], n = [nrm[i*3], nrm[i*3+1], nrm[i*3+2]];
    if (m) {
      p = [0,1,2].map(r => m[r]*p[0] + m[4+r]*p[1] + m[8+r]*p[2] + m[12+r]);
      n = [0,1,2].map(r => m[r]*n[0]/s[0] + m[4+r]*n[1]/s[1] + m[8+r]*n[2]/s[2]);
      const l = Math.hypot(...n) || 1; n = n.map(v => v/l);
    }
    out.push(...p, ...n, ...mat.color, mat.glow, mat.gloss, mat.metal,
      mat.textured ? 1 : mat.tint ? 2 : 0, uv ? uv[i*2] : 0, uv ? uv[i*2+1] : 0);
    if (skinned) out.push(joints[i*4], joints[i*4+1], joints[i*4+2], joints[i*4+3], weights[i*4], weights[i*4+1], weights[i*4+2], weights[i*4+3]);
  }
}

// Bake one named piece of a scene (its children, not its own placement) into a single mesh
export function piece(glb, name) {
  const { nodes, meshes } = glb.json;
  const root = nodes.find(n => n.name === name);
  if (!root) throw new Error(`Missing piece ${name}`);
  const out = [];
  const walk = (n, parent) => {
    if (n.mesh != null) for (const p of meshes[n.mesh].primitives) pushPrimitive(glb, p, parent, out, false);
    for (const c of n.children || []) walk(nodes[c], M.mul(parent, nodeMatrix(nodes[c])));
  };
  walk(root, M.ident());
  return new Float32Array(out);
}

export class Character {
  constructor(glb) {
    const { nodes, meshes, skins, animations } = glb.json;
    const meshNode = nodes.find(n => n.mesh != null && n.skin != null);
    const out = [];
    for (const p of meshes[meshNode.mesh].primitives) pushPrimitive(glb, p, null, out, true);
    this.data = new Float32Array(out);
    this.nodes = nodes;
    this.joints = skins[meshNode.skin].joints;
    this.inverse = read(glb, skins[meshNode.skin].inverseBindMatrices);
    const children = new Set(nodes.flatMap(n => n.children || []));
    this.roots = nodes.map((_, i) => i).filter(i => !children.has(i));
    this.clips = {};
    for (const a of animations) {
      const channels = a.channels.map(c => {
        const s = a.samplers[c.sampler];
        return { node: c.target.node, path: c.target.path, step: s.interpolation === 'STEP', t: read(glb, s.input), v: read(glb, s.output) };
      });
      this.clips[a.name] = { channels, length: Math.max(...channels.map(c => c.t[c.t.length-1])) };
    }
  }
  sample(name, time, once) {
    const clip = this.clips[name] || this.clips.Idle;
    const t = once ? Math.min(time, clip.length) : time % clip.length;
    const pose = this.nodes.map(n => ({ translation: n.translation || [0,0,0], rotation: n.rotation || [0,0,0,1], scale: n.scale || [1,1,1] }));
    for (const c of clip.channels) {
      const n = c.path === 'rotation' ? 4 : 3, last = c.t.length - 1;
      let i = 0; while (i < last && c.t[i+1] <= t) i++;
      const j = Math.min(i+1, last);
      const k = c.step || i === j ? 0 : Math.max(0, (t - c.t[i])/(c.t[j] - c.t[i]));
      pose[c.node][c.path] = mix(c.v.subarray(i*n, i*n+n), c.v.subarray(j*n, j*n+n), k, n === 4);
    }
    return pose;
  }
  // bend: { boneName: forwardAngle or [forwardAngle, sidewaysAngle] } (used for sitting)
  matrices(pose, bend, out) {
    const world = [];
    const walk = (i, parent) => {
      const p = pose[i];
      let m = M.mul(parent, compose(p.translation, p.rotation, p.scale));
      const turn = bend?.[this.nodes[i].name];
      if (turn) {
        const [forward, out = 0] = [].concat(turn), [x, y, z] = [m[12], m[13], m[14]];
        m = M.mul(M.mul(M.trs(x, y, z, 1, 1, 1, 0, forward, out), M.trs(-x, -y, -z, 1, 1, 1)), m);
      }
      world[i] = m;
      for (const c of this.nodes[i].children || []) walk(c, m);
    };
    for (const r of this.roots) walk(r, M.ident());
    this.joints.forEach((node, k) => out.set(M.mul(world[node], this.inverse.subarray(k*16, k*16+16)), k*16));
    return out;
  }
}

function mix(a, b, k, quat) {
  const sign = quat && a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3] < 0 ? -1 : 1;
  const r = Array.from(a, (v, i) => v + (b[i]*sign - v)*k);
  if (quat) { const l = Math.hypot(...r) || 1; return r.map(v => v/l); }
  return r;
}

// An animated person: remembers its clip and fades smoothly into the next one
export class Actor {
  constructor(skin, character, tint = [1,1,1]) {
    Object.assign(this, { skin, character, tint, clip: 'Idle', time: 0, fade: 1, from: null, pose: null });
    this.joints = new Float32Array(character.joints.length*16);
  }
  animate(clip, dt, rate = 1, once = false, bend = null) {
    if (clip !== this.clip) { this.from = this.pose; this.fade = 0; this.clip = clip; this.time = 0; }
    this.time += dt*rate; this.fade = Math.min(1, this.fade + dt/0.18);
    let pose = this.character.sample(clip, this.time, once);
    if (this.from && this.fade < 1) pose = pose.map((p, i) => ({
      translation: mix(this.from[i].translation, p.translation, this.fade),
      rotation: mix(this.from[i].rotation, p.rotation, this.fade, true),
      scale: mix(this.from[i].scale, p.scale, this.fade) }));
    this.pose = pose;
    this.character.matrices(pose, bend, this.joints);
  }
}
