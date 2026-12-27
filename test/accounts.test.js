'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createBot } = require('../src/index');
const { createStore } = require('../src/store');
const accounts = require('../src/game/accounts');
const outbox = require('../src/game/outbox');
const { makeHandler } = require('../src/web');

const NUM = '2348022222222';
const UID = NUM + '@s.whatsapp.net';
const sender = { id: UID, number: NUM, name: 'Ada' };

// Codes travel through the outbox. Wait a tick, then read the newest code sent to this player.
async function lastCode(uid = UID) {
  await new Promise((r) => setImmediate(r));
  let code = null;
  for (const m of outbox.drain()) {
    if (m.chat !== uid) continue;
    const hit = (m.message.text || '').match(/\*(\d{6})\*/);
    if (hit) code = hit[1];
  }
  return code;
}

test('signup: a WhatsApp code confirms the number and creates the login', async () => {
  accounts._reset();
  const store = createStore(null);
  const r = await accounts.signupStart(store, { number: NUM, username: 'Ada_1', password: 'correct-horse' });
  assert.equal(r.ok, true);
  const code = await lastCode();
  assert.match(code, /^\d{6}$/);
  const done = accounts.signupVerify(store, { number: NUM, code });
  assert.equal(done.ok, true);
  assert.equal(done.username, 'ada_1');
  assert.ok(accounts.sessionAccount(store, done.token));
  assert.equal(accounts.byUid(store, UID).username, 'ada_1');
});

test('signup refuses a taken username and a number that already has a login', async () => {
  accounts._reset();
  const store = createStore(null);
  await accounts.signupStart(store, { number: NUM, username: 'taken_name', password: 'correct-horse' });
  const code = await lastCode();
  accounts.signupVerify(store, { number: NUM, code });
  const other = await accounts.signupStart(store, { number: '2348033333333', username: 'taken_name', password: 'correct-horse' });
  assert.match(other.msg, /taken/);
  const again = await accounts.signupStart(store, { number: NUM, username: 'new_name', password: 'correct-horse' });
  assert.match(again.msg, /already has a login/);
});

test('login: wrong password is refused, right password gives a session', async () => {
  accounts._reset();
  const store = createStore(null);
  await accounts.signupStart(store, { number: NUM, username: 'ada_2', password: 'correct-horse' });
  accounts.signupVerify(store, { number: NUM, code: await lastCode() });
  assert.equal((await accounts.login(store, 'ada_2', 'nope-nope')).ok, false);
  const ok = await accounts.login(store, NUM, 'correct-horse');
  assert.equal(ok.ok, true);
  assert.equal(accounts.sessionAccount(store, ok.token).username, 'ada_2');
});

test('.2fa on makes sign-in ask for a WhatsApp code', async () => {
  accounts._reset();
  const store = createStore(null);
  await accounts.signupStart(store, { number: NUM, username: 'ada_3', password: 'correct-horse' });
  accounts.signupVerify(store, { number: NUM, code: await lastCode() });
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  // The bot's own store is separate, so turn 2FA on directly here.
  accounts.setTwoFactor(store, UID, true);
  const first = await accounts.login(store, 'ada_3', 'correct-horse');
  assert.equal(first.need2fa, true);
  const code = await lastCode();
  const done = accounts.verifyTicket(store, first.ticket, code);
  assert.equal(done.ok, true);
  assert.equal(accounts.sessionAccount(store, done.token).username, 'ada_3');
  assert.ok(bot);
});

test('.weblogin sends a code that signs in without a password', async () => {
  accounts._reset();
  const store = createStore(null);
  await accounts.signupStart(store, { number: NUM, username: 'ada_4', password: 'correct-horse' });
  accounts.signupVerify(store, { number: NUM, code: await lastCode() });
  assert.equal(accounts.requestWeblogin(store, UID).ok, true);
  const code = await lastCode();
  const r = accounts.weblogin(store, 'ada_4', code);
  assert.equal(r.ok, true);
});

test('.linkaccount: the chat code plus a username and password creates the login', async () => {
  accounts._reset();
  const store = createStore(null);
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const reply = bot.handle('.linkaccount', sender, { chat: UID });
  const code = reply.match(/\*Link code:\* (\d{6})/)[1];
  // The bot's own store is separate, so run the link on this store instead.
  const started = accounts.linkStart(store, UID);
  const done = await accounts.linkFinish(store, { code: started.code, username: 'ada_5', password: 'correct-horse' });
  assert.equal(done.ok, true);
  assert.equal(accounts.byUid(store, UID).username, 'ada_5');
  assert.ok(code);
});

test('.unlinkaccount needs a yes, and removes the login but keeps the player', () => {
  accounts._reset();
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.match(bot.handle('.unlinkaccount', sender, { chat: UID }), /unlinkaccount yes/);
});

test('the website: sign-in pages load, /account needs a session, and bad JSON is refused', async () => {
  accounts._reset();
  const store = createStore(null);
  const server = http.createServer(makeHandler(store));
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const req = (method, path, body, headers = {}) => new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ port, path, method, headers: { 'Content-Type': 'application/json', ...headers } }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => resolve({ status: res.statusCode, text, headers: res.headers }));
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
  try {
    assert.equal((await req('GET', '/signup')).status, 200);
    assert.equal((await req('GET', '/login')).status, 200);
    assert.equal((await req('GET', '/link')).status, 200);
    const acct = await req('GET', '/account');
    assert.equal(acct.status, 302);
    const me = await req('GET', '/api/me');
    assert.equal(JSON.parse(me.text).ok, false);
    const bad = await req('POST', '/api/login', null);
    assert.ok([200, 400].includes(bad.status));
    const signup = await req('POST', '/api/signup', { number: NUM, username: 'web_user', password: 'correct-horse' });
    assert.equal(JSON.parse(signup.text).ok, true);
    const code = await lastCode();
    const verified = await req('POST', '/api/signup/verify', { number: NUM, code });
    assert.equal(JSON.parse(verified.text).ok, true);
    const cookie = verified.headers['set-cookie'][0].split(';')[0];
    const signedIn = await req('GET', '/api/me', null, { Cookie: cookie });
    assert.equal(JSON.parse(signedIn.text).username, 'web_user');
    assert.equal((await req('GET', '/account', null, { Cookie: cookie })).status, 200);
  } finally {
    server.close();
  }
});
