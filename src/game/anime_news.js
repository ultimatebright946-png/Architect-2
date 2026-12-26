// Anime news from animenewsnetwork.com. Polls a feed, sends new headlines to the channel,
// and then to the group. The feed URL is a setting because it has not been checked against the live site yet.
const DEFAULT_FEED = process.env.ANN_FEED_URL || 'https://www.animenewsnetwork.com/all/rss.xml';

function decode(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

// Pull title, link and guid out of each <item> without an XML library.
function parseRss(xml) {
  const items = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const field = (tag) => {
      const m = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? decode(m[1]) : '';
    };
    const link = field('link');
    const guid = field('guid') || link;
    const title = field('title');
    if (title && guid) items.push({ title, link, guid });
  }
  return items;
}

// Returns only items not seen before, and records them in `seen` (a Set of guids).
function newItems(items, seen) {
  const fresh = items.filter((i) => !seen.has(i.guid));
  fresh.forEach((i) => seen.add(i.guid));
  return fresh;
}

function format(item) {
  return `📰 *${item.title}*\n${item.link}`;
}

// Fetch the feed once. `fetchFn` is injectable for tests.
async function poll({ seen, feed = DEFAULT_FEED, fetchFn = fetch }) {
  const res = await fetchFn(feed, { headers: { 'user-agent': 'Architect2/0.1' } });
  if (!res.ok) throw new Error(`Feed returned ${res.status}`);
  const xml = await res.text();
  return newItems(parseRss(xml), seen).map(format);
}

module.exports = { DEFAULT_FEED, parseRss, newItems, format, poll };
