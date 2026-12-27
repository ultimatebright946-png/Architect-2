const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');
const gen = require('../src/game/skill_gen');

test('the same player always gets the same skills', () => {
  const store = createStore(null);
  const p = store.player('p1', 'One');
  p.level = 60;
  p.speciality = 'Frost';
  const a = gen.generate(p, {}).skills.map((s) => s.name);
  const b = gen.generate(p, {}).skills.map((s) => s.name);
  assert.deepEqual(a, b);
});

test('two players do not get the same set', () => {
  const store = createStore(null);
  const table = createCommands();
  const a = store.player('p1', 'One'), b = store.player('p2', 'Two');
  for (const p of [a, b]) { p.level = 60; p.speciality = 'Frost'; }
  table.skillgen({ store, sender: { id: 'p1', name: 'One' } });
  table.skillgen({ store, sender: { id: 'p2', name: 'Two' } });
  assert.notEqual(a.genSig, b.genSig);
});

test('the total never passes the cap and sources add up', () => {
  const store = createStore(null);
  const p = store.player('big', 'Big');
  p.level = 125;
  p.stand = 'x'; p.standLevel = 10;
  p.speciality = 'Dragon';
  p.pokemon = new Array(200).fill({});
  p.history = { commands: 100000 };
  const { total, bySource } = gen.sources(p);
  assert.ok(total <= gen.MAX_GENERATED);
  assert.equal(total, gen.MAX_GENERATED);
  assert.ok(bySource.level === 5);
});

test('a player with no sources gets no skills', () => {
  const store = createStore(null);
  const table = createCommands();
  const p = store.player('new', 'New');
  const h = require('../src/game/hunter').hunterOf(p);   // creating a hunter may raise the starting level
  h.manaPool = 0;
  p.level = 1;
  p.pokemon = [];
  assert.match(table.skillgen({ store, sender: { id: 'new', name: 'New' } }), /no skill sources/);
});
