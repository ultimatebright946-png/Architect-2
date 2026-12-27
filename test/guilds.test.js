const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const guilds = require('../src/game/guilds');

const M = { id: '2340000030', name: 'Master' };
const J = { id: '2340000031', name: 'Joiner' };
const K = { id: '2340000032', name: 'Kicked' };

function botWithMoney() {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  for (const p of [M, J, K]) bot.store.player(p.id, p.name).btg = 500;
  return bot;
}

test('founding costs BTG and a name can only be taken once', () => {
  const bot = botWithMoney();
  assert.match(bot.handle('.createguild Iron Wolves [IW]', M), /founded/);
  assert.equal(bot.store.player(M.id).btg, 450);
  assert.match(bot.handle('.createguild Iron Wolves', J), /taken|Leave/);
  assert.match(bot.handle('.guildinfo', M), /IW/);
});

test('an open guild takes anyone, a closed one needs an invite', () => {
  const bot = botWithMoney();
  bot.handle('.createguild Iron Wolves', M);
  assert.match(bot.handle('.joinguild iron wolves', J), /joined/);
  bot.handle('.guild close', M);
  assert.match(bot.handle('.joinguild Iron Wolves', K), /closed/);
});

test('donations raise the bank and the level; withdraw is master-only', () => {
  const bot = botWithMoney();
  bot.handle('.createguild Iron Wolves', M);
  bot.handle('.joinguild Iron Wolves', J);
  assert.match(bot.handle('.guilddeposit 100', J), /Deposited 100 BTG/);
  assert.match(bot.handle('.guildbank', J), /Balance: 100 BTG/);
  assert.match(bot.handle('.guildwithdraw 10', J), /Only the guild master/);
  assert.match(bot.handle('.guildwithdraw 40', M), /Withdrew 40 BTG/);
  assert.equal(guilds.find(bot.store, 'iron wolves').g.bank, 60);
});

test('the master can kick, and leaving passes the guild on', () => {
  const bot = botWithMoney();
  bot.handle('.createguild Iron Wolves', M);
  bot.handle('.joinguild Iron Wolves', J);
  assert.match(bot.handle('.guildkick', M, { target: J }), /removed/);
  assert.equal(bot.store.player(J.id).guild, null);
  bot.handle('.joinguild Iron Wolves', J);
  assert.match(bot.handle('.leaveguild', M), /left/);
  assert.equal(guilds.find(bot.store, 'iron wolves').g.master, J.id);
});

test('the old .guild subcommands still work', () => {
  const bot = botWithMoney();
  bot.handle('.guild create Shadows', M);
  assert.match(bot.handle('.guild', M), /Shadows/);
  assert.match(bot.handle('.guild list', J), /Shadows/);
});
