import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, buy, eat, spin, daily, regen, newBadges } from '../js/economy.js';
import { PRIZES } from '../js/data.js';

test('new player has 100,000 Gold and a starter house', () => {
  const s = newState();
  assert.equal(s.gold, 100_000);
  assert.deepEqual(s.owned, ['starter', 'fit_silver']);
});
test('cannot overspend or buy twice', () => {
  const s = newState();
  assert.equal(buy(s, 'bella').ok, false);
  assert.equal(buy(s, 'okada').ok, true);
  assert.equal(buy(s, 'okada').ok, false);
  assert.equal(s.gold, 60_000);
});
test('eating costs Gold and restores energy', () => {
  const s = newState(); s.energy = 50;
  eat(s, 'rice');
  assert.equal(s.energy, 65);
  assert.equal(s.gold, 99_999);
});
test('prize odds add up to 100%', () => {
  assert.equal(PRIZES.reduce((a, p) => a + p.weight, 0), 1000);
});
test('rarest prize is exactly 0.1%, duplicates refund less than a spin', () => {
  const s = newState();
  assert.equal(spin(s, () => 0.9999).id, 'palace');
  s.gold = 100_000;
  spin(s, () => 0.9999);
  assert.equal(s.gold, 50_000);
});

test('daily reward is once per calendar day and clock rollback gives nothing', () => {
  const s = newState();
  assert.equal(daily(s, new Date(2027, 0, 1, 9)), 5_000);
  assert.equal(daily(s, new Date(2027, 0, 1, 23)), 0);
  assert.equal(daily(s, new Date(2027, 0, 2, 0)), 5_000);
  assert.equal(daily(s, new Date(2027, 0, 1, 12)), 0);
});
test('energy returns 1 per minute up to 100', () => {
  const s = newState(); s.energy = 10; s.seen = 0;
  regen(s, 30 * 60_000); assert.equal(s.energy, 40);
  regen(s, 999 * 60_000); assert.equal(s.energy, 100);
});
test('each badge pays once', () => {
  const s = newState(); buy(s, 'okada');
  assert.deepEqual(newBadges(s).map(b => b.id), ['ride']);
  assert.equal(newBadges(s).length, 0);
  assert.equal(s.gold, 65_000);
});
