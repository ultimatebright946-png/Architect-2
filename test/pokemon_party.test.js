'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const { starterFor } = require('../src/game/personal_kit');
const { getPokemon } = require('../src/data/pokemon');
const { STARTERS } = require('../src/data/pokemon_moves');

const ADA = '2348000000401@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

// Each player's starter comes from their ID (game/personal_kit), so the tests use Ada's own one.
const OWN = starterFor(ADA);
const OWN_NAME = getPokemon(OWN).name;
const OTHER = STARTERS.find((s) => s !== OWN);

test('choosing a starter sets the partner once', () => {
  const { bot, send } = setup();
  assert.match(send(`.starter ${OWN_NAME}`, ADA, 'Ada'), /is your partner/);
  assert.equal(bot.store.data.players[ADA].starter, OWN);
  assert.match(send(`.starter ${getPokemon(OTHER).name}`, ADA, 'Ada'), /already have a partner/);
});

test('a starter that is not the player\'s own is refused', () => {
  const { bot, send } = setup();
  const ZED = '2348000000402@s.whatsapp.net';
  const zedOwn = starterFor(ZED);
  const zedOther = STARTERS.find((s) => s !== zedOwn);
  assert.match(send(`.starter ${getPokemon(zedOther).name}`, ZED, 'Zed'), /not your starter/);
  assert.match(send('.starter', ZED, 'Zed'), new RegExp(getPokemon(zedOwn).name));
});

test('party lists the partner with a marker and switch refuses empty slots', () => {
  const { send } = setup();
  send(`.starter ${OWN_NAME}`, ADA, 'Ada');
  assert.match(send('.party', ADA, 'Ada'), new RegExp(`▶️ 1\\. ${OWN_NAME}`));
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
  send(`.starter ${OWN_NAME}`, ADA, 'Ada');
  assert.match(send('.pc1', ADA, 'Ada'), new RegExp(`${OWN_NAME} `));
});
