'use strict';
// Website accounts. A player's login is tied to their WhatsApp number, and codes are always sent to that WhatsApp.
// Accounts live in store.data.accounts (keyed by lowercase username), sessions in store.data.sessions (keyed by a hash of the token).
// Codes and pending sign-ups are kept in memory only, so a restart cancels them (they expire in 10 minutes anyway).
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);
const outbox = require('./outbox');

const CODE_MIN = 10;
const RESEND_SEC = 60;
const MAX_CODES_HOUR = 5;
const MAX_TRIES = 5;
const MAX_FAILS = 5;
const LOCK_MIN = 15;
const SESSION_DAYS = 30;

const CODES = new Map();     // purpose:uid -> { h, exp, sent, tries }
const PENDING = new Map();   // uid -> { username, salt, hash, exp } for sign-ups waiting for their code
const LINKS = new Map();     // uid -> { h, exp, tries } for .linkaccount codes
const TICKETS = new Map();   // ticket -> { username, exp } for 2FA sign-ins
const SENT = new Map();      // uid -> [timestamps] of codes sent, for the hourly limit
let badLinks = [];           // timestamps of wrong link codes, a brake on guessing

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const digits = (s) => String(s || '').replace(/\D/g, '');
const uidOf = (number) => digits(number) + '@s.whatsapp.net';
const validNumber = (n) => n.length >= 8 && n.length <= 15 && n[0] !== '0';
const validName = (s) => /^[a-z0-9_]{3,20}$/.test(s);
const validPass = (s) => typeof s === 'string' && s.length >= 8 && s.length <= 72;

function accounts(store) { return store.data.accounts || (store.data.accounts = {}); }
function sessions(store) { return store.data.sessions || (store.data.sessions = {}); }
function byUid(store, uid) { return Object.values(accounts(store)).find((a) => a.uid === uid) || null; }
function byUsername(store, name) { return accounts(store)[String(name || '').trim().toLowerCase()] || null; }
// Accepts a username, or a WhatsApp number with its country code.
function find(store, identifier) {
  const s = String(identifier || '').trim();
  const n = digits(s);
  if (/^[0-9+\s-]{8,}$/.test(s) && n.length >= 8) return byUid(store, uidOf(n)) || null;
  return byUsername(store, s);
}

async function hashPw(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const h = await scrypt(pw, salt, 64);
  return { salt, hash: h.toString('hex') };
}
async function checkPw(pw, rec) {
  const h = await scrypt(pw, rec.salt, 64);
  const b = Buffer.from(rec.hash, 'hex');
  return b.length === h.length && crypto.timingSafeEqual(b, h);
}
const DUMMY = { salt: '0'.repeat(32), hash: '0'.repeat(128) };

function randomCode() { return String(crypto.randomInt(0, 1000000)).padStart(6, '0'); }

// Queues a WhatsApp message to the player's private chat. The outbox sends it on the next drain.
function deliver(uid, text) {
  outbox.later(Promise.resolve({ chat: uid, message: { text } }));
}

const WHAT = { signup: 'sign up', reset: 'sign in', login: 'sign in (2FA)', weblogin: 'website sign in' };

// Makes a code, sends it, and remembers its hash. Returns { ok, msg }.
function sendCode(uid, purpose) {
  const now = Date.now();
  const key = purpose + ':' + uid;
  const old = CODES.get(key);
  if (old && now - old.sent < RESEND_SEC * 1000) {
    return { ok: false, msg: 'Please wait ' + Math.ceil((RESEND_SEC * 1000 - (now - old.sent)) / 1000) + ' seconds before asking for another code.' };
  }
  const hist = (SENT.get(uid) || []).filter((t) => now - t < 3600e3);
  if (hist.length >= MAX_CODES_HOUR) return { ok: false, msg: 'Too many codes for this number. Try again in an hour.' };
  const code = randomCode();
  CODES.set(key, { h: sha(code), exp: now + CODE_MIN * 60e3, sent: now, tries: 0 });
  hist.push(now);
  SENT.set(uid, hist);
  deliver(uid, `🔐 *ARCHITECT CODE*\n\nYour ${WHAT[purpose]} code is:\n\n*${code}*\n\nIt works for ${CODE_MIN} minutes. Never share it with anyone. If you did not ask for it, ignore this message.`);
  return { ok: true };
}

// Checks a code once. A wrong guess counts, and after MAX_TRIES the code is thrown away.
function checkCode(uid, purpose, code) {
  const key = purpose + ':' + uid;
  const r = CODES.get(key);
  if (!r || r.exp < Date.now()) { CODES.delete(key); return { ok: false, msg: 'That code expired. Ask for a new one.' }; }
  if (++r.tries > MAX_TRIES) { CODES.delete(key); return { ok: false, msg: 'Too many wrong codes. Ask for a new one.' }; }
  const a = Buffer.from(sha(digits(code)), 'hex');
  const b = Buffer.from(r.h, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, msg: `Wrong code. ${MAX_TRIES - r.tries} tries left.` };
  CODES.delete(key);
  return { ok: true };
}

// ---------- sessions ----------
function createSession(store, username) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions(store)[sha(token)] = { username, exp: Date.now() + SESSION_DAYS * 86400e3 };
  store.save();
  return token;
}
function sessionAccount(store, token) {
  if (!token) return null;
  const s = sessions(store)[sha(token)];
  if (!s || s.exp < Date.now()) return null;
  return accounts(store)[s.username] || null;
}
function logout(store, token) {
  if (token) delete sessions(store)[sha(token)];
  store.save();
}
function dropSessions(store, username) {
  Object.keys(sessions(store)).forEach((h) => { if (sessions(store)[h].username === username) delete sessions(store)[h]; });
}

// ---------- sign up (website, confirmed by a WhatsApp code) ----------
async function signupStart(store, { number, username, password }) {
  const n = digits(number);
  const name = String(username || '').trim().toLowerCase();
  if (!validNumber(n)) return { ok: false, msg: 'Enter your WhatsApp number with the country code, for example 2348012345678.' };
  if (!validName(name)) return { ok: false, msg: 'Username: 3 to 20 letters, numbers or underscores.' };
  if (!validPass(password)) return { ok: false, msg: 'Password must be 8 to 72 characters.' };
  const uid = uidOf(n);
  if (byUid(store, uid)) return { ok: false, msg: 'This number already has a login. Sign in instead.' };
  if (byUsername(store, name)) return { ok: false, msg: 'That username is taken.' };
  const pw = await hashPw(password);
  const sent = sendCode(uid, 'signup');
  if (!sent.ok) return sent;
  PENDING.set(uid, { username: name, salt: pw.salt, hash: pw.hash, exp: Date.now() + CODE_MIN * 60e3 });
  return { ok: true, msg: 'I sent a 6 digit code to your WhatsApp. Enter it to finish.' };
}

function signupVerify(store, { number, code }) {
  const uid = uidOf(number);
  const pending = PENDING.get(uid);
  if (!pending || pending.exp < Date.now()) return { ok: false, msg: 'Start again from sign up.' };
  const c = checkCode(uid, 'signup', code);
  if (!c.ok) return c;
  PENDING.delete(uid);
  if (byUsername(store, pending.username)) return { ok: false, msg: 'That username was just taken. Sign up again with another one.' };
  accounts(store)[pending.username] = { username: pending.username, uid, salt: pending.salt, hash: pending.hash, twofa: false, fails: [], lock: 0, created: Date.now() };
  store.player(uid, pending.username);
  store.save();
  return { ok: true, username: pending.username, token: createSession(store, pending.username) };
}

// ---------- sign in ----------
async function login(store, identifier, password) {
  const acc = find(store, identifier);
  const now = Date.now();
  const bad = { ok: false, msg: 'Wrong username/number or password.' };
  if (acc && acc.lock > now) return { ok: false, msg: `Too many wrong passwords. Try again in ${Math.ceil((acc.lock - now) / 60e3)} minutes.` };
  const good = await checkPw(String(password || '').slice(0, 200), acc ? acc : DUMMY);
  if (!acc || !good) {
    if (acc) {
      acc.fails = (acc.fails || []).filter((t) => now - t < LOCK_MIN * 60e3);
      acc.fails.push(now);
      if (acc.fails.length >= MAX_FAILS) { acc.lock = now + LOCK_MIN * 60e3; acc.fails = []; }
      store.save();
    }
    return bad;
  }
  acc.fails = [];
  acc.lock = 0;
  if (acc.twofa) {
    const sent = sendCode(acc.uid, 'login');
    if (!sent.ok && !CODES.has('login:' + acc.uid)) return sent;
    const ticket = crypto.randomBytes(16).toString('hex');
    TICKETS.set(ticket, { username: acc.username, exp: now + CODE_MIN * 60e3 });
    store.save();
    return { ok: true, need2fa: true, ticket, msg: 'I sent a 6 digit sign-in code to your WhatsApp.' };
  }
  store.save();
  return { ok: true, username: acc.username, token: createSession(store, acc.username) };
}

function verifyTicket(store, ticket, code) {
  const t = TICKETS.get(String(ticket || ''));
  if (!t || t.exp < Date.now()) return { ok: false, msg: 'That sign-in expired. Start again.' };
  const acc = accounts(store)[t.username];
  if (!acc) return { ok: false, msg: 'That sign-in expired. Start again.' };
  const c = checkCode(acc.uid, 'login', code);
  if (!c.ok) return c;
  TICKETS.delete(String(ticket));
  return { ok: true, username: acc.username, token: createSession(store, acc.username) };
}

// .weblogin: a code in WhatsApp signs you in on the website without a password.
function weblogin(store, identifier, code) {
  const acc = find(store, identifier);
  if (!acc) return { ok: false, msg: 'Wrong username/number or code.' };
  const c = checkCode(acc.uid, 'weblogin', code);
  if (!c.ok) return c;
  return { ok: true, username: acc.username, token: createSession(store, acc.username) };
}
function requestWeblogin(store, uid) {
  if (!byUid(store, uid)) return { ok: false, msg: 'Set up your website login first. Send .signup for the link.' };
  return sendCode(uid, 'weblogin');
}

// ---------- link from WhatsApp ----------
// .linkaccount shows a one-time code here in chat. Typing it on /link with a username and password creates the login.
function linkStart(store, uid) {
  const acc = byUid(store, uid);
  if (acc) return { ok: false, msg: `Your website login is already set up as *${acc.username}*.` };
  const code = randomCode();
  LINKS.set(uid, { h: sha(code), exp: Date.now() + CODE_MIN * 60e3, tries: 0 });
  return { ok: true, code, msg: `🔗 *Link code:* ${code}\n\nType this code on the website's /link page with your username and password. It works for ${CODE_MIN} minutes.` };
}

async function linkFinish(store, { code, username, password }) {
  const now = Date.now();
  badLinks = badLinks.filter((t) => now - t < LOCK_MIN * 60e3);
  if (badLinks.length >= 20) return { ok: false, msg: 'Too many wrong codes. Try again in a few minutes.' };
  const want = sha(digits(code));
  const hit = Array.from(LINKS.entries()).find(([, r]) => r.exp > now && r.h === want);
  if (!hit) { badLinks.push(now); return { ok: false, msg: 'Wrong or expired link code. Send .linkaccount in WhatsApp for a new one.' }; }
  const [uid] = hit;
  const name = String(username || '').trim().toLowerCase();
  if (!validName(name)) return { ok: false, msg: 'Username: 3 to 20 letters, numbers or underscores.' };
  if (!validPass(password)) return { ok: false, msg: 'Password must be 8 to 72 characters.' };
  if (byUsername(store, name)) return { ok: false, msg: 'That username is taken.' };
  if (byUid(store, uid)) { LINKS.delete(uid); return { ok: false, msg: 'This WhatsApp already has a website login.' }; }
  const pw = await hashPw(password);
  accounts(store)[name] = { username: name, uid, salt: pw.salt, hash: pw.hash, twofa: false, fails: [], lock: 0, created: now };
  LINKS.delete(uid);
  store.player(uid, name);
  store.save();
  return { ok: true, username: name, token: createSession(store, name) };
}

// .unlinkaccount yes removes the website login. The session and its codes go with it.
function unlink(store, uid) {
  const acc = byUid(store, uid);
  if (!acc) return { ok: false, msg: 'This WhatsApp has no website login.' };
  dropSessions(store, acc.username);
  delete accounts(store)[acc.username];
  store.save();
  return { ok: true, msg: `Your website login *${acc.username}* is removed. Your game progress is kept.` };
}

// .2fa on | off. Codes go to WhatsApp on every sign-in when it is on.
function setTwoFactor(store, uid, on) {
  const acc = byUid(store, uid);
  if (!acc) return { ok: false, msg: 'Set up your website login first. Send .signup for the link.' };
  acc.twofa = Boolean(on);
  store.save();
  return { ok: true, msg: acc.twofa ? '2FA is ON. Every website sign-in now needs a code from WhatsApp.' : '2FA is OFF.' };
}

function publicInfo(store, acc) {
  const p = store.data.players[acc.uid] || {};
  return { username: acc.username, twofa: Boolean(acc.twofa), btg: p.btg || 0, level: p.level || 1 };
}

module.exports = {
  find, byUid, signupStart, signupVerify, login, verifyTicket, weblogin, requestWeblogin,
  linkStart, linkFinish, unlink, setTwoFactor, createSession, sessionAccount, logout, publicInfo,
  validName, validPass, digits, uidOf,
  // Tests only: forget codes, pending sign-ups, link codes and send limits.
  _reset() { CODES.clear(); PENDING.clear(); LINKS.clear(); TICKETS.clear(); SENT.clear(); badLinks = []; },
};
