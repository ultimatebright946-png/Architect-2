const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const cards = require('../src/game/cards');
const loans = require('../src/game/loans');
const rob = require('../src/game/rob');
const btg = require('../src/game/btg');
const { createBot } = require('../src/index');

const DAY = 24 * 60 * 60 * 1000;
const NOON = Date.UTC(2026, 11, 27, 11, 0, 0);

test('the catalogue has monsters, bosses, weapons and seats, with unique ids', () => {
  assert.ok(cards.CARDS.length > 50);
  assert.equal(new Set(cards.CARDS.map((c) => c.id)).size, cards.CARDS.length);
  assert.ok(cards.CARDS.some((c) => c.kind === 'Monarch'));
  assert.ok(cards.CARDS.some((c) => c.kind === 'Ruler'));
});

test('a pack of three cards costs 8 BTG and adds three cards', () => {
  const store = createStore(null);
  const p = store.player('k1', 'Packer');
  p.btg = 8;
  const { spend } = require('../src/game/economy');
  assert.equal(spend(p, cards.PACK.price, 'shop', 'pack'), true);
  for (let i = 0; i < cards.PACK.size; i++) cards.give(p, cards.random());
  assert.equal(p.btg, 0);
  assert.equal(cards.owned(p).reduce((s, x) => s + x.n, 0), 3);
});

test('a daily free card is once a day', () => {
  const p = createStore(null).player('d1', 'Daily');
  assert.equal(cards.daily(p, NOON).ok, true);
  assert.equal(cards.daily(p, NOON + 1000).ok, false);
  assert.equal(cards.daily(p, NOON + DAY).ok, true);
});

test('sellcard pays BTG and transfers remove the card from the seller', () => {
  const store = createStore(null);
  const a = store.player('s1', 'Seller'), b = store.player('s2', 'Buyer');
  const c = cards.BY.C001;
  cards.give(a, c, 2);
  const sale = cards.sell(a, c.id, 2);
  assert.equal(sale.ok, true);
  assert.equal(sale.amount, 2 * cards.RARITY[c.rarity].value);
  cards.give(a, c, 1);
  assert.equal(cards.transfer(a, b, c.id).ok, true);
  assert.equal(cards.deckOf(b)[c.id], 1);
  assert.equal(cards.deckOf(a)[c.id], undefined);
});

test('a loan locks a card, pays BTG, and returns the card when repaid', () => {
  const p = createStore(null).player('l1', 'Borrower');
  cards.give(p, cards.BY.C001, 1);     // a common card: tier 1
  const r = loans.take(p, 'max', 1, NOON);
  assert.equal(r.ok, true);
  assert.equal(p.btg, loans.TIERS[1].max);
  assert.equal(cards.deckOf(p)[cards.BY.C001.id], undefined, 'the staked card is locked');
  p.btg += 5;                          // enough to cover the interest
  assert.equal(loans.repay(p, 'all', NOON).ok, true);
  assert.equal(p.loan, undefined, 'loan cleared');
  assert.equal(cards.deckOf(p)[cards.BY.C001.id], 1, 'the card is back in the deck');
});

test('half of play earnings go to an open loan', () => {
  const p = createStore(null).player('l2', 'Indebted');
  cards.give(p, cards.BY.C001, 1);
  loans.take(p, 10, 1, NOON);
  const before = p.btg;
  btg.earnFromPlay(p, 4, NOON);
  assert.ok(p.btg < before + 4, 'part of the earnings went to the debt');
});

test('rob takes BTG from a wallet, with a cooldown, and never from nothing', () => {
  const store = createStore(null);
  const t = store.player('r1', 'Thief'), v = store.player('r2', 'Victim');
  v.btg = 40;
  const win = rob.rob(t, v, () => 0, NOON);
  assert.equal(win.win, true);
  assert.ok(v.btg < 40);
  assert.equal(rob.rob(t, v, () => 0, NOON + 1000).ok, false, 'laying low');
  const empty = store.player('r3', 'Broke');
  assert.equal(rob.rob(t, empty, () => 0, NOON + 60 * 60 * 1000).ok, false, 'nothing to steal');
});

test('the card and loan commands are registered', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const me = { id: 'bc1', name: 'Collector', number: 'bc1' };
  assert.match(bot.handle('.carddaily', me), /Free card/);
  assert.match(bot.handle('.cards', me), /cards/);
  assert.match(bot.handle('.loan status', me), /no active loan/);
});
