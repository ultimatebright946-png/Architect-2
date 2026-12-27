'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const sentLog = require('../src/game/sent_log');

const ADA = '2348000000501@s.whatsapp.net';
const BAYO = '2348000000502@s.whatsapp.net';
const OWNER = '2348000000503@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  process.env.OWNER_NUMBER = '2348000000503';
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000503' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('a restore code moves level, BTG and stats to a new hunter, once', () => {
  const { bot, send } = setup();
  const a = bot.store.player(ADA, 'Ada');
  a.level = 12;
  a.btg = 900;
  const made = send('.rc', ADA, 'Ada');
  const code = made.match(/\*([0-9A-F]{8})\*/)[1];
  const b = bot.store.player(BAYO, 'Bayo');
  assert.match(send(`.redeem ${code}`, BAYO, 'Bayo'), /Restored/);
  assert.equal(b.level, 12);
  assert.ok(b.btg >= 900 && b.btg <= 905, 'BTG from the code, plus a small play reward');
  assert.match(send(`.redeem ${code}`, BAYO, 'Bayo'), /wrong, used, or expired/);
});

test('edit refuses when the bot has no recent message in the chat', () => {
  const { send } = setup();
  sentLog._reset();
  assert.match(send('.edit hello', ADA, 'Ada'), /recent messages/);
});

test('edit targets the last message the bot sent in the chat', () => {
  const { send } = setup();
  sentLog._reset();
  sentLog.record(ADA, { id: 'K1', fromMe: true }, 'first');
  const reply = send('.edit fixed text', ADA, 'Ada');
  assert.match(reply, /Editing/);
});

test('manhwa refuses an unknown genre and explains the choices', async () => {
  const { send } = setup();
  assert.match(await send('.smanhwa cooking', ADA, 'Ada'), /Pick a genre/);
});

test('only the owner can grant authority, and a delegated hunter can use control', () => {
  const { bot, send } = setup();
  const b = bot.store.player(BAYO, 'Bayo');
  assert.match(send('.grantauthority @' + BAYO.split('@')[0] + ' control', ADA, 'Ada'), /Only the Owner/);
  assert.match(send('.control @' + BAYO.split('@')[0] + ' seal', BAYO, 'Bayo'), /Only a Monarch/);
  send('.grantauthority @' + BAYO.split('@')[0] + ' control', OWNER, 'Owner');
  assert.deepEqual(b.auth, ['control']);
  assert.match(send('.control @' + BAYO.split('@')[0] + ' seal', BAYO, 'Bayo'), /SEAL/);
});

test('battle1 and vault answer through their existing commands', () => {
  const { send } = setup();
  assert.match(send('.battle1', ADA, 'Ada'), /not in a fight/i);
  assert.doesNotMatch(send('.vault', ADA, 'Ada'), /Use \.bank/);
});
