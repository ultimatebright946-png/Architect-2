const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const guilds = require('../src/game/guilds');
const guildwar = require('../src/game/guildwar');
const hunter = require('../src/game/hunter');

const CHAT = 'war@g.us';
const NOW = Date.UTC(2026, 11, 27, 11, 0, 0);
const HOUR = 3600000;

function setup() {
  const store = createStore(null);
  const mk = (id, name) => { const p = store.player(id, name); hunter.create(p, () => 0); return p; };
  const m1 = mk('m1', 'Master One'), m2 = mk('m2', 'Master Two');
  m1.btg = 500; m2.btg = 500;
  guilds.create(store, m1, 'Creation Trio');
  guilds.create(store, m2, 'Dark Empire');
  const a = ['a1', 'a2', 'a3'].map((id, i) => { const p = mk(id, `Creator ${i + 1}`); p.guild = 'creation trio'; store.data.guilds['creation trio'].members.push(id); return p; });
  const b = ['b1', 'b2', 'b3'].map((id, i) => { const p = mk(id, `Dark ${i + 1}`); p.guild = 'dark empire'; store.data.guilds['dark empire'].members.push(id); return p; });
  return { store, m1, m2, a, b };
}

test('a guild master declares a war and the other master accepts it with fighters', () => {
  const { store, m1, m2, a, b } = setup();
  const d = guildwar.declare(store, CHAT, m1, 'Dark Empire', a.map((p) => p.id), NOW);
  assert.equal(d.ok, true);
  assert.equal(guildwar.activeWar(store, CHAT).state, 'Pending');
  const r = guildwar.accept(store, CHAT, m2, b.map((p) => p.id), NOW);
  assert.equal(r.ok, true);
  assert.equal(guildwar.activeWar(store, CHAT).state, 'Battle');
  assert.equal(guildwar.activeWar(store, CHAT).matches.length, 3);
});

test('only a guild master can declare, and only the other master can accept', () => {
  const { store, m1, a } = setup();
  assert.equal(guildwar.declare(store, CHAT, a[0], 'Dark Empire', [a[0].id], NOW).ok, false);
  guildwar.declare(store, CHAT, m1, 'Dark Empire', [a[0].id], NOW);
  assert.equal(guildwar.accept(store, CHAT, m1, [a[1].id], NOW).ok, false, 'the attacking master cannot accept');
});

test('a matchup result updates the score and starts the next matchup', () => {
  const { store, m1, m2, a, b } = setup();
  guildwar.declare(store, CHAT, m1, 'Dark Empire', a.map((p) => p.id), NOW);
  guildwar.accept(store, CHAT, m2, b.map((p) => p.id), NOW);
  const first = guildwar.startNext(store, guildwar.activeWar(store, CHAT));
  assert.ok(first, 'the first duel starts');
  const w = guildwar.activeWar(store, CHAT);
  assert.equal(w.matches[0].status, 'Live');
  const out = guildwar.onDuelEnd(store, w.matches[0].x, w.matches[0].y, NOW);
  assert.ok(out);
  assert.equal(guildwar.activeWar(store, CHAT).score[0], 1);
  assert.match(out.text, /Score: 1 - 0/);
  assert.match(out.text, /\[Completed\]/);
  assert.match(out.text, /Time Remaining/);
});

test('a war ends after its 48-hour window, and the status card says so', () => {
  const { store, m1, m2, a, b } = setup();
  guildwar.declare(store, CHAT, m1, 'Dark Empire', a.map((p) => p.id), NOW);
  guildwar.accept(store, CHAT, m2, b.map((p) => p.id), NOW);
  assert.match(guildwar.status(store, CHAT, NOW + HOUR), /Battle/);
  assert.match(guildwar.status(store, CHAT, NOW + guildwar.WINDOW + 1), /ended/);
  assert.equal(guildwar.activeWar(store, CHAT), null);
});
