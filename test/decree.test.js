const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const concepts = require('../src/game/concepts');

const OWNER = '2348000000000';
const owner = { id: `${OWNER}@s.whatsapp.net`, number: OWNER, name: 'Owner' };
const other = { id: '2348333333333@s.whatsapp.net', number: '2348333333333', name: 'Hunter' };

test('heavens_decree moves the target HP to the Creator, leaving the target on 1 HP', () => {
  const bot = createBot({ dataFile: null, ownerNumber: OWNER });
  const t = bot.store.player(other.id, other.name);
  const me = bot.store.player(owner.id, owner.name);
  t.hp = 200; me.hp = 50;
  bot.handle('.heavens_decree', owner, { target: { id: other.id, name: other.name } });
  assert.equal(t.hp, 1);
  assert.ok(me.hp > 50);
});

test('heavens_decree is owner only', () => {
  const bot = createBot({ dataFile: null, ownerNumber: OWNER });
  const t = bot.store.player(other.id, other.name);
  t.hp = 200;
  assert.match(bot.handle('.heavens_decree', other, { target: { id: other.id, name: other.name } }), /Only the Creator/);
  assert.equal(t.hp, 200);
});

test('.delete_<concept> deletes that concept, and delete_universe keeps working', () => {
  const bot = createBot({ dataFile: null, ownerNumber: OWNER });
  bot.handle('.delete_gravity', owner);
  assert.deepEqual(concepts.deletedOf(bot.store), ['gravity']);
  assert.notEqual(bot.handle('.delete_universe 3', owner), null);
});
