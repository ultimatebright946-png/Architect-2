'use strict';
// The web homepage: the premium features. A small server on Node's built-in http module, so no new dependencies.
// Serves GET / (the page) and GET /health (for the host's health check). Listens on PORT (Render sets it).
const http = require('http');
const { PACKAGES, GEM_SHOP, PACKAGE_RATE } = require('./game/shop');
const cards = require('./game/cards');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`;

const FEATURES = [
  ['🪙', 'BTG', 'The bot currency. Buy it in packages, or earn it with daily claims, achievements, wins and cards.'],
  ['🏦', 'Bank', 'Keep your BTG safe from robbers with .deposit.'],
  ['🃏', 'Hunter cards', 'Collect cards from dungeon bosses, monsters, weapons and the monarchs and rulers. Spawns appear in groups every 17 hours.'],
  ['⚔️', 'Guild wars', 'Two guilds, five matchups fought turn by turn, and a 48-hour window.'],
  ['👑', 'Monarch seats', 'Take a seat as a monarch or ruler, with their own moves and base HP.'],
  ['🏆', 'Achievements', 'Unlock achievements for BTG and gold.'],
];

function page() {
  const packs = PACKAGES.map((p) => `<div class="card"><h3>${esc(p.id.toUpperCase())}</h3><p class="big">${esc(p.btg)} BTG</p><p>${esc(naira(p.naira))}</p></div>`).join('');
  const gems = GEM_SHOP.map((i) => `<li>${esc(i.name)} <span>${esc(i.gems)} gems</span></li>`).join('');
  const feats = FEATURES.map(([icon, title, text]) => `<div class="feat"><div class="icon">${icon}</div><h4>${esc(title)}</h4><p>${esc(text)}</p></div>`).join('');
  const rate = `${PACKAGE_RATE.btg} BTG = ${naira(PACKAGE_RATE.naira)}`;
  const rarities = Object.keys(cards.RARITY).map((r) => `${cards.RARITY[r].icon} ${esc(r)}`).join(' · ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Architect 2 · Premium</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#0b0d14;color:#e8eaf2}
header{padding:48px 24px;text-align:center;background:linear-gradient(135deg,#1a1f3a,#2b1140)}
h1{margin:0 0 8px;font-size:2.2rem}h2{margin:0 0 16px}section{padding:32px 24px;max-width:1000px;margin:0 auto}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.card,.feat{background:#151a2b;border:1px solid #2a3150;border-radius:12px;padding:20px}
.big{font-size:1.6rem;margin:8px 0;color:#ffd166}.icon{font-size:2rem}
ul{list-style:none;padding:0}li{padding:8px 0;border-bottom:1px solid #2a3150}li span{float:right;color:#8fd3ff}
.muted{color:#9aa3bf}
</style></head><body>
<header><h1>Architect 2</h1><p class="muted">Premium features · ${esc(rate)}</p></header>
<section><h2>BTG packages</h2><div class="grid">${packs}</div><p class="muted">Paid by bank transfer. Send .packages in the bot to see how to pay.</p></section>
<section><h2>Gem shop</h2><ul>${gems}</ul></section>
<section><h2>Premium features</h2><div class="grid">${feats}</div></section>
<section><h2>Card rarities</h2><p>${rarities}</p></section>
</body></html>`;
}

function handler(req, res) {
  const path = (req.url || '/').split('?')[0];
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  if (path === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}'); }
  if (path === '/') {
    const body = page();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
    return res.end(req.method === 'HEAD' ? undefined : body);
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
}

function serve(port = Number(process.env.PORT) || 3000) {
  const server = http.createServer(handler);
  server.listen(port, () => console.log(`[web] homepage on port ${port}`));
  return server;
}

module.exports = { serve, page, handler };
