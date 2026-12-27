const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const btg = require('../src/game/btg');
const achievements = require('../src/game/achievements');
const records = require('../src/game/records');
const { createBot } = require('../src/index');

const DAY = 24 * 60 * 60 * 1000;
const NOON = Date.UTC(2026, 11, 27, 11, 0, 0);   // 12:00 in Lagos

test('.claimbtg pays once a day and gives a bonus on the seventh day in a row', () => {
  const store = createStore(null);
  const p = store.player('c1', 'Claimer');
  for (let d = 0; d < 7; d++) {
    const r = btg.claimDaily(p, NOON + d * DAY);
    assert.equal(r.ok, true);
    assert.equal(r.streak, d + 1);
    assert.equal(r.bonus, d === 6 ? btg.STREAK_BONUS : 0);
  }
  assert.equal(btg.claimDaily(p, NOON + 6 * DAY).ok, false, 'a second claim on the same day is refused');
  assert.equal(p.btg, 7 * btg.DAILY_CLAIM + btg.STREAK_BONUS);
});

test('a missed day resets the streak', () => {
  const store = createStore(null);
  const p = store.player('c2', 'Missed');
  btg.claimDaily(p, NOON);
  btg.claimDaily(p, NOON + DAY);
  const r = btg.claimDaily(p, NOON + 3 * DAY);
  assert.equal(r.streak, 1);
});

test('play rewards stop at the daily cap', () => {
  const store = createStore(null);
  const p = store.player('p1', 'Grinder');
  let paid = 0;
  for (let i = 0; i < 10; i++) paid += btg.earnFromPlay(p, 2, NOON);
  assert.equal(paid, btg.PLAY_DAILY_CAP, 'earnings are capped per day');
  assert.equal(btg.earnFromPlay(p, 2, NOON + DAY), 2, 'the cap resets the next day');
});

test('an achievement unlocks once, pays BTG and coins, and is announced once', () => {
  const store = createStore(null);
  const p = store.player('a1', 'Hunter');
  records.of(p).wins = 1;
  const first = achievements.check(p);
  assert.ok(first.some((l) => l.includes('First Blood')));
  assert.equal(p.btg, 1, 'First Blood pays 1 BTG');
  assert.equal(achievements.check(p).length, 0, 'nothing is announced twice');
});

test('the bot announces a new achievement under the command reply', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const p = bot.store.player('bot1', 'Bot Hunter');
  records.of(p).wins = 1;
  const out = bot.handle('.achievements', { id: 'bot1', name: 'Bot Hunter', number: 'bot1' });
  assert.match(out, /Unlocked \*First Blood\*/);
  assert.match(out, /ACHIEVEMENTS/);
});

test('.claimbtg and .earnbtg are registered commands', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const out = bot.handle('.earnbtg', { id: 'bot2', name: 'Asker', number: 'bot2' });
  assert.match(out, /WAYS TO EARN BTG/);
  assert.ok(bot.handle('.claimbtg', { id: 'bot2', name: 'Asker', number: 'bot2' }).includes('claimed'));
});
