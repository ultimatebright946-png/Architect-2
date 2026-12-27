'use strict';
// Web sources for pictures: character art, anime pictures, image search and profile pictures.
// Sources (all public, no key needed):
//   AniList (GraphQL) and Jikan (MyAnimeList) for character art, the same first two the old bot used.
//   waifu.pics and nekos.best for anime pictures (old bot's .waifu / .neko).
//   Wikimedia Commons for image search. The old bot scraped Pinterest's internal endpoint, which is not a public API
//   and no longer reliable, so .pinterest / .img / .image now search Commons instead.
// Requests go through one transport, so tests can replace it with setTransport().
const https = require('https');

const MAX_BYTES = 5 * 1024 * 1024;
const cache = new Map();

let transport = null;   // async (url, opts) => { status, buf }
function setTransport(fn) { transport = fn; cache.clear(); }

function request(url, opts = {}) {
  const { timeout = 9000, method = 'GET', headers = {}, body = null, redirects = 3 } = opts;
  return new Promise((resolve) => {
    const req = https.request(url, { method, timeout, headers: { 'User-Agent': 'Architect2/1.0', ...headers } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, { ...opts, redirects: redirects - 1 }));
      }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => { size += c.length; if (size > MAX_BYTES) { req.destroy(); return; } chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks) }));
      res.on('error', () => resolve({ status: 0, buf: Buffer.alloc(0) }));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve({ status: 0, buf: Buffer.alloc(0) }));
    if (body) req.write(body);
    req.end();
  });
}

const send = (url, opts) => (transport ? transport(url, opts) : request(url, opts));

async function json(url, opts) {
  const r = await send(url, opts);
  if (!r || r.status !== 200) return null;
  try { return JSON.parse(r.buf.toString('utf8')); } catch (e) { return null; }
}

// Downloads a picture or clip. Returns a Buffer, or null.
async function buffer(url) {
  if (!/^https?:\/\//i.test(String(url || ''))) return null;
  const r = await send(url, { timeout: 12000 });
  return r && r.status === 200 && r.buf.length ? r.buf : null;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Picks the AniList character that matches the name and the show, falling back to the first result.
function pickAniList(list, name, anime) {
  if (!list || !list.length) return null;
  const an = norm(anime);
  const nn = norm(name);
  const titles = (c) => ((c.media && c.media.nodes) || []).reduce((a, n) => a.concat([n.title && n.title.romaji, n.title && n.title.english]), []).filter(Boolean).map(norm);
  const inShow = (c) => an && titles(c).some((t) => t.includes(an) || an.includes(t));
  const sameName = (c) => c.name && norm(c.name.full) === nn;
  return list.find((c) => inShow(c) && sameName(c)) || list.find(inShow) || list.find(sameName) || list[0];
}

async function aniListImage(name, anime) {
  const query = 'query($s:String){Page(perPage:8){characters(search:$s,sort:FAVOURITES_DESC){name{full} image{large medium} media(perPage:4){nodes{title{romaji english}}}}}}';
  const d = await json('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { s: name } }),
  });
  const list = d && d.data && d.data.Page && d.data.Page.characters;
  const c = pickAniList(list, name, anime);
  const u = c && c.image && (c.image.large || c.image.medium);
  return u && !u.includes('default') ? u : null;
}

async function jikanImage(name) {
  const d = await json('https://api.jikan.moe/v4/characters?limit=3&order_by=favorites&sort=desc&q=' + encodeURIComponent(name));
  const u = d && d.data && d.data[0] && d.data[0].images && d.data[0].images.jpg && d.data[0].images.jpg.image_url;
  return u && !u.includes('questionmark') ? u : null;
}

// Character art: AniList, then Jikan, then a Commons search. Cached for the life of the process.
async function characterImage(name, anime) {
  const key = ('char|' + name + '|' + (anime || '')).toLowerCase();
  if (cache.has(key)) return cache.get(key);
  let u = await aniListImage(name, anime).catch(() => null);
  if (!u) u = await jikanImage(name).catch(() => null);
  if (!u) u = await commonsImage(`${name} ${anime || ''} character`).catch(() => null);
  if (u) cache.set(key, u);
  return u;
}

async function waifuPics(kind = 'waifu') {
  const d = await json('https://api.waifu.pics/sfw/' + encodeURIComponent(kind));
  return (d && d.url) || null;
}

async function nekoBest(kind = 'neko') {
  const d = await json('https://nekos.best/api/v2/' + encodeURIComponent(kind));
  return (d && d.results && d.results[0] && d.results[0].url) || null;
}

// Image search on Wikimedia Commons. Returns the URL of a random JPEG or PNG result, or null.
async function commonsImage(query) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=25'
    + '&gsrsearch=' + encodeURIComponent(query) + '&prop=imageinfo&iiprop=url|mime&iiurlwidth=800';
  const d = await json(url);
  const pages = d && d.query && d.query.pages ? Object.values(d.query.pages) : [];
  const ok = pages
    .map((p) => p.imageinfo && p.imageinfo[0])
    .filter((i) => i && /^image\/(jpeg|png|webp)$/.test(i.mime || ''))
    .map((i) => i.thumburl || i.url)
    .filter(Boolean);
  return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null;
}

module.exports = { setTransport, getJson: (url) => json(url), postJson: (url, body) => json(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }), buffer, characterImage, pickAniList, waifuPics, nekoBest, commonsImage, MAX_BYTES };
