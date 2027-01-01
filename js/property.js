// Homes: buy, rent, lease, build and sell. Pure rules, so they can be tested.
import { HOUSES } from './data.js';

export const DEALS = { rent: { share: 0.01, hours: 24 }, lease: { share: 0.15, hours: 24*30 }, build: { share: 0.75, minutes: 5 }, sell: { share: 0.7 } };
export const price = (id, deal) => Math.round(HOUSES.find(h => h.id === id).price*(DEALS[deal]?.share ?? 1));
export const usable = (s, id, now = Date.now()) => id === 'starter' || s.owned.includes(id) || (s.tenancy[id] ?? 0) > now;

const pay = (s, amount) => {
  if (s.gold < amount) return { ok: false, msg: `You need ${(amount - s.gold).toLocaleString('en')} more Gold` };
  s.gold -= amount; return null;
};
const blocked = (s, id) => s.owned.includes(id) ? 'You already own this home' : s.building?.id === id ? 'It is being built' : null;

export function buyHome(s, id) {
  if (blocked(s, id)) return { ok: false, msg: blocked(s, id) };
  const cost = price(id, 'buy'), short = pay(s, cost);
  if (short) return short;
  s.owned.push(id); s.paid[id] = cost; delete s.tenancy[id];
  return { ok: true, msg: 'The home is yours!' };
}
export function rentHome(s, id, deal, now = Date.now()) {       // deal: 'rent' (a day) or 'lease' (30 days)
  if (blocked(s, id)) return { ok: false, msg: blocked(s, id) };
  const short = pay(s, price(id, deal));
  if (short) return short;
  s.tenancy[id] = Math.max(now, s.tenancy[id] ?? 0) + DEALS[deal].hours*3_600_000;
  return { ok: true, msg: deal === 'rent' ? 'Rented for one day' : 'Leased for 30 days' };
}
export function buildHomeJob(s, id, now = Date.now()) {
  if (blocked(s, id)) return { ok: false, msg: blocked(s, id) };
  if (s.building) return { ok: false, msg: 'Your builders are busy' };
  const cost = price(id, 'build'), short = pay(s, cost);
  if (short) return short;
  s.building = { id, cost, readyAt: now + DEALS.build.minutes*60_000 };
  return { ok: true, msg: `Builders started. Ready in ${DEALS.build.minutes} minutes` };
}
// Only homes paid for with Gold can be sold, for less than was paid (so prizes cannot be farmed)
export const saleValue = (s, id) => s.owned.includes(id) && s.paid[id] ? Math.round(s.paid[id]*DEALS.sell.share) : 0;
export function sellHome(s, id) {
  const value = saleValue(s, id);
  if (!value) return { ok: false, msg: 'This home cannot be sold' };
  s.gold += value; s.owned.splice(s.owned.indexOf(id), 1); delete s.paid[id];
  if (!usable(s, s.home)) s.home = 'starter';
  return { ok: true, msg: `Sold for ${value.toLocaleString('en')} Gold` };
}
export function moveIn(s, id, now = Date.now()) {
  if (!usable(s, id, now)) return { ok: false, msg: 'Buy, rent or build it first' };
  s.home = id; return { ok: true, msg: 'Moved in' };
}
// Finish builds and end old rentals. Returns messages to show.
export function settle(s, now = Date.now()) {
  const news = [];
  if (s.building && s.building.readyAt <= now) {
    const { id, cost } = s.building; s.building = null;
    if (!s.owned.includes(id)) { s.owned.push(id); s.paid[id] = cost; delete s.tenancy[id]; }
    news.push('🏗️ Your new home is built!');
  }
  for (const [id, end] of Object.entries(s.tenancy)) if (end <= now) { delete s.tenancy[id]; news.push('A rental has ended'); }
  if (!usable(s, s.home, now)) s.home = 'starter';
  return news;
}
