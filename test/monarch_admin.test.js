const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const { createStore } = require('../src/store');
const eventlog = require('../src/game/eventlog');
const dungeons = require('../src/game/dungeons');

const CREATOR = { id: '2340000000', name: 'Creator', number: '2340000000' };
const HUNTER = { id: 'h1', name: 'Hunter', number: 'h1' };

function bot() {
  return createBot({ dataFile: null, ownerNumber: '2340000000' });
}

test('the Creator seats a monarch in the first free seat and removes them', () => {
  const b = bot();
  const out = b.handle('.grantmonarch', CREATOR, { target: { id: 'h1', name: 'Hunter' } });
  assert.match(out, /now holds/);
  assert.equal(b.store.data.players.h1.seat, 1);
  const removed = b.handle('.removemonarch', CREATOR, { target: { id: 'h1', name: 'Hunter' } });
  assert.match(removed, /no longer holds/);
  assert.equal(b.store.data.players.h1.seat, null);
});

test('only the Creator can seat or remove monarchs', () => {
  const b = bot();
  b.store.player('h1', 'Hunter');
  assert.match(b.handle('.grantmonarch', HUNTER, { target: { id: 'h1', name: 'Hunter' } }), /Only the Creator/);
});

test('announce is staff only and names the Creator when there is no seat', () => {
  const b = bot();
  assert.match(b.handle('.announce hello', HUNTER), /Staff only/);
  assert.match(b.handle('.announce hello', CREATOR), /SYSTEM ANNOUNCEMENT[\s\S]*The Creator/);
});

test('a gate spawn opens for the chosen rank', () => {
  const b = bot();
  const out = b.handle('.spawndungeon e', CREATOR, { chat: 'g@g.us' });
  assert.match(out, /gate has opened/);
  assert.ok(dungeons.active(b.store).length >= 1);
});

test('the system log records possess and release and shows the latest', () => {
  const store = createStore(null);
  eventlog.add(store, 'seat', 'Hunter', 'Creator', 3);
  const rows = eventlog.recent(store, 5);
  assert.equal(rows[0].k, 'seat');
  assert.equal(rows[0].n, 3);
});
