'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const wat = require('../src/game/wat');
const { createBot } = require('../src/index');
const { grantXp } = require('../src/game/xp');

// Friday 2026-12-25 is not a Friday; use Friday 2026-12-18 (UTC day 5) at 18:30 West Africa time = 17:30 UTC.
const FRI_LIVE = Date.UTC(2026, 11, 18, 17, 30);
const FRI_EARLY = Date.UTC(2026, 11, 18, 15, 0);

test('W.A.T. Friday is live 18:00-21:00 West Africa time on a Friday only', () => {
  assert.equal(wat.isWat(FRI_LIVE), true);
  assert.equal(wat.isWat(FRI_EARLY), false);
  assert.equal(wat.isWat(Date.UTC(2026, 11, 19, 17, 30)), false);
});

test('the event doubles XP only while live', () => {
  const live = { level: 1, xp: 0 };
  grantXp(live, 30, FRI_LIVE);
  const normal = { level: 1, xp: 0 };
  grantXp(normal, 30, FRI_EARLY);
  assert.equal(live.xp, 60);
  assert.equal(normal.xp, 30);
});

test('.wat reports live or the time until it opens', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const sender = { id: '2348055555555@s.whatsapp.net', number: '2348055555555@s.whatsapp.net', name: 'Ada' };
  assert.match(bot.handle('.wat', sender, { chat: sender.id, now: FRI_LIVE }), /LIVE NOW/);
  assert.match(bot.handle('.friday', sender, { chat: sender.id, now: FRI_EARLY }), /Opens in/);
});
