import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, ZONES, zoneAt, fare, payFare, stationsFrom } from '../js/transport.js';
import * as jobs from '../js/careers.js';
import { newState } from '../js/economy.js';

test('every station is inside its town and leads somewhere', () => {
  for (const s of STATIONS) {
    const b = ZONES[s.zone].bounds;
    assert.equal(zoneAt(s.z), s.zone, s.name);
    assert.ok(s.x >= b.x0 && s.x <= b.x1 && s.z >= b.z0 && s.z <= b.z1, s.name);
    assert.ok(stationsFrom(s).length, s.name);
  }
});

test('fares are charged only when the player can pay', () => {
  const s = newState('T'); s.gold = 600;
  assert.ok(fare('train', 'at6', 'unity') > fare('train', 'at6', 'at6'));
  assert.equal(payFare(s, 'jet', 'at6', 'tranq').ok, false);
  assert.equal(s.gold, 600);
  assert.equal(payFare(s, 'bus', 'at6', 'at6').ok, true);
  assert.equal(s.gold, 400);
});

test('a shift pays, and three shifts bring a promotion', () => {
  const s = newState('T');
  let last;
  for (let n = 0; n < 3; n++) {
    const shift = jobs.startShift(s, 'judge');
    const right = shift.steps[0].ask[2];
    assert.equal(jobs.advance(s, shift, (right + 1) % 3).ok, false);
    last = jobs.advance(s, shift, right);
    assert.equal(last.finished, true);
  }
  assert.equal(last.promoted, 'Magistrate');
  assert.ok(jobs.pay(s, 'judge') > jobs.career('judge').pay);
});
