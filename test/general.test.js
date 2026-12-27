const test = require('node:test');
const assert = require('node:assert/strict');
const general = require('../src/game/general');
const { createBot } = require('../src/index');

const ME = { id: '2340000003', name: 'Asker', number: '2340000003' };

test('calc evaluates arithmetic and refuses anything else', () => {
  assert.equal(general.calc('(12+3)*4'), 60);
  assert.equal(general.calc('2^10'), 1024);
  assert.equal(general.calc('require("fs")'), null);
  assert.equal(general.calc('1/0'), null);
  assert.equal(general.calc('2**3'), 8);
});

test('dice stays in range and the default is d6', () => {
  const d = general.dice('', () => 0.999);
  assert.equal(d.n, 6);
  assert.ok(d.roll >= 1 && d.roll <= 6);
  assert.equal(general.dice('1', () => 0).n, 2);
});

test('uptime is readable', () => {
  assert.equal(general.uptime(3725), '1h 2m 5s');
});

test('general commands answer, and the calculator reports bad input', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.match(bot.handle('.ping', ME), /Pong/);
  assert.match(bot.handle('.calc 6*7', ME), /42/);
  assert.match(bot.handle('.calc hello', ME), /Use: \.calc/);
  assert.match(bot.handle('.afk gone fishing', ME), /away: gone fishing/);
  assert.match(bot.handle('.support', ME), /not set/);
});
