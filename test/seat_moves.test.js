const test = require('node:test');
const assert = require('node:assert/strict');
const battle = require('../src/game/battle');
const hunter = require('../src/game/hunter');
const { createStore } = require('../src/store');
const { SEAT_MOVES, BASE } = require('../src/data/seat_moves');

const fixedRng = (v) => () => v;

function player(store, id, seat) {
  const p = store.player(id, id);
  hunter.create(p, fixedRng(0));
  p.seat = seat || null;
  return p;
}

// Find a seat (and move index) that satisfies a test predicate.
function findMove(pred) {
  for (const seat of Object.keys(SEAT_MOVES)) {
    const moves = SEAT_MOVES[seat].moves;
    for (let i = 0; i < moves.length; i++) if (pred(moves[i])) return { seat: Number(seat), id: `seat${i + 1}`, move: moves[i] };
  }
  return null;
}

test('monarchs and rulers start a duel with their base HP and mana', () => {
  const store = createStore(null);
  const mon = player(store, 'm1', 19);   // Monarch of Chaos
  const rul = player(store, 'r1', 15);   // Ruler of Dreams
  const plain = player(store, 'u1');
  const m = battle.fighterFromPlayer(mon, { pvp: true });
  const r = battle.fighterFromPlayer(rul, { pvp: true });
  const u = battle.fighterFromPlayer(plain, { pvp: true });
  assert.equal(m.max, BASE.monarch.hp);
  assert.equal(m.maxMp, BASE.monarch.mp);
  assert.equal(r.max, BASE.ruler.hp);
  assert.equal(r.maxMp, BASE.ruler.mp);
  assert.ok(u.max < BASE.monarch.hp, 'an unseated player keeps the normal HP');
});

test('seated players get their seat moves as skills', () => {
  const store = createStore(null);
  const mon = player(store, 'm2', 19);
  const f = battle.fighterFromPlayer(mon, { pvp: true });
  const seatSkills = f.skills.filter((s) => s.seat);
  assert.equal(seatSkills.length, SEAT_MOVES[19].moves.length);
  assert.ok(seatSkills.every((s) => s.sys === SEAT_MOVES[19].title));
});

test('a flat-damage seat move deals its flat amount exactly in a duel', () => {
  const found = findMove((m) => m.flat && !m.self && !m.steal && !m.random && !m.cond && !m.ult);
  assert.ok(found, 'a plain flat move exists');
  const store = createStore(null);
  const a = battle.fighterFromPlayer(player(store, 'a1', found.seat), { pvp: true });
  const b = battle.fighterFromPlayer(player(store, 'b1'), { pvp: true });
  const f = { mode: 'pvp', log: [] };
  const before = b.hp;
  const err = battle.perform(f, a, b, 'skill', found.id);
  assert.equal(err, null);
  assert.equal(before - b.hp, Math.min(found.move.flat, 1500), 'flat damage lands, capped at 1,500 in PvP');
});

test('a below-40% seat move is refused while the enemy is healthy, and costs nothing', () => {
  const found = findMove((m) => m.cond === 'below40');
  assert.ok(found, 'a below40 move exists');
  const store = createStore(null);
  const a = battle.fighterFromPlayer(player(store, 'a2', found.seat), { pvp: true });
  const b = battle.fighterFromPlayer(player(store, 'b2'), { pvp: true });
  const f = { mode: 'pvp', log: [] };
  const mpBefore = a.mp, staBefore = a.sta;
  const err = battle.perform(f, a, b, 'skill', found.id);
  assert.match(err, /below 40%/);
  assert.equal(a.mp, mpBefore, 'no mana spent on a refused move');
  assert.equal(a.sta, staBefore, 'no stamina spent on a refused move');
});

test('an ultimate seat move can be used only once per fight', () => {
  const found = findMove((m) => m.ult && !m.cond && !m.self);
  assert.ok(found, 'an ultimate without a condition exists');
  const store = createStore(null);
  const a = battle.fighterFromPlayer(player(store, 'a3', found.seat), { pvp: true });
  const b = battle.fighterFromPlayer(player(store, 'b3'), { pvp: true });
  const f = { mode: 'pvp', log: [] };
  assert.equal(battle.perform(f, a, b, 'skill', found.id), null);
  b.cd = {};
  a.cd = {};
  a.sta = 100;
  const again = battle.perform(f, a, b, 'skill', found.id);
  assert.match(again, /already used this fight/);
});

test('the Creator takes no damage from a seat move', () => {
  const found = findMove((m) => m.flat && !m.cond && !m.ult && !m.self);
  const store = createStore(null);
  const a = battle.fighterFromPlayer(player(store, 'a4', found.seat), { pvp: true });
  const b = battle.fighterFromPlayer(player(store, 'c4'), { pvp: true });
  b.creator = true;
  const f = { mode: 'pvp', log: [] };
  const before = b.hp;
  battle.perform(f, a, b, 'skill', found.id);
  assert.equal(b.hp, before, 'the Creator is never damaged');
});

test('statuses set during the opponent turn last through their next turn', () => {
  const b = { name: 'Foe', max: 1000, hp: 1000, st: {}, sd: {}, kind: 'player', sta: 100, maxSta: 100, mp: 0, maxMp: 0, cd: {}, shadow: null };
  const f = { mode: 'pvp', log: [] };
  // A stun set now is still active when the foe's turn comes, and ticks away only at the end of that turn.
  battle.perform(f, { name: 'X', sta: 100, mp: 0, kind: 'player', st: {}, skills: [] }, b, 'punch');
  b.st.stun = 1;
  assert.equal(battle.skipped(b), 'stunned 💫');
  battle.endTurn(f, b, null);
  assert.equal(b.st.stun, undefined, 'the stun is spent after the turn it skipped');
});
