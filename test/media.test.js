'use strict';
const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp');
const { createCommands } = require('../src/commands/index');
const { toSticker } = require('../src/commands/media');
const outbox = require('../src/game/outbox');

test('.sticker without a quoted picture asks for one', async () => {
  const table = createCommands();
  const ctx = { args: [], chat: 'c@g.us', sender: { id: '1' }, quotedImage: null };
  assert.match(await table.sticker(ctx), /Reply to a picture/);
});

test('toSticker makes a 512x512 WebP', async () => {
  const png = await sharp({ create: { width: 100, height: 40, channels: 3, background: '#336699' } }).png().toBuffer();
  const webp = await toSticker(png);
  const meta = await sharp(webp).metadata();
  assert.strictEqual(meta.format, 'webp');
  assert.strictEqual(meta.width, 512);
  assert.strictEqual(meta.height, 512);
});

test('.sticker on a quoted picture queues a sticker message', async () => {
  const table = createCommands();
  const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer();
  const ctx = { args: [], chat: 'c@g.us', sender: { id: '1' }, quotedImage: png };
  assert.strictEqual(table.sticker(ctx), '');
  let out = [];
  for (let i = 0; i < 50 && !out.length; i++) {
    await new Promise((r) => setTimeout(r, 20));
    out = outbox.drain();
  }
  assert.ok(out.length === 1 && out[0].message.sticker, 'expected a sticker message');
});

test('.setwallpaper sends the picture back with instructions', async () => {
  const table = createCommands();
  const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#123456' } }).png().toBuffer();
  const ctx = { args: [], chat: 'c@g.us', sender: { id: '1' }, quotedImage: png };
  assert.strictEqual(table.setwallpaper(ctx), '');
  let out = [];
  for (let i = 0; i < 20 && !out.length; i++) {
    await new Promise((r) => setTimeout(r, 10));
    out = outbox.drain();
  }
  assert.ok(out[0] && out[0].message.image && /Settings > Chats > Wallpaper/.test(out[0].message.caption));
});

test('.soundsticker needs a picture and a song', () => {
  const table = createCommands();
  assert.match(table.soundsticker({ args: ['x'], chat: 'c', quotedImage: null }), /Reply to a picture/);
  assert.match(table.soundsticker({ args: [], chat: 'c', quotedImage: Buffer.from('x') }), /Use: reply/);
});

test('.toimage turns a quoted sticker into a PNG picture', async () => {
  const table = createCommands();
  const webp = await toSticker(await sharp({ create: { width: 60, height: 60, channels: 3, background: '#abcdef' } }).png().toBuffer());
  assert.strictEqual(table.toimage({ args: [], chat: 'c', quotedImage: webp }), '');
  let out = [];
  for (let i = 0; i < 50 && !out.length; i++) {
    await new Promise((r) => setTimeout(r, 20));
    out = outbox.drain();
  }
  assert.ok(out[0] && out[0].message.image, 'expected a picture message');
  assert.equal((await sharp(out[0].message.image).metadata()).format, 'png');
});
