// Talks to Supabase. The publishable key is meant to be public: the database only allows the dm_* functions.
const URL_ = 'https://zlgwommdhodndwrbkxyt.supabase.co';
const KEY = 'sb_publishable_AL2ykDeuwcd_uT4jh4--Qw_jjrzhVRn';
const STORE = 'demoon-account-v1';

export const PHRASES = ['Hello!', 'Come and chill at my home', 'Thank you!', 'Great game!', "Let's play football", 'Nice house!', 'See you later', 'Happy New Year!'];
export const GIFT_SIZES = [1_000, 5_000, 10_000, 25_000];

let account = null;
try { account = JSON.parse(localStorage.getItem(STORE)); } catch { /* none */ }
const remember = () => { try { account ? localStorage.setItem(STORE, JSON.stringify(account)) : localStorage.removeItem(STORE); } catch { /* private mode */ } };

export const online = () => account;
export function signOut() { account = null; remember(); }

async function rpc(name, args) {
  let res;
  try {
    res = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(10_000) });
  } catch { throw new Error('No connection. Your progress is still saved on this device.'); }
  if (!res.ok) throw new Error(`Online service error (${res.status})`);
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

// On start: pick up progress made on another device
export const pull = () => queue(async () => {
  if (!account) return;
  const res = await rpc('dm_load', { p_secret: account.secret });
  if (res.revision !== account.revision) take(res); else await push();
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
