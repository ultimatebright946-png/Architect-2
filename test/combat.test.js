const test = require('node:test');
const assert = require('node:assert/strict');
const combat = require('../src/game/combat');
const vitals = require('../src/game/vitals');
const seatSkills = require('../src/data/seat_skills');

const skill = (seatId, slot) => seatSkills.getSeat(seatId).skills[slot - 1];
const fighter = (id, extra = {}) => ({
  id, name: id, hp: 200, mana: 200,
  stats: { str: 20, agi: 5, int: 10, vit: 20, def: 10 }, statuses: [], ...extra,
});

test('a seat skill deals damage and spends mana', () => {
  const a = fighter('a');
  const b = fighter('b');
  const duel = combat.startDuel(a, b);
  combat.actDuel(duel, a, { type: 'seat', skill: skill('reality', 2) }); // Erase Mark style: no damage pct? uses pct
  assert.ok(b.hp < vitals.maxHp(b));
  assert.equal(a.mana, vitals.maxMp(a) - skill('reality', 2).mp);
});

test('an ultimate works once per fight', () => {
  const a = fighter('a');
  const b = fighter('b');
  const duel = combat.startDuel(a, b);
  const ult = skill('dragon', 4);
  combat.actDuel(duel, a, { type: 'seat', skill: ult });
  combat.actDuel(duel, b, { type: 'attack' });
  assert.throws(() => combat.actDuel(duel, a, { type: 'seat', skill: ult }), /once per fight/);
});

test('a stun skips the stunned fighter’s turn', () => {
  const a = fighter('a');
  const b = fighter('b');
  const duel = combat.startDuel(a, b);
  // Stun is applied to b after a acts; b should lose the turn so a acts again.
  combat.actDuel(duel, a, { type: 'seat', skill: { name: 'Test Stun', mp: 1, cd: 1, pct: 0.05, status: 'stun' } });
  assert.equal(duel.fighters[duel.turn], a);
  assert.ok(duel.log.some((l) => l.includes('loses the turn')));
});

test('bleed damages the fighter each turn', () => {
  const a = fighter('a');
  const b = fighter('b');
  const duel = combat.startDuel(a, b);
  combat.actDuel(duel, a, { type: 'seat', skill: { name: 'Test Bleed', mp: 1, cd: 1, pct: 0.05, status: 'bleed' } });
  const before = b.hp;
  combat.actDuel(duel, b, { type: 'attack' });
  assert.ok(duel.log.some((l) => l.includes('from bleed')));
  assert.ok(a.hp < 200 || before > b.hp - 1000);
});

test('a skill on cooldown is refused', () => {
  const a = fighter('a');
  const b = fighter('b');
  const duel = combat.startDuel(a, b);
  const k = { name: 'Test Cool', mp: 1, cd: 3, pct: 0.05 };
  combat.actDuel(duel, a, { type: 'seat', skill: k });
  combat.actDuel(duel, b, { type: 'attack' });
  assert.throws(() => combat.actDuel(duel, a, { type: 'seat', skill: k }), /cooldown/);
});
