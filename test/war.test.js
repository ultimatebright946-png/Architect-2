'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const D = require('../src/game/divisions');
const war = require('../src/game/armywar');

const A = '2348066666661@s.whatsapp.net';
const B = '2348066666662@s.whatsapp.net';

function setup() {
  war._reset();
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const a = bot.store.player(A, 'Ada');
  const b = bot.store.player(B, 'Bayo');
  a.shadows = new Array(12).fill({});
  b.shadows = new Array(12).fill({});
  return { bot, a, b };
}
const from = (id, name) => ({ id, number: id, name });
const send = (bot, text, id, name, extra = {}) => bot.handle(text, from(id, name), { chat: id, now: Date.now(), ...extra });

test('divisions: create, assign, split, merge, rename', () => {
  const { bot, a } = setup();
  assert.match(send(bot, '.dcreate Alpha', A, 'Ada'), /D1 Alpha/);
  assert.match(send(bot, '.dassign d1 6', A, 'Ada'), /Unassigned: 6/);
  assert.match(send(bot, '.dsplit d1 2', A, 'Ada'), /D2/);
  assert.match(send(bot, '.dmerge d1 d2', A, 'Ada'), /D1/);
  assert.match(send(bot, '.drename d1 Iron Wall', A, 'Ada'), /Iron Wall/);
  assert.equal(D.total(a), 12);
});

test('division orders outside a war change morale', () => {
  const { bot, a } = setup();
  send(bot, '.dcreate Alpha', A, 'Ada');
  send(bot, '.dassign d1 6', A, 'Ada');
  assert.match(send(bot, '.d1 forward', A, 'Ada'), /forward/);
  assert.equal(D.get(a, 'd1').order, 'forward');
  assert.match(send(bot, '.d1 nonsense', A, 'Ada'), /\.d1 <order>/);
});

test('an army war runs turn by turn to a finish, then a cooldown applies', () => {
  const { bot, a, b } = setup();
  for (const [id, name, p] of [[A, 'Ada', a], [B, 'Bayo', b]]) {
    send(bot, '.dcreate Main', id, name);
    send(bot, '.dassign d1 8', id, name);
  }
  const challenge = send(bot, '.armywar @Bayo', A, 'Ada', { target: { id: B, name: 'Bayo' } });
  assert.match(challenge, /challenges Bayo/);
  assert.match(send(bot, '.accept', B, 'Bayo'), /army war begins/);

  let text = '';
  let turns = 0;
  while (turns < 60) {
    const mover = turns % 2 === 0 ? [A, 'Ada'] : [B, 'Bayo'];
    text = send(bot, '.d1 forward', mover[0], mover[1]);
    turns += 1;
    if (/wins the war|ends in a draw/.test(text)) break;
  }
  assert.match(text, /wins the war|ends in a draw/);
  assert.ok(a.warCd > Date.now() && b.warCd > Date.now(), 'both armies rest after the war');
  assert.match(send(bot, '.armywar @Bayo', A, 'Ada', { target: { id: B, name: 'Bayo' } }), /resting/);
});

test('.decline turns down an army challenge; .armystatus says when you are not at war', () => {
  const { bot } = setup();
  send(bot, '.dcreate Main', A, 'Ada');
  send(bot, '.dassign d1 4', A, 'Ada');
  send(bot, '.armywar @Bayo', A, 'Ada', { target: { id: B, name: 'Bayo' } });
  assert.match(send(bot, '.decline', B, 'Bayo'), /turned down/);
  assert.match(send(bot, '.armystatus', A, 'Ada'), /not in an army war/);
});
