const test = require('node:test');
const assert = require('node:assert/strict');
const news = require('../src/game/anime_news');

const SAMPLE = `<?xml version="1.0"?>
<rss><channel>
<item><title>Test &amp; Show Gets Anime</title><link>https://www.animenewsnetwork.com/news/1</link><guid>g1</guid></item>
<item><title><![CDATA[Second Headline]]></title><link>https://www.animenewsnetwork.com/news/2</link><guid>g2</guid></item>
</channel></rss>`;

test('parseRss reads title, link and guid, and decodes entities', () => {
  const items = news.parseRss(SAMPLE);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Test & Show Gets Anime');
  assert.equal(items[1].title, 'Second Headline');
});

test('newItems only returns headlines not seen before', () => {
  const seen = new Set();
  const items = news.parseRss(SAMPLE);
  assert.equal(news.newItems(items, seen).length, 2);
  assert.equal(news.newItems(items, seen).length, 0);
});

test('poll formats new items using an injected fetch', async () => {
  const fakeFetch = async () => ({ ok: true, text: async () => SAMPLE });
  const seen = new Set();
  const out = await news.poll({ seen, fetchFn: fakeFetch });
  assert.equal(out.length, 2);
  assert.ok(out[0].includes('https://www.animenewsnetwork.com/news/1'));
});

test('poll throws when the feed is down', async () => {
  const fakeFetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(news.poll({ seen: new Set(), fetchFn: fakeFetch }), /503/);
});
