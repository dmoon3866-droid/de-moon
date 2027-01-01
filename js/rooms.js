// Indoor places reached through portals. Each one sits far away from the city.
import { M, MAT } from './engine.js';
import { placer } from './models.js';
import { CAVE } from './world.js';
import { FURNITURE, TECH, FOOD } from './data.js';

const HOME_SIZE = { starter: 7.5, cottage: 8.5, mansion: 10.5, crater: 10, cliff: 9.5, palace: 13 };
export const ARENA = { x: 1000, z: 0, hoopZ: -12.5, lineZ: -2 };
export const FOOD_PORTAL = { x: -12, z: -46 }, ARENA_PORTAL = { x: 12, z: -46 };

export const rooms = {
  cave: { x: CAVE.x, z: 0, hw: CAVE.half, hd: CAVE.half, h: 8.6 },
  home: { x: 600, z: 0, hw: 7.5, hd: 7.5, h: 6 },
  food: { x: 800, z: 0, hw: 12, hd: 10, h: 6.5 },
  arena: { x: ARENA.x, z: 0, hw: 11, hd: 15, h: 8 },
};
export const roomAt = x => x < 300 ? null : Object.keys(rooms).find(k => Math.abs(x - rooms[k].x) < 90);

// home: { id, owned, badges } of the person whose home is shown
export function buildRooms(r, home, withSigns) {
  const solids = [], spots = [];
  const sign = (...a) => withSigns && r.addSign(...a);
  const add = (mesh, x, y, z, sx, sy, sz, color, kind = 0, gloss = 0.2, ry = 0) =>
    r.add('fixed', mesh, M.trs(x, y, z, sx, sy, sz, ry), color, kind, gloss);
  const solid = (x, z, sx, sz) => solids.push({ x0: x-sx/2, x1: x+sx/2, z0: z-sz/2, z1: z+sz/2, h: 3 });

  const shell = (R, floor, wall, trim) => {
    const { x, z, hw, hd, h } = R;
    add('box', x, -0.1, z, hw*2, 0.2, hd*2, floor, MAT.tiles, 0.7);
    add('box', x, h + 0.25, z, hw*2 + 1, 0.5, hd*2 + 1, [0.75,0.76,0.82]);
    for (const s of [-1, 1]) {
      add('box', x + s*(hw+0.25), h/2, z, 0.5, h, hd*2 + 1, wall);
      add('box', x, h/2, z + s*(hd+0.25), hw*2 + 1, h, 0.5, wall);
      add('box', x + s*(hw-0.05), h - 0.4, z, 0.08, 0.14, hd*2, trim, MAT.glow);
      add('box', x, h - 0.4, z + s*(hd-0.05), hw*2, 0.14, 0.08, trim, MAT.glow);
    }
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) add('box', x + sx*hw, h - 0.05, z + sz*hd, 2.4, 0.08, 2.4, [1,0.94,0.8], MAT.glow);
    spots.push({ x, z: z + hd - 1, r: 1.6, type: 'leave' });          // exit portal
    sign('EXIT', x, 4, z + hd - 0.05, 2.4, 0.8, Math.PI, '#402200', '#ffd27a');
  };

  // ----- Home -----
  const size = HOME_SIZE[home.id];
  Object.assign(rooms.home, { hw: size, hd: size });
  const H = rooms.home, k = size - 0.2, grand = home.id === 'palace' || home.id === 'crater';
  shell(H, [0.62,0.46,0.34], grand ? [0.86,0.76,0.55] : [0.7,0.72,0.86], grand ? [1,0.75,0.25] : [0.3,0.6,1]);
  const at = (px, pz) => placer(r, 'fixed', H.x + px, 0, H.z + pz, 0);
  { // bed in the back left corner
    const bx = -k + 1.6, bz = -k + 2, P = at(bx, bz);
    P('box', 0, 0.3, 0, 2.4, 0.5, 3.4, [0.35,0.2,0.12]); P('box', 0, 0.65, 0.1, 2.2, 0.3, 3.1, [0.92,0.93,1]);
    P('box', 0, 0.83, 0.7, 2.25, 0.1, 1.9, [0.2,0.35,0.85]); P('box', 0, 0.9, -1.1, 1.4, 0.24, 0.6, [1,1,1]);
    P('box', 0, 1.1, -1.75, 2.5, 1.4, 0.2, [0.35,0.2,0.12]);
    solid(H.x + bx, H.z + bz, 2.4, 3.4);
    spots.push({ x: H.x + bx + 2.1, z: H.z + bz, r: 1.6, type: 'bed', bed: { x: H.x + bx, z: H.z + bz } });
  }
  { // sofa facing the back wall, with a low table
    const P = at(0, 0.6);
    P('box', 0, 0.35, 0.3, 4, 0.5, 1.3, [0.16,0.42,0.55]); P('box', 0, 0.9, 0.85, 4, 0.9, 0.35, [0.16,0.42,0.55]);
    for (const s of [-1, 1]) P('box', s*2.1, 0.65, 0.3, 0.35, 0.7, 1.3, [0.12,0.3,0.42]);
    P('cyl', 0, 0.35, -1.7, 1.6, 0.1, 1.6, [0.8,0.85,0.95], MAT.metal, 0.9); P('cyl', 0, 0.16, -1.7, 0.2, 0.32, 0.2, [0.5,0.5,0.55], MAT.metal);
    P('box', 0, 0.02, -1, 5, 0.03, 4, [0.55,0.15,0.25]);
    solid(H.x, H.z + 1.3, 4.6, 0.7); solid(H.x, H.z - 1.1, 1.6, 1.6);
    spots.push({ x: H.x, z: H.z + 0.5, r: 1.5, type: 'sofa', seat: { x: H.x - 0.9, z: H.z + 0.85 }, host: { x: H.x + 3.2, z: H.z + 1.2 } });
  }
  { // desk for property papers
    const P = at(k - 1.5, -k + 1);
    P('box', 0, 0.9, 0, 2.2, 0.12, 1, [0.5,0.32,0.18]); for (const s of [-1, 1]) P('box', s*1, 0.45, 0, 0.12, 0.9, 0.9, [0.3,0.3,0.35]);
    P('box', 0, 1.35, -0.2, 1.1, 0.7, 0.08, [0.3,0.8,1], MAT.glow);
    solid(H.x + k - 1.5, H.z - k + 1, 2.2, 1);
    spots.push({ x: H.x + k - 1.5, z: H.z - k + 2.4, r: 1.5, type: 'property' });
    sign('MY PROPERTY', H.x + size - 1.9, 3, H.z - size + 0.05, 3.2, 0.7, 0, '#12325c');
  }
  // furniture along the right wall
  FURNITURE.forEach((f, i) => {
    if (!home.owned.includes(f.id)) return;
    const pz = -size + 4.2 + i*2.4, P = at(k - 0.7, pz);
    P('box', 0, 0.45, 0, 0.9, 0.6, 1.6, f.color, MAT.plain, 0.6); P('box', 0.35, 1, 0, 0.2, 0.9, 1.6, f.color, MAT.plain, 0.6);
    for (const s of [-1, 1]) P('box', 0, 0.7, s*0.85, 0.9, 0.55, 0.2, [0.8,0.82,0.9], MAT.metal, 0.8);
    solid(H.x + k - 0.7, H.z + pz, 1, 1.8);
  });
  // technology
  if (home.owned.includes('tv')) { const P = at(0, -k); P('box', 0, 2.5, 0.05, 4.6, 2.4, 0.12, [0.03,0.03,0.05]); P('box', 0, 2.5, 0.13, 4.3, 2.1, 0.05, [0.15,0.5,0.95], MAT.glow); }
  else { const P = at(0, -k); P('box', 0, 2.6, 0.05, 4, 2, 0.1, [0.05,0.08,0.2]); P('sphere', 0.8, 2.9, 0.12, 0.9, 0.9, 0.1, [0.3,0.6,1], MAT.glow); }   // window with Earth
  if (home.owned.includes('console')) { const P = at(0, -1.1); P('box', -0.25, 0.48, 0, 0.5, 0.14, 0.4, [0.1,0.1,0.12]); P('box', 0.35, 0.44, 0.2, 0.3, 0.07, 0.2, [0.9,0.2,0.3]); }
  if (home.owned.includes('telescope')) { const P = at(-k + 1, 2.5); P('cyl', 0, 0.8, 0, 0.12, 1.6, 0.12, [0.3,0.3,0.35], MAT.metal); P('cyl', 0, 1.75, -0.2, 0.4, 1.5, 0.4, [0.95,0.8,0.35], MAT.metal, 0.9, 0); P('sphere', 0, 1.75, 0.5, 0.45, 0.45, 0.3, [0.5,0.8,1], MAT.glow); solid(H.x - k + 1, H.z + 2.5, 0.8, 0.8); }
  if (home.owned.includes('robot')) { const P = at(-k + 1.2, 5); P('cyl', 0, 0.7, 0, 0.8, 1.1, 0.8, [0.85,0.88,0.95], MAT.metal, 0.9); P('sphere', 0, 1.6, 0, 0.75, 0.65, 0.75, [0.85,0.88,0.95], MAT.metal, 0.9); for (const s of [-1, 1]) P('sphere', s*0.17, 1.65, -0.34, 0.14, 0.14, 0.1, [0.2,1,0.8], MAT.glow); solid(H.x - k + 1.2, H.z + 5, 0.9, 0.9); }
  // a trophy for every badge
  for (let i = 0; i < (home.badges?.length ?? 0); i++) { const P = at(-k + 0.3, -1.5 + i*0.55); P('box', 0, 2.2, 0, 0.4, 0.06, 0.5, [0.5,0.32,0.18]); P('cone', 0, 2.5, 0, 0.3, 0.5, 0.3, [1,0.78,0.2], MAT.metal, 0.9); }

  // ----- Food Hall -----
  const F = rooms.food;
  shell(F, [0.8,0.78,0.74], [0.42,0.2,0.32], [1,0.55,0.2]);
  sign('AT6 FOOD HALL', F.x, 5.2, F.z - F.hd + 0.05, 10, 1.3, 0, '#7a2410', '#ffe2a0');
  ['Pizza Planet', 'Burger Orbit', 'Sushi Star', 'Noodle Nova', 'Rice House'].forEach((name, i) => {
    const x = F.x - 9 + i*4.5, z = F.z - F.hd + 1.6, hue = [[1,0.25,0.25],[1,0.65,0.1],[0.2,0.8,1],[0.7,0.35,1],[0.25,0.85,0.45]][i];
    add('box', x, 0.6, z, 3.6, 1.2, 1, [0.9,0.9,0.95], MAT.metal, 0.8);
    add('box', x, 1.25, z + 0.45, 3.6, 0.1, 0.16, hue, MAT.glow);
    for (let j = 0; j < 4; j++) add('sphere', x - 1.2 + j*0.8, 1.42, z, 0.45, 0.28, 0.45, j % 2 ? hue : [0.95,0.75,0.4]);
    sign(name, x, 3.2, F.z - F.hd + 0.06, 4, 0.75, 0, '#141a38');
    solid(x, z, 3.6, 1);
    spots.push({ x, z: z + 1.6, r: 1.5, type: 'shop', name });
  });
  for (const tx of [-7, 0, 7]) for (const tz of [-1, 4]) {
    if (tx === 0 && tz === 4) continue;
    add('cyl', F.x + tx, 0.9, F.z + tz, 1.9, 0.1, 1.9, [0.95,0.95,1], MAT.metal, 0.9);
    add('cyl', F.x + tx, 0.45, F.z + tz, 0.2, 0.9, 0.2, [0.4,0.4,0.45], MAT.metal);
    for (const s of [-1, 1]) add('cyl', F.x + tx + s*1.5, 0.25, F.z + tz, 0.7, 0.5, 0.7, [0.8,0.3,0.2]);
    solid(F.x + tx, F.z + tz, 1.9, 1.9);
  }

  // ----- Sports Arena -----
  const A = rooms.arena;
  shell(A, [0.72,0.44,0.2], [0.14,0.2,0.4], [0.2,1,0.7]);
  sign('MOON ARENA', A.x, 6.4, A.z - A.hd + 0.05, 10, 1.4, 0, '#0b4a3c');
  const hz = ARENA.hoopZ;
  add('cyl', A.x, 2, hz - 1.2, 0.35, 4, 0.35, [0.8,0.82,0.9], MAT.metal);
  add('box', A.x, 4.2, hz - 0.7, 3, 1.9, 0.15, [0.9,0.94,1]);
  for (let i = 0; i < 14; i++) add('sphere', A.x + Math.cos(i/14*6.283)*0.6, 3.7, hz + Math.sin(i/14*6.283)*0.6, 0.18, 0.13, 0.18, [1,0.35,0.05], MAT.glow);
  solid(A.x, hz - 1.2, 0.5, 0.5);
  add('box', A.x, 0.03, ARENA.lineZ, 8, 0.04, 0.2, [1,1,1]);
  for (const s of [-1, 1]) for (let row = 0; row < 3; row++) add('box', A.x + s*(A.hw - 2.2 + row*0.7), 0.25 + row*0.35, A.z, 0.7, 0.5 + row*0.7, 20, [0.2 + row*0.06,0.3,0.6]);
  solid(A.x - A.hw + 1.4, A.z, 2.8, 20); solid(A.x + A.hw - 1.4, A.z, 2.8, 20);
  spots.push({ x: A.x, z: ARENA.lineZ + 1.5, r: 2.5, type: 'hoops' });
  return { solids, spots };
}
