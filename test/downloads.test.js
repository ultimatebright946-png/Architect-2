'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCommands } = require('../src/commands/index');
const sources = require('../src/game/media_sources');
const { TIKTOK } = require('../src/commands/downloads');

const ctx = (over = {}) => ({ args: [], chat: 'c', sender: { id: '1' }, ...over });

test('download commands ask for their input when it is missing', () => {
  const t = createCommands();
  assert.match(t.ytmp4(ctx()), /Use: \.ytmp4/);
  assert.match(t.tiktok(ctx({ args: ['https://example.com/x'] })), /Use: \.tiktok/);
  assert.match(t.pinterest(ctx()), /Use: \.pinterest/);
  assert.match(t.character(ctx()), /Use: \.character/);
  assert.match(t.tomp3(ctx({ quotedImage: null })), /Reply to a video/);
});

test('.pfp says so when the profile picture is hidden', () => {
  const t = createCommands();
  assert.match(t.pfp(ctx({ profileUrl: null })), /hidden or not set/);
});

test('TikTok links are recognised', () => {
  assert.ok(TIKTOK.test('https://www.tiktok.com/@a/video/123'));
  assert.ok(TIKTOK.test('https://vm.tiktok.com/ZMabc/'));
  assert.ok(!TIKTOK.test('https://youtube.com/watch?v=1'));
});

test('AniList picker prefers the right name from the right show', () => {
  const list = [
    { name: { full: 'Levi' }, image: { large: 'x' }, media: { nodes: [{ title: { romaji: 'Other Show' } }] } },
    { name: { full: 'Levi Ackerman' }, image: { large: 'y' }, media: { nodes: [{ title: { romaji: 'Shingeki no Kyojin' } }] } },
  ];
  const pick = sources.pickAniList(list, 'Levi Ackerman', 'Shingeki no Kyojin');
  assert.equal(pick.image.large, 'y');
});

test('character art uses AniList first, and caches the result', async () => {
  let calls = 0;
  sources.setTransport(async (url) => {
    calls += 1;
    if (url.includes('graphql')) {
      return { status: 200, buf: Buffer.from(JSON.stringify({ data: { Page: { characters: [{ name: { full: 'Nami' }, image: { large: 'https://img.test/nami.jpg' }, media: { nodes: [{ title: { romaji: 'One Piece' } }] } }] } } })) };
    }
    return { status: 200, buf: Buffer.from('jpegbytes') };
  });
  const u = await sources.characterImage('Nami', 'One Piece');
  assert.equal(u, 'https://img.test/nami.jpg');
  await sources.characterImage('Nami', 'One Piece');
  assert.equal(calls, 1, 'second lookup should come from the cache');
  sources.setTransport(null);
});

test('Commons search keeps only JPEG, PNG and WebP results', async () => {
  sources.setTransport(async () => ({
    status: 200,
    buf: Buffer.from(JSON.stringify({ query: { pages: {
      1: { imageinfo: [{ mime: 'application/pdf', url: 'https://c.test/a.pdf' }] },
      2: { imageinfo: [{ mime: 'image/png', url: 'https://c.test/b.png', thumburl: 'https://c.test/b-800.png' }] },
    } } })),
  }));
  assert.equal(await sources.commonsImage('cat'), 'https://c.test/b-800.png');
  sources.setTransport(null);
});
