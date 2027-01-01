import test from 'node:test';
import assert from 'node:assert/strict';

test('anonymous session is created before registration and reused for code restore', async () => {
  const storage = new Map();
  const oldStorage = globalThis.localStorage, oldFetch = globalThis.fetch;
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  };
  const calls = [];
  const state = { name: 'Moon', gold: 100, owned: ['starter'] };
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/auth/v1/signup')) return Response.json({ access_token: 'token', refresh_token: 'refresh', expires_in: 3600 });
    if (url.endsWith('/dm_register')) return Response.json({ friend_code: 'ABC12345', revision: 1 });
    if (url.endsWith('/dm_restore_code')) return Response.json({ friend_code: 'ABC12345', revision: 2, state });
    throw new Error(`Unexpected request ${url}`);
  };
  try {
    const net = await import('../js/online.js');
    let adopted;
    net.connect(() => state, s => { adopted = s; });
    await net.register('Moon', '1');
    assert.equal(calls.length, 2);
    assert.equal(calls[1].options.headers.Authorization, 'Bearer token');
    assert.equal(JSON.parse(calls[1].options.body).p_pin, '1');
    assert.equal(net.online().code, 'ABC12345');
    await net.restoreWithCode('ABC12345', '1');
    assert.equal(calls.length, 3);
    assert.deepEqual(adopted, state);
    assert.equal(net.online().revision, 2);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = oldStorage;
  }
});
