'use strict';
// Anime pictures and GIFs for reactions, from the same public APIs the old bot used (nekos.best and waifu.pics).
// Uses Node's built-in https, so nothing new is installed. Fetching can be swapped out in tests with setFetch().
const https = require('https');

const MAX_BYTES = 8 * 1024 * 1024;
let getImpl = null;

function getBuffer(url, timeout = 8000, redirects = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout, headers: { 'User-Agent': 'Architect2' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(getBuffer(new URL(res.headers.location, url).toString(), timeout, redirects - 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode}`)); }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > MAX_BYTES) { req.destroy(); return reject(new Error('file too large')); }
        chunks.push(c);
      });
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const get = (url) => (getImpl ? getImpl(url) : getBuffer(url));
const getJson = async (url) => JSON.parse((await get(url)).toString('utf8'));

// A GIF or picture URL for an action such as hug or kill. Tries nekos.best, then waifu.pics.
async function actionUrl(kind) {
  try {
    const d = await getJson(`https://nekos.best/api/v2/${kind}`);
    const u = d && d.results && d.results[0] && d.results[0].url;
    if (u) return u;
  } catch (e) { /* fall through to waifu.pics */ }
  try {
    const d = await getJson(`https://api.waifu.pics/sfw/${encodeURIComponent(kind)}`);
    return (d && d.url) || null;
  } catch (e) { return null; }
}

async function waifuUrl() {
  try {
    const d = await getJson('https://api.waifu.pics/sfw/waifu');
    return (d && d.url) || null;
  } catch (e) { return null; }
}

// The bytes of a URL, plus whether it is a GIF (sent as a looping video).
async function fetchMedia(url) {
  const buf = await get(url);
  return { buf, gif: /\.gif(\?|$)/i.test(url) };
}

function setFetch(fn) { getImpl = fn; }

module.exports = { actionUrl, waifuUrl, fetchMedia, setFetch, MAX_BYTES };
