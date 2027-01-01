// Pictures for everything sold in the marketplaces, drawn as SVG so they stay sharp and work offline.
import { VEHICLES, OUTFITS, FURNITURE } from './data.js';

const hex = c => '#' + c.map(v => Math.round(Math.min(1, v)*255).toString(16).padStart(2, '0')).join('');
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const R = (x, y, w, h, fill, rx = 2, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
const C = (cx, cy, r, fill, more = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${more}/>`;
const E = (cx, cy, rx, ry, fill, more = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const L = (d, colour, w = 3) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ink = '#141a33', shine = '#ffffff';

const wheel = (x, y, r) => C(x, y, r, ink) + C(x, y, r*0.55, '#cfd6ea') + C(x, y, r*0.18, ink);
const car = (body, type) => {
  const roof = type === 'sport' ? 'M27 55 Q40 40 58 41 L72 55Z' : type === 'jeep' || type === 'suv' ? 'M22 52 L28 33 H68 L78 52Z'
    : type === 'pickup' ? 'M40 52 L46 34 H66 L74 52Z' : 'M26 52 Q36 35 52 35 Q66 35 74 52Z';
  return P(roof, body) + P(roof, '#8fd8ff', 'transform="translate(50 52) scale(.72 .68) translate(-50 -52)"')
    + R(8, 50, 84, 20, body, 9) + R(12, 53, 76, 3, shine, 1, 'opacity=".45"') + R(85, 57, 7, 6, '#fff3a6') + R(8, 57, 6, 6, '#ff5252')
    + wheel(28, 72, 11) + wheel(73, 72, 11);
};
const bike = body => wheel(24, 68, 15) + wheel(77, 68, 15) + L('M24 68 L40 47 H62 L77 68', '#aab3cc', 4)
  + P('M33 52 Q45 34 63 46 L56 62 H40Z', body) + R(28, 43, 24, 7, ink, 3) + L('M62 46 L70 32 H78', ink, 4) + C(72, 42, 4, '#fff3a6');
const horse = body => L('M32 62 L28 86 M43 64 L45 86 M63 64 L60 86 M73 62 L79 85', body, 7) + E(52, 56, 27, 15, body)
  + P('M68 52 L72 24 L86 22 L93 36 L82 40 L78 58Z', body) + P('M75 24 L77 13 L83 22Z', body) + L('M71 24 Q62 34 66 50', ink, 5)
  + L('M26 52 Q10 58 14 78', ink, 7) + C(83, 30, 2.4, ink) + R(40, 41, 22, 8, '#c0283c', 3);
const house = (wall, roof, big) => R(6, 80, 88, 8, '#7d8296', 4)
  + (big ? R(10, 44, 22, 38, wall) + R(68, 44, 22, 38, wall) + P('M8 46 Q21 24 34 46Z', roof) + P('M66 46 Q79 24 92 46Z', roof) : '')
  + R(24, 42, 52, 40, wall) + P('M18 44 L50 16 L82 44Z', roof) + R(43, 60, 14, 22, '#4a2a18') + C(53, 71, 1.6, '#ffd54a')
  + [30, 60].map(x => R(x, 50, 10, 10, '#ffe58a') + L(`M${x+5} 50 V60 M${x} 55 H${x+10}`, '#9a6b1a', 1.2)).join('');
const sofa = c => R(16, 34, 68, 26, c, 10) + R(8, 48, 18, 28, c, 8) + R(74, 48, 18, 28, c, 8) + R(20, 55, 60, 18, c, 4)
  + R(22, 57, 27, 5, shine, 2, 'opacity=".25"') + R(51, 57, 27, 5, shine, 2, 'opacity=".25"') + L('M18 76 V84 M82 76 V84', '#5a3a22', 5);
const outfit = c => P('M36 14 L50 22 L64 14 L90 28 L82 48 L72 44 V86 H28 V44 L18 48 L10 28Z', c) + P('M36 14 L50 34 L64 14 L50 22Z', shine, 'opacity=".7"')
  + L('M50 34 V86', ink, 2) + R(32, 66, 14, 8, ink, 2, 'opacity=".25"') + R(54, 66, 14, 8, ink, 2, 'opacity=".25"') + C(62, 44, 5, '#ffd54a');
const bowl = (rim, food) => food + P('M12 54 H88 Q84 86 50 86 Q16 86 12 54Z', rim) + E(50, 54, 38, 5, shine, 'opacity=".6"');
const plate = food => E(50, 70, 43, 15, '#eef1fb') + E(50, 68, 33, 10, '#cfd6ea') + food;

const ART = {
  rice: () => bowl('#d8434a', P('M18 54 Q24 26 50 26 Q76 26 82 54Z', '#fffdf2') + [[36,40],[50,33],[62,42],[46,46],[70,49],[30,49]].map(([x,y]) => E(x, y, 3, 1.6, '#d9d2b6')).join('') + C(56, 36, 3, '#46a84a') + C(40, 34, 3, '#f28c28')),
  noodles: () => bowl('#2f62c9', L('M22 52 Q30 30 40 50 T58 48 T78 52 M26 46 Q40 24 52 44 T74 42', '#ffd45c', 4) + C(60, 38, 8, '#fff') + C(60, 38, 4, '#ffa51f')) + L('M62 14 L44 50 M76 18 L52 50', '#a5663a', 3),
  chicken: () => plate(P('M30 62 Q18 40 38 30 Q60 20 66 42 Q70 58 52 66 Q40 72 30 62Z', '#c9742a') + P('M34 40 Q46 30 58 36', shine, 'opacity=".3"') + L('M60 56 L76 66', '#fff6e0', 8) + C(78, 63, 6, '#fff6e0') + C(74, 71, 6, '#fff6e0')),
  pasta: () => plate(P('M22 64 Q30 30 50 30 Q72 30 78 64 Q50 76 22 64Z', '#ffcf4d') + L('M28 60 Q40 36 56 52 T72 56 M30 52 Q48 30 64 46', '#e9a825', 3) + P('M36 40 Q50 28 64 40 Q60 52 50 50 Q38 52 36 40Z', '#d6332c') + C(50, 38, 5, '#3f9b46')),
  burger: () => P('M14 44 Q16 16 50 16 Q84 16 86 44Z', '#e69a3a') + [[34,28],[50,23],[66,29],[44,35],[60,37]].map(([x,y]) => E(x, y, 3, 1.8, '#fff2cf')).join('')
    + P('M12 46 Q20 56 28 48 Q36 58 44 48 Q52 58 60 48 Q68 58 76 48 Q84 56 88 46Z', '#4caf50') + R(14, 53, 72, 7, '#e23b32', 3) + R(12, 61, 76, 11, '#6e3a1e', 5) + P('M20 60 H76 L66 72Z', '#ffd23f') + R(16, 74, 68, 13, '#e69a3a', 7),
  pizza: () => P('M12 24 Q50 4 88 24 L50 90Z', '#ffd257') + L('M12 24 Q50 4 88 24', '#c9742a', 9) + [[36,32],[62,34],[50,52],[48,72]].map(([x,y]) => C(x, y, 7, '#d6332c') + C(x-2, y-2, 2, '#ff8a75')).join('') + [[50,30],[40,48],[60,55]].map(([x,y]) => E(x, y, 4, 2, '#3f9b46')).join(''),
  sushi: () => R(8, 72, 84, 9, '#a5663a', 3) + L('M18 82 V90 M82 82 V90', '#7a4a28', 5) + [20, 50, 80].map((x, i) => C(x, 56, 16, '#14361f') + C(x, 56, 12, '#fffdf2') + C(x, 56, 5.5, ['#ff7a59', '#4caf50', '#ffb23f'][i])).join('') + P('M30 38 Q50 20 70 38 Q50 32 30 38Z', '#ff8a65'),
  starter: () => house('#d9a86c', '#8a4b32'), cottage: () => house('#6fc3c9', '#2d6f8f'), mansion: () => house('#e7e9f5', '#5567c9', true),
  palace: () => house('#f3d27a', '#b1473f', true) + P('M44 16 L47 6 L50 12 L53 6 L56 16Z', '#ffd54a'),
  crater: () => E(50, 84, 46, 10, '#6f7388') + house('#e0915a', '#7a3327') + C(12, 78, 9, '#8b8fa3') + C(89, 79, 8, '#8b8fa3'),
  cliff: () => P('M0 90 L16 34 L34 58 L52 22 L100 90Z', '#6c7190') + house('#8391d8', '#2c356e'),
  bella: () => L('M74 76 Q96 70 84 46', '#8a4a16', 9) + E(52, 70, 27, 18, '#fbf6ec') + E(66, 64, 14, 12, '#a85a17') + E(40, 72, 10, 9, '#1c1712') + C(40, 42, 23, '#fbf6ec')
    + P('M19 34 L18 10 L36 23Z', '#1c1712') + P('M44 22 L62 10 L61 36Z', '#a85a17') + P('M40 20 Q62 20 63 42 Q50 40 40 20Z', '#a85a17') + P('M30 22 Q17 28 18 44 Q28 40 30 22Z', '#1c1712')
    + [31, 49].map(x => E(x, 42, 4.5, 5.5, '#8bd42f') + E(x, 42, 1.6, 4.5, ink) + C(x+1.5, 40, 1.3, shine)).join('') + P('M37 50 H43 L40 54Z', '#ff8fa3') + L('M24 52 L8 49 M24 55 L9 58 M56 52 L72 49 M56 55 L71 58', '#9a9aa8', 1.2),
  tv: () => R(8, 18, 84, 54, ink, 6) + R(13, 23, 74, 44, '#1e88ff') + C(66, 40, 12, '#7fd3ff') + P('M13 67 L38 40 L55 58 L66 48 L87 67Z', '#0c3f8f') + R(42, 72, 16, 10, '#7d8296') + R(28, 81, 44, 6, '#7d8296', 3),
  console: () => P('M22 34 H78 Q92 36 94 62 Q96 80 82 78 Q72 74 66 62 H34 Q28 74 18 78 Q4 80 6 62 Q8 36 22 34Z', '#2b3157') + L('M24 50 H40 M32 42 V58', '#dfe6ff', 6) + [[70,42,'#ffd54a'],[78,50,'#ff5a76'],[62,50,'#4ad2ff'],[70,58,'#5fe08a']].map(([x,y,c]) => C(x, y, 4.5, c)).join(''),
  telescope: () => L('M50 56 L30 90 M50 56 L70 90 M50 56 V90', '#8a8fa8', 4) + `<g transform="rotate(-28 50 44)">` + R(16, 34, 60, 20, '#f1c255', 5) + R(72, 30, 14, 28, '#c9932f', 4) + R(8, 39, 10, 10, ink) + E(86, 44, 3, 12, '#8fd8ff') + '</g>' + C(80, 12, 3, shine) + C(20, 20, 2, shine),
  robot: () => L('M50 16 V6', '#aab3cc') + C(50, 6, 4, '#ff5a76') + R(26, 14, 48, 34, '#e3e8f7', 14) + R(33, 23, 34, 15, ink, 7) + C(42, 30, 4, '#37ffc4') + C(58, 30, 4, '#37ffc4') + R(30, 52, 40, 30, '#c7cfe6', 9) + C(50, 66, 7, '#4a8bff') + L('M30 58 L16 70 M70 58 L84 70', '#aab3cc', 7) + R(34, 82, 11, 10, '#7d8296') + R(55, 82, 11, 10, '#7d8296'),
  players: () => C(34, 34, 14, '#ffb27a') + P('M12 78 Q14 50 34 50 Q54 50 56 78Z', '#4a8bff') + C(68, 38, 12, '#8d5a3b') + P('M48 80 Q50 54 68 54 Q86 54 88 80Z', '#ff5ad1') + C(50, 84, 10, '#ffd54a', 'stroke="#a9740a" stroke-width="2"'),
};
for (const v of VEHICLES) ART[v.id] = () => v.type === 'bike' ? bike(hex(v.color)) : v.type === 'horse' ? horse(hex(v.color)) : car(hex(v.color), v.type);
for (const o of OUTFITS) ART[o.id] = () => outfit(hex(o.tint.map(t => t*0.92)));
for (const f of FURNITURE) ART[f.id] = () => sofa(f.id === 'oblack' ? '#17171d' : hex(f.color)) + (f.id === 'oblack' ? L('M20 40 H80', '#ffd54a', 2) : '');

export const art = id => `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[id]?.() ?? R(20, 30, 60, 50, '#c9932f', 6) + L('M20 46 H80', '#7a5a1a', 4)}</svg>`;
