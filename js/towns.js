// The capital, the coast town and every station, built from simple shapes.
import { M, MAT } from './engine.js';
import { placer, vehicle } from './models.js';
import { STATIONS, MODES } from './transport.js';

export const PATROLS = [
  { path: [[-68, 604], [68, 604], [68, 596], [-68, 596]], speed: 9 },
  { path: [[5, 690], [5, 556], [-5, 556], [-5, 690]], speed: 7 },
];
export const MARKET = { x: 20, z: -690 };

export function buildTowns(r, withSigns = true) {
  const sign = (...a) => withSigns && r.addSign(...a);
  const solids = [], spots = [];
  const solid = (x, z, sx, sz, h = 5) => solids.push({ x0: x-sx/2, x1: x+sx/2, z0: z-sz/2, z1: z+sz/2, h });
  const add = (mesh, x, y, z, sx, sy, sz, color, kind = 0, gloss = 0.2, ry = 0) => r.add('fixed', mesh, M.trs(x, y, z, sx, sy, sz, ry), color, kind, gloss);
  const put = (mesh, x, y, z, s = 1, ry = 0) => r.add('fixed', mesh, M.trs(x, y, z, s, s, s, ry), [1,1,1], MAT.model);
  const silver = [0.68,0.72,0.84], road = [0.1,0.11,0.16], paint = [0.95,0.9,0.55];

  const paving = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x += 8) for (let z = z0; z <= z1; z += 8) put('tile', x, -0.07, z); };
  const street = (x, z, sx, sz) => {
    add('box', x, 0.03, z, sx, 0.08, sz, road, MAT.plain, 0.5);
    const along = sx > sz;
    for (let d = -Math.max(sx, sz)/2 + 3; d < Math.max(sx, sz)/2; d += 7) add('box', x + (along ? d : 0), 0.09, z + (along ? 0 : d), along ? 3 : 0.3, 0.02, along ? 0.3 : 3, paint);
  };
  const plate = (text, x, z, ry = 0) => { add('cyl', x, 1.6, z, 0.18, 3.2, 0.18, silver, MAT.metal); sign(text, x, 3.5, z, 5.2, 0.8, ry, '#0b5a34'); solid(x, z, 0.3, 0.3, 3); };

  // A public building: solid block, columns, lit door, name and a desk spot in front
  const building = (name, x, z, w, d, h, colour, opts = {}) => {
    add('box', x, h/2, z, w, h, d, colour, MAT.windows, 0.4);
    add('box', x, h + 0.35, z, w + 1.4, 0.7, d + 1.4, silver, MAT.metal, 0.9);
    if (opts.dome) add('dome', x, h + 0.6, z, w*0.5, w*0.42, w*0.5, opts.dome, MAT.metal, 0.9);
    if (opts.columns) for (let i = -3; i <= 3; i++) if (i) add('cyl', x + i*w/7.6, h/2, z + d/2 + 1, 0.8, h, 0.8, [0.9,0.9,0.95], MAT.plain, 0.6);
    add('box', x, 1.7, z + d/2 + 0.06, 3, 3.4, 0.12, [1,0.78,0.4], MAT.glow);
    add('box', x, 0.12, z + d/2 + 2, Math.min(w, 12), 0.2, 3, [0.55,0.56,0.62], MAT.plain, 0.5);
    sign(name, x, h - 1, z + d/2 + (opts.columns ? 1.6 : 0.12), Math.min(w - 1, 15), 1.5, 0, '#12325c');
    solid(x, z, w, d, h);
  };

  // ===== Unity City, the capital =====
  paving(-80, 80, 520, 688);
  street(0, 604, 14, 168); street(0, 600, 164, 12); street(0, 650, 164, 9);
  for (let z = 528; z < 690; z += 16) if (Math.abs(z - 600) > 10 && Math.abs(z - 650) > 8) for (const s of [-1, 1]) { put('lamp', s*9, 0, z); solid(s*9, z, 0.5, 0.5, 6); }
  plate('Unity Avenue', 10, 612); plate('Justice Street', -20, 590); plate('Liberty Road', -22, 657);
  sign('UNITY CITY · CAPITAL TERRITORY', 0, 9, 689, 26, 2.4, Math.PI, '#2a1b8f');
  for (const s of [-1, 1]) add('cyl', s*13.5, 5, 689, 0.5, 10, 0.5, silver, MAT.metal);
  building('GOVERNMENT HOUSE', 0, 534, 24, 14, 11, [0.85,0.82,0.74], { columns: true, dome: [0.95,0.72,0.2] });
  building('HOUSE OF ASSEMBLY', -45, 566, 22, 14, 8, [0.5,0.62,0.55], { columns: true, dome: [0.15,0.55,0.4] });
  building('HIGH COURT', 45, 566, 22, 14, 9, [0.72,0.66,0.6], { columns: true });
  building('POLICE HEADQUARTERS', -45, 621, 20, 13, 7, [0.25,0.34,0.62]);
  building('TRANSPORT MINISTRY', 45, 621, 20, 13, 7, [0.4,0.55,0.68]);
  building('STATE SECRETARIAT', -26, 522, 14, 8, 8, [0.62,0.6,0.7]);
  // Military base: a fenced yard with a hangar, flags and tents
  building('MILITARY BASE', -66, 664, 14, 10, 5, [0.28,0.36,0.22]);
  for (let x = -74; x <= -20; x += 6) { add('cyl', x, 0.7, 683, 0.25, 1.4, 0.25, [0.5,0.55,0.4]); add('box', x + 3, 1, 683, 6, 0.12, 0.12, [0.5,0.55,0.4]); }
  solid(-47, 683, 56, 0.4, 1.4);
  for (const [x, z] of [[-60,676], [-30,676], [-30,656]]) { add('cyl', x, 2, z - 1.4, 0.15, 4, 0.15, silver, MAT.metal); add('box', x + 0.8, 3.6, z - 1.4, 1.5, 0.9, 0.08, [0.1,0.6,0.25], MAT.glow); }
  for (const x of [-24, -18]) { add('cone', x, 1.4, 674, 4.4, 2.8, 4.4, [0.35,0.42,0.22]); solid(x, 674, 3, 3, 2); }
  vehicle(r, 'fixed', -52, 0.1, 672, 0.4, { type: 'jeep', color: [0.25,0.35,0.15] });
  building('MAINTENANCE DEPOT', 45, 662, 20, 9, 5, [0.75,0.5,0.15]);
  vehicle(r, 'fixed', 32, 0.1, 672, 1.6, { type: 'pickup', color: [0.95,0.65,0.05] });
  vehicle(r, 'fixed', -24, 0.1, 611, Math.PI/2, { type: 'suv', color: [0.85,0.85,0.9] });
  // Homes of the capital
  for (const [x, z, ry] of [[-68,530,1], [68,566,-1], [-70,584,1], [70,582,-1]]) { put('cottage', x, 0, z, 1, ry*Math.PI/2); solid(x, z, 8.2, 8.2, 6); }
  for (let i = 0; i < 20; i++) { const a = i/20*6.283, x = Math.cos(a)*112, z = 604 + Math.sin(a)*112; put('tower', x, 0, z, 0.9 + (i % 4)*0.25, i); }

  // ===== Tranquility Town =====
  paving(-68, 68, -756, -652);
  street(0, -704, 12, 104); street(0, -704, 136, 10);
  sign('TRANQUILITY TOWN · CRATER COAST', 0, 9, -653, 28, 2.4, Math.PI, '#0b4a3c');
  for (const s of [-1, 1]) add('cyl', s*14.5, 5, -653, 0.5, 10, 0.5, silver, MAT.metal);
  plate('Harbour Street', 9, -694); plate('Crater Lane', -18, -712);
  for (const [x, z, ry] of [[-22,-682,1], [-42,-682,1], [-22,-722,1], [-42,-712,1], [22,-722,-1], [42,-700,-1]]) { put('cottage', x, 0, z, 1, ry*Math.PI/2); solid(x, z, 8.2, 8.2, 6); }
  building('TOWN HALL', 0, -750, 18, 10, 7, [0.6,0.72,0.78], { dome: [0.2,0.6,0.7] });
  building('MOON OBSERVATORY', -24, -744, 12, 9, 6, [0.5,0.5,0.65], { dome: [0.75,0.78,0.88] });
  // open-air market stall
  add('box', MARKET.x, 0.7, MARKET.z, 7, 1.4, 1.6, [0.5,0.32,0.18]); solid(MARKET.x, MARKET.z, 7, 1.6, 3);
  for (let i = 0; i < 8; i++) add('box', MARKET.x - 3.5 + i, 4, MARKET.z + 0.4, 1, 0.18, 3, i % 2 ? [0.9,0.9,0.95] : [0.9,0.2,0.25]);
  for (const s of [-1, 1]) add('cyl', MARKET.x + s*3.6, 2, MARKET.z, 0.18, 4, 0.18, silver, MAT.metal);
  for (let i = 0; i < 9; i++) add('sphere', MARKET.x - 2.8 + i*0.7, 1.65, MARKET.z, 0.55, 0.5, 0.55, [[1,0.3,0.2],[1,0.75,0.1],[0.3,0.8,0.3]][i % 3]);
  sign('TOWN MARKET', MARKET.x, 5, MARKET.z, 7, 1.1, 0, '#7a2410');
  spots.push({ x: MARKET.x, z: MARKET.z + 2.5, r: 2.8, type: 'townshop' });
  for (let i = 0; i < 16; i++) { const a = i/16*6.283, x = Math.cos(a)*92, z = -706 + Math.sin(a)*80; add('sphere', x, 0, z, 14, 8 + (i % 4)*4, 12, [0.38,0.39,0.44], MAT.moon, 0, i); }

  // ===== Stations =====
  for (const s of STATIONS) {
    const m = MODES[s.mode], P = placer(r, 'fixed', s.x, 0, s.z, 0);
    const pole = (px, colour) => { P('cyl', px, 1.6, -1.6, 0.16, 3.2, 0.16, silver, MAT.metal); P('sphere', px, 3.3, -1.6, 0.4, 0.4, 0.4, colour, MAT.glow); };
    if (s.mode === 'bus') { P('box', 0, 2.9, -1.6, 4.4, 0.18, 1.6, [0.1,0.5,0.85], MAT.metal); for (const e of [-1, 1]) P('box', e*2, 1.45, -2.2, 0.14, 2.9, 0.14, silver, MAT.metal); P('box', 0, 0.55, -2, 3, 0.14, 0.6, [0.5,0.32,0.18]); }
    else if (s.mode === 'taxi') { P('box', 0, 0.06, 0, 5, 0.05, 3, [0.95,0.75,0.1]); pole(-2.2, [1,0.8,0.1]); }
    else if (s.mode === 'train') {
      P('box', 0, 0.2, 0, 7, 0.35, 5, [0.55,0.56,0.62]); P('box', 0, 4, -1, 7, 0.25, 3.5, [0.6,0.2,0.25], MAT.metal);
      for (const e of [-1, 1]) P('cyl', e*3.2, 2, -2.4, 0.25, 4, 0.25, silver, MAT.metal);
      for (const e of [-0.8, 0.8]) P('box', e - 5.2, 0.1, 0, 0.16, 0.14, 36, silver, MAT.metal, 0.9);
      for (let i = -17; i <= 17; i += 2) P('box', -5.2, 0.05, i, 2.6, 0.08, 0.5, [0.3,0.2,0.14]);
    } else {
      const colour = { heli: [1,0.55,0.1], jet: [0.2,0.8,1], ship: [0.8,0.35,1] }[s.mode];
      P('cyl', 0, 0.06, 0, 9, 0.1, 9, [0.12,0.13,0.2], MAT.plain, 0.6);
      for (let i = 0; i < 20; i++) P('sphere', Math.cos(i/20*6.283)*4.4, 0.2, Math.sin(i/20*6.283)*4.4, 0.3, 0.3, 0.3, colour, MAT.glow);
      pole(4.8, colour);
    }
    sign(`${m.icon} ${s.name}`, s.x, s.mode === 'train' ? 5 : 4.2, s.z - 1.6, 5.4, 0.9, 0, '#141a38');
    spots.push({ x: s.x, z: s.z, r: 3, type: 'station', station: s });
  }
  return { solids, spots };
}
