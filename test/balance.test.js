const test = require('node:test');
const assert = require('node:assert/strict');
const combat = require('../src/game/combat');
const { createStore } = require('../src/store');
const { createBot } = require('../src/index');

test('the Creator cannot be damaged by a boss', () => {
  const store = createStore(null);
  const p = store.player('c1', 'Creator');
  p.creator = true;
  combat.fightBoss(p, { hp: 100000, str: 9999, def: 0, int: 0 });
  assert.equal(p.hp, require('../src/game/vitals').maxHp(p), 'full HP after the fight, never reduced');
});

test('seat skill damage is capped at 1,500 and ultimates at 4,000', () => {
  const store = createStore(null);
  const a = store.player('a1', 'A'), b = store.player('b1', 'B');
  a.stats.str = 9999;
  const normal = combat.seatEffect(a, b, { pct: 1, name: 'Big' });
  assert.ok(normal.amount <= 1500, `normal hit was ${normal.amount}`);
  b.hp = 100000;
  const ult = combat.seatEffect(a, b, { pct: 1, ult: true, name: 'Ult' });
  assert.ok(ult.amount <= 4000, `ultimate was ${ult.amount}`);
});

test('the owner is marked as Creator on their first command', () => {
  const OWNER = '2348000000000';
  const bot = createBot({ dataFile: null, ownerNumber: OWNER });
  const owner = { id: `${OWNER}@s.whatsapp.net`, number: OWNER, name: 'Owner' };
  bot.handle('.stats', owner);
  assert.equal(bot.store.data.players[owner.id].creator, true);
});

test('the Creator sees infinite HP and MP on .stats and .hunter', () => {
  const OWNER = '2348000000000';
  const bot = createBot({ dataFile: null, ownerNumber: OWNER });
  const owner = { id: `${OWNER}@s.whatsapp.net`, number: OWNER, name: 'Owner' };
  bot.handle('.hunter', owner);                 // marks the owner as Creator
  assert.match(bot.handle('.stats', owner), /Mana:\* ∞/);
  assert.match(bot.handle('.hunter', owner), /HP ∞ · 🔵 MP ∞/);
});
