const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const anime = require('../src/game/anime');
const outbox = require('../src/game/outbox');
const { addReactionCommands, ACT } = require('../src/commands/reactions');
const { createCommands } = require('../src/commands/index');

const ME = { id: '2340000002', name: 'Asker', number: '2340000002' };
const flush = () => new Promise((r) => setTimeout(r, 5));

test('every reaction name is free, so the picture versions are the ones registered', () => {
  const table = createCommands();
  assert.equal(typeof table.hug, 'function');
  assert.equal(typeof table.kill, 'function');
  assert.equal(Object.keys(ACT).length, 15);
});

test('a reaction queues a GIF with a caption when the picture downloads', async () => {
  anime.setFetch(async (url) => {
    if (url.includes('nekos.best')) return Buffer.from(JSON.stringify({ results: [{ url: 'https://example.test/hug.gif' }] }));
    return Buffer.from('GIFDATA');
  });
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  const before = outbox.size();
  const reply = bot.handle('.hug', ME, { chat: 'g@g.us', target: { id: 't', name: 'Friend' } });
  assert.equal(reply, '', 'the immediate reply stays empty');
  assert.equal(outbox.size(), before + 1);
  await flush();
  const ready = outbox.drain();
  const msg = ready.find((m) => m.message && m.message.video);
  assert.ok(msg, 'a GIF was queued');
  assert.equal(msg.message.gifPlayback, true);
  assert.match(msg.message.caption, /hugged @Friend/);
  anime.setFetch(null);
});

test('when the picture cannot be fetched, the caption goes out as text', async () => {
  anime.setFetch(async () => { throw new Error('offline'); });
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  bot.handle('.kill', ME, { chat: 'g@g.us', target: { id: 't', name: 'Target' } });
  await flush();
  const ready = outbox.drain();
  const msg = ready.find((m) => m.message && m.message.text && /@Target/.test(m.message.text));
  assert.ok(msg, 'the kill line is sent as text');
  anime.setFetch(null);
});
