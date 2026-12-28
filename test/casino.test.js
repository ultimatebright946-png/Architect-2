const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const pc = require('../src/game/playingcards');

const GC = '2340000088-1@g.us';
const PLAYER = { id: '2340000040', name: 'Gambler', number: '2340000040' };
const OUTSIDE = '2340000099-9@g.us';

function withGc(fn) {
  const prev = process.env.GAMBLE_GC;
  process.env.GAMBLE_GC = GC;
  try { return fn(); } finally {
    if (prev === undefined) delete process.env.GAMBLE_GC; else process.env.GAMBLE_GC = prev;
  }
}
const inGc = { chat: GC };

// Drains the outbox once the queued warning has resolved.
const drainOutbox = async () => { await new Promise((r) => setImmediate(r)); return require('../src/game/outbox').drain(); };

test('outside the official group, a game sends the menu picture with the responsible-gambling warning', async () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  delete process.env.GAMBLE_GC;
  require('../src/game/outbox').drain();
  assert.equal(bot.handle('.slots 5', PLAYER, inGc), '');
  const [sent] = await drainOutbox();
  assert.match(sent.message.caption, /Gamble responsibly/);
  assert.match(sent.message.caption, /official gamble group/);
  process.env.GAMBLE_GC = GC;
  try {
    bot.store.player(PLAYER.id, PLAYER.name).btg = 50;
    assert.equal(bot.handle('.slots 5', PLAYER, { chat: OUTSIDE }), '');
    assert.match((await drainOutbox())[0].message.caption, /Gamble responsibly/);
    assert.match(bot.handle('.slots 5', PLAYER, inGc), /Slots|🎰/);
  } finally {
    delete process.env.GAMBLE_GC;
  }
});

test('a bet must be affordable and inside the limit', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  withGc(() => {
    bot.store.player(PLAYER.id, PLAYER.name).btg = 20;
    assert.match(bot.handle('.slots 500', PLAYER, inGc), /Bet 1 to 100 BTG/);
    assert.match(bot.handle('.slots 0', PLAYER, inGc), /Use: \.slots/);
  });
});

test('a one-shot game takes the stake and pays out, so the balance always matches', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  withGc(() => {
    const p = bot.store.player(PLAYER.id, PLAYER.name);
    p.btg = 100;
    bot.handle('.coinflip 10 heads', PLAYER, inGc);
    // Win: 100 - 10 + floor(10 x 1.95) = 109. Lose: 90.
    assert.ok(p.btg === 109 || p.btg === 90, `balance is 109 or 90, got ${p.btg}`);
  });
});

test('blackjack starts a hand, then takes its own actions', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  withGc(() => {
    bot.store.player(PLAYER.id, PLAYER.name).btg = 100;
    const start = bot.handle('.blackjack 10', PLAYER, inGc);
    if (/BLACKJACK/.test(start) && !/bjhit/.test(start)) return; // a natural ended it at once
    assert.match(start, /bjhit/);
    const next = bot.handle('.bjstand', PLAYER, inGc);
    assert.match(next, /BLACKJACK/);
    assert.match(bot.handle('.bjstand', PLAYER, inGc), /No hand running/);
  });
});

test('high-low needs a bet before a guess, and poker needs a hand first', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  withGc(() => {
    bot.store.player(PLAYER.id, PLAYER.name).btg = 100;
    assert.match(bot.handle('.higher', PLAYER, inGc), /Start with \.highlow/);
    assert.match(bot.handle('.hold 1', PLAYER, inGc), /Start with \.poker/);
    assert.match(bot.handle('.highlow 10', PLAYER, inGc), /HIGH OR LOW/);
    assert.match(bot.handle('.cashout', PLAYER, inGc), /Make at least one guess/);
  });
});

test('lottery sells tickets for BTG', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  withGc(() => {
    bot.store.player(PLAYER.id, PLAYER.name).btg = 100;
    assert.match(bot.handle('.lottery buy 2', PLAYER, inGc), /Your tickets: 2/);
    assert.equal(bot.store.player(PLAYER.id).btg, 90);
  });
});

test('hand totals count aces down, and poker names the hand', () => {
  const c = (r, s = 0) => ({ r, s });
  assert.equal(pc.total([c(14), c(9)]), 20);
  assert.equal(pc.total([c(14), c(14), c(9)]), 21);
  assert.equal(pc.total([c(10), c(12), c(5)]), 25);
  assert.equal(pc.poker([c(10, 0), c(11, 1), c(12, 2), c(13, 3), c(14, 0)])[0], 'Straight');
  assert.equal(pc.poker([c(10, 0), c(11, 0), c(12, 0), c(13, 0), c(14, 0)])[0], 'Royal Flush');
  assert.equal(pc.poker([c(2), c(2), c(2), c(2), c(9)])[1], 25);
  assert.equal(pc.poker([c(2, 0), c(3, 1), c(4, 2), c(7, 3), c(9, 0)])[0], 'Nothing');
});
