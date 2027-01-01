import { Renderer, MAT } from './engine.js';
import { buildWorld, buildHome, loadPlaza, doorOf, HOME_PLOTS, HATCH, CAVE, PILGRIMAGE } from './world.js';
import { buildRooms, rooms, roomAt, FOOD_PORTAL, ARENA_PORTAL } from './rooms.js';
import { makeNav } from './nav.js';
import { ZONES, zoneAt, MODES, STATIONS, stationsFrom, fare, payFare } from './transport.js';
import * as jobs from './careers.js';
import { buildTowns, PATROLS } from './towns.js';
import { art } from './icons.js';
import * as estate from './property.js';
import * as net from './online.js';
import { createActivities } from './activities.js';
import { loadGLB, Character, Actor } from './gltf.js';
import { M } from './engine.js';
import { cat, vehicle, placer } from './models.js';
import { newState, buy, eat, spin, upgrade, daily, regen, newBadges, CATALOG, sell, sellValue } from './economy.js';
import { VEHICLES, HOUSES, PETS, FURNITURE, FOOD, PRIZES, SPIN_PRICE, REWARDS, OUTFITS, BADGES, DAILY_REWARD, TECH } from './data.js';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en');
const SAVE = 'demoon-save-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };
let state = load();
if (state) upgrade(state);
let visiting = null;                             // a friend's home being viewed
const save = (now = false) => { if (!state) return; if (now && net.online()) net.sync().catch(() => {}); try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch { /* private mode */ } };

const low = matchMedia('(pointer: coarse)').matches;
let r;
try { r = new Renderer($('gl'), low); }
catch (e) { $('start').innerHTML = `<div class="panel"><p>Sorry, the 3D engine could not start: ${e.message}</p></div>`; throw e; }

// Load the 3D assets before building the city
$('play').disabled = true; const playLabel = $('play').textContent; $('play').textContent = 'Loading…';
let plazaGLB, maleGLB, femaleGLB;
try {
  let loaded = 0;
  [plazaGLB, maleGLB, femaleGLB] = await Promise.all(['de_moon_plaza_scene', 'demoon_male', 'demoon_female'].map(async n => {
    const glb = await loadGLB(`assets/${n}.glb`); $('loadbar').style.width = `${++loaded*30}%`; return glb; }));
} catch (e) { $('play').textContent = 'Could not load. Check the connection and reopen.'; $('splash').remove(); throw e; }
loadPlaza(r, plazaGLB);
const people = { boy: new Character(maleGLB), girl: new Character(femaleGLB) };
for (const [name, c] of Object.entries(people)) r.addSkin(name, c.data);
$('play').disabled = false; $('play').textContent = playLabel;
$('loadbar').style.width = '100%';
setTimeout(() => { $('splash').classList.add('gone'); setTimeout(() => $('splash').remove(), 700); }, Math.max(300, 1800 - performance.now()));

const { solids, spots } = buildWorld(r);
let homeWalls = [], roomSpots = [], townSolids = [], townSpots = [], navs = {};
const zone = () => zoneAt(player.z);
const route = (from, to) => (navs[zoneAt(from.z)] ??= makeNav([...solids, ...townSolids, ...homeWalls], ZONES[zoneAt(from.z)].bounds))(from, to);
const homeNow = () => visiting
  ? { id: visiting.home ?? 'starter', owned: visiting.owned ?? [], badges: [] }
  : { id: state?.home ?? 'starter', owned: state?.owned ?? [], badges: state?.badges ?? [] };
const usableHomes = () => HOUSES.filter(h => state ? estate.usable(state, h.id) : h.id === 'starter');
let signsMade = false;
function rebuildStatic() {                      // homes appear when owned or rented
  Object.values(r.meshes).forEach(m => m.fixed.data.length = 0);
  buildWorld(r, false);                         // signs only need creating once
  homeWalls = [];
  for (const h of usableHomes()) homeWalls.push(...buildHome(r, 'fixed', h.id).walls);
  const towns = buildTowns(r, !signsMade);
  townSolids = towns.solids; townSpots = towns.spots;
  const inside = buildRooms(r, homeNow(), !signsMade);
  signsMade = true; roomSpots = inside.spots; homeWalls.push(...inside.solids);
  navs = {};
  r.upload('fixed');
}
rebuildStatic();

const player = { x: 0, z: 34, y: 0, vy: 0, ry: Math.PI, phase: 0, move: 0, riding: null };
const pet = { x: 2, z: 35, ry: Math.PI, phase: 0 };
const cam = { yaw: 0, pitch: 0.24, dist: 7 };
const steer = { yaw: null, input: 0 };          // the direction frame while a move is held
let face = false, touched = 0;
let guide = null;                               // { dest, auto, path, timer }
let trip = null, shift = null;                  // a ride on public transport; a career shift
let sitting = null, sleeping = null, fading = false, nightTold = false;
const keys = {}, stick = { x: 0, y: 0, id: null };
let running = false, playing = false, shot = null, cooldown = 0, dayTime = 60, shopNear = null;
const ball = { x: 24, z: -100, y: 0.45, vx: 0, vz: 0, spin: 0 };
const inCave = () => player.x > 300;            // any indoor place
const HOUR = 480/24;
const moonHour = () => (12 + dayTime/HOUR) % 24;
const isNight = () => moonHour() >= 19 || moonHour() < 6;
const residence = () => doorOf(state?.home ?? 'starter');

// Parked vehicles at the Vehicle Centre
const parked = VEHICLES.map((v, i) => ({ v, x: i % 2 ? -46 : -34, z: -8 + Math.floor(i/2)*8.5 }));
// People strolling around
const walkers = Array.from({ length: low ? 8 : 18 }, (_, i) => ({
  lane: [-13.5, -3, 3, 13.5, -58, 56][i % 6], z: -130 + (i*37) % 180, dir: i % 2 ? 1 : -1, speed: 1.1 + (i % 5)*0.18,
  actor: new Actor(i % 2 ? 'girl' : 'boy', people[i % 2 ? 'girl' : 'boy'],
    [[1,1,1],[0.25,0.3,0.55],[0.85,0.2,0.3],[0.2,0.6,0.65],[0.95,0.8,0.45]][i % 5]),
}));
let me = null, host = null, oneShot = null;                  // the player's animated model; a short gesture
function myActor() {
  const look = state?.look ?? document.querySelector('[name=look]:checked').value;
  if (me?.skin !== look) me = new Actor(look, people[look]);
  return me;
}
const gesture = name => { oneShot = { name, left: people.boy.clips[name].length }; };

r.vehicle = (x, z) => vehicle(r, 'moving', x, 0.1, z, 0, VEHICLES.find(v => v.id === 'sedan'));
const act = createActivities({ player, ball, cam, r, M, people, reward, toast: m => toast(m), get state() { return state; } });
net.connect(() => state, next => { state = upgrade(next); try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch {} rebuildStatic(); hud(); });

// ---------- UI ----------
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 2600);
}
function hud() {
  if (!state) return;
  $('pname').textContent = `${state.name} ${BADGES.filter(b => state.badges.includes(b.id)).slice(-4).map(b => b.icon).join('')}`;
  $('gold').textContent = fmt(state.gold);
  $('energy').style.width = state.energy + '%'; $('energytext').textContent = `${Math.round(state.energy)}/100 energy`;
  const status = act.status();
  $('quest').textContent = visiting ? `🏠 Visiting ${visiting.name}. Use the exit portal or Go Home.`
    : trip ? `${MODES[trip.mode].icon} Travelling…`
    : shift ? `${jobs.career(shift.id).icon} ${shift.steps[shift.step].label} (${shift.step + 1}/${shift.steps.length})`
    : guide ? `🧭 ${guide.auto ? 'Walking' : 'Follow the arrows'} to ${guide.dest.name}`
    : status || (!state.mallVisited ? `❗ Visit AT6 Mall. Reward: ${fmt(REWARDS.mallQuest)} Gold` : 'Earn Gold: jobs board, sports, underground');
}
function reward(gold, msg) {
  state.gold += gold; toast(`${msg}  +${fmt(gold)} Gold`); celebrate(); save(true); hud();
}
function celebrate() {
  for (const b of newBadges(state)) setTimeout(() => toast(`${b.icon} Badge: ${b.name}  +${fmt(b.bonus)} Gold`), 2700);
}
function modal(title, rows) {
  $('modal').classList.remove('map', 'market');
  $('mtitle').textContent = title; $('mbody').replaceChildren();
  for (const row of rows) {
    const div = document.createElement('div'); div.className = 'row';
    const text = document.createElement('span'); text.textContent = row.text;
    if (row.sub) { const s = document.createElement('small'); s.textContent = row.sub; text.append(s); }
    if (row.art) { const pic = document.createElement('span'); pic.className = 'thumb'; pic.innerHTML = art(row.art); div.append(pic); }
    div.append(text);
    if (row.input) { const i = document.createElement('input'); i.id = row.input; i.placeholder = row.hint ?? ''; i.maxLength = 40;
      i.autocomplete = 'off'; if (row.secret) { i.type = 'password'; i.inputMode = 'numeric'; } div.append(i); }
    const buttons = row.buttons ?? (row.label ? [row] : []);
    if (buttons.length) {
      const wrap = document.createElement('span'); wrap.className = 'buttons';
      for (const x of buttons) { const b = document.createElement('button'); b.textContent = x.label; b.disabled = !!x.off; b.onclick = x.run; wrap.append(b); }
      div.append(wrap);
    }
    $('mbody').append(div);
  }
  $('modal').hidden = false; stopInput();
}
const close = () => $('modal').hidden = true;
function cards(title, list) {
  modal(title, []);
  const grid = document.createElement('div'); grid.className = 'grid';
  for (const c of list) {
    const b = document.createElement('button'); b.textContent = c.icon; b.disabled = !!c.off; b.onclick = c.run;
    for (const line of [c.name, c.sub]) { const s = document.createElement('small'); s.textContent = line; b.append(s); }
    grid.append(b);
  }
  $('mbody').append(grid);
}
$('close').onclick = close;

function purchase(item, again) {
  // Big purchases ask first
  modal(`Buy ${item.name}?`, [
    { text: `Price: ${fmt(item.price)} Gold`, label: 'Yes, buy', run: () => {
      const res = buy(state, item.id); toast(res.msg); if (res.ok) { celebrate(); rebuildStatic(); } save(true); hud(); again(); } },
    { text: 'Keep my Gold', label: 'No', run: again },
  ]);
}
// Every shop is a market stall: awning, wallet and one card per item
function market(title, goods) {
  modal(title, []);
  $('modal').classList.add('market');
  const add = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  add($('mbody'), 'div', 'awning');
  add($('mbody'), 'p', 'wallet', `Your Gold: ${fmt(state.gold)}`);
  const shelf = add($('mbody'), 'div', 'shelf');
  for (const g of goods) {
    const card = add(shelf, 'div', 'ware');
    add(card, 'div', 'pic').innerHTML = art(g.id); add(card, 'b', '', g.name); if (g.sub) add(card, 'small', 'tag', g.sub);
    for (const x of g.buttons) { const b = add(card, 'button', '', x.label); b.disabled = !!x.off; b.onclick = x.run; }
  }
}
const stall = (title, list, again, extra = () => null) => market(title, list.map(item => {
  const own = state.owned.includes(item.id), use = own && extra(item);
  return { id: item.id, name: item.name, sub: own ? 'Owned' : `${fmt(item.price)} Gold`,
    buttons: own ? [...(use ? [use] : []), ...(sellValue(state, item.id) ? [{ label: 'Sell', run: () => sellItem(item.id, again) }] : [])]
      : [{ label: 'Buy', off: state.gold < item.price, run: () => purchase(item, again) }] };
}));
const ride = item => ({ label: 'Ride', run: () => { startRide(item); close(); } });
function sellItem(id, again) {
  const name = CATALOG[id].name;
  modal(`Sell ${name}`, [
    { text: `Sell to the shop for ${fmt(sellValue(state, id))} Gold`, label: 'Sell', run: () => {
      toast(sell(state, id).msg); if (player.riding?.id === id) player.riding = null; rebuildStatic(); save(true); hud(); again(); } },
    ...(net.online() ? [{ text: 'Or sell to friends at your price', input: 'ask', hint: 'Gold' },
      { text: 'Held in the market until bought or cancelled', label: 'List', run: () => {
        const ask = Number(value('ask'));
        if (!Number.isSafeInteger(ask) || ask < 1) return toast('Type a price in whole Gold');
        attempt(() => net.listItem(id, ask), () => { if (player.riding?.id === id) player.riding = null; hud(); playerMarket(); }); } }]
      : [{ text: 'To sell to friends, set up Friends first' }]),
    { text: 'Keep it', label: 'Back', run: again },
  ]);
}
function playerMarket() {
  if (!net.online()) return friendsSetup();
  modal('Player market', [{ text: 'Loading…' }]);
  attempt(net.listings, ({ listings }) => market('Player market', listings.map(l => ({ id: l.item, name: CATALOG[l.item]?.name ?? l.item,
    sub: `${fmt(l.price)} Gold · ${l.mine ? 'your listing' : l.seller}`,
    buttons: [l.mine ? { label: 'Cancel', run: () => attempt(() => net.cancelListing(l.id), playerMarket) }
      : { label: 'Buy', off: state.gold < l.price || state.owned.includes(l.item), run: () => modal(`Buy from ${l.seller}?`, [
        { text: `${fmt(l.price)} Gold`, input: 'pin', hint: 'Passcode' },
        { text: '', label: 'Buy', run: () => attempt(() => net.buyListing(value('pin'), l.id), () => { toast('It is yours!'); hud(); playerMarket(); }) },
        { text: '', label: 'Back', run: playerMarket }]) }] }))));
}
const shops = {
  food: (name = 'Food court') => market(`${name} market`, FOOD.map(f => ({ id: f.id, name: f.name, sub: `${f.price} Gold · +${f.energy} energy`,
    buttons: [{ label: 'Eat', run: () => { toast(eat(state, f.id).msg); save(true); hud(); shops.food(name); } }] }))),
  vehicles: () => stall('Vehicle market', VEHICLES, shops.vehicles, ride),
  homes: () => property(),
  furniture: () => stall('Furniture and tech market', [...FURNITURE, ...TECH], shops.furniture),
  pets: () => stall('Pet market', PETS, shops.pets),
  outfits: () => stall('Outfit market', OUTFITS, shops.outfits, o => state.outfit === o.id ? null
    : { label: 'Wear', run: () => { state.outfit = o.id; save(true); shops.outfits(); } }),
  all: () => market('Moon marketplace', [['burger', 'Food', 'food'], ['fit_blue', 'Outfits', 'outfits'], ['sedan', 'Vehicles', 'vehicles'], ['cottage', 'Homes', 'homes'], ['rtr', 'Furniture', 'furniture'], ['bella', 'Pets', 'pets'], ['players', 'Player market', 'players']]
    .map(([id, name, k]) => ({ id, name, sub: '', buttons: [{ label: 'Enter', run: () => k === 'players' ? playerMarket() : shops[k]() }] }))),
};
const shopFor = name => ({ 'Furniture World': 'furniture', 'Pet Paradise': 'pets', 'Vehicle Centre': 'vehicles', 'Moon Estates': 'homes', 'Sports Outfit': 'outfits' }[name] ?? 'food');

// ---------- Property ----------
const left = ms => ms > 86_400_000 ? `${Math.ceil(ms/86_400_000)} days` : ms > 3_600_000 ? `${Math.ceil(ms/3_600_000)} h` : `${Math.ceil(ms/60_000)} min`;
function deal(title, res) { toast(res.msg); if (res.ok) { celebrate(); rebuildStatic(); save(true); hud(); } property(); }
const confirm = (title, text, run) => modal(title, [{ text, label: 'Yes', run }, { text: 'No, go back', label: 'No', run: property }]);
function property() {
  estate.settle(state).forEach(toast);
  const now = Date.now();
  const rows = HOUSES.map(h => {
    const owned = h.id === 'starter' || state.owned.includes(h.id), rentLeft = (state.tenancy[h.id] ?? 0) - now;
    const building = state.building?.id === h.id, value = estate.saleValue(state, h.id);
    const ask = (verb, kind, work) => ({ label: verb, off: state.gold < estate.price(h.id, kind), run: () =>
      confirm(`${verb} ${h.name}?`, `${fmt(estate.price(h.id, kind))} Gold`, () => deal(h.name, work())) });
    const buttons = [];
    if (estate.usable(state, h.id)) buttons.push({ label: state.home === h.id ? '🏠 Living here' : 'Move in', off: state.home === h.id, run: () => deal(h.name, estate.moveIn(state, h.id)) });
    if (!owned && !building) buttons.push(ask('Buy', 'buy', () => estate.buyHome(state, h.id)), ask('Build', 'build', () => estate.buildHomeJob(state, h.id)),
      ask('Rent', 'rent', () => estate.rentHome(state, h.id, 'rent')), ask('Lease', 'lease', () => estate.rentHome(state, h.id, 'lease')));
    if (value) buttons.push({ label: 'Sell', run: () => confirm(`Sell ${h.name}?`, `You get ${fmt(value)} Gold`, () => deal(h.name, estate.sellHome(state, h.id))) });
    const sub = building ? `Being built: ${left(Math.max(0, state.building.readyAt - now))} left`
      : owned ? 'Yours' : rentLeft > 0 ? `Rented: ${left(rentLeft)} left`
      : `Buy ${fmt(h.price)} · Build ${fmt(estate.price(h.id, 'build'))} · Rent a day ${fmt(estate.price(h.id, 'rent'))} · Lease 30 days ${fmt(estate.price(h.id, 'lease'))}`;
    return { art: h.id, text: h.name, sub, buttons };
  });
  const things = state.owned.filter(id => !HOUSES.some(h => h.id === id) && !id.startsWith('fit_')).map(id => CATALOG[id]?.name);
  modal('My property', [...rows, { text: 'My things', sub: things.join(', ') || 'Nothing yet' },
    { text: 'Invite friends over', label: 'Invite', run: invite }]);
}
function invite() {
  if (!net.online()) return friendsSetup();
  modal('Invite a friend', [{ text: 'Loading…' }]);
  attempt(net.social, data => modal('Invite a friend', data.friends.length
    ? data.friends.map(f => ({ text: f.name, label: 'Invite', run: () => attempt(() => net.say(f.id, 1), () => toast(`Invitation sent to ${f.name}`)) }))
    : [{ text: 'Add friends first with the Friends button' }]));
}

// ---------- Careers ----------
function careersBoard(office) {
  const list = jobs.CAREERS.filter(c => !office || c.office === office);
  modal(office ?? 'Government and public service jobs', [
    ...(shift ? [{ text: `On duty: ${jobs.title(state, shift.id)}`, label: 'Stop shift', run: () => { endShift(); close(); hud(); } }] : []),
    ...list.map(c => ({ text: `${c.icon} ${c.name} · ${jobs.title(state, c.id)}`, sub: `${c.info}. Pays ${fmt(jobs.pay(state, c.id))} Gold · ${c.office}`,
      label: zone() === 'unity' ? 'Start shift' : 'How to get there', off: !!shift,
      run: () => zone() === 'unity' ? startShift(c.id) : openMap() })),
  ]);
}
function startShift(id) {
  act.stop(); close(); guide = null;
  shift = jobs.startShift(state, id);
  const c = jobs.career(id);
  if (c.ride) { player.riding = { id: `work_${id}`, ...c.ride }; player.y = 0; }
  toast(`${c.icon} Shift started. Follow the green beam.`); guideToStep();
}
function guideToStep() {
  const step = shift.steps[shift.step];
  if (zone() !== 'unity' || roomAt(player.x) || Math.hypot(player.x - step.x, player.z - step.z) < 3) return;
  guide = { dest: { name: step.label, x: step.x, z: step.z }, auto: false, path: route(player, step) ?? [[step.x, step.z]], timer: 1 };
}
function endShift() {
  if (player.riding?.id.startsWith('work_')) player.riding = null;
  shift = null; guide = null;
}
function doStep() {
  const step = shift.steps[shift.step];
  const finish = choice => {
    const res = jobs.advance(state, shift, choice);
    if (!res.ok) return toast(res.msg);
    close(); guide = null;
    if (!res.finished) { toast('✅ Done. On to the next one.'); guideToStep(); return hud(); }
    const name = jobs.title(state, shift.id); endShift();
    reward(res.gold, res.promoted ? `🎉 Promoted to ${res.promoted}!` : `Shift complete, ${name}!`);
  };
  if (!step.ask) return finish();
  const [question, answers] = step.ask;
  modal(step.label, [{ text: question }, ...answers.map((a, i) => ({ text: a, label: 'Choose', run: () => finish(i) }))]);
}

// ---------- Transport ----------
const rides = {
  bus: { type: 'bus', color: [0.1, 0.5, 0.85] }, taxi: { type: 'taxi', color: [0.98, 0.75, 0.05] }, train: { type: 'train', color: [0.8, 0.15, 0.2] },
  heli: { type: 'heli', color: [0.95, 0.5, 0.1] }, jet: { type: 'jet', color: [0.9, 0.92, 0.97] }, ship: { type: 'ship', color: [0.75, 0.78, 0.9] },
};
function travel(mode, from, to, free = false) {
  const toZone = zoneAt(to.z);
  if (!free) { const res = payFare(state, mode, zoneAt(from.z), toZone); if (!res.ok) return toast(res.msg); toast(res.msg); save(true); }
  close(); act.stop(); endShift(); sitting = null; player.riding = null;
  trip = { mode, from: { x: from.x, z: from.z }, to, t: 0, phase: 'out' }; stopInput(); hud();
}
function boardAt(station) {
  const m = MODES[station.mode];
  modal(`${m.icon} ${station.name}`, [{ text: `${m.name} from ${ZONES[station.zone].name}`, sub: `${ZONES[station.zone].lga}, ${ZONES[station.zone].state}` },
    ...stationsFrom(station).map(s => ({ text: s.name, sub: `${ZONES[s.zone].name} · ${fmt(fare(s.mode, station.zone, s.zone))} Gold`,
      label: 'Travel', off: state.gold < fare(s.mode, station.zone, s.zone), run: () => travel(s.mode, station, s) }))]);
}
function callTaxi() {
  if (roomAt(player.x)) return toast('Taxis wait outside. Step out first.');
  const here = zone();
  modal('🚕 Call a taxi', [...places().map(p => ({ text: `${p.icon} ${p.name}`, sub: `${fmt(fare('taxi', here, here))} Gold`, label: 'Go',
    run: () => travel('taxi', player, p) })),
    ...Object.entries(ZONES).filter(([k]) => k !== here).map(([k, z]) => ({ text: `🏙️ ${z.name}`, sub: `${fmt(fare('taxi', here, k))} Gold`, label: 'Go',
      run: () => travel('taxi', player, z.centre) }))]);
}
// The vehicle leaves, the screen fades, then it arrives
function moveTrip(dt) {
  trip.t += dt;
  const air = trip.mode === 'heli' || trip.mode === 'jet' || trip.mode === 'ship';
  const out = trip.phase === 'out', point = out ? trip.from : trip.to;
  const k = out ? Math.min(1, trip.t/2.6) : Math.max(0, 1 - trip.t/2.4), away = k*k;
  const dir = trip.mode === 'train' ? [0, 1] : trip.mode === 'heli' ? [0.25, 0] : [point.x > 0 ? -1 : 1, 0];
  const reach = air ? (trip.mode === 'heli' ? 12 : 45) : trip.mode === 'train' ? 24 : 30;
  const offset = out ? away*reach : -away*reach;
  player.x = point.x + dir[0]*offset + (trip.mode === 'train' ? -5.2 : 0); player.z = point.z + dir[1]*offset;
  player.y = air ? away*(trip.mode === 'ship' ? 60 : 26) : 0;
  player.ry = Math.atan2(dir[0] || 1e-3, dir[1]); player.move = 0;
  cam.yaw = turn(cam.yaw, player.ry + Math.PI*0.75, Math.min(1, dt*2)); cam.pitch = 0.25; steer.yaw = null;
  if (out && trip.t > 2.6 && !fading) fade(() => { trip.phase = 'in'; trip.t = 0; });
  else if (!out && trip.t > 2.4) {
    const { to, mode } = trip; trip = null;
    Object.assign(player, { x: to.x, z: to.z, y: 0, vy: 0 }); cam.yaw = player.ry + Math.PI;
    const z = ZONES[zoneAt(to.z)]; toast(`${MODES[mode].icon} Welcome to ${to.name ?? z.name}, ${z.name}`);
  }
}

// ---------- Rooms and portals ----------
function fade(action) {
  if (fading) return;
  fading = true; stopInput(); $('fade').classList.add('on');
  setTimeout(() => { action(); sitting = null; $('fade').classList.remove('on'); fading = false; hud(); }, 320);
}
function place(x, z, ry) { Object.assign(player, { x, z, y: 0, vy: 0, ry, riding: null }); cam.yaw = ry + Math.PI; cam.pitch = 0.24; face = false; steer.yaw = null; $('view').classList.remove('on'); }
function enter(key) {
  const R = rooms[key]; act.stop(); place(R.x, R.z + R.hd - 3.2, Math.PI); cam.pitch = 0.3;
  if (key === 'home') toast(visiting ? `Welcome to ${visiting.name}'s home` : 'Home sweet home');
}
function outsideOf(key) {
  if (key === 'cave') return { x: HATCH.x + 6, z: HATCH.z, ry: Math.PI/2 };
  const p = key === 'food' ? FOOD_PORTAL : key === 'arena' ? ARENA_PORTAL : residence();
  return { x: p.x, z: p.z + 2.6, ry: 0 };
}
function leave() {
  const key = roomAt(player.x); act.stop(); sleeping = null;
  if (visiting) { visiting = null; rebuildStatic(); }
  const out = outsideOf(key); place(out.x, out.z, out.ry);
}
const portals = () => [{ ...FOOD_PORTAL, key: 'food', name: 'Food Hall', color: [1,0.55,0.15] },
  { ...ARENA_PORTAL, key: 'arena', name: 'Sports Arena', color: [0.15,1,0.65] },
  { ...residence(), key: 'home', name: 'My Home', color: [0.35,0.65,1] }];

// ---------- Sleeping ----------
function sleep(spot) {
  if (!isNight()) return toast('Not sleepy yet. Bedtime is after 7 pm.');
  sleeping = { left: 3.5, bed: spot.bed, x: spot.x, z: spot.z }; stopInput(); toast('Goodnight… 💤');
}
function wake() {
  const { x, z } = sleeping; sleeping = null;
  fade(() => { dayTime += (((7 - moonHour()) + 24) % 24)*HOUR; state.energy = 100; nightTold = false; place(x, z, Math.PI/2); save(true); toast('☀️ Good morning! Energy is full.'); });
}

// ---------- Map and guide ----------
const places = () => {
  const z = roomAt(player.x) ? 'at6' : zone(), stations = STATIONS.filter(s => s.zone === z).map(s => ({ icon: MODES[s.mode].icon, name: s.name, x: s.x, z: s.z }));
  return [...(z === 'at6' ? cityPlaces() : z === 'unity' ? [
    { icon: '🏛️', name: 'Government House', x: 0, z: 547 }, { icon: '📜', name: 'House of Assembly', x: -45, z: 579 }, { icon: '⚖️', name: 'High Court', x: 45, z: 579 },
    { icon: '👮', name: 'Police Headquarters', x: -45, z: 634 }, { icon: '🚦', name: 'Transport Ministry', x: 45, z: 634 }, { icon: '🗂️', name: 'Secretariat', x: -26, z: 533 },
    { icon: '🎖️', name: 'Military Base', x: -66, z: 675 }, { icon: '🔧', name: 'Maintenance Depot', x: 45, z: 670 },
  ] : [{ icon: '🛍️', name: 'Town Market', x: 20, z: -687 }, { icon: '🏛️', name: 'Town Hall', x: 0, z: -739 }, { icon: '🔭', name: 'Observatory', x: -24, z: -733 }]), ...stations];
};
const cityPlaces = () => [
  { icon: '🏠', name: 'Home', ...residence() }, { icon: '🏬', name: 'AT6 Mall', x: 0, z: -38 },
  { icon: '🍔', name: 'Food Hall', ...FOOD_PORTAL }, { icon: '🏀', name: 'Sports Arena', ...ARENA_PORTAL },
  { icon: '🚗', name: 'Vehicle Centre', x: -28, z: 14 }, { icon: '📦', name: 'Jobs', x: -14, z: 33 },
  { icon: '🎰', name: 'Lucky Moon', x: 0, z: -54 }, { icon: '⚽', name: 'Penalties', x: 24, z: -117 },
  { icon: '⛪', name: 'Church', x: -50, z: 52 }, { icon: '🕌', name: 'Mosque', x: 50, z: 52 },
  { icon: '🕊️', name: 'Pilgrimage', x: 0, z: 65 }, { icon: '💎', name: 'Underground', x: HATCH.x + 3, z: HATCH.z },
];
function setGuide(dest, auto) {
  if (trip) return;
  if (roomAt(player.x)) {
    if (dest.name === 'Home' && roomAt(player.x) === 'home' && !visiting) return toast('You are already home');
    return fade(() => { leave(); setGuide(dest, auto); });
  }
  act.stop(); close();
  const path = route(player, dest);
  if (!path) return toast('No way there from here');
  guide = { dest, auto, path, timer: 1 }; steer.yaw = null; face = false; $('view').classList.remove('on'); hud();
  toast(auto ? `Walking to ${dest.name}. Move to stop.` : `Follow the arrows to ${dest.name}`);
}
function stopGuide(msg) { guide = null; if (msg) toast(msg); hud(); }
function goHomeNow() {
  if (!playing || trip) return;
  if (visiting && !roomAt(player.x)) { visiting = null; rebuildStatic(); }
  const home = { name: 'Home', ...residence() };
  // from another town the ride home is free
  if (!roomAt(player.x) && zone() !== 'at6') { endShift(); return travel('train', player, STATIONS.find(s => s.mode === 'train' && s.zone === 'at6'), true); }
  setGuide(home, true);
}

function openMap() {
  modal('Moon map', []);
  $('modal').classList.add('map');
  const key = roomAt(player.x) ? 'at6' : zone(), Z = ZONES[key], B = Z.bounds;
  $('mtitle').textContent = `Map: ${Z.name}, ${Z.state}`;
  const k = 588/(B.x1 - B.x0 + 4);
  const c = document.createElement('canvas'); c.id = 'bigmap'; c.width = 588; c.height = Math.round((B.z1 - B.z0 + 4)*k); $('mbody').append(c);
  const g = c.getContext('2d'), ox = B.x0 - 2, oz = B.z0 - 2, P = (x, z) => [(x - ox)*k, (z - oz)*k];
  g.fillStyle = '#111b45'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#5566aa';
  for (const b of [...solids, ...townSolids, ...homeWalls]) if (b.x0 < 100 && zoneAt(b.z0) === key) g.fillRect(...P(b.x0, b.z0), (b.x1-b.x0)*k, (b.z1-b.z0)*k);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const p of places()) {
    const [x, y] = P(p.x, p.z);
    g.font = '26px system-ui'; g.fillStyle = '#fff'; g.fillText(p.icon, x, y);
    g.font = 'bold 15px system-ui';           // neighbours around the mall get their names on different sides
    const [dx, dy, align] = { 'Food Hall': [-18, 0, 'right'], 'Sports Arena': [18, 0, 'left'], 'Lucky Moon': [0, -22, 'center'] }[p.name] ?? [0, 22, 'center'];
    g.textAlign = align; g.fillText(p.name, x + dx, y + dy); g.textAlign = 'center';
  }
  const me = roomAt(player.x) ? outsideOf(roomAt(player.x)) : player, [mx, my] = P(me.x, me.z);
  g.fillStyle = '#ff5ad1'; g.beginPath(); g.arc(mx, my, 9, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  c.onclick = e => {
    const b = c.getBoundingClientRect(), x = (e.clientX - b.x)/b.width*c.width/k + ox, z = (e.clientY - b.y)/b.height*c.height/k + oz;
    const near = places().find(p => Math.hypot(p.x - x, p.z - z) < 8);
    setGuide(near ?? { name: 'your pin', x, z }, false);
  };
  const list = document.createElement('div'); list.className = 'chips';
  for (const p of places()) { const b = document.createElement('button'); b.textContent = `${p.icon} ${p.name}`; b.onclick = () => setGuide(p, false); list.append(b); }
  const taxi = document.createElement('button'); taxi.textContent = '🚕 Call a taxi'; taxi.onclick = callTaxi; list.prepend(taxi);
  for (const [other, z] of Object.entries(ZONES)) if (other !== key) { const b = document.createElement('button'); b.textContent = `🏙️ To ${z.name}`; b.onclick = callTaxi; list.append(b); }
  if (guide) { const b = document.createElement('button'); b.textContent = '✖ Stop guide'; b.onclick = () => { stopGuide(); close(); }; list.append(b); }
  $('mbody').append(list);
}

function jobsBoard() {
  cards('Jobs board', [...act.jobs.map(j => ({ icon: j.icon, name: j.name, sub: j.info, off: j.need && !j.need(),
    run: () => { j.start(); close(); hud(); } })),
    { icon: '🏛️', name: 'Government jobs', sub: 'Police, courts, military and more in Unity City', run: () => careersBoard() }]);
}

// ---------- Friends (online) ----------
const value = id => $(id)?.value.trim() ?? '';
const attempt = async (work, after) => {
  try { const res = await work(); await after?.(res); } catch (e) { toast(e.message); }
};
function friendsSetup() {
  modal('Online account', [
    { text: 'Save your progress online', sub: 'Choose a simple passcode and keep your friend code to restore on another device.' },
    { text: 'Choose a passcode', input: 'pin', hint: '1–16 letters or numbers' },
    { text: 'Create online account', label: 'Create', run: () => attempt(() => net.register(state.name.replace(/[^A-Za-z0-9 _]/g, '').slice(0, 14) || 'Moon Player', value('pin')), friends) },
    { text: 'Already have an account? Friend code', input: 'code', hint: '8 letters/numbers' },
    { text: 'Passcode', input: 'restorePin', hint: 'Your passcode' },
    { text: 'Restore with code', label: 'Restore', run: () => attempt(() => net.restoreWithCode(value('code'), value('restorePin')), () => { save(); location.reload(); }) },
    { text: 'Or use an old account key', input: 'key', hint: 'account key' },
    { text: 'Use it on this device', sub: 'Replaces the progress on this device', label: 'Restore',
      run: () => attempt(() => net.restore(value('key')), () => { save(); location.reload(); }) },
  ]);
}
function friends() {
  if (visiting) return modal('Friends', [{ text: `You are visiting ${visiting.name}`, label: 'Go home', run: goHome }]);
  if (!net.online()) return friendsSetup();
  modal('Friends', [{ text: 'Loading…' }]);
  attempt(net.social, data => {
    if ($('modal').hidden) return;
    const gifts = data.gifts.reduce((a, g) => a + g.amount, 0);
    modal('Friends', [
      { text: `Your friend code: ${data.friend_code}` },
      ...(gifts ? [{ text: `🎁 ${data.gifts.map(g => g.name).join(', ')} sent you ${fmt(gifts)} Gold`, label: 'Open',
        run: () => attempt(net.claimGifts, () => { toast('Gift received!'); hud(); friends(); }) }] : []),
      ...data.requests.flatMap(q => [
        { text: `${q.name} wants to be your friend`, sub: 'Enter your passcode, then choose', input: `pin_${q.id}`, hint: 'Passcode' },
        { text: '', label: 'Accept', run: () => attempt(() => net.answerFriend(value(`pin_${q.id}`), q.id, true), friends) },
        { text: '', label: 'Decline', run: () => attempt(() => net.answerFriend(value(`pin_${q.id}`), q.id, false), friends) }]),
      ...data.friends.map(f => ({ text: `👤 ${f.name}`, label: 'Choose', run: () => friend(f) })),
      ...data.messages.map(m => { const f = m.phrase === 1 && data.friends.find(x => x.name === m.name);
        return { text: `💬 ${m.name}: ${net.PHRASES[m.phrase]}`, ...(f ? { label: 'Visit', run: () => visit(f) } : {}) }; }),
      { text: "Friend's code", input: 'code', hint: '8 letters/numbers' },
      { text: 'Passcode', input: 'pin', hint: 'Passcode' },
      { text: 'Send a friend request', label: 'Send', run: () => attempt(() => net.requestFriend(value('pin'), value('code')),
        () => { toast('Request sent'); friends(); }) },
      { text: 'Account key for your other device', sub: 'Keep it private, like a password', label: 'Show',
        run: () => modal('Account key', [{ text: net.online().secret }, { text: 'Back', label: 'Back', run: friends }]) },
    ]);
  });
}
function friend(f) {
  modal(f.name, [
    { text: 'Visit their home', label: 'Visit', run: () => visit(f) },
    ...net.GIFT_SIZES.map(n => ({ text: `🎁 Gift ${fmt(n)} Gold`, label: 'Gift', off: state.gold < n, run: () => modal('Are you sure?', [
      { text: `Give ${fmt(n)} Gold to ${f.name}?`, label: 'Yes, give', run: () => attempt(() => net.sendGift(f.id, n), () => { toast('Gift sent!'); hud(); friend(f); }) },
      { text: 'Keep my Gold', label: 'No', run: () => friend(f) }]) })),
    ...net.PHRASES.map((p, i) => ({ text: p, label: 'Say', run: () => attempt(() => net.say(f.id, i), () => toast('Sent')) })),
  ]);
}
function visit(f) {
  attempt(() => net.visit(f.id), data => {
    visiting = data; guide = null; close();
    fade(() => { rebuildStatic(); enter('home'); });
  });
}
function goHome() { close(); goHomeNow(); }

function prizeMachine() {
  modal('Lucky Moon machine', [
    { text: `One spin: ${fmt(SPIN_PRICE)} game Gold`, sub: 'Game Gold only. Never real money.', label: 'Spin', off: state.gold < SPIN_PRICE,
      run: () => { const res = spin(state); toast(res.msg); if (res.ok) { celebrate(); rebuildStatic(); } save(true); hud(); prizeMachine(); } },
    ...PRIZES.map(p => ({ text: p.name, sub: `${p.weight / 10}% chance` })),
  ]);
}
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
  if (b.dataset.open === 'shop') shops.all();
  if (b.dataset.open === 'friends') friends();
  if (b.dataset.open === 'map') openMap();
  if (b.dataset.open === 'bag') modal('Inventory', state.owned.map(id => {
    const v = VEHICLES.find(v => v.id === id);
    return { art: id, text: CATALOG[id]?.name ?? id, buttons: [...(v && !inCave() ? [ride(v)] : []),
      ...(sellValue(state, id) ? [{ label: 'Sell', run: () => sellItem(id, () => document.querySelector('[data-open=bag]').click()) }] : [])] };
  }).concat({ text: 'Homes and property', label: 'Open', run: property }));
  if (b.dataset.open === 'menu') modal('Settings', [
    { text: 'My property', label: 'Open', run: property },
    { text: 'My career', label: 'Open', run: () => careersBoard() },
    { text: 'Stop the current job or game', label: 'Stop', off: !act.job && !act.game, run: () => { act.stop(); hud(); close(); } },
    { text: 'My badges', label: 'Show', run: () => modal('Badges', BADGES.map(x => ({ text: `${x.icon} ${x.name}`,
      sub: state.badges.includes(x.id) ? 'Earned' : `Reward ${fmt(x.bonus)} Gold` }))) },
    { text: 'Start a new game', sub: net.online() ? 'Signs this device out and erases its progress' : 'Erases this device’s progress', label: 'Reset', run: () => modal('Erase progress?', [
      { text: 'This cannot be undone on this device', label: 'Erase', run: () => { state = null; net.signOut(); try { localStorage.removeItem(SAVE); } catch {} location.reload(); } },
      { text: 'Keep playing', label: 'Cancel', run: close }]) },
  ]);
});

function startRide(v) { player.riding = v; player.y = 0; toast(`Riding ${v.name}. Press Interact to get off.`); }

// ---------- Interaction ----------
function nearest() {
  const at = (x, z, d) => Math.hypot(player.x - x, player.z - z) < d;
  const doing = act.action();
  if (doing) return doing;
  if (sleeping || fading || trip) return null;
  if (shift) { const s = shift.steps[shift.step]; if (zone() === 'unity' && at(s.x, s.z, 3.5)) return { label: s.label, run: doStep }; }
  if (sitting) return { label: 'Stand up', run: () => { place(sitting.from.x, sitting.from.z, Math.PI); sitting = null; } };
  if (roomAt(player.x)) for (const s of roomSpots) if (at(s.x, s.z, s.r)) {
    if (s.type === 'leave') return { label: 'Go outside', run: () => fade(leave) };
    if (s.type === 'bed') return visiting ? null : { label: isNight() ? 'Sleep until morning' : 'Bed (sleep after 7 pm)', run: () => sleep(s) };
    if (s.type === 'sofa') return { label: 'Sit and chill', run: () => { sitting = { ...s.seat, from: { x: s.x + 2.9, z: s.z } }; Object.assign(player, { x: s.seat.x, z: s.seat.z, ry: Math.PI }); } };
    if (s.type === 'property' && !visiting) return { label: 'My property and invites', run: property };
    if (s.type === 'shop') return { label: `Order at ${s.name}`, run: () => shops.food(s.name) };
    if (s.type === 'hoops' && !act.game) return { label: 'Start the 3-point challenge', run: act.hoops };
  }
  if (!roomAt(player.x)) for (const h of usableHomes()) if (h.id !== state.home && at(doorOf(h.id).x, doorOf(h.id).z, 2))
    return { label: `Move into ${h.name}`, run: () => { toast(estate.moveIn(state, h.id).msg); rebuildStatic(); save(true); } };
  const hatch = at(HATCH.x, HATCH.z, 4.5);
  if (hatch && player.riding?.id === 'jeep') return { label: 'Drive down to the underground base', run: () => {
    fade(() => { place(CAVE.x, CAVE.z + CAVE.half - 4, Math.PI); toast('Welcome to the secret base'); }); } };
  if (player.riding?.id.startsWith('work_')) return null;
  if (player.riding) return { label: `Get off ${player.riding.name}`, run: () => { player.riding = null; } };
  if (!roomAt(player.x)) for (const s of townSpots) if (at(s.x, s.z, s.r)) {
    if (s.type === 'townshop') return { label: 'Shop at the Town Market', run: shops.all };
    if (s.type === 'station') return { label: `${MODES[s.station.mode].icon} ${s.station.name}: choose a destination`, run: () => boardAt(s.station) };
  }
  if (zone() === 'unity') for (const [name, x, z] of [['House of Assembly', -45, 579], ['High Court', 45, 579], ['Police Headquarters', -45, 634], ['Transport Ministry', 45, 634], ['State Secretariat', -26, 532], ['Military Base', -66, 675], ['Maintenance Depot', 45, 670]])
    if (at(x, z, 4)) return { label: `Work at the ${name}`, run: () => careersBoard(name) };
  if (zone() === 'unity' && at(0, 547, 5)) return { label: 'Visit Government House', run: () => modal('Government House', [
    { text: 'The Governor leads Central Moon State', sub: 'Lawmakers make the rules, judges settle disagreements, police keep people safe.' }, { text: 'Public service jobs', label: 'Open', run: () => careersBoard() }]) };
  if (zone() === 'tranq' && at(-24, -733, 4)) return { label: 'Look through the big telescope', run: () => toast('🔭 You can see Earth: home to about 8 billion people.') };
  if (zone() === 'tranq' && at(0, -739, 4)) return { label: 'Read the town notice board', run: () => modal('Tranquility Town', [{ text: 'Crater Coast LGA, Tranquility State', sub: 'Reach us by train, helicopter, jet or space ship.' }]) };
  for (const p of parked) if (at(p.x, p.z, 3.6)) {
    const own = state.owned.includes(p.v.id);
    return { label: own ? `Ride ${p.v.name}` : `Buy ${p.v.name} (${fmt(p.v.price)})`,
      run: () => own ? startRide(p.v) : purchase(p.v, close) };
  }
  for (const s of spots) if (at(s.x, s.z, s.r)) {
    if (s.type === 'shop') return { label: `Enter ${s.name}`, run: shops[shopFor(s.name)] };
    if (s.type === 'prize') return { label: 'Play Lucky Moon', run: prizeMachine };
    if (s.type === 'jobs') return act.job || act.game ? { label: 'Finish what you are doing first', run: () => {} }
      : { label: 'Open the jobs board', run: jobsBoard };
    if (s.type === 'hatch') return { label: 'Locked: drive here in your Crater Jeep', run: () => toast('Only a Crater Jeep can reach the underground base.') };
    if (s.type === 'exit') return { label: 'Climb back up', run: () => fade(leave) };
    if (s.type === 'secret' && !act.game && !act.job) return { label: 'Secret job: crystal run (60,000)', run: act.crystalRun };
    if (s.type === 'penalty' && !act.game) return { label: 'Start a penalty shootout', run: act.penalties };
    if (s.type === 'dribble' && !act.game) return { label: 'Start the dribble challenge', run: act.dribble };
    if (s.type === 'worship') return { label: `Take a quiet moment in the ${s.name}`, run: () => toast('🕊️ A peaceful moment. May your day be blessed.') };
    if (s.type === 'pilgrimage') { const [name, info] = PILGRIMAGE[s.index];
      return { label: `Learn about ${name}`, run: () => modal(name, [{ text: info }]) }; }
  }
  if (!act.game && at(ball.x, ball.z, 2.2)) return { label: 'Kick the ball', run: () => {
    const dx = ball.x - player.x, dz = ball.z - player.z, l = Math.hypot(dx, dz) || 1;
    ball.vx = dx/l*22; ball.vz = dz/l*22; } };
  for (const hz of [-110.5, -79.5]) {
    const hoop = hz + (hz < -95 ? 0.35 : -0.35);
    if (at(-30, hoop, 10) && !shot) return { label: 'Shoot basketball', run: () => {
      const d = Math.hypot(player.x + 30, player.z - hoop), hit = Math.random() < Math.max(0.15, 0.95 - d*0.085);
      shot = { t: 0, x: player.x, z: player.z, tx: -30 + (hit ? 0 : (Math.random() < 0.5 ? -1.6 : 1.6)), tz: hoop, hit };
    } };
  }
  return null;
}
const interact = () => { if (playing && $('modal').hidden) { if (!player.riding) gesture('Interact'); nearest()?.run(); } hud(); };
const wave = () => { if (playing && !player.riding && $('modal').hidden) gesture('Wave'); };
const jump = () => { if (player.y === 0 && !trip && !player.riding && !sitting && !sleeping) player.vy = act.jumpSpeed; };

// ---------- Input ----------
function stopInput() { for (const k in keys) keys[k] = false; stick.x = stick.y = 0; stick.id = null; $('stick').firstElementChild.style.transform = ''; }
addEventListener('keydown', e => {
  if (!playing) return;
  if (e.code === 'Escape') close();
  if (!$('modal').hidden) return;
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); jump(); }
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyG') wave();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', stopInput);
const stickMove = e => {
  if (e.pointerId !== stick.id) return;
  const b = $('stick').getBoundingClientRect(), max = b.width*0.36;
  let x = e.clientX - b.x - b.width/2, y = e.clientY - b.y - b.height/2;
  const l = Math.hypot(x, y); if (l > max) { x *= max/l; y *= max/l; }
  stick.x = x/max; stick.y = y/max; $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`;
};
$('stick').addEventListener('pointerdown', e => { stick.id = e.pointerId; $('stick').setPointerCapture(e.pointerId); stickMove(e); });
$('stick').addEventListener('pointermove', stickMove);
for (const ev of ['pointerup', 'pointercancel']) $('stick').addEventListener(ev, stopInput);
let drag = null;
$('gl').addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('gl').setPointerCapture(e.pointerId); });
$('gl').addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const turned = (e.clientX - drag.x)*0.006;
  cam.yaw -= turned; if (steer.yaw !== null) steer.yaw -= turned;
  touched = performance.now(); cam.pitch = Math.min(1.1, Math.max(0.05, cam.pitch + (e.clientY - drag.y)*0.004));
  drag.x = e.clientX; drag.y = e.clientY;
});
for (const ev of ['pointerup', 'pointercancel']) $('gl').addEventListener(ev, () => drag = null);
addEventListener('wheel', e => { if ($('modal').hidden) cam.dist = Math.min(18, Math.max(4, cam.dist + e.deltaY*0.01)); }, { passive: true });
$('gohome').onclick = goHomeNow; $('map').onclick = () => { if (playing) openMap(); };
$('view').onclick = () => { face = !face; cam.yaw = face ? player.ry : player.ry + Math.PI; cam.pitch = 0.14; touched = performance.now(); $('view').classList.toggle('on', face); };
$('wave').onclick = wave; $('jump').onclick = jump; $('act').onclick = interact;
$('run').onclick = () => { running = !running; $('run').classList.toggle('on', running); };

function welcome() {
  regen(state); estate.settle(state).forEach(toast);
  const bonus = daily(state);
  if (bonus) toast(`☀️ Daily reward: +${fmt(DAILY_REWARD)} Gold`);
  celebrate(); save(true); hud();
}
function begin() {
  playing = true; $('start').hidden = true; $('hud').hidden = false; rebuildStatic();
  // fetch progress from other devices first, so today's reward is not given twice
  (net.online() ? net.pull().catch(e => toast(e.message)) : Promise.resolve()).then(() => { welcome(); rebuildStatic(); });
}
$('play').onclick = () => {
  state ??= newState($('nick').value.trim() || 'Moon Player');
  state.look ??= document.querySelector('[name=look]:checked').value;
  begin();
};
if (state) { $('nick').value = state.name; $('nick').disabled = true;
  document.querySelectorAll('#start label').forEach(l => l.hidden = true); $('play').textContent = 'Continue'; }

// ---------- Simulation ----------
const collide = (o, rad, height = 0) => {
  for (const list of [solids, townSolids, homeWalls]) for (const b of list) {
    if (height > b.h) continue;
    const cx = Math.max(b.x0, Math.min(o.x, b.x1)), cz = Math.max(b.z0, Math.min(o.z, b.z1));
    const dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
    if (d >= rad) continue;
    if (d > 1e-4) { o.x = cx + dx/d*rad; o.z = cz + dz/d*rad; }
    else {                                   // inside the box: leave by the closest side
      const exits = [[o.x - b.x0, b.x0 - rad, null], [b.x1 - o.x, b.x1 + rad, null], [o.z - b.z0, null, b.z0 - rad], [b.z1 - o.z, null, b.z1 + rad]];
      const [, x, z] = exits.sort((a, c) => a[0] - c[0])[0];
      o.x = x ?? o.x; o.z = z ?? o.z;
    }
  }
};
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from))*k;

function update(dt) {
  if (trip) { moveTrip(dt); dayTime += dt; return hud(); }
  let ix = stick.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let iy = stick.y + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  let mag = Math.min(1, Math.hypot(ix, iy));
  if (sleeping) { if ((sleeping.left -= dt) <= 0 && !fading) wake(); mag = 0; }
  if (fading || sleeping) mag = 0;
  if (sitting && mag > 0.3) { player.x = sitting.from.x; player.z = sitting.from.z; sitting = null; }
  if (sitting) mag = 0;
  const sprint = (running || keys.ShiftLeft || keys.ShiftRight) && state.energy > 0;
  let speed = player.riding ? player.riding.speed : sprint ? 8.5 : 4;
  let heading = null;
  if (mag > 0.08) {
    if (guide?.auto) stopGuide('Stopped');
    const input = Math.atan2(ix, iy);
    // keep the same direction while the camera swings round behind
    if (steer.yaw === null || Math.abs(Math.atan2(Math.sin(input - steer.input), Math.cos(input - steer.input))) > 0.6) Object.assign(steer, { yaw: cam.yaw, input });
    heading = input + steer.yaw;
    if (face) { face = false; $('view').classList.remove('on'); }
  } else steer.yaw = null;
  if (guide?.auto && !fading) {
    while (guide.path.length > 1 && Math.hypot(guide.path[0][0] - player.x, guide.path[0][1] - player.z) < 0.8) guide.path.shift();
    heading = Math.atan2(guide.path[0][0] - player.x, guide.path[0][1] - player.z);
    mag = 1; if (!player.riding) speed = 7.5;
  }
  player.sprinting = sprint || (guide?.auto && !player.riding);
  player.move = mag;
  if (heading !== null && mag > 0.08) {
    player.ry = turn(player.ry, heading, Math.min(1, dt*12));
    let step = speed*mag*dt;
    if (guide?.auto) step = Math.min(step, Math.hypot(guide.path[0][0] - player.x, guide.path[0][1] - player.z));
    player.x += Math.sin(heading)*step; player.z += Math.cos(heading)*step;
    player.phase += step*(player.riding ? 0.9 : 2.2);
    if (sprint && !player.riding && !guide?.auto) state.energy = Math.max(0, state.energy - dt*2);
    // camera follows from behind, unless the player has just turned it
    if (!drag && performance.now() - touched > 1200) cam.yaw = turn(cam.yaw, player.ry + Math.PI, Math.min(1, dt*3));
  }
  player.vy -= 9*dt; player.y += player.vy*dt;          // low Moon gravity
  if (player.y < 0) { player.y = 0; player.vy = 0; }
  const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const R = rooms[roomAt(player.x)];
  if (R) {
    player.x = limit(player.x, R.x - R.hw + 0.5, R.x + R.hw - 0.5); player.z = limit(player.z, R.z - R.hd + 0.5, R.z + R.hd - 0.5);
  } else { const B = ZONES[zone()].bounds; player.x = limit(player.x, B.x0, B.x1); player.z = limit(player.z, B.z0, B.z1); }
  // vehicles wait outside holy places
  if (player.riding && spots.some(s => (s.type === 'worship' && Math.hypot(player.x - s.x, player.z - s.z) < 9) || (s.type === 'pilgrimage' && Math.hypot(player.x, player.z - 72) < 11))) {
    player.riding = null; toast('Please walk here. Your ride is safe.');
  }
  if (!sitting) collide(player, player.riding ? 1.3 : 0.45);

  // walking into a portal
  if (!fading && !sitting && !sleeping) {
    if (R) {
      if (roomAt(player.x) !== 'cave' && player.z > R.z + R.hd - 1.5 && Math.abs(player.x - R.x) < 1.2) fade(leave);
    } else if (zone() === 'at6') for (const p of portals()) {
      if (Math.hypot(player.x - p.x, player.z - p.z) > 1.2 || (guide?.auto && Math.hypot(guide.dest.x - p.x, guide.dest.z - p.z) > 1)) continue;
      guide = null; fade(() => enter(p.key));
    }
  }
  if (guide) {
    const d = Math.hypot(player.x - guide.dest.x, player.z - guide.dest.z);
    if (d < (guide.auto ? 0.9 : 2.5)) stopGuide(`You have arrived: ${guide.dest.name}`);
    else if (!guide.auto && (guide.timer -= dt) < 0) { guide.timer = 1; guide.path = route(player, guide.dest) ?? guide.path; }
  }
  if (isNight() && !nightTold && !roomAt(player.x)) { nightTold = true; toast('🌙 It is night. Go home to sleep.'); }

  if (!state.mallVisited && zone() === 'at6' && player.z < -31 && Math.abs(player.x) < 70) {
    state.mallVisited = true; state.gold += REWARDS.mallQuest; hud(); save(); toast(`Quest complete! +${fmt(REWARDS.mallQuest)} Gold`);
  }
  // walking up to a food counter opens the order screen once
  const counter = !player.riding && !act.game && [...spots, ...roomSpots].find(s => s.type === 'shop' && Math.hypot(player.x - s.x, player.z - s.z) < 1.4);
  if (counter && !guide && counter !== shopNear && shopFor(counter.name) === 'food') { shopNear = counter; stopInput(); shops.food(counter.name); }
  if (!counter) shopNear = null;
  act.update(dt);
  dayTime += dt;
  // Football
  const d = Math.hypot(ball.x - player.x, ball.z - player.z);
  if (d < 1 && player.y < 0.8 && act.game?.type !== 'penalty') { ball.vx = (ball.x - player.x)/(d||1)*speed*1.3; ball.vz = (ball.z - player.z)/(d||1)*speed*1.3; }
  ball.x += ball.vx*dt; ball.z += ball.vz*dt; ball.spin += Math.hypot(ball.vx, ball.vz)*dt*2;
  ball.vx *= 1 - dt*1.3; ball.vz *= 1 - dt*1.3;
  if (!act.game && Math.abs(ball.x - 24) < 3.8 && Math.abs(ball.z + 100) > 28.3) {
    state.gold += REWARDS.goal; hud(); save(); toast(`GOAL! +${fmt(REWARDS.goal)} Gold`);
    Object.assign(ball, { x: 24, z: -100, vx: 0, vz: 0 });
  }
  if (act.game?.type === 'penalty') ball.z = Math.max(ball.z, -128);
  else {
  if (Math.abs(ball.x - 24) > 17) { ball.vx *= -0.8; ball.x = 24 + Math.sign(ball.x - 24)*17; }
  if (Math.abs(ball.z + 100) > 29) { ball.vz *= -0.8; ball.z = -100 + Math.sign(ball.z + 100)*29; }
  }
  if (shot && (shot.t += dt) > 1.1) {
    if (shot.hit) { state.gold += REWARDS.basket; hud(); save(); toast(`Basket! +${fmt(REWARDS.basket)} Gold`); }
    else toast('Missed! Try from closer.');
    shot = null;
  }
  if (state.owned.includes('bella')) {
    const dx = player.x - pet.x, dz = player.z - pet.z, l = Math.hypot(dx, dz);
    if (l > 30) { pet.x = player.x - 2; pet.z = player.z; }
    else if (l > 2.2) {
      const s = Math.min(l - 2, dt*Math.max(6, l*2)); pet.x += dx/l*s; pet.z += dz/l*s;
      pet.ry = Math.atan2(dx, dz); pet.phase += s*7; collide(pet, 0.3);
    } else pet.phase += dt*2;
  }
  for (const w of walkers) { w.z += w.dir*w.speed*dt; if (w.z > 75 || w.z < -135) w.dir *= -1; }
  if ((cooldown -= dt) < 0) {
    cooldown = 10; regen(state); daily(state); celebrate();
    const news = estate.settle(state); if (news.length) { news.forEach(toast); rebuildStatic(); }
    save(true);
  }
  hud();
}

// ---------- Drawing ----------
const officers = [[-45, 637, 0], [-3, 550, 0], [41, 581, -0.4], [-62, 672, 0], [-40, 670, 2.5], [-56, 670, -2.5], [30, 603, Math.PI/2]]
  .map(([x, z, ry], i) => ({ x, z, ry, actor: new Actor(i % 2 ? 'girl' : 'boy', people[i % 2 ? 'girl' : 'boy'], x < -36 && z > 650 ? [0.32, 0.45, 0.22] : [0.14, 0.2, 0.55]) }));
const citizens = Array.from({ length: low ? 5 : 10 }, (_, i) => ({ z: i % 2 ? 600 : 650, x: -70 + (i*29) % 140, dir: i % 3 ? 1 : -1,
  actor: new Actor(i % 2 ? 'girl' : 'boy', people[i % 2 ? 'girl' : 'boy'], [[0.9,0.5,0.2],[0.2,0.6,0.65],[0.75,0.2,0.5]][i % 3]) }));
// police cars drive their rounds; officers, soldiers and townspeople go about their day
function drawTowns(t, dt, show) {
  const key = roomAt(player.x) ? null : zone();
  if (key !== 'unity') return;
  const near = (x, z) => Math.hypot(x - player.x, z - player.z) < 80;
  for (const o of officers) if (near(o.x, o.z)) { o.actor.animate('Idle', dt); show(o.actor, o.x, 0, o.z, o.ry); }
  for (const c of citizens) {
    c.x += c.dir*dt*1.3; if (Math.abs(c.x) > 72) c.dir = -Math.sign(c.x);
    const z = c.z + (c.z === 600 ? 7.5 : 6);
    if (near(c.x, z)) { c.actor.animate('Walk', dt, 0.9); show(c.actor, c.x, 0, z, c.dir*Math.PI/2); }
  }
  for (const p of PATROLS) {
    const legs = p.path.map((a, i) => { const b = p.path[(i + 1) % p.path.length]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
    let d = (t*p.speed) % legs.reduce((n, l) => n + l.len, 0);
    const leg = legs.find(l => d < l.len || (d -= l.len, false)) ?? legs[0], k = d/leg.len;
    vehicle(r, 'moving', leg.a[0] + (leg.b[0] - leg.a[0])*k, 0.1, leg.a[1] + (leg.b[1] - leg.a[1])*k, Math.atan2(leg.b[0] - leg.a[0], leg.b[1] - leg.a[1]), { type: 'police', color: [0.1,0.16,0.45] }, t*6);
  }
  if (shift) { const s = shift.steps[shift.step]; placer(r, 'moving', s.x, 0, s.z, 0)('cyl', 0, 30, 0, 0.6, 60, 0.6, [0.1,0.95,0.5], MAT.glow); }
}

const labels = [];
function label(i, text, x, y, z) {
  const el = labels[i] ??= $('labels').appendChild(document.createElement('span'));
  const p = playing && r.project(x, y, z);
  el.hidden = !p || p[2] > 45;
  if (!el.hidden) { el.textContent = text; el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; }
}
function draw(t, dt) {
  const self = myActor();
  r.actors.length = 0;
  const show = (actor, x, y, z, ry) => r.actors.push({ actor, matrix: M.trs(x, y, z, 1, 1, 1, ry) });
  if (trip) {
    vehicle(r, 'moving', player.x, player.y, player.z, player.ry, rides[trip.mode], t*6);
  } else if (player.riding) {
    const v = player.riding;
    vehicle(r, 'moving', player.x, 0, player.z, player.ry, v, player.phase);
    if (v.type === 'bike' || v.type === 'horse') {
      self.animate('Idle', dt, 1, false, { LeftUpLeg: [-1.3, 0.4], RightUpLeg: [-1.3, -0.4], LeftLeg: 1.3, RightLeg: 1.3 });
      show(self, player.x, v.type === 'horse' ? 0.78 : 0.18, player.z, player.ry);
    }
  } else if (sleeping) {
    self.animate('Idle', dt, 0.3);
    r.actors.push({ actor: self, matrix: M.trs(sleeping.bed.x, 1.05, sleeping.bed.z + 0.75, 1, 1, 1, 0, -Math.PI/2) });
  } else if (sitting) {
    self.tint = OUTFITS.find(o => o.id === state.outfit)?.tint ?? [1,1,1];
    self.animate('Idle', dt, 1, false, { LeftUpLeg: -1.35, RightUpLeg: -1.35, LeftLeg: 1.35, RightLeg: 1.35 });
    show(self, sitting.x, -0.28, sitting.z, Math.PI);
  } else {
    self.tint = OUTFITS.find(o => o.id === state?.outfit)?.tint ?? [1,1,1];
    const moving = player.move > 0.08, fast = moving && player.sprinting;
    if (oneShot && ((oneShot.left -= dt) <= 0 || moving)) oneShot = null;
    if (player.y > 0.05) self.animate('Jump', dt, 1, true);
    else if (moving) self.animate(fast ? 'Run' : 'Walk', dt, fast ? 1.25 : 2*Math.max(0.6, player.move));
    else if (oneShot) self.animate(oneShot.name, dt, 1, true);
    else self.animate('Idle', dt);
    show(self, player.x, player.y, player.z, player.ry);
  }
  parked.forEach(p => { if (player.riding?.id !== p.v.id) vehicle(r, 'moving', p.x, 0.1, p.z, p.x < -40 ? Math.PI/2 : -Math.PI/2, p.v); });
  for (const w of walkers) {
    if (Math.hypot(w.lane - player.x, w.z - player.z) > 75) continue;   // skip far-away people
    w.actor.animate('Walk', dt, w.speed/1.4);
    show(w.actor, w.lane, 0, w.z, w.dir > 0 ? 0 : Math.PI);
  }
  const hasPet = state?.owned.includes('bella');
  if (hasPet) cat(r, 'moving', pet.x, 0, pet.z, pet.ry, pet.phase);
  else cat(r, 'moving', 4, 0, 27, 0.4, t*1.5);                  // Bella waits to be adopted
  const P = placer(r, 'moving', ball.x, ball.y, ball.z, 0);
  P('sphere', 0, 0, 0, 0.9, 0.9, 0.9, [0.95,0.95,0.97], MAT.plain, 0.8);
  for (let i = 0; i < 4; i++) { const a = ball.spin + i*Math.PI/2;
    P('sphere', Math.sin(a)*0.36, Math.cos(a)*0.36, i % 2 ? 0.15 : -0.15, 0.24, 0.24, 0.24, [0.03,0.03,0.04]); }
  if (shot) {
    const k = shot.t/1.1;
    placer(r, 'moving', shot.x + (shot.tx - shot.x)*k, 1.8 + 1.9*k + Math.sin(k*Math.PI)*3, shot.z + (shot.tz - shot.z)*k, 0)(
      'sphere', 0, 0, 0, 0.6, 0.6, 0.6, [0.9,0.35,0.05], MAT.plain, 0.4);
  }
  act.draw(dt, show);
  drawTowns(t, dt, show);
  // the friend you are visiting stands up to greet you
  if (visiting) {
    const s = roomSpots.find(s => s.type === 'sofa');
    if (host?.skin !== (visiting.look ?? 'boy')) host = new Actor(visiting.look ?? 'boy', people[visiting.look ?? 'boy']);
    host.tint = OUTFITS.find(o => o.id === visiting.outfit)?.tint ?? [1,1,1];
    host.animate(t % 8 < 2.5 ? 'Wave' : 'Idle', dt);
    show(host, s.host.x, 0, s.host.z, 0);
  }
  // portals
  const ring = (x, z, color) => {
    for (let i = 0; i < 20; i++) { const a = i/20*6.283 + t; r.add('moving', 'sphere', M.trs(x + Math.cos(a)*1.25, 1.55 + Math.sin(a)*1.45, z, 0.24, 0.24, 0.24), color, MAT.glow); }
    for (let i = 0; i < 8; i++) { const a = i/8*6.283 - t*1.7, d = 0.35 + (i % 3)*0.25; r.add('moving', 'sphere', M.trs(x + Math.cos(a)*d, 1.55 + Math.sin(a)*d, z, 0.13, 0.13, 0.13), color, MAT.glow); }
  };
  for (const p of portals()) ring(p.x, p.z, p.color);
  for (const s of roomSpots) if (s.type === 'leave') ring(s.x, s.z + 0.5, [1,0.7,0.2]);
  // guide arrows on the ground, and one over the player's head
  if (guide && !trip && !roomAt(player.x)) {
    const chevron = (x, y, z, a, s) => { const P = placer(r, 'moving', x, y, z, a);
      for (const side of [-1, 1]) P('box', side*0.3*s, 0, 0, 0.9*s, 0.08, 0.26*s, [0.2,1,0.55], MAT.glow, 0.2, 0, 0, side*0.7); };
    let from = [player.x, player.z], carry = 2 - (t*3 % 2), count = 0;
    for (const to of guide.path) {
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]), a = Math.atan2(to[0] - from[0], to[1] - from[1]);
      for (; carry < len && count < 14; carry += 2.2, count++) chevron(from[0] + Math.sin(a)*carry, 0.12, from[1] + Math.cos(a)*carry, a, 1);
      carry -= len; from = to;
    }
    const next = guide.path.find(p => Math.hypot(p[0] - player.x, p[1] - player.z) > 1.5) ?? guide.path.at(-1);
    chevron(player.x, 2.75 + Math.sin(t*5)*0.08, player.z, Math.atan2(next[0] - player.x, next[1] - player.z), 0.75);
  }
  // day and night: a full Moon day takes eight minutes
  const sunUp = Math.max(0, Math.min(1, 0.6 + Math.cos(dayTime/480*Math.PI*2)*1.2));
  r.day = inCave() ? 1 : sunUp; r.indoor = inCave() ? 1 : 0;
  r.upload('moving');

  const target = [player.x, 1.7 + player.y*(trip ? 1 : 0.5), player.z];
  let dist = cam.dist + (player.riding ? 3 : 0) + (trip ? 9 : 0);
  if (!playing) { cam.yaw = Math.sin(t*0.1)*0.35; dist = 17; }
  const pitch = inCave() ? Math.min(cam.pitch, 0.6) : cam.pitch;
  const dir = [Math.sin(cam.yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(cam.yaw)*Math.cos(pitch)];
  const room = rooms[roomAt(player.x)];
  if (room) {                                   // keep the camera inside the walls
    dist = Math.min(dist, 7);
    for (const [i, lo, hi] of [[0, room.x - room.hw + 0.4, room.x + room.hw - 0.4], [1, 0.3, room.h - 0.5], [2, room.z - room.hd + 0.4, room.z + room.hd - 0.4]]) {
      if (dir[i] > 1e-3) dist = Math.min(dist, (hi - target[i])/dir[i]);
      if (dir[i] < -1e-3) dist = Math.min(dist, (lo - target[i])/dir[i]);
    }
    dist = Math.max(1.6, dist);
  }
  // Pull the camera in front of walls
  search: for (let s = 1; s <= dist; s += 0.4) {
    const x = target[0] + dir[0]*s, y = target[1] + dir[1]*s, z = target[2] + dir[2]*s;
    for (const list of [solids, townSolids, homeWalls]) for (const b of list)
      if (b.h > 2 && y < b.h && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) { dist = Math.max(2, s - 0.5); break search; }
  }
  r.render(target.map((v, i) => v + dir[i]*dist), target, [player.x, 0, player.z]);

  if (playing) {
    const hours = moonHour();
    $('clock').textContent = `${sunUp > 0.5 ? '☀️' : '🌙'} Moon time ${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.floor(hours % 1*60)).padStart(2, '0')}`;
  }
  let i = 0;
  label(i++, state ? `👑 ${state.name}` : '', player.x, player.y + 2.15, player.z);
  label(i++, hasPet ? '🐾 Bella' : '🐾 Bella (Pet Paradise)', hasPet ? pet.x : 4, 1.3, hasPet ? pet.z : 27);
  for (const p of parked) label(i++, p.v.name, p.x, 2.7, p.z);
  for (const st of STATIONS) label(i++, `${MODES[st.mode].icon} ${st.name}`, st.x, 3.2, st.z);
  for (const h of HOUSES) label(i++, state && estate.usable(state, h.id) ? (state.home === h.id ? '🏠 My Home' : `🏡 ${h.name}`) : '', HOME_PLOTS[h.id].x, 6, HOME_PLOTS[h.id].z);
  for (const p of portals().slice(0, 2)) label(i++, `🌀 ${p.name}`, p.x, 3.4, p.z);
  if (visiting) { const s = roomSpots.find(s => s.type === 'sofa'); label(i++, visiting.name, s.host.x, 2, s.host.z); }
  else label(i++, '', 0, 0, 0);
  labels.forEach((el, n) => { if (!el.textContent) el.hidden = true; });
  if (playing) { minimap(); $('gohome').classList.toggle('on', !!guide?.auto); const n = nearest(); $('prompt').hidden = !n || !$('modal').hidden; if (n) $('prompt').textContent = (low ? '✋ ' : 'E: ') + n.label; }
}
const mg = $('map').getContext('2d');
function minimap() {
  const k = 0.9, pt = (x, z) => [80 + (x - player.x)*k, 80 + (z - player.z)*k];
  mg.clearRect(0, 0, 160, 160);
  mg.fillStyle = '#6c7cc0';
  for (const list of [solids, townSolids, homeWalls]) for (const b of list) mg.fillRect(...pt(b.x0, b.z0), Math.max(1, (b.x1-b.x0)*k), Math.max(1, (b.z1-b.z0)*k));
  if (act.job) {                       // dot when near, arrow on the rim when far
    const [x, y] = pt(act.job.x, act.job.z), dx = x - 80, dy = y - 80, d = Math.hypot(dx, dy);
    mg.fillStyle = '#35ff9a'; mg.beginPath();
    if (d < 66) mg.arc(x, y, 7, 0, 7);
    else { const a = Math.atan2(dy, dx), at = (r, off) => [80 + Math.cos(a + off)*r, 80 + Math.sin(a + off)*r];
      mg.moveTo(...at(78, 0)); mg.lineTo(...at(56, 0.2)); mg.lineTo(...at(56, -0.2)); }
    mg.fill();
  }
  if (guide) { mg.strokeStyle = '#35ff9a'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(80, 80);
    for (const p of guide.path) mg.lineTo(...pt(p[0], p[1])); mg.stroke(); }
  mg.save(); mg.translate(80, 80); mg.rotate(Math.PI - player.ry); mg.fillStyle = '#ff5ad1';
  mg.beginPath(); mg.moveTo(0, -10); mg.lineTo(7, 8); mg.lineTo(-7, 8); mg.fill(); mg.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last)/1000); last = now;
  if (playing && $('modal').hidden) update(dt);
  draw(now/1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Pick up admin balance changes during play, as well as when the game resumes.
setInterval(() => {
  if (playing && state && net.online() && !document.hidden) net.pull().catch(() => {});
}, 30000);
addEventListener('visibilitychange', () => {
  if (!playing || !state) return;
  if (document.hidden) save(true); else net.pull().then(() => { welcome(); rebuildStatic(); }).catch(() => {});
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.demoon = { player, cam, act, get trip() { return trip; }, get shift() { return shift; }, get guide() { return guide; }, get time() { return dayTime; }, get state() { return state; }, hud, rebuildStatic, setTime: t => { dayTime = t; } };   // for testing
