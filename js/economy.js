// Pure game rules (no graphics), so they can be tested and later moved to a server.
import { START_GOLD, VEHICLES, HOUSES, PETS, FURNITURE, FOOD, PRIZES, SPIN_PRICE, DUPLICATE_REFUND } from './data.js';

export const CATALOG = Object.fromEntries([...VEHICLES, ...HOUSES, ...PETS, ...FURNITURE].map(i => [i.id, i]));

export function newState(name = 'Player') {
  return { v: 1, name, gold: START_GOLD, energy: 100, owned: ['starter'], mallVisited: false };
}

export function buy(state, id) {
  const item = CATALOG[id];
  if (!item) return { ok: false, msg: 'Unknown item' };
  if (state.owned.includes(id)) return { ok: false, msg: 'You already own this' };
  if (state.gold < item.price) return { ok: false, msg: `You need ${(item.price - state.gold).toLocaleString('en')} more Gold` };
  state.gold -= item.price;
  state.owned.push(id);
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
