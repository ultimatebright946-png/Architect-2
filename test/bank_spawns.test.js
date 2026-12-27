const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const bank = require('../src/game/bank');
const rob = require('../src/game/rob');
const spawns = require('../src/game/spawns');
const cards = require('../src/game/cards');

const HOUR = 3600000;
const NOW = Date.UTC(2026, 11, 27, 11, 0, 0);

test('deposit and withdraw move BTG between wallet and bank', () => {
  const p = createStore(null).player('b1', 'Banker');
  p.btg = 10;
  assert.equal(bank.deposit(p, 6, NOW).ok, true);
  assert.equal(p.btg, 4);
  assert.equal(bank.balance(p), 6);
  assert.equal(bank.withdraw(p, 'all', NOW).ok, true);
  assert.equal(p.btg, 10);
  assert.equal(bank.balance(p), 0);
  assert.equal(bank.deposit(p, 99, NOW).ok, false, 'cannot deposit more than the wallet');
  assert.equal(bank.withdraw(p, 1, NOW).ok, false, 'cannot withdraw more than the bank');
});

test('banked BTG cannot be robbed', () => {
  const store = createStore(null);
  const thief = store.player('t1', 'Thief'), victim = store.player('v1', 'Victim');
  victim.btg = 0;
  bank.deposit(victim, 0, NOW);      // no-op guard
  victim.bank = { bal: 500 };
  assert.equal(rob.rob(thief, victim, () => 0, NOW).ok, false, 'a wallet of zero is not robbable even with money in the bank');
});

test('the tier follows the number of active players', () => {
  assert.equal(spawns.tierFor(0), 'common');
  assert.equal(spawns.tierFor(5), 'uncommon');
  assert.equal(spawns.tierFor(20), 'rare');
  assert.equal(spawns.tierFor(50), 'epic');
  assert.equal(spawns.tierFor(100), 'legendary');
  assert.equal(spawns.tierFor(200), 'mythic');
});

test('active players are those seen in the last 24 hours', () => {
  const store = createStore(null);
  const a = store.player('a1', 'Recent'), b = store.player('a2', 'Old');
  spawns.markActive(a, NOW);
  spawns.markActive(b, NOW - 2 * 24 * HOUR);
  assert.equal(spawns.activeCount(store, NOW), 1);
});

test('a group spawns one card every 17 hours, with a tier from activity', () => {
  const store = createStore(null);
  const u = store.player('u1', 'Hunter');
  spawns.markActive(u, NOW);
  spawns.recordChat(store, '1234@g.us', NOW);
  assert.deepEqual(spawns.runSpawns(store, NOW), [], 'a new group waits its first 17 hours');
  const later = NOW + 17 * HOUR;
  spawns.markActive(u, later);
  const out = spawns.runSpawns(store, later);
  assert.equal(out.length, 1);
  assert.equal(out[0].chat, '1234@g.us');
  assert.match(out[0].text, /wild common card/);
  assert.deepEqual(spawns.runSpawns(store, later + HOUR), [], 'not again within 17 hours');
});

test('a wild card claimed in its own chat, and not in another', () => {
  const r = cards.spawnRarity('chat-a@g.us', 'common', NOW);
  assert.equal(cards.claim(createStore(null).player('c1', 'X'), r.code, 'chat-b@g.us', NOW).ok, false);
  assert.equal(cards.claim(createStore(null).player('c2', 'Y'), r.code, 'chat-a@g.us', NOW).ok, true);
});
