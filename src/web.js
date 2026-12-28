'use strict';
// The website: homepage, sign-in, sign-up, link and account pages. A small server on Node's built-in http module,
// so no new dependencies. Serves GET / (the page), the account pages and /health (for the host's health check).
// Listens on PORT (Render sets it). The look is the Archangel System theme: deep navy, gold and blue glow.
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

// One stylesheet for every page. Fonts come from Google Fonts; if they do not load, Georgia and system-ui are used.
const THEME = `
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Inter:wght@400;500;600&display=swap');
:root{--navy:#050a1f;--navy2:#0c1538;--panel:#0d1839;--line:#2f4f9a;--glow:#3d7bff;--gold:#e7b75a;--gold2:#fff1c2;--text:#e9eeff;--muted:#8fa3d1}
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--text);background:radial-gradient(ellipse at top,#0e1f54 0%,var(--navy) 55%,#02040c 100%) fixed;min-height:100vh}
h1,h2,h3,h4,.brand{font-family:Cinzel,Georgia,serif;letter-spacing:.04em;margin:0}
a{color:var(--gold2);text-decoration:none}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 28px;border-bottom:1px solid rgba(61,123,255,.35);background:rgba(5,10,31,.8);backdrop-filter:blur(6px);position:sticky;top:0;z-index:5;flex-wrap:wrap}
.brand{font-size:1.25rem;color:var(--gold);display:flex;align-items:center;gap:10px}
.brand small{display:block;font-size:.6rem;color:var(--glow);letter-spacing:.5em}
nav{display:flex;gap:18px;flex-wrap:wrap;align-items:center}
nav a{color:var(--muted);font-size:.95rem}
nav a:hover,nav a.on{color:var(--gold);border-bottom:2px solid var(--gold);padding-bottom:3px}
.btn{display:inline-block;padding:12px 22px;border-radius:6px;font-family:Cinzel,Georgia,serif;font-weight:700;letter-spacing:.06em;cursor:pointer;border:0;font-size:.95rem}
.btn.gold{background:linear-gradient(180deg,#f6d27a,#c9902f);color:#1a1205;box-shadow:0 0 18px rgba(231,183,90,.35)}
.btn.ghost{background:transparent;color:var(--glow);border:1px solid var(--glow);box-shadow:0 0 14px rgba(61,123,255,.25)}
.wrap{max-width:1180px;margin:0 auto;padding:0 20px}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:center;padding:48px 0 32px}
.tag{display:inline-block;border:1px solid var(--glow);padding:6px 14px;font-size:.75rem;letter-spacing:.2em;color:var(--glow);background:rgba(61,123,255,.08)}
.hero h1{font-size:clamp(2.2rem,5vw,3.6rem);color:var(--gold2);line-height:1.05;margin:18px 0 12px;text-shadow:0 0 24px rgba(231,183,90,.25)}
.hero h1 span{color:var(--gold)}
.hero p{color:var(--muted);line-height:1.7;max-width:460px}
.cta{display:flex;gap:14px;flex-wrap:wrap;margin-top:22px}
.frame{position:relative;border:2px solid var(--gold);border-radius:14px;background:linear-gradient(180deg,rgba(13,24,57,.95),rgba(5,10,31,.95));padding:22px;box-shadow:0 0 0 1px rgba(61,123,255,.4),0 0 40px rgba(61,123,255,.25)}
.frame::before{content:'';position:absolute;inset:6px;border:1px solid rgba(231,183,90,.35);border-radius:10px;pointer-events:none}
.sigil{width:86px;height:86px;margin:0 auto 10px;border-radius:50%;border:2px solid var(--gold);display:grid;place-items:center;font-size:2.2rem;color:var(--gold);box-shadow:0 0 26px rgba(231,183,90,.4),inset 0 0 18px rgba(61,123,255,.4)}
.rank{display:flex;justify-content:space-between;align-items:center;margin:14px 0;font-family:Cinzel,serif;color:var(--gold2)}
.rank b{font-size:1.6rem;color:var(--gold)}
.bar{height:8px;border-radius:4px;background:#101b40;border:1px solid rgba(61,123,255,.4);overflow:hidden}
.bar i{display:block;height:100%;background:linear-gradient(90deg,var(--glow),#9ccbff);box-shadow:0 0 10px var(--glow)}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px;margin-top:14px}
.stats div{display:flex;justify-content:space-between;color:var(--muted);font-size:.95rem}
.stats b{color:var(--text)}
.quick{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:8px}
.quick div{border:1px solid rgba(231,183,90,.5);padding:16px 10px;text-align:center;background:rgba(13,24,57,.7)}
.quick b{display:block;font-family:Cinzel,serif;color:var(--gold);font-size:1.4rem}
.quick small{color:var(--muted);font-size:.8rem}
section{padding:36px 0}
.sec{font-size:1.6rem;color:var(--gold);text-align:center;margin-bottom:6px}
.sub{color:var(--muted);text-align:center;margin:0 0 24px;font-size:.95rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.card,.feat,.box{position:relative;background:linear-gradient(180deg,rgba(13,24,57,.95),rgba(5,10,31,.95));border:1px solid var(--line);border-radius:12px;padding:20px;box-shadow:0 0 22px rgba(61,123,255,.12)}
.card.hot,.feat:hover{border-color:var(--gold);box-shadow:0 0 22px rgba(231,183,90,.25)}
.card h3{color:var(--gold);font-size:1rem}
.card .big{font-family:Cinzel,serif;font-size:1.7rem;color:var(--gold2);margin:8px 0}
.card p{margin:4px 0;color:var(--muted)}
.feat .icon{font-size:2rem}.feat h4{color:var(--gold2);margin:8px 0;font-size:1rem}.feat p{color:var(--muted);margin:0;line-height:1.5;font-size:.92rem}
ul.gems{list-style:none;padding:0;margin:0;max-width:640px;margin-inline:auto}
ul.gems li{display:flex;justify-content:space-between;padding:12px 4px;border-bottom:1px solid rgba(47,79,154,.6);color:var(--text)}
ul.gems span{color:var(--glow)}
.rar{text-align:center;color:var(--muted);line-height:2}
.foot{border-top:1px solid rgba(231,183,90,.4);margin-top:40px;padding:22px 28px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:.85rem;background:rgba(5,10,31,.9)}
.foot a{color:var(--muted);margin-left:14px}
.ver{color:var(--muted);font-size:.75rem;letter-spacing:.1em}
.narrow{max-width:440px;margin:40px auto;padding:0 20px}
form{display:grid;gap:12px}
label{display:grid;gap:6px;font-size:.9rem;color:var(--muted)}
input{padding:12px;border-radius:6px;border:1px solid var(--line);background:#081031;color:var(--text);font-size:1rem}
input:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 2px rgba(231,183,90,.25)}
.narrow button,.box button{padding:12px;border:0;border-radius:6px;background:linear-gradient(180deg,#f6d27a,#c9902f);color:#1a1205;font-family:Cinzel,serif;font-weight:700;letter-spacing:.06em;font-size:1rem;cursor:pointer}
.msg{min-height:1.4em;color:var(--gold);margin-top:12px}
.muted{color:var(--muted);font-size:.92rem;line-height:1.6}
.box{margin-top:16px}
.box p{margin:8px 0}
.box b{color:var(--gold2)}
.card-text{font-family:ui-monospace,Consolas,monospace;font-size:.85rem;line-height:1.35;color:var(--gold2);white-space:pre;overflow:auto;background:rgba(5,10,31,.7);border:1px solid var(--line);border-radius:10px;padding:16px;margin:0 auto 18px;max-width:440px}
.profile-head{text-align:center;margin-bottom:18px}
.profile-head h1{color:var(--gold2);font-size:2rem}
@media (max-width:820px){.hero{grid-template-columns:1fr;padding-top:28px}.quick{grid-template-columns:1fr 1fr 1fr}.topbar{padding:12px 16px}}
`;

// The top bar and footer shared by every page.
function chrome(active = '') {
  const link = (href, label, key) => `<a href="${href}"${active === key ? ' class="on"' : ''}>${label}</a>`;
  return `<header class="topbar">
<a class="brand" href="/"><span style="font-size:1.6rem">✟</span><span>ARCHANGEL<small>SYSTEM</small></span></a>
<nav>${link('/', 'Home', 'home')}${link('/account', 'Profile', 'account')}${link('/#packages', 'Packages', 'packages')}${link('/#gems', 'Gem shop', 'gems')}${link('/#features', 'Features', 'features')}${link('/login', 'Sign in', 'login')}<a class="btn gold" href="/signup" style="padding:9px 16px;font-size:.8rem">PLAY NOW</a></nav>
</header>`;
}

function footer() {
  return `<footer class="foot">
<span>© 2025 ARCHANGEL SYSTEM — All Realms Reserved · Architect 2</span>
<span><a href="/#packages">Packages</a><a href="/login">Sign in</a><a href="/signup">Sign up</a></span>
<span class="ver">v1.0.0 — SEASON I: AWAKENING</span>
</footer>`;
}

function page() {
  const packs = PACKAGES.map((p, i) => `<div class="card${i === 1 ? ' hot' : ''}"><h3>${esc(p.id.toUpperCase())}</h3><p class="big">${esc(p.btg)} BTG</p><p>${esc(naira(p.naira))}</p></div>`).join('');
  const gems = GEM_SHOP.map((i) => `<li><span>${esc(i.name)}</span><span>${esc(i.gems)} gems</span></li>`).join('');
  const feats = FEATURES.map(([icon, title, text]) => `<div class="feat"><div class="icon">${icon}</div><h4>${esc(title)}</h4><p>${esc(text)}</p></div>`).join('');
  const rate = `${PACKAGE_RATE.btg} BTG = ${naira(PACKAGE_RATE.naira)}`;
  const rarities = Object.keys(cards.RARITY).map((r) => `${cards.RARITY[r].icon} ${esc(r)}`).join(' · ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Archangel System · Architect 2</title>
<style>${THEME}</style></head><body>
${chrome('home')}
<div class="wrap hero">
  <div>
    <span class="tag">SOLO LEVELING SYSTEM // PREMIUM</span>
    <h1>AWAKEN<br>YOUR <span>DIVINE POWER</span></h1>
    <p>Your journey begins at Rank E. Train, evolve and ascend through the realms — every stat, every battle, every choice shapes your legend. ${esc(rate)}.</p>
    <div class="cta"><a class="btn gold" href="/signup">CONTINUE JOURNEY →</a><a class="btn ghost" href="/#packages">VIEW PACKAGES</a></div>
    <div class="quick" style="margin-top:28px">
      <div><b>⚔️</b><small>Guild wars</small></div>
      <div><b>🃏</b><small>Hunter cards</small></div>
      <div><b>👑</b><small>Monarch seats</small></div>
    </div>
  </div>
  <div class="frame">
    <div class="sigil">✟</div>
    <h3 style="text-align:center;color:var(--gold2)">ARCHANGEL · MICHAEL</h3>
    <div class="rank"><span>Rank: <b>E</b></span><span>Level: <b>1</b></span></div>
    <div class="bar"><i style="width:0%"></i></div>
    <div class="stats"><div>STR <b>5</b></div><div>AGI <b>5</b></div><div>INT <b>5</b></div><div>VIT <b>5</b></div><div>DEF <b>5</b></div><div>Mana <b>100</b></div></div>
  </div>
</div>
<section id="packages"><div class="wrap"><h2 class="sec">BTG packages</h2><p class="sub">Premium currency for the bot</p><div class="grid">${packs}</div><p class="muted" style="text-align:center;margin-top:18px">Paid by bank transfer. Send .packages in the bot to see how to pay.</p></div></section>
<section id="gems"><div class="wrap"><h2 class="sec">Gem shop</h2><p class="sub">Spend gems on items in the bot</p><ul class="gems">${gems}</ul></div></section>
<section id="features"><div class="wrap"><h2 class="sec">Premium features</h2><p class="sub">Everything the system has to offer</p><div class="grid">${feats}</div></div></section>
<section><div class="wrap"><h2 class="sec">Card rarities</h2><p class="rar">${rarities}</p></div></section>
${footer()}
</body></html>`;
}

// ---------- accounts on the website ----------
const accounts = require('./game/accounts');

const COOKIE = 'arch_session';
const secureCookies = () => /^https:/i.test(process.env.SITE_URL || process.env.PUBLIC_URL || '');

function shell(title, body, script = '', active = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Archangel System</title>
<style>${THEME}</style></head><body>
${chrome(active)}
<main class="narrow">${body}</main>
${footer()}
<script>
async function post(url, data){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return r.json().catch(()=>({ok:false,msg:'Something went wrong.'}));}
function say(t){document.getElementById('msg').textContent=t;}
${script}
</script></body></html>`;
}

const FORMS = {
  signup: shell('Sign up', `<h2 class="sec" style="font-size:1.4rem">Create your login</h2>
<p class="muted">Use the WhatsApp number you play with. I will send a code to it.</p>
<form id="f"><label>WhatsApp number (with country code)<input name="number" inputmode="numeric" required placeholder="2348012345678"></label>
<label>Username<input name="username" required minlength="3" maxlength="20" placeholder="your_name"></label>
<label>Password (8+ characters)<input name="password" type="password" required minlength="8"></label>
<button>Send code</button></form>
<form id="v" style="display:none;margin-top:16px"><label>Code from WhatsApp<input name="code" inputmode="numeric" required maxlength="6"></label><button>Finish sign up</button></form>
<div id="msg" class="msg"></div>`,
  `const f=document.getElementById('f'),v=document.getElementById('v');let num='';
f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));num=d.number;say('Sending...');const r=await post('/api/signup',d);say(r.msg);if(r.ok){f.style.display='none';v.style.display='grid';}};
v.onsubmit=async e=>{e.preventDefault();const r=await post('/api/signup/verify',{number:num,code:new FormData(v).get('code')});if(r.ok){location.href='/account';}else say(r.msg);};`, 'signup'),

  login: shell('Sign in', `<h2 class="sec" style="font-size:1.4rem">Sign in</h2>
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
t.onsubmit=async e=>{e.preventDefault();done(await post('/api/login/verify',{ticket,code:new FormData(t).get('code')}));};`, 'login'),

  link: shell('Link WhatsApp', `<h2 class="sec" style="font-size:1.4rem">Link your WhatsApp player</h2>
<p class="muted">In WhatsApp, send <b>.linkaccount</b>. Type the code it gives you here, with the username and password you want.</p>
<form id="f"><label>Link code<input name="code" inputmode="numeric" maxlength="6" required></label>
<label>Username<input name="username" required minlength="3" maxlength="20"></label>
<label>Password (8+ characters)<input name="password" type="password" required minlength="8"></label><button>Link account</button></form>
<div id="msg" class="msg"></div>`,
  `const f=document.getElementById('f');f.onsubmit=async e=>{e.preventDefault();const r=await post('/api/link',Object.fromEntries(new FormData(f)));if(r.ok)location.href='/account';else say(r.msg);};`, 'link'),
};

// The same player card the bot shows for .profile, as plain text for the page.
function playerCard(store, acc) {
  const p = store.data.players[acc.uid];
  if (!p) return '';
  const vitals = require('./game/vitals');
  const stands = require('./game/stands');
  const v = vitals.ensure(p);
  const text = require('./game/status_card').cardFor(p, () => true, {
    standName: stands.standOf(p)?.name,
    mana: p.creator ? '∞' : v.mana,
  });
  return text.replace(/\*/g, '');
}

function accountPage(info, card = '') {
  return shell('Profile', `<div class="profile-head"><h1>${esc(info.username)}</h1><p class="muted">Archangel System · your profile</p></div>
${card ? `<pre class="card-text">${esc(card)}</pre>` : ''}
<div class="frame">
  <div class="rank"><span>Level: <b>${esc(info.level)}</b></span><span>BTG: <b>${esc(info.btg)}</b></span></div>
  <div class="box" style="margin-top:12px"><p>Two-factor sign-in (WhatsApp code): <b id="tf">${info.twofa ? 'ON' : 'OFF'}</b></p>
  <button id="toggle">${info.twofa ? 'Turn 2FA off' : 'Turn 2FA on'}</button></div>
</div>
<p class="muted" style="margin-top:14px">Change 2FA or unlink from WhatsApp with .2fa and .unlinkaccount. Send .profile in the bot to see your full card.</p>
<form id="o" style="margin-top:16px"><button>Sign out</button></form><div id="msg" class="msg"></div>`,
  `document.getElementById('toggle').onclick=async()=>{const on=${info.twofa ? 'false' : 'true'};const r=await post('/api/2fa',{on});say(r.msg);if(r.ok)location.reload();};
document.getElementById('o').onsubmit=async e=>{e.preventDefault();await post('/api/logout',{});location.href='/';};`, 'account');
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
    sendHtml(res, accountPage(accounts.publicInfo(store, acc), playerCard(store, acc)));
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

module.exports = { serve, page, handler, makeHandler, playerCard };
