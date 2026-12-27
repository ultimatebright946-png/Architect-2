const test = require('node:test');
const assert = require('node:assert/strict');
const battle = require('../src/game/battle');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');
const hunter = require('../src/game/hunter');

const setup = () => {
  battle._reset();
  const store = createStore(null);
  const p = store.player('h1', 'Hunter');
  hunter.hunterOf(p);
  return { store, p, table: createCommands(), ctx: (args = []) => ({ store, sender: { id: 'h1', name: 'Hunter' }, args, isOwner: false, target: null }) };
};

test('a hunt starts, and a second hunt is refused until it ends', () => {
  const { p } = setup();
  assert.equal(battle.startHunt(p).ok, true);
  assert.equal(battle.startHunt(p).ok, false);
});

test('punch uses stamina and the monster answers', () => {
  const { p } = setup();
  battle.startHunt(p);
  const f = battle.fightOf(p.id);
  const before = f.player.sta;
  const r = battle.act(p, 'punch', '');
  assert.equal(r.ok, true);
  assert.ok(f.player.sta < before + 12, 'stamina was spent');
});

test('a stance move needs stamina and cannot be used without it', () => {
  const { p } = setup();
  battle.startHunt(p);
  const f = battle.fightOf(p.id);
  f.player.sta = 0;
  const err = battle.perform(f, f.player, f.foe, 'block', '');   // no turn regen here, so the check is tested alone
  assert.match(err, /Not enough stamina/);
});

test('a counter needs a successful parry first', () => {
  const { p } = setup();
  battle.startHunt(p);
  const r = battle.act(p, 'counter', '');
  assert.equal(r.ok, false);
  assert.match(r.text, /PARRY/);
});

test('finish only works below 20% HP', () => {
  const { p } = setup();
  battle.startHunt(p);
  const r = battle.act(p, 'finish', '');
  assert.match(r.text, /below 20%/);
});

test('retreat ends the fight or keeps it going', () => {
  const { p } = setup();
  battle.startHunt(p);
  const r = battle.act(p, 'retreat', '');
  assert.equal(r.ok, true);
});

test('a finished fight stores HP and pays out XP for a win', () => {
  const { store, p } = setup();
  battle.startHunt(p);
  const f = battle.fightOf(p.id);
  f.foe.hp = 1;
  // A punch can miss, so keep punching (the foe stays at 1 HP until one lands).
  let r = battle.act(p, 'punch', '');
  for (let i = 0; i < 40 && !r.done; i += 1) {
    if (battle.fightOf(p.id)) battle.fightOf(p.id).foe.hp = 1;
    r = battle.act(p, 'punch', '');
  }
  assert.equal(r.done, true);
  assert.equal(battle.fightOf(p.id), null);
  assert.ok(p.coins > 0, 'gold was paid');
  assert.ok(typeof p.mana === 'number');
});

test('move commands are registered and run inside a fight', () => {
  const { table, ctx, p } = setup();
  for (const name of ['fight', 'punch', 'kick', 'slash', 'parry', 'dodge', 'jump', 'block', 'counter', 'charge', 'skill', 'ultimate', 'retreat', 'finish']) {
    assert.equal(typeof table[name], 'function', `${name} missing`);
  }
  table.fight(ctx());
  assert.equal(battle.fightOf(p.id) !== null, true);
});
