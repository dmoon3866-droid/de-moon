// Characters, vehicles, the cat and buildings, assembled from simple shapes.
import { M, MAT } from './engine.js';

// Returns a helper that places parts relative to an origin turned by ry
export function placer(r, set, x, y, z, ry) {
  const root = M.trs(x, y, z, 1, 1, 1, ry);
  return (mesh, px, py, pz, sx, sy, sz, color, kind = 0, gloss = 0.2, rx = 0, rz = 0, yaw = 0) =>
    r.add(set, mesh, M.mul(root, M.trs(px, py, pz, sx, sy, sz, yaw, rx, rz)), color, kind, gloss);
}

export function person(r, set, x, y, z, ry, look, phase = 0, amount = 0, seated = false) {
  const P = placer(r, set, x, y, z, ry);
  const { suit, skin = [0.33, 0.19, 0.11], hijab, dress } = look;
  const swing = Math.sin(phase) * 0.7 * amount;
  for (const s of [-1, 1]) {
    const a = seated ? -1.4 : swing * s;               // hip angle
    P('cyl', s*0.15, 0.92 - Math.cos(a)*0.42, -Math.sin(a)*0.42, 0.2, 0.86, 0.2, dress ? skin : suit, MAT.plain, 0.5, a);
    P('box', s*0.15, 0.95 - Math.cos(a)*0.9, -Math.sin(a)*0.9 + 0.07, 0.2, 0.12, 0.36, [0.85,0.87,0.93], MAT.metal, 0.7, a*0.4);
    const b = seated ? -0.9 : -swing * s;              // shoulder angle
    P('cyl', s*0.39, 1.5 - Math.cos(b)*0.33, -Math.sin(b)*0.33, 0.14, 0.68, 0.14, suit, MAT.plain, 0.6, b, s*0.1);
    P('sphere', s*0.42, 1.5 - Math.cos(b)*0.69, -Math.sin(b)*0.69, 0.14, 0.14, 0.14, skin);
  }
  P('cyl', 0, 1.24, 0, 0.54, 0.64, 0.34, suit, MAT.plain, 0.75);
  P('sphere', 0, 1.52, 0, 0.66, 0.3, 0.36, suit, MAT.plain, 0.75);
  if (dress) P('cone', 0, 0.68, 0, 0.72, 1.15, 0.52, suit, MAT.plain, 0.75);
  else P('cyl', 0, 0.93, 0, 0.5, 0.12, 0.32, [0.1,0.1,0.12]);
  P('cyl', 0, 1.66, 0, 0.14, 0.16, 0.14, skin);
  P('sphere', 0, 1.88, 0, 0.36, 0.42, 0.38, skin, MAT.plain, 0.25);
  for (const s of [-1, 1]) P('sphere', s*0.075, 1.9, 0.17, 0.045, 0.045, 0.03, [0.02,0.02,0.02], MAT.plain, 0.9);
  if (hijab) {
    P('sphere', 0, 1.95, -0.05, 0.47, 0.45, 0.45, hijab, MAT.plain, 0.6);
    P('cone', 0, 1.62, -0.11, 0.55, 0.55, 0.32, hijab, MAT.plain, 0.6);
  } else P('sphere', 0, 1.97, -0.03, 0.39, 0.3, 0.4, [0.03,0.025,0.02], MAT.plain, 0.1);
}

export function cat(r, set, x, y, z, ry, phase = 0) {
  const P = placer(r, set, x, y, z, ry);
  const white = [0.92,0.9,0.86], brown = [0.55,0.27,0.07], black = [0.04,0.035,0.03];
  P('sphere', 0, 0.38, 0, 0.36, 0.34, 0.66, white);
  P('sphere', 0.05, 0.45, -0.12, 0.33, 0.25, 0.34, brown);
  P('sphere', -0.07, 0.46, 0.1, 0.27, 0.22, 0.3, black);
  P('sphere', 0, 0.62, 0.33, 0.32, 0.3, 0.3, white);
  P('sphere', 0.08, 0.68, 0.31, 0.19, 0.18, 0.27, brown);
  P('sphere', -0.08, 0.68, 0.31, 0.19, 0.18, 0.27, black);
  for (const s of [-1, 1]) {
    P('cone', s*0.1, 0.81, 0.31, 0.12, 0.16, 0.1, s > 0 ? brown : black);
    P('sphere', s*0.065, 0.64, 0.47, 0.05, 0.055, 0.03, [0.55,0.85,0.2], MAT.glow);
    for (const e of [-1, 1]) {
      const a = Math.sin(phase + (s*e > 0 ? 0 : Math.PI)) * 0.3;
      P('cyl', s*0.11, 0.16, e*0.2, 0.09, 0.32, 0.09, white, MAT.plain, 0.1, a);
    }
  }
  for (let i = 0; i < 6; i++)
    P('sphere', Math.sin(phase*0.5 + i*0.5)*0.03*i, 0.42 + i*0.085, -0.34 - i*0.035, 0.11, 0.13, 0.11, [black, brown, white][i % 3]);
}

export function vehicle(r, set, x, y, z, ry, v, spin = 0) {
  const P = placer(r, set, x, y, z, ry);
  const c = v.color, tyre = [0.02,0.02,0.025], glass = [0.03,0.08,0.16], chrome = [0.75,0.78,0.85];
  const wheel = (px, pz, d) => {
    P('cyl', px, d/2, pz, d, 0.34, d, tyre, MAT.plain, 0.1, 0, Math.PI/2);
    P('cyl', px, d/2, pz, d*0.6, 0.37, d*0.6, chrome, MAT.metal, 0.9, 0, Math.PI/2);
    P('box', px, d/2, pz, 0.39, d*0.55, 0.07, tyre, MAT.plain, 0.1, spin);
  };
  if (v.type === 'bus') {
    P('box', 0, 1.65, 0, 2.5, 2.2, 7, c, MAT.metal, 0.8); P('box', 0, 2.85, 0, 2.4, 0.22, 6.6, chrome, MAT.metal, 0.9);
    P('box', 0, 2.1, 0, 2.56, 0.85, 6, glass, MAT.plain, 1); P('box', 0, 1.9, 3.52, 2.2, 1.2, 0.06, glass, MAT.plain, 1);
    for (const s of [-1, 1]) { wheel(s*1.22, 2.3, 1); wheel(s*1.22, -2.3, 1); P('box', s*0.8, 0.85, 3.55, 0.45, 0.18, 0.08, [0.9,0.95,1], MAT.glow); }
    return;
  }
  if (v.type === 'train') {
    for (const [i, at] of [0, -7.4].entries()) {
      P('box', 0, 1.9, at, 2.7, 2.6, 7, i ? [0.85,0.87,0.92] : c, MAT.metal, 0.9); P('box', 0, 2.25, at, 2.76, 0.9, 5.8, glass, MAT.plain, 1);
      P('box', 0, 1.2, at, 2.74, 0.16, 7, [0.2,0.6,1], MAT.glow);
      for (const s of [-1, 1]) for (const e of [-2.4, 2.4]) wheel(s*1.1, at + e, 0.8);
    }
    P('sphere', 0, 1.9, 3.5, 2.6, 2.4, 2.2, c, MAT.metal, 0.9); P('sphere', 0, 2.4, 4.2, 1.6, 0.9, 0.8, glass, MAT.plain, 1);
    return;
  }
  if (v.type === 'heli') {
    P('sphere', 0, 1.7, 0.2, 2.4, 2.1, 3.6, c, MAT.metal, 0.9); P('sphere', 0, 1.85, 1.3, 2, 1.5, 1.7, glass, MAT.plain, 1);
    P('box', 0, 1.9, -2.8, 0.45, 0.45, 3, c, MAT.metal, 0.9); P('box', 0, 2.5, -4.2, 0.12, 1.4, 0.6, c, MAT.metal, 0.9);
    P('cyl', 0, 2.95, 0, 0.25, 0.5, 0.25, chrome, MAT.metal);
    for (const a of [0, Math.PI/2]) P('box', 0, 3.2, 0, 7.2, 0.06, 0.34, tyre, MAT.plain, 0.3, 0, 0, spin*5 + a);
    for (const s of [-1, 1]) { P('box', s*1.1, 0.25, 0.2, 0.16, 0.12, 3.4, chrome, MAT.metal); P('box', s*0.9, 0.7, 0.2, 0.1, 0.9, 0.1, chrome, MAT.metal); }
    return;
  }
  if (v.type === 'jet' || v.type === 'ship') {
    const ship = v.type === 'ship';
    P('sphere', 0, 1.8, 0, ship ? 3 : 2, ship ? 2.6 : 1.9, 9, c, MAT.metal, 0.9); P('sphere', 0, 2.4, 2.6, 1.3, 0.9, 2, glass, MAT.plain, 1);
    for (const s of [-1, 1]) {
      P('box', s*(ship ? 2.2 : 2.9), 1.6, -0.8, ship ? 2.4 : 4.4, 0.18, ship ? 3 : 1.8, c, MAT.metal, 0.9, 0, 0, s*0.35);
      P('box', s*1.4, 2, -3.8, 1.8, 0.12, 0.9, c, MAT.metal, 0.9);
      P('sphere', s*0.75, 1.7, -4.4, 0.7, 0.7, 0.9, ship ? [1,0.55,0.15] : [0.35,0.75,1], MAT.glow);
      P('box', s*0.9, 0.5, -0.5, 0.14, 1, 0.14, chrome, MAT.metal);
    }
    P('box', 0, 3.1, -3.6, 0.14, 1.8, 1.4, ship ? [0.95,0.25,0.3] : [0.2,0.4,0.9], MAT.metal, 0.9);
    return;
  }
  if (v.type === 'police' || v.type === 'taxi') {
    vehicle(r, set, x, y, z, ry, { type: 'suv', color: v.color }, spin);
    if (v.type === 'taxi') { P('box', 0, 2.6, -0.4, 0.8, 0.34, 0.4, [1,0.9,0.3], MAT.glow); return; }
    P('box', 0, 0.82, 0, 2.02, 0.28, 3.2, [0.95,0.96,1], MAT.plain, 0.6);
    const flash = Math.floor(spin*2) % 2;
    P('box', -0.3, 2.62, -0.4, 0.55, 0.2, 0.34, flash ? [1,0.1,0.1] : [0.35,0.03,0.03], MAT.glow);
    P('box', 0.3, 2.62, -0.4, 0.55, 0.2, 0.34, flash ? [0.03,0.08,0.35] : [0.15,0.35,1], MAT.glow);
    return;
  }
  if (v.type === 'horse') {
    P('sphere', 0, 1.15, 0, 0.75, 0.8, 1.7, c);
    P('cyl', 0, 1.6, 0.75, 0.34, 0.9, 0.34, c, MAT.plain, 0.2, 0.6);
    P('sphere', 0, 2.0, 1.12, 0.34, 0.34, 0.7, c);
    P('box', 0, 1.8, 0.66, 0.1, 0.85, 0.2, tyre, MAT.plain, 0.1, 0.6);
    P('cone', 0, 1.05, -1.0, 0.25, 0.9, 0.25, tyre, MAT.plain, 0.1, 0.4);
    P('box', 0, 1.56, -0.1, 0.7, 0.1, 0.6, [0.4,0.05,0.08], MAT.plain, 0.4);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const a = Math.sin(spin + (s*e > 0 ? 0 : Math.PI)) * 0.45;
      P('cyl', s*0.25, 0.45, e*0.55 - Math.sin(a)*0.4, 0.18, 0.95, 0.18, c, MAT.plain, 0.2, a);
    }
    return;
  }
  if (v.type === 'bike') {
    wheel(0, 0.85, 0.75); wheel(0, -0.8, 0.75);
    P('sphere', 0, 0.8, 0.15, 0.42, 0.45, 1.1, c, MAT.metal, 0.9);
    P('box', 0, 0.85, -0.45, 0.34, 0.16, 0.8, tyre, MAT.plain, 0.3);
    P('cyl', 0, 0.9, 0.78, 0.1, 0.9, 0.1, chrome, MAT.metal, 0.9, -0.35);
    P('cyl', 0, 1.32, 0.62, 0.07, 0.85, 0.07, chrome, MAT.metal, 0.9, 0, Math.PI/2);
    P('sphere', 0, 1.08, 0.86, 0.22, 0.22, 0.18, [1,0.95,0.7], MAT.glow);
    return;
  }
  const sport = v.type === 'sport', tall = v.type === 'jeep' || v.type === 'suv';
  const h = sport ? 0.48 : 0.68, base = sport ? 0.55 : 0.75;
  P('box', 0, base, 0, 1.95, h, 4.1, c, MAT.metal, 0.9);
  P('cyl', 0, base, 2.05, h, 1.95, 0.8, c, MAT.metal, 0.9, 0, Math.PI/2);
  P('cyl', 0, base, -2.05, h, 1.95, 0.6, c, MAT.metal, 0.9, 0, Math.PI/2);
  const cabTop = base + h/2;
  if (v.type === 'pickup') {
    P('box', 0, cabTop + 0.42, 0.45, 1.8, 0.84, 1.5, glass, MAT.plain, 1);
    P('box', 0, cabTop + 0.88, 0.4, 1.86, 0.14, 1.5, c, MAT.metal, 0.9);
    for (const s of [-1, 1]) P('box', s*0.9, cabTop + 0.22, -1.25, 0.15, 0.44, 1.6, c, MAT.metal, 0.9);
    P('box', 0, cabTop + 0.22, -2.02, 1.95, 0.44, 0.12, c, MAT.metal, 0.9);
  } else {
    const len = sport ? 1.8 : tall ? 2.7 : 2.1, ch = sport ? 0.5 : tall ? 0.8 : 0.66;
    P('sphere', 0, cabTop, -0.25, 1.82, ch*2, len*(sport || !tall ? 1.3 : 1), glass, MAT.plain, 1);
    if (tall) { P('box', 0, cabTop + ch*0.4, -0.4, 1.75, ch*0.8, len*0.8, glass, MAT.plain, 1);
      P('box', 0, cabTop + ch*0.85, -0.4, 1.8, 0.16, len*0.85, c, MAT.metal, 0.9); }
    if (sport) P('box', 0, cabTop + 0.3, -2.0, 1.8, 0.08, 0.45, c, MAT.metal, 0.9);
  }
  for (const s of [-1, 1]) {
    wheel(s*0.98, 1.35, 0.85); wheel(s*0.98, -1.35, 0.85);
    P('box', s*0.65, base + 0.08, 2.4, 0.42, 0.14, 0.12, [0.75,0.9,1], MAT.glow);
    P('box', s*0.65, base + 0.08, -2.33, 0.42, 0.14, 0.08, [1,0.08,0.05], MAT.glow);
    if (sport) P('box', s*0.99, 0.36, 0, 0.05, 0.07, 2.0, [0.2,0.5,1], MAT.glow);
  }
}

export function house(r, set, x, z, id, color) {
  const size = { starter: [10, 8, 4], cottage: [13, 10, 4.5], mansion: [18, 13, 7], palace: [26, 18, 11], crater: [13, 10, 5], cliff: [12, 11, 6] }[id];
  const [w, d, h] = size, walls = [];
  const P = placer(r, set, x, 0, z, 0);
  const trim = id === 'palace' || id === 'crater' ? [0.95,0.72,0.2] : [0.82,0.85,0.92];
  const wall = (px, pz, sx, sz) => {
    P('box', px, h/2, pz, sx, h, sz, color, id === 'starter' ? MAT.plain : MAT.windows, 0.4);
    P('box', px, h + 0.15, pz, sx + 0.2, 0.3, sz + 0.2, trim, MAT.metal, 0.8);
    walls.push({ x0: x+px-sx/2, x1: x+px+sx/2, z0: z+pz-sz/2, z1: z+pz+sz/2, h });
  };
  P('box', 0, 0.04, 0, w, 0.08, d, [0.36,0.24,0.18], MAT.tiles, 0.5);
  wall(0, -d/2, w, 0.4); wall(-w/2, 0, 0.4, d); wall(w/2, 0, 0.4, d);
  const side = (w - 3) / 2;                       // front wall with a door gap
  wall(-1.5 - side/2, d/2, side, 0.4); wall(1.5 + side/2, d/2, side, 0.4);
  P('box', 0, h - 0.25, d/2, 3, 0.5, 0.45, trim, MAT.metal, 0.8);
  P('box', 0, 0.1, d/2 + 1, 4, 0.2, 2, trim, MAT.plain, 0.5);
  if (id !== 'starter') for (const s of [-1, 1]) {
    P('cyl', s*2.3, h/2, d/2 + 1.2, 0.6, h, 0.6, trim, MAT.metal, 0.8);
    P('dome', s*(w/2 - 1.5), h + 0.2, -d/2 + 1.5, 3, 3.4, 3, [0.25,0.45,0.9], MAT.metal, 0.9);
  }
  for (const s of [-1, 1]) P('sphere', s*1.9, 2.6, d/2 + 0.3, 0.3, 0.3, 0.3, [1,0.8,0.45], MAT.glow);
  walls.push({ x0: x-1.5, x1: x+1.5, z0: z+d/2-0.2, z1: z+d/2+0.2, h });   // the portal is the way in
  P('box', 0, 1.6, d/2 - 0.1, 3, 3.2, 0.1, [0.08,0.1,0.2], MAT.plain, 0.6);
  return { walls, w, d, h };
}
