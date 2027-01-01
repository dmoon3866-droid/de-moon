// Talks to Supabase. The publishable key is meant to be public: the database only allows the dm_* functions.
const URL_ = 'https://zlgwommdhodndwrbkxyt.supabase.co';
const KEY = 'sb_publishable_AL2ykDeuwcd_uT4jh4--Qw_jjrzhVRn';
const STORE = 'demoon-account-v1';
const AUTH_STORE = 'demoon-anonymous-session-v1';

export const PHRASES = ['Hello!', 'Come and chill at my home', 'Thank you!', 'Great game!', "Let's play football", 'Nice house!', 'See you later', 'Happy New Year!'];
export const GIFT_SIZES = [1_000, 5_000, 10_000, 25_000];

let account = null;
try { account = JSON.parse(localStorage.getItem(STORE)); } catch { /* none */ }
const remember = () => { try { account ? localStorage.setItem(STORE, JSON.stringify(account)) : localStorage.removeItem(STORE); } catch { /* private mode */ } };

export const online = () => account;
export function signOut() { account = null; remember(); rememberSession(null); }

// Supabase anonymous users receive an ordinary authenticated session.
let session = null, authPending = null;
try { session = JSON.parse(localStorage.getItem(AUTH_STORE)); } catch { /* none */ }
function rememberSession(value) {
  session = value;
  try { value ? localStorage.setItem(AUTH_STORE, JSON.stringify(value)) : localStorage.removeItem(AUTH_STORE); } catch { /* private mode */ }
}
async function authRequest(path, body) {
  let res;
  try {
    res = await fetch(`${URL_}/auth/v1/${path}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  } catch { throw new Error('No connection. Your progress is still saved on this device.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.msg || data.message || data.error_description || `Anonymous sign-in failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}
async function ensureSession() {
  if (session?.access_token && session.expires_at > Date.now() / 1000 + 60) return session;
  if (authPending) return authPending;
  authPending = (async () => {
    let data;
    if (session?.refresh_token) {
      try { data = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token }); }
      catch (e) {
        if (e.status === 400 || e.status === 401) { rememberSession(null); data = await authRequest('signup', { data: {} }); }
        else throw new Error(`Could not refresh anonymous sign-in. ${e.message}`);
      }
    } else data = await authRequest('signup', { data: {} });
    if (!data.access_token || !data.refresh_token) throw new Error('Anonymous sign-in did not return a session.');
    rememberSession({ access_token: data.access_token, refresh_token: data.refresh_token,
      expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + data.expires_in });
    return session;
  })().finally(() => { authPending = null; });
  return authPending;
}

async function rpc(name, args) {
  const auth = await ensureSession();
  let res;
  try {
    res = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${auth.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(10_000) });
  } catch { throw new Error('No connection. Your progress is still saved on this device.'); }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.message || `Online service error (${res.status})`);
  }
  const data = await res.json();
  if (data?.error) throw new Error(data.error);
  return data;
}

// One request at a time, so a save never crosses a gift
let chain = Promise.resolve();
const queue = job => { const next = chain.then(job); chain = next.catch(() => {}); return next; };

let adopt = () => {}, current = () => null;
export function connect(getState, setState) { current = getState; adopt = setState; }

const take = data => { account.revision = data.revision; account.synced = JSON.stringify(data.state); remember(); adopt(data.state); };
async function push() {
  const state = current(), text = JSON.stringify(state);
  if (!account || !state || text === account.synced) return;
  const res = await rpc('dm_save', { p_secret: account.secret, p_state: JSON.parse(text), p_revision: account.revision });
  if (res.conflict) take(res);                 // another device saved first: use its progress
  else { account.revision = res.revision; account.synced = text; remember(); }
}
export const sync = () => queue(push);

// Compare JSON objects independently of the key order returned by PostgreSQL.
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])])) : value;
const withoutGold = state => { const { gold, ...rest } = state; return JSON.stringify(canonical(rest)); };

// On start: pick up progress made on another device
export const pull = () => queue(async () => {
  if (!account) return;
  const res = await rpc('dm_load', { p_secret: account.secret });
  if (res.revision === account.revision) { await push(); return; }
  const local = current();
  let base;
  try { base = JSON.parse(account.synced); } catch { /* no previous snapshot */ }
  // Preserve local progress when the only remote change is a Gold adjustment.
  if (base && local && res.state && Number.isSafeInteger(base.gold) && Number.isSafeInteger(local.gold)
      && Number.isSafeInteger(res.state.gold) && withoutGold(base) === withoutGold(res.state)) {
    const gold = res.state.gold + (local.gold - base.gold);
    if (Number.isSafeInteger(gold) && gold >= 0 && gold <= 9_000_000_000_000_000) {
      account.revision = res.revision; account.synced = JSON.stringify(res.state); remember();
      adopt({ ...local, gold });
      await push();
      return;
    }
  }
  take(res);
});

export const register = (name, pin) => queue(async () => {
  const secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const res = await rpc('dm_register', { p_secret: secret, p_name: name, p_pin: pin, p_state: current() });
  account = { secret, revision: res.revision, code: res.friend_code, synced: JSON.stringify(current()) }; remember();
});

export const restore = secret => queue(async () => {
  const clean = secret.replace(/[^0-9a-f]/gi, '').toLowerCase();
  const res = await rpc('dm_load', { p_secret: clean });
  account = { secret: clean, code: res.friend_code }; take(res);
});

export const restoreWithCode = (code, pin) => queue(async () => {
  const secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const res = await rpc('dm_restore_code', { p_code: code, p_pin: pin, p_secret: secret });
  account = { secret, code: res.friend_code }; take(res);
});

const call = (name, args = {}) => queue(async () => {
  await push();
  const res = await rpc(name, { p_secret: account.secret, ...args });
  if (res.state) take(res);
  return res;
});
export const social = () => call('dm_social');
export const requestFriend = (pin, code) => call('dm_request_friend', { p_pin: pin, p_code: code });
export const answerFriend = (pin, id, accept) => call('dm_answer_friend', { p_pin: pin, p_friend: id, p_accept: accept });
export const visit = id => call('dm_visit', { p_friend: id });
export const sendGift = (id, amount) => call('dm_send_gift', { p_friend: id, p_amount: amount });
export const claimGifts = () => call('dm_claim_gifts');
export const say = (id, phrase) => call('dm_say', { p_friend: id, p_phrase: phrase });
export const listings = () => call('dm_market');
export const listItem = (item, price) => call('dm_list_item', { p_item: item, p_price: price });
export const buyListing = (pin, id) => call('dm_buy_listing', { p_pin: pin, p_listing: id });
export const cancelListing = id => call('dm_cancel_listing', { p_listing: id });
