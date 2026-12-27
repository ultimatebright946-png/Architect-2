'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');

const ADA = '2348000000201@s.whatsapp.net';
const OWNER = '2348000000202@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  process.env.OWNER_NUMBER = '2348000000202';
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000202' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('the daily quest pays once a day and builds a streak', () => {
  const { bot, send } = setup();
  const now = Date.now();
  assert.match(send('.dq', ADA, 'Ada'), /DAILY QUEST/);
  assert.match(send('.dailyquest complete', ADA, 'Ada', { now }), /QUEST COMPLETE/);
  assert.match(send('.dq complete', ADA, 'Ada', { now }), /already completed/);
  assert.equal(bot.store.data.players[ADA].dq.streak, 1);
});

test('lore finds a character by name and reports unknown names with the list', () => {
  const { send } = setup();
  assert.match(send('.lore igris', ADA, 'Ada'), /IGRIS/);
  assert.match(send('.sl beru', ADA, 'Ada'), /BERU/);
  assert.match(send('.lore nobody', ADA, 'Ada'), /Use: \.lore/);
});

test('version answers with the bot version', () => {
  const { send } = setup();
  assert.match(send('.whoami', ADA, 'Ada'), /Version: 0\.1\.0/);
});

test('only the owner can change the Architect settings', () => {
  const { bot, send } = setup();
  const chat = '1203630000000@g.us';
  assert.match(send('.architect on', ADA, 'Ada', { chat, group: true }), /Group admins only/);
  assert.match(send('.architect mood cold', OWNER, 'Owner', { chat, group: true }), /cold/);
  assert.equal(bot.store.data.architect[chat].mood, 'cold');
});

test('gender is stored and reported', () => {
  const { bot, send } = setup();
  assert.match(send('.gender', ADA, 'Ada'), /not set/);
  send('.setgender female', ADA, 'Ada');
  assert.equal(bot.store.data.players[ADA].gender, 'female');
});

test('ship gives a percentage between 0 and 100', () => {
  const { send } = setup();
  const r = send('.ship @2348000000202', ADA, 'Ada', { mentions: [OWNER] });
  assert.match(r, /\d{1,3}%/);
});
