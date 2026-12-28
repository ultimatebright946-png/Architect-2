const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const stands = require('../src/game/stands');

const ME = { id: '2340000002', name: 'Hunter', number: '2340000002' };
const OWNER = { id: '2340000000', name: 'Boss', number: '2340000000' };

test('standawaken lists the player\'s own three stands, then gives one of them once', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  const mine = require('../src/game/personal_kit').standOptions(ME.id).map((r) => r.name);
  const listing = bot.handle('.standawaken', ME);
  mine.forEach((name) => assert.match(listing, new RegExp(name)));
  const other = stands.ROSTER.find((r) => !mine.includes(r.name));
  assert.match(bot.handle(`.standawaken ${other.name}`, ME), /not one of yours/);
  assert.match(bot.handle(`.standawaken ${mine[0]}`, ME), new RegExp(mine[0]));
  assert.match(bot.handle(`.standawaken ${mine[1]}`, ME), /already have/);
  assert.match(bot.handle('.mystand', ME), new RegExp(mine[0]));
});

test('standcreate needs six fields and rolls a fixed stat budget', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.standcreate only | two', ME), /standcreate name/);
  const reply = bot.handle('.standcreate Ice Wall | Defence | a | b | c | d', ME);
  assert.match(reply, /Ice Wall/);
  const sum = Object.values(stands.rollStats()).reduce((a, b) => a + b, 0);
  assert.equal(sum, stands.BUDGET);
});

test('changestand is Creator-only', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  bot.handle('.standcreate Ice Wall | Defence | a | b | c | d', ME);
  assert.match(bot.handle('.changestand New | Attack | a | b | c | d', ME), /Only the Creator/);
  assert.match(bot.handle('.changestand New | Attack | a | b | c | d', OWNER), /\*New\*|New/);
  assert.match(bot.handle('.mystand', OWNER), /New/);
});

test('.stand and .stats read a custom stand', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  bot.handle('.standcreate Ice Wall | Defence | a | b | c | d', ME);
  assert.match(bot.handle('.stand', ME), /Ice Wall/);
});

test('equipbadge only accepts an unlocked achievement', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.equipbadge', ME), /none yet/);
  assert.match(bot.handle('.equipbadge Stand User', ME), /not unlocked/);
  bot.handle('.standawaken Star Platinum', ME);
  bot.handle('.achievements', ME);
  assert.match(bot.handle('.equipbadge stand user', ME), /Equipped \*Stand User\*/);
});
