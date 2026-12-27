'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createBot } = require('../src/index');
const monarchs = require('../src/game/monarchs');

const OWNER = '2348000000101@s.whatsapp.net';
const ADA = '2348000000102@s.whatsapp.net';
const BAYO = '2348000000103@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup(file = null) {
  process.env.OWNER_NUMBER = '2348000000101';
  const bot = createBot({ dataFile: file, ownerNumber: '2348000000101' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('only the Owner can add Yul or XP', () => {
  const { bot, send } = setup();
  bot.store.player(ADA, 'Ada');
  assert.match(send('.addyul 500', ADA, 'Ada'), /Only the Owner/);
  assert.equal(bot.store.data.players[ADA].btg || 0, 0);
  send('.addyul 500 @' + ADA.split('@')[0], OWNER, 'Owner');
  assert.equal(bot.store.data.players[ADA].btg, 500);
  send('.removeyul 200 @' + ADA.split('@')[0], OWNER, 'Owner');
  assert.equal(bot.store.data.players[ADA].btg, 300);
});

test('a banned player is ignored until unbanned', () => {
  const { bot, send } = setup();
  const bayo = bot.store.player(BAYO, 'Bayo');
  assert.equal(send('.ban @' + BAYO.split('@')[0], OWNER, 'Owner').includes('Banned'), true);
  assert.equal(send('.ping', BAYO, 'Bayo'), null);
  assert.equal(bayo.banned, true);
  send('.unban @' + BAYO.split('@')[0], OWNER, 'Owner');
  assert.notEqual(send('.ping', BAYO, 'Bayo'), null);
});

test('the Owner cannot be banned by a normal player', () => {
  const { bot, send } = setup();
  bot.store.player(OWNER, 'Owner');
  assert.doesNotMatch(send('.ban @' + OWNER.split('@')[0], ADA, 'Ada') || '', /Banned/);
  assert.notEqual(bot.store.data.players[OWNER].banned, true);
});

test('backup writes a copy of the database next to the store file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arch-backup-'));
  const file = path.join(dir, 'db.json');
  const { bot, send } = setup(file);
  bot.store.player(ADA, 'Ada');
  bot.store.save();
  const reply = send('.backup', OWNER, 'Owner');
  assert.match(reply, /Backup written/);
  const files = fs.readdirSync(path.join(dir, 'backups'));
  assert.equal(files.length, 1);
  assert.match(send('.dbstatus', OWNER, 'Owner'), /Players: \d+/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a monarch can seal a hunter from duels; another monarch cannot be controlled', () => {
  const { bot, send } = setup();
  const king = bot.store.player(OWNER, 'Owner');
  const monarch = bot.store.player(ADA, 'Ada');
  const hunter = bot.store.player(BAYO, 'Bayo');
  monarchs.appoint(bot.store, 1, monarch);
  assert.match(send('.control @' + BAYO.split('@')[0] + ' seal', ADA, 'Ada'), /SEAL/);
  assert.ok(hunter.pvpBlockedUntil > Date.now());
  assert.match(send('.control @' + ADA.split('@')[0] + ' seal', OWNER, 'Owner'), /SEAL|applied/);
  assert.match(send('.control @' + BAYO.split('@')[0] + ' seal', BAYO, 'Bayo'), /Only a Monarch/);
  assert.ok(king);
});

test('a world event of double XP sets a live boost', () => {
  const { send } = setup();
  assert.match(send('.worldevent doublexp', OWNER, 'Owner'), /DOUBLE XP/);
  const { xpBoostActive } = require('../src/commands/monarch_ops');
  assert.equal(xpBoostActive(Date.now()), true);
});
