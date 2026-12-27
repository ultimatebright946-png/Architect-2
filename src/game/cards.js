'use strict';
// Collectible hunter cards, built from the world: dungeon bosses and monsters, weapons, and the monarchs and rulers.
// Ported from the old bot's deck, with BTG values. Packs are bought with BTG; selling a card pays BTG back.
const dungeons = require('./dungeons');
const { SEAT_MOVES } = require('../data/seat_moves');

// Sell value in BTG, and the random weight of each rarity when a card is drawn.
const RARITY = {
  common: { icon: '⚪', value: 1, w: 550 },
  uncommon: { icon: '🟢', value: 2, w: 250 },
  rare: { icon: '🔵', value: 4, w: 120 },
  epic: { icon: '🟣', value: 8, w: 55 },
  legendary: { icon: '🟡', value: 16, w: 20 },
  mythic: { icon: '🔴', value: 30, w: 5 },
};
const PACK = { price: 8, size: 3 };    // a pack of 3 cards costs 8 BTG; the expected value of a card is under 3 BTG
const DAY = 24 * 60 * 60 * 1000;

const CARDS = [];
const push = (name, rarity, kind) => CARDS.push({ id: 'C' + String(CARDS.length + 1).padStart(3, '0'), name, rarity, kind });
dungeons.RANKS.forEach((r, i) => {
  r.mon.forEach((m) => push(m, i < 3 ? 'common' : i < 5 ? 'uncommon' : 'rare', `${r.name} monster`));
  push(r.boss, i < 2 ? 'uncommon' : i < 4 ? 'rare' : i < 6 ? 'epic' : 'legendary', `${r.name} boss`);
});
dungeons.WEAPONS.forEach((w, i) => push(w.name, i < 2 ? 'common' : i < 4 ? 'rare' : i < 6 ? 'epic' : 'legendary', 'Weapon'));
Object.values(SEAT_MOVES).forEach((s) => push(s.title, s.kind === 'ruler' ? 'mythic' : 'legendary', s.kind === 'ruler' ? 'Ruler' : 'Monarch'));

const BY = {};
CARDS.forEach((c) => { BY[c.id] = c; });

function find(q) {
  const s = String(q || '').trim();
  if (!s) return null;
  const l = s.toLowerCase();
  return BY[s.toUpperCase()] || CARDS.find((c) => c.name.toLowerCase() === l) || CARDS.find((c) => c.name.toLowerCase().includes(l)) || null;
}

const label = (c) => `${RARITY[c.rarity].icon} ${c.name} [${c.id}]`;

// Draw a random card: pick a rarity by weight, then a card of that rarity.
function random(rng = Math.random) {
  const keys = Object.keys(RARITY);
  const total = keys.reduce((s, k) => s + RARITY[k].w, 0);
  let x = rng() * total;
  const k = keys.find((key) => (x -= RARITY[key].w) < 0) || keys[0];
  const pool = CARDS.filter((c) => c.rarity === k);
  return pool[Math.floor(rng() * pool.length)];
}

const deckOf = (p) => p.deck || (p.deck = {});
const give = (p, c, n = 1) => { deckOf(p)[c.id] = (deckOf(p)[c.id] || 0) + n; };
const owned = (p) => Object.keys(deckOf(p)).filter((id) => BY[id] && deckOf(p)[id] > 0).map((id) => ({ card: BY[id], n: deckOf(p)[id] }));
const worth = (p) => owned(p).reduce((s, x) => s + x.n * RARITY[x.card.rarity].value, 0);

function remove(p, c, n = 1) {
  const have = deckOf(p)[c.id] || 0;
  if (have < n) return false;
  if (have === n) delete deckOf(p)[c.id];
  else deckOf(p)[c.id] = have - n;
  return true;
}

// Free card once a day.
function daily(p, now = Date.now(), rng = Math.random) {
  const wait = (p.cardDay || 0) + DAY - now;
  if (wait > 0) return { ok: false, msg: `Next free card in ${Math.ceil(wait / 3600000)}h.` };
  p.cardDay = now;
  const c = random(rng);
  give(p, c);
  return { ok: true, card: c };
}

// Sell cards for BTG. n is a number or 'all'.
function sell(p, q, n) {
  const c = find(q);
  if (!c) return { ok: false, msg: 'Unknown card.' };
  const have = deckOf(p)[c.id] || 0;
  const count = n === 'all' ? have : Math.floor(Number(n || 1));
  if (!(count >= 1) || !remove(p, c, count)) return { ok: false, msg: `You do not have that many of ${c.name}.` };
  return { ok: true, amount: count * RARITY[c.rarity].value, card: c, count };
}

// Give a card to another player. Returns an error string, or null.
function transfer(from, to, q) {
  const c = find(q);
  if (!c) return { ok: false, msg: 'Unknown card.' };
  if (from.id === to.id) return { ok: false, msg: 'That is you.' };
  if (!remove(from, c, 1)) return { ok: false, msg: `You do not own ${c.name}.` };
  give(to, c, 1);
  return { ok: true, card: c };
}

// Owner-made wild card, claimable by code.
const wild = new Map();
const WILD_TTL = 5 * 60 * 1000;
function spawn(chat, id, now = Date.now()) {
  const card = (id && BY[id]) || random();
  return register(chat, card, now);
}

// A wild card drawn from one rarity, used by the timed chat spawns.
function spawnRarity(chat, rarity, now = Date.now()) {
  const pool = CARDS.filter((c) => c.rarity === rarity);
  return register(chat, pool[Math.floor(Math.random() * pool.length)], now);
}

function register(chat, card, now) {
  const code = Math.random().toString(16).slice(2, 8).toUpperCase();
  wild.set(code, { card, chat, until: now + WILD_TTL });
  return { code, card };
}

function claim(p, code, chat, now = Date.now()) {
  const key = String(code || '').toUpperCase();
  const s = wild.get(key);
  if (!s || s.until < now) { wild.delete(key); return { ok: false, msg: 'No card with that code (claimed or expired).' }; }
  if (s.chat && chat && s.chat !== chat) return { ok: false, msg: 'That card is not in this chat.' };
  wild.delete(key);
  give(p, s.card, 1);
  return { ok: true, card: s.card };
}

module.exports = { RARITY, PACK, CARDS, BY, find, label, random, give, owned, worth, remove, daily, sell, transfer, spawn, spawnRarity, claim, deckOf };
