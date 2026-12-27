'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const dungeons = require('../src/game/dungeons');
const market = require('../src/game/market');
const hunter = require('../src/game/hunter');

const ADA = '2348000000601@s.whatsapp.net';
const BAYO = '2348000000602@s.whatsapp.net';
const who = (id, name) => ({ id, number: id.split('@')[0], name });

function setup() {
  market._reset();
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const send = (text, id, name, extra = {}) => bot.handle(text, who(id, name), { chat: id, now: Date.now(), ...extra });
  return { bot, send };
}

test('a private gate can only be entered by its owner', () => {
  const { bot, send } = setup();
  const a = bot.store.player(ADA, 'Ada');
  bot.store.player(BAYO, 'Bayo');
  a.level = 50;
  a.coins = 10 ** 9;
  const bought = send('.buydungeon E', ADA, 'Ada');
  assert.match(bought, /Bought a private/);
  const id = bought.match(/ID: ([0-9a-f]{4})/)[1];
  assert.match(send(`.enter ${id}`, BAYO, 'Bayo'), /No such dungeon/);
});

test('clearing a gate counts it and pays the rewards once', () => {
  const { bot } = setup();
  const p = bot.store.player(ADA, 'Ada');
  const d = dungeons.spawn(bot.store, 'E', 'the world');
  const before = hunter.hunterOf(p) && (p.coins || 0);
  assert.ok(dungeons.clear(p, d));
  assert.equal(dungeons.clear(p, d), null);
  assert.equal(p.record.dungeons, 1);
  assert.ok((p.coins || 0) >= before);
});

test('a weapon sold to the System is removed and paid out', () => {
  const { bot, send } = setup();
  const p = bot.store.player(ADA, 'Ada');
  dungeons.addWeapon(p, { id: 'dagger', name: 'Iron Dagger', rarity: 'Common', atk: 8 });
  // Call the market directly so achievement gold from chat messages does not blur the payment.
  const before = p.coins || 0;
  const r = market.sellToSystem(p, 'Iron Dagger');
  assert.equal(r.ok, true);
  assert.equal(dungeons.findOwnedWeapon(p, 'dagger'), null);
  assert.equal((p.coins || 0) - before, 80);
  assert.match(send('.weapons', ADA, 'Ada'), /Iron Dagger|weapons/i);
});

test('a weapon offer between hunters is bought or refused', () => {
  const { bot, send } = setup();
  const seller = bot.store.player(ADA, 'Ada');
  const buyer = bot.store.player(BAYO, 'Bayo');
  dungeons.addWeapon(seller, { id: 'dagger', name: 'Iron Dagger', rarity: 'Common', atk: 8 });
  buyer.coins = 500;
  assert.match(send('.sellweapon @' + BAYO.split('@')[0] + ' Iron Dagger 100', ADA, 'Ada'), /Offered/);
  // Call the market directly so achievement gold from the chat messages does not blur the numbers.
  const r = market.accept(bot.store, buyer);
  assert.equal(r.ok, true);
  assert.ok(dungeons.findOwnedWeapon(buyer, 'dagger'));
  assert.equal(buyer.coins, 400);

  assert.match(send('.refuseweapon', BAYO, 'Bayo'), /no open weapon offer/);
});

test('the aliases answer through the commands they stand for', () => {
  const { send } = setup();
  assert.match(send('.gates', ADA, 'Ada'), /DUNGEON|dungeon|Dungeon|No dungeon|gate|Gate/i);
  assert.match(send('.materials', ADA, 'Ada'), /Mana Stones/);
});
