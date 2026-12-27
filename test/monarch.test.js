const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');
const monarchs = require('../src/game/monarchs');

const setup = () => {
  const store = createStore(null);
  const table = createCommands();
  const A = store.player('a', 'Alpha'), B = store.player('b', 'Bravo'), C = store.player('c', 'Charlie');
  return { store, table, A, B, C };
};

test('a seat has one holder: appointing again moves it', () => {
  const { store, A, B } = setup();
  monarchs.appoint(store, 1, A);
  monarchs.appoint(store, 1, B);
  assert.equal(A.seat, null);
  assert.equal(B.seat, 1);
  assert.equal(monarchs.holderOf(store, 1).name, 'Bravo');
});

test('seat skills resolve for a holder (regression: seat numbers used to miss the skill list)', () => {
  const { store, A } = setup();
  monarchs.appoint(store, 1, A);
  const skills = monarchs.seatSkillsOf(A);
  assert.ok(skills, 'seat 1 should have skills');
  assert.equal(skills.id, 'beast');
  assert.equal(skills.skills.length, 4);
});

test('a vessel stays possessed until its seat holder releases it', () => {
  const { store, A, B, C } = setup();
  monarchs.appoint(store, 2, A);
  assert.equal(monarchs.possess(store, A, B, false).ok, true);
  assert.equal(B.vessel.seat, 2);
  assert.equal(monarchs.seatSkillsOf(B).id, 'insect');      // vessel uses the seat's skills
  assert.equal(monarchs.release(store, C, B, false).ok, false);  // not the holder
  assert.equal(monarchs.release(store, A, B, false).ok, true);
  assert.equal(B.vessel, undefined);
});

test('the owner can release any vessel', () => {
  const { store, A, B, C } = setup();
  monarchs.appoint(store, 2, A);
  monarchs.possess(store, A, B, false);
  assert.equal(monarchs.release(store, C, B, true).ok, true);
});

test('a seat holder cannot be possessed and a vessel cannot be possessed twice', () => {
  const { store, A, B, C } = setup();
  monarchs.appoint(store, 2, A);
  monarchs.appoint(store, 3, B);
  assert.equal(monarchs.possess(store, A, B, false).ok, false);
  monarchs.possess(store, A, C, false);
  assert.equal(monarchs.possess(store, A, C, false).ok, false);
});

test('monarch commands: owner appoints, holder possesses, list shows 22 seats', () => {
  const { store, table, A, B } = setup();
  const sender = { id: 'owner', name: 'Owner' };
  assert.match(table.setmonarch({ store, sender, isOwner: true, args: ['5', 'a'] }), /now holds/);
  assert.equal(A.seat, 5);
  assert.match(table.setmonarch({ store, sender: { id: 'x', name: 'X' }, isOwner: false, args: ['5', 'b'] }), /Only the owner/, 'non-owner can\'t appoint');
  assert.match(table.possess({ store, sender: { id: 'a', name: 'Alpha' }, isOwner: false, target: { id: 'b', name: 'Bravo' }, args: [] }), /vessel of/);
  assert.equal(B.vessel.seat, 5);
  assert.match(table.vessels({ store, sender, args: [] }), /Bravo/);
  assert.equal(table.monarchs({ store, sender, args: [] }).split('\n').length, 22);
});
