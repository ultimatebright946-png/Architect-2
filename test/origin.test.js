'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');

const ADA = '2348000000801@s.whatsapp.net';
const OWNER = '2348000000802@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  process.env.OWNER_NUMBER = '2348000000802';
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000802' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('a pathway is chosen once', () => {
  const { bot, send } = setup();
  bot.store.player(ADA, 'Ada');
  assert.match(send('.pathway Fire', ADA, 'Ada'), /Choose once/);
  assert.match(send('.pathway Flame', ADA, 'Ada'), /Flame/);
  assert.match(send('.pathway Light', ADA, 'Ada'), /Your pathway: \*Flame\*/);
});

test('forging a skill needs a pathway and is saved to the profile', () => {
  const { bot, send } = setup();
  const p = bot.store.player(ADA, 'Ada');
  assert.match(send('.forgeskill', ADA, 'Ada'), /Choose a pathway/);
  send('.pathway Death', ADA, 'Ada');
  assert.match(send('.forgeskill', ADA, 'Ada'), /power \d+\/20/);
  assert.ok(p.forged && p.forged.name);
});

test('only the owner can set affinity', () => {
  const { bot, send } = setup();
  bot.store.player(ADA, 'Ada');
  assert.match(send('.setaffinity Ice', ADA, 'Ada'), /Only the Owner/);
  send('.setaffinity Ice', OWNER, 'Owner');
  assert.match(send('.affinity', ADA, 'Ada'), /Yours/);
});

test('the signature move is the same for the same player, and needs a fight to use', () => {
  const { send } = setup();
  const first = send('.signature', ADA, 'Ada');
  const again = send('.myskill', ADA, 'Ada');
  assert.equal(first.split('\n')[0], again.split('\n')[0]);
  assert.match(first, /Use \.myskill during a fight/);
});

test('races and bonds answer', () => {
  const { send } = setup();
  assert.match(send('.races', ADA, 'Ada'), /RACES/);
  assert.match(send('.bonds', ADA, 'Ada'), /BONDS/);
});
