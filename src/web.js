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

// ---------- accounts on the website ----------
const accounts = require('./game/accounts');

const COOKIE = 'arch_session';
const secureCookies = () => /^https:/i.test(process.env.SITE_URL || process.env.PUBLIC_URL || '');

function shell(title, body, script = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Architect 2</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#0b0d14;color:#e8eaf2}
header{padding:24px;background:linear-gradient(135deg,#1a1f3a,#2b1140);display:flex;justify-content:space-between;align-items:center}
header a{color:#8fd3ff;text-decoration:none;margin-left:14px}
main{max-width:420px;margin:32px auto;padding:0 20px}
form{display:grid;gap:12px}label{display:grid;gap:6px;font-size:.9rem;color:#9aa3bf}
input{padding:10px;border-radius:8px;border:1px solid #2a3150;background:#151a2b;color:#e8eaf2;font-size:1rem}
button{padding:12px;border:0;border-radius:8px;background:#ffd166;color:#0b0d14;font-weight:700;font-size:1rem;cursor:pointer}
.msg{min-height:1.4em;color:#ffd166;margin-top:12px}.muted{color:#9aa3bf;font-size:.9rem}
.box{background:#151a2b;border:1px solid #2a3150;border-radius:12px;padding:20px;margin-top:16px}
</style></head><body>
<header><strong>Architect 2</strong><nav><a href="/">Home</a><a href="/login">Sign in</a><a href="/signup">Sign up</a></nav></header>
<main>${body}</main>
<script>
async function post(url, data){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return r.json().catch(()=>({ok:false,msg:'Something went wrong.'}));}
function say(t){document.getElementById('msg').textContent=t;}
${script}
</script></body></html>`;
}

const FORMS = {
  signup: shell('Sign up', `<h2>Create your login</h2>
<p class="muted">Use the WhatsApp number you play with. I will send a code to it.</p>
<form id="f"><label>WhatsApp number (with country code)<input name="number" inputmode="numeric" required placeholder="2348012345678"></label>
<label>Username<input name="username" required minlength="3" maxlength="20" placeholder="your_name"></label>
<label>Password (8+ characters)<input name="password" type="password" required minlength="8"></label>
<button>Send code</button></form>
<form id="v" style="display:none;margin-top:16px"><label>Code from WhatsApp<input name="code" inputmode="numeric" required maxlength="6"></label><button>Finish sign up</button></form>
<div id="msg" class="msg"></div>`,
  `const f=document.getElementById('f'),v=document.getElementById('v');let num='';
f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));num=d.number;say('Sending...');const r=await post('/api/signup',d);say(r.msg);if(r.ok){f.style.display='none';v.style.display='grid';}};
v.onsubmit=async e=>{e.preventDefault();const r=await post('/api/signup/verify',{number:num,code:new FormData(v).get('code')});if(r.ok){location.href='/account';}else say(r.msg);};`),

  login: shell('Sign in', `<h2>Sign in</h2>
<form id="f"><label>Username or WhatsApp number<input name="identifier" required></label>
<label>Password<input name="password" type="password" required></label><button>Sign in</button></form>
<div class="box"><p class="muted">No password? Send <b>.weblogin</b> to the bot on WhatsApp and enter the code here instead.</p>
<form id="c"><label>Username or number<input name="identifier" required></label><label>Code from WhatsApp<input name="code" inputmode="numeric" maxlength="6" required></label><button>Sign in with code</button></form></div>
<form id="t" style="display:none;margin-top:16px"><label>2FA code from WhatsApp<input name="code" inputmode="numeric" maxlength="6" required></label><button>Confirm</button></form>
<div id="msg" class="msg"></div>`,
  `const f=document.getElementById('f'),c=document.getElementById('c'),t=document.getElementById('t');let ticket='';
const done=r=>{if(r.ok)location.href='/account';else say(r.msg);};
f.onsubmit=async e=>{e.preventDefault();const r=await post('/api/login',Object.fromEntries(new FormData(f)));if(r.need2fa){ticket=r.ticket;f.style.display='none';c.style.display='none';t.style.display='grid';say(r.msg);}else done(r);};
c.onsubmit=async e=>{e.preventDefault();done(await post('/api/login/code',Object.fromEntries(new FormData(c))));};
t.onsubmit=async e=>{e.preventDefault();done(await post('/api/login/verify',{ticket,code:new FormData(t).get('code')}));};`),

  link: shell('Link WhatsApp', `<h2>Link your WhatsApp player</h2>
<p class="muted">In WhatsApp, send <b>.linkaccount</b>. Type the code it gives you here, with the username and password you want.</p>
<form id="f"><label>Link code<input name="code" inputmode="numeric" maxlength="6" required></label>
<label>Username<input name="username" required minlength="3" maxlength="20"></label>
<label>Password (8+ characters)<input name="password" type="password" required minlength="8"></label><button>Link account</button></form>
<div id="msg" class="msg"></div>`,
  `const f=document.getElementById('f');f.onsubmit=async e=>{e.preventDefault();const r=await post('/api/link',Object.fromEntries(new FormData(f)));if(r.ok)location.href='/account';else say(r.msg);};`),
};

function accountPage(info) {
  return shell('Account', `<h2>Hi, ${esc(info.username)}</h2>
<div class="box"><p>BTG: <b>${esc(info.btg)}</b> · Level: <b>${esc(info.level)}</b></p>
<p>Two-factor sign-in (WhatsApp code): <b id="tf">${info.twofa ? 'ON' : 'OFF'}</b></p>
<button id="toggle">${info.twofa ? 'Turn 2FA off' : 'Turn 2FA on'}</button></div>
<p class="muted">Change 2FA or unlink from WhatsApp with .2fa and .unlinkaccount.</p>
<form id="o" style="margin-top:16px"><button>Sign out</button></form><div id="msg" class="msg"></div>`,
  `document.getElementById('toggle').onclick=async()=>{const on=${info.twofa ? 'false' : 'true'};const r=await post('/api/2fa',{on});say(r.msg);if(r.ok)location.reload();};
document.getElementById('o').onsubmit=async e=>{e.preventDefault();await post('/api/logout',{});location.href='/';};`);
}

function readToken(req) {
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([0-9a-f]+)'));
  return m ? m[1] : null;
}
function setSession(res, token) {
  res.setHeader('Set-Cookie', buildCookie(token));
}
function clearSession(res) {
  const parts = [`${COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secureCookies()) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function readJson(req, limit = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(JSON.stringify(obj));
}
function sendHtml(res, html, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

// Routes that need the bot's store. Returns true when the request was handled.
async function accountRoute(store, req, res, path) {
  const isGet = req.method === 'GET';
  if (isGet && FORMS[path.slice(1)]) { sendHtml(res, FORMS[path.slice(1)]); return true; }
  if (isGet && path === '/account') {
    const acc = accounts.sessionAccount(store, readToken(req));
    if (!acc) { res.writeHead(302, { Location: '/login' }); res.end(); return true; }
    sendHtml(res, accountPage(accounts.publicInfo(store, acc)));
    return true;
  }
  if (!path.startsWith('/api/')) return false;
  if (req.method !== 'POST' && path !== '/api/me') { sendJson(res, 405, { ok: false, msg: 'Use POST.' }); return true; }
  if (path === '/api/me') {
    const acc = accounts.sessionAccount(store, readToken(req));
    sendJson(res, 200, acc ? { ok: true, ...accounts.publicInfo(store, acc) } : { ok: false, msg: 'Not signed in.' });
    return true;
  }
  let body;
  try { body = await readJson(req); } catch (e) { sendJson(res, 400, { ok: false, msg: 'Send JSON.' }); return true; }
  const out = async () => {
    if (path === '/api/signup') return accounts.signupStart(store, body);
    if (path === '/api/signup/verify') return accounts.signupVerify(store, body);
    if (path === '/api/login') return accounts.login(store, body.identifier, body.password);
    if (path === '/api/login/verify') return accounts.verifyTicket(store, body.ticket, body.code);
    if (path === '/api/login/code') return accounts.weblogin(store, body.identifier, body.code);
    if (path === '/api/link') return accounts.linkFinish(store, body);
    if (path === '/api/logout') { accounts.logout(store, readToken(req)); return { ok: true, msg: 'Signed out.' }; }
    if (path === '/api/2fa') {
      const acc = accounts.sessionAccount(store, readToken(req));
      if (!acc) return { ok: false, msg: 'Sign in first.' };
      return accounts.setTwoFactor(store, acc.uid, body.on === true);
    }
    return null;
  };
  if (!['/api/signup', '/api/signup/verify', '/api/login', '/api/login/verify', '/api/login/code', '/api/link', '/api/logout', '/api/2fa'].includes(path)) {
    sendJson(res, 404, { ok: false, msg: 'Not found.' });
    return true;
  }
  const r = await out();
  const { token, ...rest } = r;
  if (token) {
    setSession(res, token);
    rest.ok = true;
  }
  if (path === '/api/logout') clearSession(res);
  sendJson(res, rest.ok === false ? 400 : 200, rest);
  return true;
}
function buildCookie(token) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${30 * 86400}`];
  if (secureCookies()) parts.push('Secure');
  return parts.join('; ');
}

function makeHandler(store) {
  return function handler(req, res) {
    const path = (req.url || '/').split('?')[0];
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') { res.writeHead(405, { Allow: 'GET, HEAD, POST' }); return res.end(); }
    if (path === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}'); }
    if (path === '/' && req.method !== 'POST') {
      const body = page();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (store) {
      accountRoute(store, req, res, path).then((handled) => {
        if (!handled && !res.headersSent) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); }
      }).catch(() => {
        if (!res.headersSent) sendJson(res, 500, { ok: false, msg: 'Something went wrong. Try again.' });
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  };
}

const handler = makeHandler(null);

function serve({ port = Number(process.env.PORT) || 3000, store = null } = {}) {
  const server = http.createServer(makeHandler(store));
  server.listen(port, () => console.log(`[web] homepage on port ${port}`));
  return server;
}

module.exports = { serve, page, handler, makeHandler };
