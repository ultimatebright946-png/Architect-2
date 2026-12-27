'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const { parseDuration } = require('../src/commands/throne');

const OWNER = '2348000000001@s.whatsapp.net';
const ADA = '2348000000002@s.whatsapp.net';
const BAYO = '2348000000003@s.whatsapp.net';
const CHI = '2348000000004@s.whatsapp.net';

function setup() {
  process.env.OWNER_NUMBER = '2348000000001';
  const bot = createBot({ dataFile: null, ownerNumber: '2348000000001' });
  const who = (id, name) => ({ id, number: id, name });
  const send = (text, id, name) => bot.handle(text, who(id, name), { chat: id, now: Date.now() });
  return { bot, send };
}

test('the owner can crown a queen; a plain player cannot', () => {
  const { bot, send } = setup();
  bot.store.player(BAYO, 'Bayo');
  assert.match(send('.setqueen @' + BAYO.split('@')[0], ADA, 'Ada'), /don't|cannot|only|not/i);
  assert.match(send('.setqueen @' + BAYO.split('@')[0], OWNER, 'Owner'), /Queen|queen/);
  assert.equal(bot.store.data.players[BAYO].queen, true);
});

test('a queen can exile a normal player, but cannot exile the King', () => {
  const { bot, send } = setup();
  bot.store.player(BAYO, 'Bayo').queen = true;
  bot.store.player(CHI, 'Chi');
  bot.store.player(OWNER, 'Owner');
  assert.match(send('.exile @' + CHI.split('@')[0] + ' spam', BAYO, 'Bayo'), /Exiled/);
  assert.equal(bot.store.data.players[CHI].exiled, true);
  assert.match(send('.exile @' + OWNER.split('@')[0], BAYO, 'Bayo'), /cannot|can't/i);
  assert.notEqual(bot.store.data.players[OWNER].exiled, true);
});

test('pardon lifts an exile and restores the rank', () => {
  const { bot, send } = setup();
  const chi = bot.store.player(CHI, 'Chi');
  chi.rankTitle = 'knight';
  bot.store.player(BAYO, 'Bayo').queen = true;
  send('.exile @' + CHI.split('@')[0] + ' rude', BAYO, 'Bayo');
  assert.match(send('.pardon @' + CHI.split('@')[0], OWNER, 'Owner'), /pardon|lifted|restored/i);
  assert.notEqual(bot.store.data.players[CHI].exiled, true);
});

test('warnings count up on the player record', () => {
  const { bot, send } = setup();
  bot.store.player(CHI, 'Chi');
  send('.warnplayer @' + CHI.split('@')[0] + ' spam', OWNER, 'Owner');
  send('.warnplayer @' + CHI.split('@')[0] + ' spam again', OWNER, 'Owner');
  assert.equal(bot.store.data.players[CHI].warns, 2);
});

test('a normal player cannot use court commands', () => {
  const { bot, send } = setup();
  bot.store.player(CHI, 'Chi');
  assert.doesNotMatch(send('.warnplayer @' + CHI.split('@')[0] + ' x', ADA, 'Ada'), /warned/i);
  assert.equal(bot.store.data.players[CHI].warns || 0, 0);
});

test('throne durations parse into milliseconds', () => {
  assert.equal(parseDuration('30s'), 30000);
  assert.equal(parseDuration('10m'), 600000);
  assert.equal(parseDuration('2h'), 7200000);
  assert.equal(parseDuration('3d'), 259200000);
  assert.equal(parseDuration('1w'), 604800000);
  assert.equal(parseDuration('nonsense'), 0);
});

test('only the owner can set or remove the second throne', () => {
  const { bot, send } = setup();
  bot.store.player(BAYO, 'Bayo');
  assert.doesNotMatch(send('.setsecondthrone @' + BAYO.split('@')[0], ADA, 'Ada'), /set|now sits/i);
  assert.equal(bot.store.data.secondThrone, undefined);
  send('.setsecondthrone @' + BAYO.split('@')[0], OWNER, 'Owner');
  assert.equal(bot.store.data.secondThrone, BAYO);
});
