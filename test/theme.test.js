const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { createBot } = require('../src/index');
const themes = require('../src/game/themes');
const outbox = require('../src/game/outbox');

const GC = '2340000099-2@g.us';
const ADMIN = { id: '2340000010@s.whatsapp.net', name: 'Admin', number: '2340000010' };
const MEMBER = { id: '2340000011@s.whatsapp.net', name: 'Member', number: '2340000011' };
const group = { subject: 'Test', size: 2, members: [ADMIN.id, MEMBER.id], admins: [ADMIN.id], botAdmin: true, announce: false };
const flush = () => new Promise((r) => setTimeout(r, 80));

test('text wraps to lines and is capped', () => {
  assert.deepEqual(themes.wrap('one two three'), ['one two three']);
  const long = 'word '.repeat(200);
  assert.ok(themes.wrap(long).length <= 8);
});

test('.vt queues a view-once image of the text', async () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.equal(bot.handle('.vt Michael', MEMBER, { chat: GC, group }), '');
  await flush();
  const sent = outbox.drain().find((m) => m.chat === GC);
  assert.ok(sent, 'a message was queued');
  assert.equal(sent.message.viewOnce, true);
  assert.ok(Buffer.isBuffer(sent.message.image) && sent.message.image.length > 500, 'a PNG was made');
});

test('.vt needs text', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.vt', MEMBER, { chat: GC, group }), /Use: \.vt/);
});

test('.settheme everyone is admin-only in a group, and saves a picture for the group', async () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  const picture = await themes.textCard('theme');
  assert.match(bot.handle('.settheme everyone', MEMBER, { chat: GC, group, quotedImage: picture }), /Only group admins/);
  assert.match(bot.handle('.settheme everyone', ADMIN, { chat: GC, group, quotedImage: null }), /Reply to a picture/);
  assert.equal(bot.handle('.settheme everyone', ADMIN, { chat: GC, group, quotedImage: picture }), '');
  await flush();
  const file = bot.store.data.themes[GC];
  assert.ok(file && fs.existsSync(file), 'the group theme file exists');
  assert.equal(themes.themeFor(bot.store, GC, MEMBER.id), file, 'the group theme is used for .menu');
  fs.unlinkSync(file);
});

test('.resettheme removes a theme', async () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  const picture = await themes.textCard('theme');
  bot.handle('.setwallpaper you', MEMBER, { chat: GC, group, quotedImage: picture });
  await flush();
  const file = bot.store.data.themes[MEMBER.id];
  assert.ok(fs.existsSync(file));
  assert.match(bot.handle('.resettheme you', MEMBER, { chat: GC, group }), /Theme reset/);
  assert.equal(themes.themeFor(bot.store, GC, MEMBER.id), null);
  fs.unlinkSync(file);
});
