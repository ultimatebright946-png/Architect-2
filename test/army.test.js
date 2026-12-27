'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const monarchs = require('../src/game/monarchs');
const army = require('../src/game/army');
const records = require('../src/game/records');

const ADA = '2348000000301@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('army is refused to a hunter without a seat', () => {
  const { send } = setup();
  assert.match(send('.army', ADA, 'Ada'), /Only Monarchs and Rulers/);
});

test('the awakening trials report progress and refuse to awaken early', () => {
  const { bot, send } = setup();
  const p = bot.store.player(ADA, 'Ada');
  assert.match(send('.awakening', ADA, 'Ada'), /⬜/);
  assert.equal(army.awaken(p).ok, false);
  records.bump(p, 'wins', 5);
  records.bump(p, 'dungeons', 3);
  records.bump(p, 'bosses', 2);
  p.level = 30;
  assert.equal(army.awakening(p).ready, true);
  assert.equal(army.awaken(p).ok, true);
  assert.equal(p.awakened, true);
});

test('a monarch recruits a fallen foe into the army, and only inside two minutes', () => {
  const { bot, send } = setup();
  const p = bot.store.player(ADA, 'Ada');
  monarchs.appoint(bot.store, 9, p);
  assert.match(send('.rally', ADA, 'Ada'), /No fallen enemy/);
  army.offerRecruit(p, 'Goblin', false, Date.now());
  const r = army.extract(p, { now: Date.now(), rng: () => 0 });
  assert.equal(r.ok, true);
  assert.equal(p.shadows.length, 1);
  assert.match(send('.army', ADA, 'Ada'), /Total power/);
  assert.match(send('.army release 1', ADA, 'Ada'), /dismissed/);
  assert.equal(p.shadows.length, 0);
});

test('an old recruit offer expires', () => {
  const { bot } = setup();
  const p = bot.store.player(ADA, 'Ada');
  monarchs.appoint(bot.store, 9, p);
  army.offerRecruit(p, 'Goblin', false, Date.now() - 3 * 60 * 1000);
  assert.equal(army.extract(p, { now: Date.now() }).ok, false);
});
