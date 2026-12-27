const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const economy = require('../src/game/economy');
const { createBot } = require('../src/index');

const HOUR = 3600000;
const NOON = Date.UTC(2026, 11, 27, 11, 0, 0);

test('work pays BTG once an hour and respects the play cap', () => {
  const p = createStore(null).player('w1', 'Worker');
  assert.equal(economy.work(p, NOON).ok, true);
  assert.equal(economy.work(p, NOON + 1000).ok, false, 'on cooldown');
  assert.ok(p.btg >= 0);
});

test('give moves BTG, refuses self-sends, overdrafts and bad amounts', () => {
  const store = createStore(null);
  const a = store.player('g1', 'A'), b = store.player('g2', 'B');
  a.btg = 10;
  assert.equal(economy.give(a, b, 4).ok, true);
  assert.equal(a.btg, 6);
  assert.equal(b.btg, 4);
  assert.equal(economy.give(a, a, 1).ok, false);
  assert.equal(economy.give(a, b, 100).ok, false);
  assert.equal(economy.give(a, b, 0).ok, false);
  assert.equal(economy.give(a, b, 1.5).ok, false);
  assert.equal(a.tx.length, 1, 'only the successful give is logged');
});

test('buy spends BTG and use applies the item', () => {
  const p = createStore(null).player('s1', 'Shopper');
  p.btg = 5;
  assert.equal(economy.buy(p, 'lifeblood').ok, true);
  assert.equal(p.btg, 2);
  assert.equal(economy.buy(p, 'xpscroll').ok, false, 'not enough BTG');
  assert.equal(economy.use(p, 'lifeblood').ok, true);
  assert.equal(economy.use(p, 'lifeblood').ok, false, 'used up');
});

test('miners start, refuse while busy, and collect only when done', () => {
  const p = createStore(null).player('m1', 'Miner');
  assert.equal(economy.startMiner(p, 1, NOON).ok, true);
  assert.equal(economy.startMiner(p, 1, NOON).ok, false, 'busy');
  assert.equal(economy.startMiner(p, 2, NOON).ok, false, 'locked');
  assert.equal(economy.collect(p, NOON + HOUR).ok, false, 'not finished yet');
  assert.equal(economy.collect(p, NOON + 13 * HOUR).ok, true);
});

test('economy commands are registered and .give moves BTG through the handler', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const a = bot.store.player('bot_a', 'Alice');
  const b = bot.store.player('bot_b', 'Bob');
  a.btg = 8;
  const out = bot.handle('.give @Bob 3', { id: 'bot_a', name: 'Alice', number: 'bot_a' }, { target: { id: 'bot_b', name: 'Bob' } });
  assert.match(out, /Sent 3 BTG/);
  assert.equal(b.btg, 3);
  assert.match(bot.handle('.shop', { id: 'bot_a', name: 'Alice', number: 'bot_a' }), /SHOP/);
});
