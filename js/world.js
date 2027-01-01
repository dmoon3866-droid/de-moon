// The Moon city: ground, AT6 Mall, sports courts, homes and skyline.
import { M, MAT } from './engine.js';
import { house, placer } from './models.js';
import { SHOP_NAMES } from './data.js';
import { piece } from './gltf.js';

// Pieces taken from assets/de_moon_plaza_scene.glb
export function loadPlaza(r, glb) {
  const names = { tile: 'PlazaTile8m_inst', path: 'GlowPathTile8m_inst', arch: 'AT6MallArch_inst', tower: 'MoonTower_inst',
    palm: 'PalmPlanter_inst', lamp: 'StreetLamp_inst', cottage: 'MoonCottage_inst', lucky: 'LuckyMoonMachine_inst', terrain: 'LunarTerrain80m_inst' };
  for (const [key, name] of Object.entries(names)) r.addModel(key, piece(glb, name), !['tile', 'path', 'terrain'].includes(key));
  if (glb.image) r.albedo = r.texture(glb.image);
}

export const HOME_PLOTS = {
  starter: { x: 36, z: 34 }, cottage: { x: 56, z: 34 }, mansion: { x: 42, z: 2 }, palace: { x: 78, z: 2 },
  crater: { x: 78, z: 30 }, cliff: { x: -74, z: 14 },
};
export const DROPS = [[-70, 40], [90, 46], [-78, -12], [30, 78], [88, -22], [-32, 40]];
export const HATCH = { x: -82, z: 66 };
export const CAVE = { x: 400, z: 0, half: 18 };
export const PILGRIMAGE = [
  ['Makkah', 'A city in Saudi Arabia and home of the Kaaba. Muslims face it in prayer, and millions travel there for the Hajj pilgrimage.'],
  ['Madinah', "A city in Saudi Arabia where the Prophet's Mosque stands. Many Muslims visit it to pray."],
  ['Jerusalem', 'A city holy to Jews, Christians and Muslims, with the Western Wall, the Church of the Holy Sepulchre and Al-Aqsa.'],
  ['Bethlehem', 'A town that Christians honour as the birthplace of Jesus. Pilgrims visit the Church of the Nativity.'],
  ['Rome', "Home to many historic churches. Beside it is Vatican City, with St Peter's Basilica, where Catholic pilgrims gather."],
];

export function buildWorld(r, withSigns = true) {
  const sign = (...a) => withSigns && r.addSign(...a);
  const solids = [], spots = [];
  const solid = (x, z, sx, sz, h = 5) => solids.push({ x0: x-sx/2, x1: x+sx/2, z0: z-sz/2, z1: z+sz/2, h });
  const add = (mesh, x, y, z, sx, sy, sz, color, kind = 0, gloss = 0.2, ry = 0, rx = 0, rz = 0) =>
    r.add('fixed', mesh, M.trs(x, y, z, sx, sy, sz, ry, rx, rz), color, kind, gloss);
  const put = (mesh, x, y, z, s = 1, ry = 0) => r.add('fixed', mesh, M.trs(x, y, z, s, s, s, ry), [1,1,1], MAT.model);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  add('box', 0, -1.2, 0, 2600, 2, 2600, [0.34,0.35,0.38], MAT.moon, 0);
  // City paving, with the glowing boulevard leading to the mall
  for (let x = -92; x <= 92; x += 8) for (let z = -160; z <= 80; z += 8)
    put(x === 0 && z > -30 ? 'path' : 'tile', x, -0.07, z);
  for (let z = -130; z <= 60; z += 118) for (const s of [-1, 1]) put('terrain', s*168, -0.2, z, 1.6, s*z);
  for (const x of [-64, 64]) { put('terrain', x, -0.2, -234, 1.6, x); put('terrain', x, -0.2, 156, 1.6, -x); }
  // Rocks and crater rims outside the city
  for (let i = 0; i < 150; i++) {
    const a = rnd()*Math.PI*2, d = 165 + rnd()*200, s = 2 + rnd()**3*26;
    add('sphere', Math.cos(a)*d, -s*0.1, -40 + Math.sin(a)*d, s*1.6, s*(0.4+rnd()*0.6), s*1.4, [0.36,0.37,0.4], MAT.moon, 0, rnd()*6);
  }
  // Skyline towers
  for (let i = 0; i < 34; i++) {
    const a = i/34*Math.PI*2 + rnd()*0.1, d = 128 + rnd()*30;
    const x = Math.cos(a)*d*1.02, z = -45 + Math.sin(a)*d*1.2, h = 22 + rnd()*55, w = 7 + rnd()*8;
    put('tower', x, 0, z, 0.55 + h/70 + w/60, rnd()*6.28);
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
    add('cyl', s*30, 9, -161, 16, 18, 16, [0.3,0.36,0.56], MAT.windows, 0.8);
    add('dome', s*30, 18, -161, 17, 12, 17, [0.45,0.62,0.95], MAT.metal, 1);
  }
  for (const s of [-1, 1]) solid(s*9.4, -30, 1.8, 1.8, 14);
  put('arch', 0, 0, -30, 1.8);
  sign('AT6 MALL', 0, 12.6, -28.4, 11.4, 2.4, 0, '#5a2bd6');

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
  put('lucky', 0, 0, -58, 1.5);
  solid(0, -58, 4, 2.4, 6);
  spots.push({ x: 0, z: -54.5, r: 3, type: 'prize' });

  // Boulevard palms and street lamps
  for (let z = 48; z >= -18; z -= 11) for (const s of [-1, 1]) { put('palm', s*9.5, 0, z, 1, s*z); solid(s*9.5, z, 1.8, 1.8, 1); }
  for (let z = 43; z >= -23; z -= 11) for (const s of [-1, 1]) { put('lamp', s*5.8, 0, z); solid(s*5.8, z, 0.5, 0.5, 6); }
  // Neighbourhood cottages
  for (const [x, z, ry] of [[-20,-14,1], [20,-14,-1], [-20,58,1], [20,58,-1], [-20,74,1], [20,74,-1]]) {
    put('cottage', x, 0, z, 1, ry*Math.PI/2); solid(x, z, 8.2, 8.2, 6);
  }

  // Church and mosque: open-topped so the camera can see inside, with a calm garden
  const worship = (x, z, kind) => {
    const P = placer(r, 'fixed', x, 0, z, 0), stone = kind === 'church' ? [1.25,1.14,0.96] : [1.2,1.28,1.18];
    const gold = [0.95,0.75,0.25];
    const part = (px, pz, sx, sz, h) => { P('box', px, h/2, pz, sx, h, sz, stone, MAT.plain, 0.3); solid(x+px, z+pz, sx, sz, h); };
    part(0, 7, 16, 0.6, 7); part(-8, 0, 0.6, 14.6, 5); part(8, 0, 0.6, 14.6, 5); part(-5.2, -7, 6.2, 0.6, 5); part(5.2, -7, 6.2, 0.6, 5);
    // lit trim so the entrance stands out day and night
    const trim = kind === 'church' ? [1,0.72,0.35] : [0.25,0.9,0.6];
    for (const s of [-1, 1]) { P('box', s*2.1, 2.5, -7.35, 0.22, 5, 0.12, trim, MAT.glow); P('box', s*5.2, 5.1, -7.35, 6.2, 0.18, 0.12, trim, MAT.glow); }
    P('box', 0, 5.1, -7.35, 4.4, 0.18, 0.12, trim, MAT.glow);
    P('box', 0, 0.05, 0, 15.4, 0.08, 13.4, kind === 'church' ? [0.45,0.28,0.18] : [0.06,0.36,0.28], MAT.plain, 0.2);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P('box', s*7.75, 2.6, -4 + i*4, 0.12, 2.4, 1.4, [0.3,0.65,1], MAT.glow);
    if (kind === 'church') {
      part(-10.5, -5, 4, 4, 13); P('cone', -10.5, 15.5, -5, 5.6, 5, 5.6, [0.55,0.2,0.15], MAT.metal, 0.5);
      P('box', -10.5, 19, -5, 0.3, 2.4, 0.3, gold, MAT.metal, 0.9); P('box', -10.5, 19.4, -5, 1.4, 0.3, 0.3, gold, MAT.metal, 0.9);
      P('box', 0, 4.6, 6.6, 0.4, 3.2, 0.2, gold, MAT.glow); P('box', 0, 5.2, 6.6, 1.8, 0.4, 0.2, gold, MAT.glow);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) P('box', s*3.6, 0.45, -3.5 + i*2.2, 4.2, 0.6, 0.6, [0.4,0.24,0.12]);
    } else {
      for (const s of [-1, 1]) {
        P('cyl', s*9.6, 7, -6, 1.6, 14, 1.6, stone); solid(x + s*9.6, z - 6, 1.6, 1.6, 14);
        P('cyl', s*9.6, 11, -6, 2.4, 0.5, 2.4, gold, MAT.metal, 0.9);
        P('dome', s*9.6, 14, -6, 2, 2.6, 2, [0.1,0.55,0.45], MAT.metal, 0.9);
      }
      P('dome', 0, 7, 7, 9, 8, 3, [0.1,0.55,0.45], MAT.metal, 0.9);
      for (let i = 0; i < 12; i++) { const a = 0.75 + i/11*4.8; P('sphere', Math.cos(a)*0.9, 12.4 + Math.sin(a)*0.9, 7, 0.28, 0.28, 0.2, gold, MAT.glow); }
      for (let i = 0; i < 5; i++) P('box', 0, 0.1, -4.5 + i*2.4, 13, 0.03, 0.18, gold, MAT.plain);
    }
    sign(kind === 'church' ? 'CHURCH' : 'MOSQUE', x, 5.9, z - 7.4, 6, 1.2, Math.PI, '#12325c');
    spots.push({ x, z, r: 4.5, type: 'worship', name: kind });
  };
  worship(-50, 62, 'church');
  worship(50, 62, 'mosque');

  // Pilgrimage centre: one marker for each city
  add('cyl', 0, 0.02, 70, 20, 0.1, 20, [0.75,0.72,0.62], MAT.plain, 0.5);
  sign('PILGRIMAGE CENTRE', 0, 7.5, 80, 14, 1.7, Math.PI, '#3b2a12', '#ffe6ad');
  for (const s of [-1, 1]) add('cyl', s*7.2, 4, 80, 0.4, 8, 0.4, silver, MAT.metal, 0.8);
  PILGRIMAGE.forEach(([name], i) => {
    const x = -8 + i*4, z = 74 - Math.abs(i - 2)*2;
    add('box', x, 1.2, z, 1.4, 2.4, 0.7, [0.85,0.8,0.68], MAT.plain, 0.3);
    add('sphere', x, 2.9, z, 0.6, 0.6, 0.6, [1,0.82,0.4], MAT.glow);
    sign(name, x, 1.8, z - 0.4, 2.2, 0.6, Math.PI, '#3b2a12', '#ffe6ad');
    solid(x, z, 1.4, 0.7, 2.4);
    spots.push({ x, z: z - 1.6, r: 1.8, type: 'pilgrimage', index: i });
  });

  // Crater rim and cliff rocks around the two outer home plots
  for (let i = 0; i < 18; i++) {
    const a = i/18*6.283;
    if (Math.abs(a - 1.57) > 0.7) add('sphere', 78 + Math.cos(a)*10.5, 0, 30 + Math.sin(a)*9, 2.6, 1.6, 2.6, [0.4,0.4,0.45], MAT.moon, 0, a);
    if (i < 9) add('sphere', -85 - (i % 2), 0, 4 + i*2.6, 4, 5 + (i % 3)*3, 4, [0.4,0.38,0.42], MAT.moon, 0, a);
  }

  // Hatch to the underground base
  add('cyl', HATCH.x, 0.2, HATCH.z, 7, 0.4, 7, [0.2,0.22,0.3], MAT.metal, 0.8);
  add('cyl', HATCH.x, 0.42, HATCH.z, 5, 0.1, 5, [1,0.55,0.1], MAT.glow);
  add('cyl', HATCH.x, 0.46, HATCH.z, 4.4, 0.1, 4.4, [0.1,0.1,0.14], MAT.metal, 0.8);
  sign('UNDERGROUND', HATCH.x, 3.4, HATCH.z + 4, 6, 1.1, Math.PI, '#402200', '#ffb347');
  spots.push({ x: HATCH.x, z: HATCH.z, r: 4, type: 'hatch' });

  // The underground base itself, far from the city
  const C = CAVE, h = C.half;
  add('box', C.x, -0.1, C.z, h*2, 0.2, h*2, [0.55,0.52,0.72], MAT.tiles, 0.8);
  for (const sx of [-9, 9]) for (const sz of [-9, 9]) {                // glowing crystal pillars
    add('cyl', C.x + sx, 1.6, C.z + sz, 0.7, 3.2, 0.7, [0.35,0.85,1], MAT.glow); solid(C.x + sx, C.z + sz, 0.8, 0.8, 3.2);
  }
  add('box', C.x, 9.5, C.z, h*2 + 2, 1, h*2 + 2, [0.12,0.11,0.15], MAT.moon, 0);
  for (const s of [-1, 1]) {
    add('box', C.x + s*(h+0.5), 4.5, C.z, 1, 9, h*2 + 2, [0.6,0.5,0.75], MAT.moon, 0.1);
    add('box', C.x, 4.5, C.z + s*(h+0.5), h*2 + 2, 9, 1, [0.6,0.5,0.75], MAT.moon, 0.1);
    add('box', C.x + s*(h-0.1), 3, C.z, 0.15, 0.2, h*2, [0.2,0.8,1], MAT.glow);
    add('box', C.x, 3, C.z + s*(h-0.1), h*2, 0.2, 0.15, [0.8,0.3,1], MAT.glow);
  }
  sign('SECRET JOBS', C.x, 3.8, C.z - h + 0.2, 7, 1.4, 0, '#2a0d40', '#e7b3ff');
  spots.push({ x: C.x, z: C.z - h + 2.5, r: 3, type: 'secret' });
  add('box', C.x, 2, C.z + h - 0.3, 2.4, 4, 0.2, [1,0.65,0.2], MAT.glow);
  sign('EXIT', C.x, 4.8, C.z + h - 0.5, 3, 0.9, Math.PI, '#402200', '#ffb347');
  spots.push({ x: C.x, z: C.z + h - 2, r: 2.5, type: 'exit' });

  // Penalty spot and dribble cones on the football field
  add('cyl', 24, 0.1, -117, 0.7, 0.05, 0.7, [1,1,1], MAT.plain);
  sign('PENALTIES', 39, 2.4, -117, 5, 1, -Math.PI/2, '#0b4a3c');
  sign('DRIBBLE', 39, 2.4, -88, 5, 1, -Math.PI/2, '#0b4a3c');
  spots.push({ x: 24, z: -117, r: 2.5, type: 'penalty' });
  spots.push({ x: 37, z: -88, r: 2.5, type: 'dribble' });

  // Vehicle centre and job board
  add('box', -40, 0.05, 14, 30, 0.1, 52, [0.12,0.14,0.22], MAT.tiles, 0.9);
  sign('VEHICLE CENTRE', -53, 6, 14, 24, 2.6, Math.PI/2, '#0d2a7a');
  for (const z of [3, 25]) add('cyl', -53.2, 3, z, 0.3, 6, 0.3, silver, MAT.metal);
  add('box', -14, 1.6, 30, 3.6, 2.2, 0.3, [0.1,0.55,0.45], MAT.metal, 0.6);
  add('cyl', -14, 0.4, 30, 0.3, 0.8, 0.3, silver, MAT.metal);
  sign('JOBS', -14, 1.8, 30.17, 3, 1.1, 0, '#0b4a3c');
  solid(-14, 30, 3.6, 0.5, 3);
  spots.push({ x: -14, z: 31.8, r: 2.5, type: 'jobs' });
  sign('LUXURY LIVING ON THE MOON', 34, 9, -20, 18, 3, -0.35, '#2b1f66');
  add('cyl', 34, 3.7, -20.3, 0.5, 7.5, 0.5, silver, MAT.metal); solid(34, -20, 1, 1, 7);
  return { solids, spots };
}

export const doorOf = id => ({ x: HOME_PLOTS[id].x, z: HOME_PLOTS[id].z + { starter: 8, cottage: 10, mansion: 13, palace: 18, crater: 10, cliff: 11 }[id]/2 + 1.4 });
export function buildHome(r, set, id) {
  const tint = { crater: [0.9,0.6,0.35], cliff: [0.5,0.55,0.85], starter: [0.75,0.55,0.4], cottage: [0.4,0.65,0.72], mansion: [0.78,0.78,0.86], palace: [0.92,0.82,0.55] }[id];
  return house(r, set, HOME_PLOTS[id].x, HOME_PLOTS[id].z, id, tint);
}
