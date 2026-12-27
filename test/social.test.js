const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const meters = require('../src/game/meters');
const social = require('../src/game/social');
const outbox = require('../src/game/outbox');

const ME = { id: '2340000001', name: 'Asker', number: '2340000001' };

test('kill names the target, or the air when no one is tagged', () => {
  assert.match(social.kill('Asker', 'Target'), /@Target/);
  assert.match(social.kill('Asker', null), /the air/);
});

test('a meter is fixed per person per meter per day, and in range', () => {
  const t = { id: 'abc', name: 'Friend' };
  const now = Date.UTC(2026, 11, 27, 11, 0, 0);
  const a = meters.pct(t.id, t.name, 'gay', now);
  assert.equal(a, meters.pct(t.id, t.name, 'gay', now + 1000), 'same day, same result');
  assert.ok(a >= 0 && a <= 100);
  assert.notEqual(meters.pct(t.id, t.name, 'gay', now), meters.pct(t.id, t.name, 'cute', now), 'each meter is separate');
  assert.match(meters.render('gay', t, now), /RAINBOW METER/);
});

test('the bot answers .kill and .gay', async () => {
  require('../src/game/anime').setFetch(async () => { throw new Error('offline'); });
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.equal(bot.handle('.kill', ME, { chat: 'g@g.us', target: { id: 'x', name: 'Target' } }), '');
  await new Promise((r) => setTimeout(r, 5));
  assert.ok(outbox.drain().some((m) => m.message && /@Target/.test(m.message.text || '')));
  require('../src/game/anime').setFetch(null);
  assert.equal(bot.handle('.gay', ME, { chat: 'g@g.us' }), '');
  return new Promise((r) => setTimeout(r, 5)).then(() => {
    assert.ok(outbox.drain().some((m) => m.message && /RAINBOW METER/.test(m.message.text || m.message.caption || '')));
    require('../src/game/anime').setFetch(null);
  });
});

test('.play without a song asks for one, and queues a search otherwise', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '' });
  assert.match(bot.handle('.play', ME), /Use: \.play/);
  const before = outbox.size();
  const reply = bot.handle('.play some song', ME, { chat: '2340000000-1@g.us' });
  assert.match(reply, /Searching/);
  assert.equal(outbox.size(), before + 1);
});

test('the outbox sends a message only once it has finished', async () => {
  let resolveIt;
  outbox.later(new Promise((r) => { resolveIt = r; }));
  assert.equal(outbox.drain().length, 0, 'nothing ready yet');
  resolveIt({ chat: 'c@g.us', message: { text: 'done' } });
  await new Promise((r) => setTimeout(r, 0));
  const ready = outbox.drain();
  assert.ok(ready.some((m) => m.message && m.message.text === 'done'));
});
