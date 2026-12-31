// The Moon city: ground, AT6 Mall, sports courts, homes and skyline.
import { M, MAT } from './engine.js';
import { house, placer } from './models.js';
import { SHOP_NAMES } from './data.js';

export const HOME_PLOTS = {
  starter: { x: 36, z: 34 }, cottage: { x: 56, z: 34 }, mansion: { x: 42, z: 2 }, palace: { x: 78, z: 2 },
};
export const DROPS = [[-70, 40], [88, 40], [-78, -12], [0, 78], [88, -22], [-40, 66]];

export function buildWorld(r, withSigns = true) {
  const sign = (...a) => withSigns && r.addSign(...a);
  const solids = [], spots = [];
  const solid = (x, z, sx, sz, h = 5) => solids.push({ x0: x-sx/2, x1: x+sx/2, z0: z-sz/2, z1: z+sz/2, h });
  const add = (mesh, x, y, z, sx, sy, sz, color, kind = 0, gloss = 0.2, ry = 0, rx = 0, rz = 0) =>
    r.add('fixed', mesh, M.trs(x, y, z, sx, sy, sz, ry, rx, rz), color, kind, gloss);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  add('box', 0, -1, 0, 900, 2, 900, [0.34,0.35,0.38], MAT.moon, 0);
  add('box', 0, -0.98, -40, 196, 2, 250, [0.3,0.33,0.43], MAT.tiles, 0.7);     // city paving
  // Rocks and crater rims outside the city
  for (let i = 0; i < 260; i++) {
    const a = rnd()*Math.PI*2, d = 165 + rnd()*200, s = 2 + rnd()**3*26;
    add('sphere', Math.cos(a)*d, -s*0.1, -40 + Math.sin(a)*d, s*1.6, s*(0.4+rnd()*0.6), s*1.4, [0.36,0.37,0.4], MAT.moon, 0, rnd()*6);
  }
  // Skyline towers
  for (let i = 0; i < 46; i++) {
    const a = i/46*Math.PI*2 + rnd()*0.1, d = 128 + rnd()*30;
    const x = Math.cos(a)*d*1.02, z = -45 + Math.sin(a)*d*1.2, h = 22 + rnd()*55, w = 7 + rnd()*8;
    const round = rnd() > 0.5;
    add(round ? 'cyl' : 'box', x, h/2, z, w, h, w, [0.28,0.34,0.5], MAT.windows, 0.7);
    add('cyl', x, h + 0.4, z, w*1.3, 0.8, w*1.3, [0.8,0.84,0.95], MAT.metal, 0.9);
    add('cyl', x, h + 1, z, w*1.32, 0.25, w*1.32, [0.2,0.5,1], MAT.glow);
    add('dome', x, h + 1, z, w*0.8, w*0.8, w*0.8, [0.5,0.65,0.95], MAT.metal, 1);
    add('cyl', x, h + w*0.4 + 4, z, 0.3, 7, 0.3, [0.8,0.85,0.95], MAT.metal, 0.8);
  }

  // AT6 Mall: open-roof walls with 54 shops
  const silver = [0.68,0.72,0.84], blue = [0.12,0.4,1];
  const wall = (x, z, sx, sz, h = 9) => {
    add('box', x, h/2, z, sx, h, sz, [0.3,0.36,0.56], MAT.windows, 0.7);
    add('box', x, h + 0.3, z, sx + 1, 0.6, sz + 1, silver, MAT.metal, 0.9);
    add('box', x, h + 0.7, z, sx + 1.05, 0.2, sz + 1.05, blue, MAT.glow);
    solid(x, z, sx, sz, h);
  };
  wall(0, -161, 142, 2); wall(-71, -95, 2, 130); wall(71, -95, 2, 130);
  wall(-41, -30, 62, 2, 6); wall(41, -30, 62, 2, 6);
  for (const s of [-1, 1]) {
    add('cyl', s*11, 7, -30, 3, 14, 3, silver, MAT.metal, 0.9); solid(s*11, -30, 3, 3, 14);
    add('cyl', s*11, 7, -28.4, 0.4, 13, 0.4, blue, MAT.glow);
    add('cyl', s*30, 9, -161, 16, 18, 16, [0.3,0.36,0.56], MAT.windows, 0.8);
    add('dome', s*30, 18, -161, 17, 12, 17, [0.45,0.62,0.95], MAT.metal, 1);
  }
  add('box', 0, 13.4, -30, 25, 1.2, 3, silver, MAT.metal, 0.9);
  add('dome', 0, 14, -30, 18, 9, 6, [0.45,0.62,0.95], MAT.metal, 1);
  sign('AT6 MALL', 0, 11.2, -28.4, 16, 3.2, 0, '#3a1cc4');

  let n = 0;
  const shop = (x, z, ry) => {
    const name = SHOP_NAMES[n % SHOP_NAMES.length];
    const hue = [[1,0.25,0.3],[0.2,0.8,1],[1,0.65,0.1],[0.7,0.3,1],[0.2,0.9,0.5],[1,0.3,0.75]][n % 6];
    const P = placer(r, 'fixed', x, 0, z, ry);          // shop front faces local +z
    P('box', 0, 2, -2.6, 6.8, 4, 0.4, [0.16,0.18,0.28], MAT.plain, 0.4);
    for (const s of [-1, 1]) P('box', s*3.3, 2, -0.6, 0.3, 4, 4, silver, MAT.metal, 0.7);
    P('box', 0, 4.1, -0.6, 7, 0.4, 4.2, hue.map(v => v*0.6), MAT.metal, 0.7);
    P('box', 0, 3.85, 1.5, 6.6, 0.14, 0.14, hue, MAT.glow);
    P('box', 0, 0.55, 0.4, 4.4, 1.1, 0.9, silver, MAT.metal, 0.8);
    for (let i = 0; i < 9; i++) P(i % 2 ? 'sphere' : 'box', -2.6 + i*0.65, 2.2 + (i % 3)*0.5, -2.2, 0.4, 0.4, 0.3, i % 2 ? hue : [0.8,0.8,0.85]);
    sign(name, x + Math.sin(ry)*1.6, 4.7, z + Math.cos(ry)*1.6, 6, 0.95, ry, '#101637');
    const side = Math.abs(Math.sin(ry)) > 0.5;
    solid(x - Math.sin(ry)*0.8, z - Math.cos(ry)*0.8, side ? 4 : 6.8, side ? 6.8 : 4, 4);
    spots.push({ x: x + Math.sin(ry)*2.8, z: z + Math.cos(ry)*2.8, r: 2.6, type: 'shop', name });
    n++;
  };
  for (let i = 0; i < 14; i++) shop(-67, -42 - i*8.2, Math.PI/2);
  for (let i = 0; i < 14; i++) shop(67, -42 - i*8.2, -Math.PI/2);
  for (let i = 0; i < 16; i++) shop(-55.5 + i*7.4, -156.5, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) shop(s*(18 + i*9), -34, Math.PI);

  // Basketball court
  add('box', -30, 0.03, -95, 24, 0.1, 34, [0.55,0.24,0.1], MAT.plain, 0.6);
  const line = (x, z, sx, sz) => add('box', x, 0.1, z, sx, 0.03, sz, [0.92,0.92,0.95]);
  for (const s of [-1, 1]) { line(-30 + s*11.5, -95, 0.2, 33); line(-30, -95 + s*16.5, 23, 0.2); }
  line(-30, -95, 23, 0.2);
  for (const s of [-1, 1]) {
    const z = -95 + s*15.5;
    add('cyl', -30, 2, z + s*0.8, 0.3, 4, 0.3, silver, MAT.metal, 0.8);
    add('box', -30, 4.2, z + s*0.3, 2.6, 1.7, 0.15, [0.85,0.9,1], MAT.plain, 1);
    for (let i = 0; i < 12; i++) add('sphere', -30 + Math.cos(i/12*6.283)*0.55, 3.7, z - s*0.35 + Math.sin(i/12*6.283)*0.55, 0.16, 0.12, 0.16, [1,0.35,0.05], MAT.glow);
    solid(-30, z + s*0.8, 0.5, 0.5);
  }
  // Football field
  add('box', 24, 0.03, -100, 36, 0.1, 58, [0.08,0.4,0.16], MAT.moon, 0.1);
  for (const s of [-1, 1]) { line(24 + s*17, -100, 0.2, 56); line(24, -100 + s*28, 34, 0.2); }
  line(24, -100, 34, 0.2);
  for (let i = 0; i < 32; i++) line(24 + Math.cos(i/32*6.283)*5, -100 + Math.sin(i/32*6.283)*5, 0.35, 0.35);
  for (const s of [-1, 1]) {
    const z = -100 + s*28;
    for (const p of [-1, 1]) { add('cyl', 24 + p*4, 1.4, z, 0.25, 2.8, 0.25, [1,1,1], MAT.metal, 0.6); solid(24 + p*4, z, 0.3, 0.3); }
    add('cyl', 24, 2.8, z, 0.25, 8.2, 0.25, [1,1,1], MAT.metal, 0.6, 0, 0, Math.PI/2);
  }

  // Prize machine
  add('box', 0, 2, -58, 4, 4, 2.4, [0.45,0.12,0.7], MAT.metal, 0.9);
  add('box', 0, 2.5, -56.75, 3.2, 1.6, 0.1, [0.15,0.7,1], MAT.glow);
  add('dome', 0, 4, -58, 3.6, 3, 2.4, [1,0.7,0.15], MAT.metal, 1);
  for (let i = -3; i <= 3; i++) add('sphere', i*0.55, 3.65, -56.75, 0.25, 0.25, 0.2, [1,0.8,0.2], MAT.glow);
  sign('LUCKY MOON', 0, 6.2, -56.8, 6, 1.2, 0, '#7a1070', '#ffe27a');
  solid(0, -58, 4, 2.4);
  spots.push({ x: 0, z: -54.5, r: 3, type: 'prize' });

  // Palms, planters and lamps along the plaza
  const palm = (x, z) => {
    add('box', x, 0.4, z, 2.6, 0.8, 2.6, silver, MAT.metal, 0.6);
    for (let i = 0; i < 8; i++) add('cyl', x + i*i*0.012, 1 + i*0.6, z, 0.42 - i*0.02, 0.65, 0.42 - i*0.02, [0.32,0.2,0.1]);
    for (let i = 0; i < 9; i++) { const a = i/9*6.283;
      add('sphere', x + 0.75 + Math.cos(a)*1.3, 5.4, z + Math.sin(a)*1.3, 3, 0.18, 0.6, [0.07,0.38,0.16], MAT.plain, 0.3, -a, 0, -0.3); }
    solid(x, z, 2.6, 2.6, 1);
  };
  for (const z of [-18, 4, 26, 48]) for (const s of [-1, 1]) palm(s*16, z);
  for (const z of [-7, 15, 37]) for (const s of [-1, 1]) {
    add('cyl', s*13, 2.5, z, 0.22, 5, 0.22, silver, MAT.metal, 0.8);
    add('sphere', s*13, 5.2, z, 0.8, 0.8, 0.8, [0.45,0.65,1], MAT.glow); solid(s*13, z, 0.4, 0.4);
  }
  // Glow strips leading to the mall
  for (const s of [-1, 1]) add('box', s*9, 0.04, 12, 0.3, 0.06, 80, blue, MAT.glow);

  // Vehicle centre and job board
  add('box', -40, 0.05, 14, 30, 0.1, 52, [0.12,0.14,0.22], MAT.tiles, 0.9);
  sign('VEHICLE CENTRE', -53, 6, 14, 24, 2.6, Math.PI/2, '#0d2a7a');
  for (const z of [3, 25]) add('cyl', -53.2, 3, z, 0.3, 6, 0.3, silver, MAT.metal);
  add('box', -10, 1.6, 30, 3.6, 2.2, 0.3, [0.1,0.55,0.45], MAT.metal, 0.6);
  add('cyl', -10, 0.4, 30, 0.3, 0.8, 0.3, silver, MAT.metal);
  sign('JOBS', -10, 1.8, 30.17, 3, 1.1, 0, '#0b4a3c');
  solid(-10, 30, 3.6, 0.5, 3);
  spots.push({ x: -10, z: 31.8, r: 2.5, type: 'jobs' });
  sign('LUXURY LIVING ON THE MOON', 28, 8, -12, 18, 3, -0.35, '#2b1f66');
  add('cyl', 28, 3.2, -12.3, 0.5, 6.5, 0.5, silver, MAT.metal); solid(28, -12, 1, 1, 7);
  return { solids, spots };
}

export function buildHome(r, set, id) {
  const tint = { starter: [0.75,0.55,0.4], cottage: [0.4,0.65,0.72], mansion: [0.78,0.78,0.86], palace: [0.92,0.82,0.55] }[id];
  return house(r, set, HOME_PLOTS[id].x, HOME_PLOTS[id].z, id, tint);
}
