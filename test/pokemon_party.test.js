'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');

const ADA = '2348000000401@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('choosing a starter sets the partner once', () => {
  const { bot, send } = setup();
  assert.match(send('.starter Emberfox', ADA, 'Ada'), /is your partner/);
  assert.equal(bot.store.data.players[ADA].starter, 'emberfox');
  assert.match(send('.starter Tidalray', ADA, 'Ada'), /already have a partner/);
});

test('party lists the partner with a marker and switch refuses empty slots', () => {
  const { send } = setup();
  send('.starter Tidalray', ADA, 'Ada');
  assert.match(send('.party', ADA, 'Ada'), /▶️ 1\. Tidalray/);
  assert.match(send('.switch 3', ADA, 'Ada'), /Use \.switch/);
  assert.match(send('.switch 1', ADA, 'Ada'), /already out/);
});

test('catch respects its cooldown', () => {
  const { send } = setup();
  const now = Date.now();
  send('.catch', ADA, 'Ada', { now, rng: () => 0 });
  assert.match(send('.catch', ADA, 'Ada', { now: now + 1000, rng: () => 0 }), /Try again in/);
});

test('a partner move outside a duel explains how to use it', () => {
  const { send } = setup();
  send('.starter Emberfox', ADA, 'Ada');
  assert.match(send('.pc1', ADA, 'Ada'), /Emberfox Ember/);
});
