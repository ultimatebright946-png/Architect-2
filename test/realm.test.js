const test = require('node:test');
const assert = require('node:assert/strict');
const realm = require('../src/game/realm');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');

test('a dead player stays dead for the revive timer, then comes back', () => {
  const p = { name: 'P' };
  realm.die(p, 'a dungeon', 1000);
  assert.equal(realm.isDead(p, 1000 + 1000), true);
  assert.equal(realm.isDead(p, 1000 + realm.REVIVE_MIN * 60000 + 1), false);
});

test('staff cannot die, and only staff can revive before the timer ends', () => {
  const creator = { name: 'C', creator: true };
  assert.equal(realm.die(creator, 'x'), false);
  const p = { name: 'P' };
  realm.die(p, 'x');
  assert.equal(realm.revive(p, { name: 'Nobody' }, false).ok, false);
  assert.equal(realm.revive(p, creator, false).ok, true);
  assert.equal(p.dead, null);
});

test('xp multiplier doubles for vessels and blessed players', () => {
  assert.equal(realm.xpMult({ vessel: { seat: 1 } }), 2);
  assert.equal(realm.xpMult({ blessedUntil: Date.now() + 60000 }), 2);
  assert.equal(realm.xpMult({}), 1);
});

test('.revive is owner-only and reports the revive', () => {
  const store = createStore(null);
  const table = createCommands();
  const p = store.player('d', 'Dead');
  realm.die(p, 'x');
  assert.match(table.revive({ store, sender: { id: 'x', name: 'X' }, isOwner: false, args: [], target: { id: 'd', name: 'Dead' } }), /Only the Creator/);
  assert.match(table.revive({ store, sender: { id: 'o', name: 'Owner' }, isOwner: true, args: [], target: { id: 'd', name: 'Dead' } }), /revived/);
});
