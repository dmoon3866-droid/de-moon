import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, spin } from '../js/economy.js';
import { buyHome, rentHome, buildHomeJob, sellHome, moveIn, settle, usable, saleValue } from '../js/property.js';

const rich = () => Object.assign(newState(), { gold: 10_000_000 });
test('buy then sell returns 70%, and you fall back to the starter house', () => {
  const s = rich(); buyHome(s, 'mansion'); moveIn(s, 'mansion');
  assert.equal(sellHome(s, 'mansion').ok, true);
  assert.equal(s.gold, 9_700_000);
  assert.equal(s.home, 'starter');
});
test('won homes sell for 4%, the starter cannot be sold', () => {
  const s = rich(); spin(s, () => 0.9999);
  assert.equal(saleValue(s, 'palace'), 12_000_000);
  assert.equal(sellHome(s, 'starter').ok, false);
});
test('a rental ends after a day', () => {
  const s = rich(); rentHome(s, 'cottage', 'rent', 0); moveIn(s, 'cottage', 1000);
  assert.equal(usable(s, 'cottage', 1000), true);
  settle(s, 25*3_600_000);
  assert.equal(s.home, 'starter');
  assert.equal(usable(s, 'cottage', 25*3_600_000), false);
});
test('building costs 75% and finishes after five minutes', () => {
  const s = rich(); buildHomeJob(s, 'mansion', 0);
  assert.equal(s.gold, 9_250_000);
  settle(s, 60_000); assert.equal(s.owned.includes('mansion'), false);
  settle(s, 300_000); assert.equal(s.owned.includes('mansion'), true);
  assert.equal(saleValue(s, 'mansion'), 525_000);
});
