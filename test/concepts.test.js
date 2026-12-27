const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');
const concepts = require('../src/game/concepts');

test('a deleted concept blocks its spells until restored', () => {
  const store = createStore(null);
  const table = createCommands();
  const owner = { id: 'o', name: 'Owner' };
  const ctx = (args) => ({ store, sender: owner, isOwner: true, args, target: null });
  assert.match(table.deleteconcept(ctx(['fire'])), /deleted/);
  assert.match(table.concepts(ctx([])), /fire/);
  assert.match(concepts.blocked(store, { name: 'Ember Lash', element: 'fire' }), /cannot be used/);
  assert.equal(concepts.blocked(store, { name: 'Frost Lance', element: 'ice' }), null);
  table.restoreconcept(ctx(['fire']));
  assert.equal(concepts.blocked(store, { name: 'Ember Lash', element: 'fire' }), null);
});

test('only the owner can delete a concept', () => {
  const store = createStore(null);
  const table = createCommands();
  const out = table.deleteconcept({ store, sender: { id: 'x', name: 'X' }, isOwner: false, args: ['gravity'], target: null });
  assert.match(out, /Only the Creator/);
  assert.deepEqual(concepts.deletedOf(store), []);
});
