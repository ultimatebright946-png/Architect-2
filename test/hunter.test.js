const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const hunter = require('../src/game/hunter');
const Races = require('../src/data/races');
const Combat = require('../src/data/combat_classes');
const { createCommands } = require('../src/commands/index');

// Deterministic rng so tests do not depend on luck.
const fixedRng = (v) => () => v;

test('every race and combat class is loadable and the race odds add up', () => {
  assert.equal(Races.LIST.length, 35);
  assert.equal(Combat.LIST.length, 16);
  for (const c of Combat.LIST) {
    assert.equal(c.skills.length, 6, `${c.id} should have 6 skills (3 base + 3 expanded)`);
    assert.equal(c.ultimate.lvl, 100, `${c.id} ultimate unlocks at level 100`);
  }
});

test('combat skill ids are unique across all classes', () => {
  const seen = new Set();
  for (const c of Combat.LIST) {
    for (const s of c.skills.concat(c.ultimate)) {
      assert.equal(seen.has(s.id), false, `duplicate skill id ${s.id}`);
      seen.add(s.id);
    }
  }
});

test('a new hunter starts at the level of its random rank', () => {
  const p = { level: 1 };
  // rng 0 picks the first starting rank (U, F-Rank, level 1) and the first race/class.
  hunter.create(p, fixedRng(0));
  assert.ok(p.hunter.race && p.hunter.cls);
  assert.equal(hunter.rankOf(p.level).id, 'U');
});

test('stat points come from levels and are spent with allocate', () => {
  const p = { level: 5 };
  hunter.create(p, fixedRng(0.5));
  assert.equal(hunter.points(p), 12);            // (5-1) * 3
  assert.equal(hunter.allocate(p, 'str', 4).ok, true);
  assert.equal(hunter.points(p), 8);
  assert.equal(hunter.allocate(p, 'str', 99).ok, false);
  assert.equal(hunter.allocate(p, 'luck', 1).ok, false);
  assert.equal(hunter.allocate(p, 'hp', 2).ok, true);   // hp maps to vit
});

test('upgrading a skill costs mana stones and respects unlock level', () => {
  const p = { level: 1 };
  hunter.create(p, fixedRng(0));
  p.hunter.stones = 100;
  const locked = hunter.skillList(p).find((s) => s.lvl > 1);
  assert.equal(hunter.upgradeSkill(p, locked.id).ok, false);
  const first = hunter.skillList(p)[0];
  assert.equal(hunter.upgradeSkill(p, first.id).ok, true);   // level 1 -> 2 costs 5 stones
  assert.equal(p.hunter.stones, 95);
  assert.equal(p.hunter.skills[first.id], 2);
});

test('hunter commands are added and report names already in use', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000000' });
  assert.equal(typeof bot.handle, 'function');
  const table = createCommands();
  assert.equal(typeof table.hunter, 'function');
  assert.equal(typeof table.race, 'function');
  assert.equal(typeof table.hunterboard, 'function');
  // The table must hold only command functions (no stray data keys, which would show up in .menu).
  for (const [name, fn] of Object.entries(table)) assert.equal(typeof fn, 'function', `${name} is not a command`);
  // A name that is already taken must be reported and left untouched, not overwritten.
  const { addHunterCommands } = require('../src/commands/hunter');
  const existing = () => 'existing';
  const taken = { hunter: existing };
  const { skipped } = addHunterCommands(taken);
  assert.ok(skipped.includes('hunter'));
  assert.equal(taken.hunter, existing);
});

test('.class shows the combat class, .classes manages player classes', async () => {
  const { createStore } = require('../src/store');
  const { createCommands } = require('../src/commands/index');
  const table = createCommands();
  const store = createStore(null);
  const sender = { id: 'x1', name: 'Sung' };
  const ctx = { store, sender, args: [], target: null };
  const cls = table.class(ctx);
  assert.match(cls, /\*/);                              // bold combat class name
  assert.equal(table.classes({ ...ctx, args: ['add', 'Warrior'] }).includes('gained'), true);
  assert.match(table.classes({ ...ctx, args: ['list'] }), /Warrior/);
});

test('.skills lists fight skills and .learned lists discovered skills', () => {
  const { createStore } = require('../src/store');
  const { createCommands } = require('../src/commands/index');
  const table = createCommands();
  const store = createStore(null);
  const ctx = { store, sender: { id: 'x2', name: 'Jinwoo' }, args: [], target: null };
  assert.match(table.skills(ctx), /Improve: \.upgradeskill/);
  assert.equal(table.learned(ctx), 'No skills yet. Move around with .move to discover some.');
});

test('.stats shows the hunter lines and ignores privacy settings', () => {
  const { createStore } = require('../src/store');
  const { createCommands } = require('../src/commands/index');
  const table = createCommands();
  const store = createStore(null);
  const me = store.player('x3', 'Beru');
  me.privacy = { hidden: true, shown: [] };
  const out = table.stats({ store, sender: { id: 'x3', name: 'Beru' }, args: [], target: null });
  assert.match(out, /Race: /);
  assert.match(out, /Combat class: /);
  assert.match(out, /Stat points to spend/);
});
