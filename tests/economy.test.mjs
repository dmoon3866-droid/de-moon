import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, buy, eat, spin } from '../js/economy.js';
import { PRIZES } from '../js/data.js';

test('new player has 100,000 Gold and a starter house', () => {
  const s = newState();
  assert.equal(s.gold, 100_000);
  assert.deepEqual(s.owned, ['starter']);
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
