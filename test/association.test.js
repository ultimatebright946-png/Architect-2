'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createBot } = require('../src/index');
const assoc = require('../src/game/association');

const NG = '2348011111111@s.whatsapp.net';
const GB = '447700900000@s.whatsapp.net';

test('country comes from the phone code unless the player chose one', () => {
  assert.strictEqual(assoc.countryOf({}, NG), 'Nigeria');
  assert.strictEqual(assoc.countryOf({}, GB), 'United Kingdom');
  const p = { id: NG };
  assoc.setCountry(p, 'ghana');
  assert.strictEqual(assoc.countryOf(p, NG), 'Ghana');
  assoc.setCountry(p, '');
  assert.strictEqual(assoc.countryOf(p, NG), 'Nigeria');
});

test('.setcountry, .association and .greatest work through the command table', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const sender = { id: NG, number: NG, name: 'Ada' };
  assert.match(bot.handle('.setcountry Ghana', sender, { chat: NG }), /branch is now Ghana/);
  assert.match(bot.handle('.association', sender, { chat: NG }), /Your branch: \*Ghana\*/);
  assert.match(bot.handle('.greatest', sender, { chat: NG }), /GREATEST HUNTERS/);
});

test('.nationalboard lists hunters of a country, or says none were found', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const sender = { id: NG, number: NG, name: 'Ada' };
  bot.handle('.setcountry Nigeria', sender, { chat: NG });
  assert.match(bot.handle('.nationalboard', sender, { chat: NG }), /NATIONAL BOARD · NIGERIA/);
  assert.match(bot.handle('.natboard Mars', sender, { chat: NG }), /No hunters found in \*Mars\*/);
});
