const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const mq = require('../src/game/musicqueue');

const CHAT = '2340000077-3@g.us';
const ME = { id: '2340000050', name: 'DJ', number: '2340000050' };

function fresh() {
  mq.clear(CHAT);
  mq.resume(CHAT);
  mq.state(CHAT).now = null;
  return createBot({ dataFile: null, ownerNumber: '2340000000' });
}

test('queue starts the first song and queues the rest, in order', () => {
  const bot = fresh();
  assert.match(bot.handle('.queue Song One', ME, { chat: CHAT }), /Searching/);
  assert.match(bot.handle('.queue Song Two', ME, { chat: CHAT }), /Queued #1/);
  assert.match(bot.handle('.queue Song Three', ME, { chat: CHAT }), /Queued #2/);
  assert.match(bot.handle('.nowplaying', ME, { chat: CHAT }), /Now: \*Song One\*[\s\S]*Song Two/);
});

test('remove, shuffle and clear work on the list', () => {
  const bot = fresh();
  bot.handle('.queue A', ME, { chat: CHAT });
  bot.handle('.queue B', ME, { chat: CHAT });
  bot.handle('.queue C', ME, { chat: CHAT });
  assert.match(bot.handle('.removequeue 1', ME, { chat: CHAT }), /Removed \*B\*/);
  assert.match(bot.handle('.removequeue 9', ME, { chat: CHAT }), /Use \.removequeue/);
  assert.match(bot.handle('.shuffle', ME, { chat: CHAT }), /shuffled/);
  assert.equal(bot.handle('.cq', ME, { chat: CHAT }), '🧹 Queue cleared.');
  assert.equal(mq.state(CHAT).list.length, 0);
});

test('pause stops auto-advance, and resume starts the next song', () => {
  const bot = fresh();
  bot.handle('.queue X', ME, { chat: CHAT });
  bot.handle('.queue Y', ME, { chat: CHAT });
  assert.match(bot.handle('.pause', ME, { chat: CHAT }), /paused/);
  assert.match(bot.handle('.resume', ME, { chat: CHAT }), /Resumed/);
  assert.match(bot.handle('.resume', ME, { chat: CHAT }), /not paused/);
});

test('volume is 10 to 300 and is remembered for the chat', () => {
  const bot = fresh();
  assert.match(bot.handle('.volume 5', ME, { chat: CHAT }), /Use \.volume 10-300/);
  assert.match(bot.handle('.vol 150', ME, { chat: CHAT }), /Volume set to 150%/);
  assert.equal(mq.state(CHAT).vol, 150);
  mq.setVolume(CHAT, 100);
});

test('the queue needs a chat', () => {
  const bot = fresh();
  assert.match(bot.handle('.queue x', ME, {}), /inside a chat/);
});
