const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');

const setup = () => {
  const store = createStore(null);
  const table = createCommands();
  const target = store.player('t', 'Target');
  const owner = { id: 'owner', name: 'Owner' };
  const ctx = (extra) => ({ store, sender: owner, isOwner: true, args: [], target: { id: 't', name: 'Target' }, ...extra });
  return { store, table, target, ctx };
};

test('creator commands refuse anyone but the owner', () => {
  const { table, ctx } = setup();
  assert.match(table.setlevel(ctx({ isOwner: false, args: ['50'] })), /Only the Creator/);
  assert.match(table.heal(ctx({ isOwner: false })), /Only the Creator/);
});

test('grantmoney adds gold, stones, gems and btg', () => {
  const { table, target, ctx } = setup();
  table.grantmoney(ctx({ args: ['500'] }));
  table.grantmoney(ctx({ args: ['25', 'stones'] }));
  table.grantmoney(ctx({ args: ['3', 'btg'] }));
  assert.equal(target.coins, 500);
  assert.equal(target.btg, 3);
  assert.equal(require('../src/game/hunter').hunterOf(target).stones, 25 + 25);  // 25 starting + 25 granted
});

test('setrank sets the level to the rank start; setlevel sets it directly', () => {
  const { table, target, ctx } = setup();
  table.setrank(ctx({ args: ['B'] }));
  assert.equal(target.level, 50);
  table.setlevel(ctx({ args: ['12'] }));
  assert.equal(target.level, 12);
  assert.match(table.setrank(ctx({ args: ['Q'] })), /Use: \.setrank/);
});

test('setrace and setclass change the hunter; grantpower is permanent', () => {
  const { table, target, ctx } = setup();
  table.setrace(ctx({ args: ['dragon'] }));
  table.setclass(ctx({ args: ['archmage'] }));
  const h = require('../src/game/hunter').hunterOf(target);
  assert.equal(h.race, 'dragon');
  assert.equal(h.cls, 'archmage');
  const before = h.attr.str;
  table.grantpower(ctx({ args: ['str', '4'] }));
  assert.equal(h.attr.str, before + 4);
});

test('heal refills HP and MP and clears statuses', () => {
  const { table, target, ctx } = setup();
  const vitals = require('../src/game/vitals');
  target.hp = 1; target.mana = 0; target.statuses = [{ kind: 'burn' }];
  table.heal(ctx());
  assert.equal(target.hp, vitals.maxHp(target));
  assert.equal(target.mana, vitals.maxMp(target));
  assert.deepEqual(target.statuses, []);
});


test('grantxp levels up through the old curve and blessed players gain double', () => {
  const { table, target, ctx } = setup();
  const xp = require('../src/game/xp');
  target.level = 1;
  table.grantxp(ctx({ args: [String(xp.xpFor(1))] }));
  assert.equal(target.level, 2);
  target.blessedUntil = Date.now() + 60000;
  target.xp = 0;
  table.grantxp(ctx({ args: ['10'] }));
  assert.equal(target.xp, 20);
});

test('a dormant Architect ignores everyone but the owner', () => {
  const { createBot } = require('../src/index');
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000000' });
  const owner = { id: '2348000000000@s.whatsapp.net', number: '2348000000000', name: 'Owner' };
  const other = { id: '2348111111111@s.whatsapp.net', number: '2348111111111', name: 'Other' };
  bot.handle('.shutdown', owner);
  assert.equal(bot.store.data.locked, true);
  assert.equal(bot.handle('.stats', other), null);
  assert.match(bot.handle('.shutdown', owner), /awake/);
});

test('a bound player cannot send commands until the lock ends', () => {
  const { createBot } = require('../src/index');
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000000' });
  const p = { id: '2348222222222@s.whatsapp.net', number: '2348222222222', name: 'Bound' };
  bot.store.player(p.id, p.name).lockedUntil = Date.now() + 60000;
  assert.match(bot.handle('.stats', p), /bound/);
});

test('grantxp levels up through the old curve and blessed players gain double', () => {
  const { table, target, ctx } = setup();
  const xp = require('../src/game/xp');
  target.level = 1;
  table.grantxp(ctx({ args: [String(xp.xpFor(1))] }));
  assert.equal(target.level, 2);
  target.blessedUntil = Date.now() + 60000;
  target.xp = 0;
  table.grantxp(ctx({ args: ['10'] }));
  assert.equal(target.xp, 20);
});

test('shutdown makes the Architect ignore everyone except the owner', () => {
  const { store, table, ctx } = setup();
  table.shutdown(ctx({ args: [] }));
  assert.equal(store.data.locked, true);
  store.data.locked = false;
});

test('godmode stops damage in a boss fight', () => {
  const { createStore } = require('../src/store');
  const combat = require('../src/game/combat');
  const vitals = require('../src/game/vitals');
  const store = createStore(null);
  const p = store.player('g1', 'God');
  p.god = true;
  const boss = { hp: 100000, str: 9999, def: 0, int: 0 };
  combat.fightBoss(p, boss);
  assert.equal(p.hp, vitals.maxHp(p));
});
