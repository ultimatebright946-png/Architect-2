'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');

const ADA = '2348000000701@s.whatsapp.net';
const BAYO = '2348000000702@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

test('vs compares two hunters power as percentages that add to 100', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const ada = bot.store.player(ADA, 'Ada');
  bot.store.player(BAYO, 'Bayo').level = 1;
  ada.level = 40;
  const r = bot.handle('.vs @' + BAYO.split('@')[0], who(ADA, 'Ada'), { chat: ADA, now: Date.now(), mentions: [BAYO] });
  const pcts = [...r.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
  assert.equal(pcts.length, 2);
  assert.equal(pcts[0] + pcts[1], 100);
  assert.match(r, /Bayo/);
});

test('vs without a target shows your own power', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  bot.store.player(ADA, 'Ada');
  assert.match(bot.handle('.battlecard', who(ADA, 'Ada'), { chat: ADA, now: Date.now() }), /power \d+/);
});

test('team rooms explain they are not on the new bot yet, and duel points at pvp', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  bot.store.player(ADA, 'Ada');
  assert.match(bot.handle('.4v4', who(ADA, 'Ada'), { chat: ADA, now: Date.now() }), /TEAM ROOMS/);
  assert.match(bot.handle('.duel', who(ADA, 'Ada'), { chat: ADA, now: Date.now(), mentions: [] }), /pvp|Pick|challenge|Use|opponent|@/i);
});
