import { Renderer, MAT } from './engine.js';
import { buildWorld, buildHome, loadPlaza, HOME_PLOTS, HATCH, CAVE, PILGRIMAGE } from './world.js';
import * as net from './online.js';
import { createActivities } from './activities.js';
import { loadGLB, Character, Actor } from './gltf.js';
import { M } from './engine.js';
import { cat, vehicle, placer } from './models.js';
import { newState, buy, eat, spin, upgrade, daily, regen, newBadges, CATALOG } from './economy.js';
import { VEHICLES, HOUSES, PETS, FURNITURE, FOOD, PRIZES, SPIN_PRICE, REWARDS, OUTFITS, BADGES, DAILY_REWARD } from './data.js';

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
  [plazaGLB, maleGLB, femaleGLB] = await Promise.all(['de_moon_plaza_scene', 'demoon_male', 'demoon_female'].map(n => loadGLB(`assets/${n}.glb`)));
} catch (e) { $('play').textContent = 'Could not load. Check the connection and reopen.'; throw e; }
loadPlaza(r, plazaGLB);
const people = { boy: new Character(maleGLB), girl: new Character(femaleGLB) };
for (const [name, c] of Object.entries(people)) r.addSkin(name, c.data);
$('play').disabled = false; $('play').textContent = playLabel;

const { solids, spots } = buildWorld(r);
let homeWalls = [];
function rebuildStatic() {                      // homes appear when owned
  Object.values(r.meshes).forEach(m => m.fixed.data.length = 0);
  buildWorld(r, false);                         // signs only need creating once
  homeWalls = [];
  const owned = visiting?.owned ?? state?.owned ?? [];
  for (const h of HOUSES) if (owned.includes(h.id) || h.id === 'starter') {
    const built = buildHome(r, 'fixed', h.id);
    homeWalls.push(...built.walls);
    const { x, z } = HOME_PLOTS[h.id];
    FURNITURE.forEach((f, i) => {
      if (!owned.includes(f.id)) return;
      const P = placer(r, 'fixed', x - built.w/2 + 2 + i*2.2, 0, z - built.d/2 + 1.4, 0);
      P('box', 0, 0.45, 0, 1.6, 0.6, 0.9, f.color, MAT.plain, 0.6);
      P('box', 0, 1, -0.38, 1.6, 0.8, 0.2, f.color, MAT.plain, 0.6);
      for (const s of [-1, 1]) P('box', s*0.85, 0.7, 0, 0.2, 0.55, 0.9, [0.8,0.82,0.9], MAT.metal, 0.8);
    });
  }
  r.upload('fixed');
}
rebuildStatic();

const player = { x: 0, z: 34, y: 0, vy: 0, ry: Math.PI, phase: 0, move: 0, riding: null };
const pet = { x: 2, z: 35, ry: Math.PI, phase: 0 };
const cam = { yaw: 0, pitch: 0.24, dist: 7 };
const keys = {}, stick = { x: 0, y: 0, id: null };
let running = false, playing = false, shot = null, cooldown = 0, dayTime = 60, shopNear = null;
const ball = { x: 24, z: -100, y: 0.45, vx: 0, vz: 0, spin: 0 };
const inCave = () => player.x > 300;

// Parked vehicles at the Vehicle Centre
const parked = VEHICLES.map((v, i) => ({ v, x: i % 2 ? -46 : -34, z: -8 + Math.floor(i/2)*8.5 }));
// People strolling around
const walkers = Array.from({ length: low ? 8 : 18 }, (_, i) => ({
  lane: [-13.5, -3, 3, 13.5, -58, 56][i % 6], z: -130 + (i*37) % 180, dir: i % 2 ? 1 : -1, speed: 1.1 + (i % 5)*0.18,
  actor: new Actor(i % 2 ? 'girl' : 'boy', people[i % 2 ? 'girl' : 'boy'],
    [[1,1,1],[0.25,0.3,0.55],[0.85,0.2,0.3],[0.2,0.6,0.65],[0.95,0.8,0.45]][i % 5]),
}));
let me = null, oneShot = null;                  // the player's animated model; a short gesture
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
  $('quest').textContent = visiting ? `🏠 Visiting ${visiting.name}. Open Friends to go home.`
    : status || (!state.mallVisited ? `❗ Visit AT6 Mall. Reward: ${fmt(REWARDS.mallQuest)} Gold` : 'Earn Gold: jobs board, sports, underground');
}
function reward(gold, msg) {
  state.gold += gold; toast(`${msg}  +${fmt(gold)} Gold`); celebrate(); save(true); hud();
}
function celebrate() {
  for (const b of newBadges(state)) setTimeout(() => toast(`${b.icon} Badge: ${b.name}  +${fmt(b.bonus)} Gold`), 2700);
}
function modal(title, rows) {
  $('mtitle').textContent = title; $('mbody').replaceChildren();
  for (const row of rows) {
    const div = document.createElement('div'); div.className = 'row';
    const text = document.createElement('span'); text.textContent = row.text;
    if (row.sub) { const s = document.createElement('small'); s.textContent = row.sub; text.append(s); }
    div.append(text);
    if (row.input) { const i = document.createElement('input'); i.id = row.input; i.placeholder = row.hint ?? ''; i.maxLength = 40;
      i.autocomplete = 'off'; if (row.secret) { i.type = 'password'; i.inputMode = 'numeric'; } div.append(i); }
    if (row.label) {
      const b = document.createElement('button'); b.textContent = row.label; b.disabled = !!row.off;
      b.onclick = row.run; div.append(b);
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
const itemRows = (list, again, extra = () => null) => list.map(item => {
  const own = state.owned.includes(item.id);
  return { text: item.name, sub: own ? 'Owned' : `${fmt(item.price)} Gold`,
    label: own ? extra(item)?.label ?? '✓' : 'Buy', off: own && !extra(item),
    run: own ? extra(item)?.run : () => purchase(item, again) };
});
const ride = item => ({ label: 'Ride', run: () => { startRide(item); close(); } });
const ICONS = { rice: '🍚', noodles: '🍜', chicken: '🍗', pasta: '🍝', burger: '🍔', pizza: '🍕', sushi: '🍣' };
const shops = {
  food: (name = 'Food court') => cards(`${name}: what would you like?`, FOOD.map(f => ({ icon: ICONS[f.id], name: f.name,
    sub: `${f.price} Gold · +${f.energy}`, run: () => { toast(eat(state, f.id).msg); save(true); hud(); } }))),
  vehicles: () => modal('Vehicle Centre', itemRows(VEHICLES, shops.vehicles, ride)),
  homes: () => modal('Moon Estates', itemRows(HOUSES.slice(1), shops.homes)),
  furniture: () => modal('Furniture World', itemRows(FURNITURE, shops.furniture)),
  pets: () => modal('Pet Paradise', itemRows(PETS, shops.pets)),
  outfits: () => modal('Sports Outfit', itemRows(OUTFITS, shops.outfits, o => state.outfit === o.id ? null
    : { label: 'Wear', run: () => { state.outfit = o.id; save(true); shops.outfits(); } })),
  all: () => modal('Shop', [['🍕 Food', 'food'], ['👕 Outfits', 'outfits'], ['🚗 Vehicles', 'vehicles'], ['🏠 Houses', 'homes'], ['🛋️ Furniture', 'furniture'], ['🐾 Pets', 'pets']]
    .map(([text, k]) => ({ text, label: 'Open', run: () => shops[k]() }))),
};
const shopFor = name => ({ 'Furniture World': 'furniture', 'Pet Paradise': 'pets', 'Vehicle Centre': 'vehicles', 'Moon Estates': 'homes', 'Sports Outfit': 'outfits' }[name] ?? 'food');

function jobsBoard() {
  cards('Jobs board', act.jobs.map(j => ({ icon: j.icon, name: j.name, sub: j.info, off: j.need && !j.need(),
    run: () => { j.start(); close(); hud(); } })));
}

// ---------- Friends (online) ----------
const value = id => $(id)?.value.trim() ?? '';
const attempt = async (work, after) => {
  try { const res = await work(); await after?.(res); } catch (e) { toast(e.message); }
};
function friendsSetup() {
  modal('Play with friends (parent)', [
    { text: 'For a parent to set up', sub: 'Saves progress online and lets you approve friends. Only the nickname is shared.' },
    { text: 'Choose a parent PIN', input: 'pin', hint: '4 to 8 digits', secret: true },
    { text: 'Create online account', label: 'Create', run: () => attempt(() => net.register(state.name.replace(/[^A-Za-z0-9 _]/g, '').slice(0, 14) || 'Moon Player', value('pin')), friends) },
    { text: 'Already have an account?', input: 'key', hint: 'account key' },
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
        { text: `${q.name} wants to be your friend`, sub: 'Parent: type your PIN, then choose', input: `pin_${q.id}`, secret: true, hint: 'PIN' },
        { text: '', label: 'Accept', run: () => attempt(() => net.answerFriend(value(`pin_${q.id}`), q.id, true), friends) },
        { text: '', label: 'Decline', run: () => attempt(() => net.answerFriend(value(`pin_${q.id}`), q.id, false), friends) }]),
      ...data.friends.map(f => ({ text: `👤 ${f.name}`, label: 'Choose', run: () => friend(f) })),
      ...data.messages.map(m => ({ text: `💬 ${m.name}: ${net.PHRASES[m.phrase]}` })),
      { text: "Friend's code", input: 'code', hint: '8 letters/numbers' },
      { text: 'Parent PIN', input: 'pin', secret: true, hint: 'PIN' },
      { text: 'Send a friend request', label: 'Send', run: () => attempt(() => net.requestFriend(value('pin'), value('code')),
        () => { toast('Request sent'); friends(); }) },
      { text: 'Account key for your other device', sub: 'Keep it private, like a password', label: 'Show',
        run: () => modal('Account key', [{ text: net.online().secret }, { text: 'Back', label: 'Back', run: friends }]) },
    ]);
  });
}
function friend(f) {
  modal(f.name, [
    { text: 'Visit their home', label: 'Visit', run: () => attempt(() => net.visit(f.id), data => {
      visiting = data; act.stop(); player.riding = null; rebuildStatic();
      Object.assign(player, { x: HOME_PLOTS.starter.x, z: HOME_PLOTS.starter.z + 10, ry: Math.PI }); close(); hud(); }) },
    ...net.GIFT_SIZES.map(n => ({ text: `🎁 Gift ${fmt(n)} Gold`, label: 'Gift', off: state.gold < n, run: () => modal('Are you sure?', [
      { text: `Give ${fmt(n)} Gold to ${f.name}?`, label: 'Yes, give', run: () => attempt(() => net.sendGift(f.id, n), () => { toast('Gift sent!'); hud(); friend(f); }) },
      { text: 'Keep my Gold', label: 'No', run: () => friend(f) }]) })),
    ...net.PHRASES.map((p, i) => ({ text: p, label: 'Say', run: () => attempt(() => net.say(f.id, i), () => toast('Sent')) })),
  ]);
}
function goHome() { visiting = null; rebuildStatic(); close(); toast('Welcome home'); hud(); }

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
  if (b.dataset.open === 'bag') modal('Inventory', state.owned.map(id => {
    const v = VEHICLES.find(v => v.id === id);
    return { text: CATALOG[id]?.name ?? id, ...(v && !inCave() ? ride(v) : {}) };
  }));
  if (b.dataset.open === 'menu') modal('Settings', [
    { text: 'Go to my house', label: 'Go', run: () => { act.stop(); visiting = null; rebuildStatic(); player.x = HOME_PLOTS.starter.x; player.z = HOME_PLOTS.starter.z + 9; player.riding = null; close(); } },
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
  const hatch = at(HATCH.x, HATCH.z, 4.5);
  if (hatch && player.riding?.id === 'jeep') return { label: 'Drive down to the underground base', run: () => {
    player.riding = null; Object.assign(player, { x: CAVE.x, z: CAVE.z + CAVE.half - 4, ry: Math.PI }); cam.yaw = 0; toast('Welcome to the secret base'); } };
  if (player.riding) return { label: `Get off ${player.riding.name}`, run: () => { player.riding = null; } };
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
    if (s.type === 'exit') return { label: 'Climb back up', run: () => { act.stop(); Object.assign(player, { x: HATCH.x + 6, z: HATCH.z, ry: Math.PI/2 }); } };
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
const jump = () => { if (player.y === 0 && !player.riding) player.vy = act.jumpSpeed; };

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
  cam.yaw -= (e.clientX - drag.x)*0.006; cam.pitch = Math.min(1.1, Math.max(0.05, cam.pitch + (e.clientY - drag.y)*0.004));
  drag.x = e.clientX; drag.y = e.clientY;
});
for (const ev of ['pointerup', 'pointercancel']) $('gl').addEventListener(ev, () => drag = null);
addEventListener('wheel', e => { if ($('modal').hidden) cam.dist = Math.min(18, Math.max(4, cam.dist + e.deltaY*0.01)); }, { passive: true });
$('wave').onclick = wave; $('jump').onclick = jump; $('act').onclick = interact;
$('run').onclick = () => { running = !running; $('run').classList.toggle('on', running); };

function welcome() {
  regen(state);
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
  for (const list of [solids, homeWalls]) for (const b of list) {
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
  let ix = stick.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let iy = stick.y + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const mag = Math.min(1, Math.hypot(ix, iy));
  const sprint = (running || keys.ShiftLeft || keys.ShiftRight) && state.energy > 0;
  player.sprinting = sprint;
  const speed = player.riding ? player.riding.speed : sprint ? 8.5 : 4;
  player.move = mag;
  if (mag > 0.08) {
    const a = Math.atan2(ix, iy) + cam.yaw;
    player.ry = turn(player.ry, a, Math.min(1, dt*12));
    const step = speed*mag*dt;
    player.x += Math.sin(a)*step; player.z += Math.cos(a)*step;
    player.phase += step*(player.riding ? 0.9 : 2.2);
    if (sprint && !player.riding) state.energy = Math.max(0, state.energy - dt*2);
  }
  player.vy -= 9*dt; player.y += player.vy*dt;          // low Moon gravity
  if (player.y < 0) { player.y = 0; player.vy = 0; }
  const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (inCave()) {
    const h = CAVE.half - 0.5;
    player.x = limit(player.x, CAVE.x - h, CAVE.x + h); player.z = limit(player.z, CAVE.z - h, CAVE.z + h);
  } else { player.x = limit(player.x, -96, 96); player.z = limit(player.z, -159, 84); }
  // vehicles wait outside holy places
  if (player.riding && spots.some(s => (s.type === 'worship' && Math.hypot(player.x - s.x, player.z - s.z) < 9) || (s.type === 'pilgrimage' && Math.hypot(player.x, player.z - 72) < 11))) {
    player.riding = null; toast('Please walk here. Your ride is safe.');
  }
  collide(player, player.riding ? 1.3 : 0.45);

  if (!state.mallVisited && player.z < -31 && Math.abs(player.x) < 70) {
    state.mallVisited = true; state.gold += REWARDS.mallQuest; hud(); save(); toast(`Quest complete! +${fmt(REWARDS.mallQuest)} Gold`);
  }
  // walking up to a food counter opens the order screen once
  const counter = !player.riding && !act.game && spots.find(s => s.type === 'shop' && Math.hypot(player.x - s.x, player.z - s.z) < 1.4);
  if (counter && counter !== shopNear && shopFor(counter.name) === 'food') { shopNear = counter; stopInput(); shops.food(counter.name); }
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
  if ((cooldown -= dt) < 0) { cooldown = 10; regen(state); daily(state); celebrate(); save(true); }
  hud();
}

// ---------- Drawing ----------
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
  if (player.riding) {
    const v = player.riding;
    vehicle(r, 'moving', player.x, 0, player.z, player.ry, v, player.phase);
    if (v.type === 'bike' || v.type === 'horse') {
      self.animate('Idle', dt, 1, false, { LeftUpLeg: [-1.3, 0.4], RightUpLeg: [-1.3, -0.4], LeftLeg: 1.3, RightLeg: 1.3 });
      show(self, player.x, v.type === 'horse' ? 0.78 : 0.18, player.z, player.ry);
    }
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
  // day and night: a full Moon day takes eight minutes
  const sunUp = Math.max(0, Math.min(1, 0.6 + Math.sin(dayTime/480*Math.PI*2)*1.2));
  r.day = inCave() ? 1 : sunUp;
  r.upload('moving');

  const target = [player.x, 1.7 + player.y*0.5, player.z];
  let dist = cam.dist + (player.riding ? 3 : 0);
  if (!playing) { cam.yaw = Math.sin(t*0.1)*0.35; dist = 17; }
  const pitch = inCave() ? Math.min(cam.pitch, 0.55) : cam.pitch;
  const dir = [Math.sin(cam.yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(cam.yaw)*Math.cos(pitch)];
  if (inCave()) dist = Math.min(dist, 7);
  // Pull the camera in front of walls
  search: for (let s = 1; s <= dist; s += 0.4) {
    const x = target[0] + dir[0]*s, y = target[1] + dir[1]*s, z = target[2] + dir[2]*s;
    for (const list of [solids, homeWalls]) for (const b of list)
      if (b.h > 2 && y < b.h && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) { dist = Math.max(2, s - 0.5); break search; }
  }
  r.render(target.map((v, i) => v + dir[i]*dist), target, [player.x, 0, player.z]);

  if (playing) {
    const hours = (12 + dayTime/480*24) % 24;
    $('clock').textContent = `${sunUp > 0.5 ? '☀️' : '🌙'} Moon time ${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.floor(hours % 1*60)).padStart(2, '0')}`;
  }
  let i = 0;
  label(i++, state ? `👑 ${state.name}` : '', player.x, player.y + 2.15, player.z);
  label(i++, hasPet ? '🐾 Bella' : '🐾 Bella (Pet Paradise)', hasPet ? pet.x : 4, 1.3, hasPet ? pet.z : 27);
  for (const p of parked) label(i++, p.v.name, p.x, 2.7, p.z);
  for (const h of HOUSES) label(i++, (visiting?.owned ?? state?.owned)?.includes(h.id) ? `🏠 ${h.name}` : '', HOME_PLOTS[h.id].x, 6, HOME_PLOTS[h.id].z);
  labels.forEach((el, n) => { if (!el.textContent) el.hidden = true; });
  if (playing) { minimap(); const n = nearest(); $('prompt').hidden = !n || !$('modal').hidden; if (n) $('prompt').textContent = (low ? '✋ ' : 'E: ') + n.label; }
}
const mg = $('map').getContext('2d');
function minimap() {
  const k = 0.9, pt = (x, z) => [80 + (x - player.x)*k, 80 + (z - player.z)*k];
  mg.clearRect(0, 0, 160, 160);
  mg.fillStyle = '#6c7cc0';
  for (const list of [solids, homeWalls]) for (const b of list) mg.fillRect(...pt(b.x0, b.z0), Math.max(1, (b.x1-b.x0)*k), Math.max(1, (b.z1-b.z0)*k));
  if (act.job) {                       // dot when near, arrow on the rim when far
    const [x, y] = pt(act.job.x, act.job.z), dx = x - 80, dy = y - 80, d = Math.hypot(dx, dy);
    mg.fillStyle = '#35ff9a'; mg.beginPath();
    if (d < 66) mg.arc(x, y, 7, 0, 7);
    else { const a = Math.atan2(dy, dx), at = (r, off) => [80 + Math.cos(a + off)*r, 80 + Math.sin(a + off)*r];
      mg.moveTo(...at(78, 0)); mg.lineTo(...at(56, 0.2)); mg.lineTo(...at(56, -0.2)); }
    mg.fill();
  }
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
addEventListener('visibilitychange', () => {
  if (!playing || !state) return;
  if (document.hidden) save(true); else net.pull().then(() => { welcome(); rebuildStatic(); }).catch(() => {});
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.demoon = { player, cam, act, get state() { return state; }, hud, rebuildStatic, setTime: t => { dayTime = t; } };   // for testing
