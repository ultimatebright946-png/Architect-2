const test = require('node:test');
const assert = require('node:assert/strict');
const combat = require('../src/game/combat');
const vitals = require('../src/game/vitals');
const monarchs = require('../src/game/monarchs');
const { createStore } = require('../src/store');

test('after a forfeit both fighters are back to full HP and MP', () => {
  const a = { name: 'A', stats: { str: 5, agi: 5, int: 5, vit: 5, def: 5 }, statuses: [] };
  const b = { name: 'B', stats: { str: 5, agi: 5, int: 5, vit: 5, def: 5 }, statuses: [] };
  const duel = combat.startDuel(a, b);
  a.hp = 1; a.mana = 0; b.hp = 3; b.mana = 2; b.statuses = [{ kind: 'bleed', turns: 2 }];
  combat.forfeitDuel(duel, a);
  assert.equal(a.hp, vitals.maxHp(a));
  assert.equal(b.hp, vitals.maxHp(b));
  assert.equal(a.mana, vitals.maxMp(a));
  assert.equal(b.mana, vitals.maxMp(b));
  assert.deepEqual(b.statuses, []);
});

test('a possessed hunter cannot be possessed again by anyone, including the owner', () => {
  const store = createStore(null);
  const A = store.player('a', 'Alpha'), B = store.player('b', 'Bravo'), C = store.player('c', 'Charlie');
  monarchs.appoint(store, 4, A);
  monarchs.appoint(store, 6, C);
  assert.equal(monarchs.possess(store, A, B, false).ok, true);
  assert.equal(monarchs.possess(store, C, B, false).ok, false, 'other seat holder');
  assert.equal(monarchs.possess(store, A, B, true).ok, false, 'owner');
  assert.equal(B.vessel.seat, 4, 'still the first seat');
});

test('a released hunter cannot be possessed again', () => {
  const store = createStore(null);
  const A = store.player('a', 'Alpha'), B = store.player('b', 'Bravo');
  monarchs.appoint(store, 2, A);
  assert.equal(monarchs.possess(store, A, B, false).ok, true);
  assert.equal(monarchs.release(store, A, B, false).ok, true);
  assert.equal(monarchs.possess(store, A, B, false).ok, false);
  assert.equal(monarchs.possess(store, A, B, true).ok, false, 'owner cannot re-take either');
});

test('after a new PvP ends, both players are back to full HP and MP', () => {
  const { createBot } = require('../src/index');
  const battle = require('../src/game/battle');
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000000' });
  const A = { id: 'pa', name: 'Alpha' }, B = { id: 'pb', name: 'Bravo' };
  const pa = bot.store.player(A.id, A.name), pb = bot.store.player(B.id, B.name);
  bot.handle('.pvp', A, { target: B });
  bot.handle('.accept', B);
  const f = battle.fightOf(A.id);
  f.foe.hp = 1;                              // Bravo is one hit from losing
  pa.hp = 3;                                 // Alpha is hurt before the fight ends
  bot.handle('.punch', A);
  assert.equal(battle.fightOf(A.id), null, 'the duel is over');
  assert.equal(pa.hp, require('../src/game/vitals').maxHp(pa));
  assert.equal(pb.hp, require('../src/game/vitals').maxHp(pb));
});
