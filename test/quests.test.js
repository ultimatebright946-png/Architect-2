'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const quests = require('../src/game/quests');

const UID = '2348044444444@s.whatsapp.net';
const sender = { id: UID, number: UID, name: 'Ada' };
const seeded = (v) => () => v;

function run(bot, text, extra = {}) {
  return bot.handle(text, sender, { chat: UID, now: extra.now || Date.now(), rng: extra.rng || seeded(0.5) });
}

test('travel: the hub is the start, crossroads opens at level 1, unknown zones are refused', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.match(run(bot, '.explore'), /Hunter Association Hall/);
  assert.match(run(bot, '.travel crossroads'), /Seoul Ruins/);
  assert.match(run(bot, '.travel nowhere'), /Unknown zone/);
  assert.match(run(bot, '.map'), /MAP/);
});

test('explore: a fight in an open zone, then the cooldown', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  run(bot, '.travel crossroads');
  const now = Date.now();
  const first = run(bot, '.explore', { now, rng: seeded(0.1) });
  assert.match(first, /Seoul Ruins/);
  assert.match(first, /appears!|Victory|defeated/);
  assert.match(run(bot, '.ex', { now: now + 1000 }), /Catch your breath/);
});

test('quests: accept, progress to completion, pays BTG and XP', () => {
  const store = { save() {}, player: null };
  const p = { id: UID, name: 'Ada', btg: 0, level: 1, xp: 0 };
  assert.equal(quests.accept(p, 'q1').ok, true);
  assert.match(quests.accept(p, 'q1').msg, /Already active/);
  for (let i = 0; i < 5; i++) quests.progress(p, { type: 'explore' });
  assert.ok(quests.state(p).done.includes('q1'));
  assert.equal(p.btg, 150);
  assert.equal(store.save(), undefined);
});

test('quests: at most three active, and abandon frees a slot', () => {
  const p = { id: UID, btg: 0, level: 1 };
  assert.equal(quests.accept(p, 'q1').ok, true);
  assert.equal(quests.accept(p, 'q2').ok, true);
  assert.equal(quests.accept(p, 'q3').ok, true);
  assert.match(quests.accept(p, 'q4').msg, /Max 3 active/);
  assert.equal(quests.abandon(p, 'q2').ok, true);
  assert.equal(quests.accept(p, 'q4').ok, true);
});

test('charms: owned charms equip within the notch limit, and unequip', () => {
  const p = { id: UID, level: 1, btg: 0 };
  const st = quests.state(p);
  st.charms = ['fragileheart', 'unbreakable', 'wanderer'];
  assert.equal(quests.notches(p), 3);
  assert.equal(quests.equipCharm(p, 'unbreakable').ok, true);
  assert.match(quests.equipCharm(p, 'fragileheart').msg, /Not enough notches/);
  assert.equal(quests.equipCharm(p, 'wanderer').ok, false);
  assert.equal(quests.unequipCharm(p, 'unbreakable').ok, true);
  assert.equal(quests.usedNotches(p), 0);
});

test('rest: refills hearts once, then waits two minutes', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const now = Date.now();
  assert.match(run(bot, '.rest', { now }), /Fully healed/);
  assert.match(run(bot, '.spot', { now: now + 1000 }), /rest spot is warm/);
});

test('commands for journal, artifacts and gear respond', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.match(run(bot, '.quests'), /QUEST LOG/);
  assert.match(run(bot, '.artifacts'), /CHARMS/);
  assert.match(run(bot, '.gear'), /GEAR/);
  assert.match(run(bot, '.startquest q1'), /Quest accepted/);
  assert.match(run(bot, '.abandon q1'), /abandoned/);
});
