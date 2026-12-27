const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { createCommands } = require('../src/commands/index');
const dungeons = require('../src/game/dungeons');
const hunter = require('../src/game/hunter');

const setup = () => {
  const store = createStore(null);
  const table = createCommands();
  const p = store.player('d1', 'Digger');
  hunter.hunterOf(p);
  return { store, table, p, ctx: (args = []) => ({ store, sender: { id: 'd1', name: 'Digger' }, args, isOwner: false, target: null }) };
};

test('rewards grow with rank and higher ranks drop rarer minerals', () => {
  const low = dungeons.rewards({ rank: 'E' }, () => 0.5);
  const high = dungeons.rewards({ rank: 'S' }, () => 0.5);
  assert.ok(high.xp > low.xp);
  assert.equal(low.minerals.mythril, undefined);
  assert.ok(high.minerals.mythril > 0);
});

test('grant adds minerals, stones, gold and a dungeon count', () => {
  const { p } = setup();
  dungeons.grant(p, { minerals: { iron: 3 }, stones: 5, gold: 100 });
  const h = hunter.hunterOf(p);
  assert.equal(h.minerals.iron, 3);
  assert.equal(h.dungeons, 1);
  assert.equal(p.coins, 100);
});

test('sell turns minerals and stones into gold', () => {
  const { p } = setup();
  const h = hunter.hunterOf(p);
  h.minerals = { iron: 10 };
  h.stones = 4;
  dungeons.sell(p, 'iron', 'all');
  dungeons.sell(p, 'stones', 'all');
  assert.equal(p.coins, 10 * dungeons.MINERALS.iron.price + 4 * dungeons.STONE_PRICE);
});

test('forge needs the materials, then equips the weapon', () => {
  const { p } = setup();
  const h = hunter.hunterOf(p);
  h.minerals = {};
  h.stones = 0;
  assert.equal(dungeons.forge(p, 'dagger').ok, false);
  h.minerals = { iron: 5 };
  h.stones = 2;
  assert.equal(dungeons.forge(p, 'dagger').ok, true);
  assert.equal(h.weapon, 'dagger');
  assert.equal(h.stones, 0);
  assert.equal(dungeons.forge(p, 'dagger').ok, false, 'cannot forge the same weapon twice');
});

test('equip only works for weapons you own', () => {
  const { p } = setup();
  assert.equal(dungeons.equip(p, 'baruka').ok, false);
});

test('dungeon commands are registered and listed', () => {
  const { table, ctx } = setup();
  assert.match(table.dungeons(ctx()), /No dungeons/);
  assert.match(table.weapons(ctx()), /Iron Dagger/);
  assert.match(table.minerals(ctx()), /Mana Stones/);
});
