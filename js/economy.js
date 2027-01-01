// Pure game rules (no graphics), so they can be tested and later moved to a server.
import { START_GOLD, VEHICLES, HOUSES, PETS, FURNITURE, FOOD, PRIZES, SPIN_PRICE, DUPLICATE_REFUND, OUTFITS, BADGES, DAILY_REWARD, ENERGY_PER_MINUTE, TECH } from './data.js';

export const CATALOG = Object.fromEntries([...VEHICLES, ...HOUSES, ...PETS, ...FURNITURE, ...OUTFITS, ...TECH].map(i => [i.id, i]));

export function newState(name = 'Player') {
  return upgrade({ v: 1, name, gold: START_GOLD, energy: 100, owned: ['starter'], mallVisited: false });
}

export function buy(state, id) {
  const item = CATALOG[id];
  if (!item) return { ok: false, msg: 'Unknown item' };
  if (state.owned.includes(id)) return { ok: false, msg: 'You already own this' };
  if (state.gold < item.price) return { ok: false, msg: `You need ${(item.price - state.gold).toLocaleString('en')} more Gold` };
  state.gold -= item.price;
  state.owned.push(id); state.paid[id] = item.price;
  return { ok: true, msg: `${item.name} is yours!` };
}

export function eat(state, id) {
  const food = FOOD.find(f => f.id === id);
  if (!food || state.gold < food.price) return { ok: false, msg: 'Not enough Gold' };
  if (state.energy >= 100) return { ok: false, msg: 'You are full' };
  state.gold -= food.price;
  state.energy = Math.min(100, state.energy + food.energy);
  return { ok: true, msg: `Yum! ${food.name}` };
}

export function spin(state, random = Math.random) {
  if (state.gold < SPIN_PRICE) return { ok: false, msg: `A spin costs ${SPIN_PRICE.toLocaleString('en')} Gold` };
  state.gold -= SPIN_PRICE;
  let roll = Math.floor(random() * 1000);
  const prize = PRIZES.find(p => (roll -= p.weight) < 0);
  const fresh = prize.give.filter(id => !state.owned.includes(id));
  if (!fresh.length) {
    state.gold += DUPLICATE_REFUND;
    return { ok: true, msg: `${prize.name}: you already have it, ${DUPLICATE_REFUND.toLocaleString('en')} Gold back` };
  }
  const id = fresh[Math.floor(random() * fresh.length)];
  state.owned.push(id);
  return { ok: true, id, msg: `You won: ${CATALOG[id].name}!` };
}

// Adds anything newer versions need to an older save
export function upgrade(s) {
  s.stats = { jobs: 0, perfect: 0, dribble: 0, crystals: 0, days: 0, ...s.stats };
  s.badges ??= []; s.career ??= {};
  s.outfit ??= 'fit_silver';
  s.home ??= 'starter'; s.paid ??= {}; s.tenancy ??= {}; s.building ??= null;
  if (!s.owned.includes('fit_silver')) s.owned.push('fit_silver');
  if (!s.owned.includes(s.outfit)) s.outfit = 'fit_silver';
  return s;
}

const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daily(state, now = new Date()) {
  const today = dayKey(now);
  if (state.lastDaily >= today) return 0;       // also stops winding the clock back
  state.lastDaily = today; state.stats.days++; state.gold += DAILY_REWARD;
  return DAILY_REWARD;
}

// Energy comes back slowly, including while the game is closed
export function regen(state, now = Date.now()) {
  state.seen ??= now;
  const minutes = Math.floor((now - state.seen) / 60_000);
  if (minutes < 1) return;
  state.seen += minutes * 60_000;
  state.energy = Math.min(100, state.energy + minutes * ENERGY_PER_MINUTE);
}

export function newBadges(state) {
  const won = BADGES.filter(b => !state.badges.includes(b.id) && b.done(state));
  for (const b of won) { state.badges.push(b.id); state.gold += b.bonus; }
  return won;
}

// Anything owned can be sold. Bought items return 70%; prizes only 4%, so spinning cannot print Gold.
export function sellValue(s, id) {
  const item = CATALOG[id];
  if (!item?.price || !s.owned.includes(id)) return 0;
  const paid = s.paid?.[id];
  return Math.floor(paid ? Math.min(paid, item.price)*0.7 : item.price*0.04);
}
export function sell(s, id) {
  const value = sellValue(s, id);
  if (!value) return { ok: false, msg: 'This cannot be sold' };
  s.gold += value; s.owned.splice(s.owned.indexOf(id), 1); delete s.paid[id];
  if (s.outfit === id) s.outfit = 'fit_silver';
  if (s.home === id && !((s.tenancy[id] ?? 0) > Date.now())) s.home = 'starter';
  return { ok: true, msg: `Sold for ${value.toLocaleString('en')} Gold` };
}
