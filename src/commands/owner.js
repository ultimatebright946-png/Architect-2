'use strict';
// Owner tools, ported from the old bot's commands/owner.js and commands/staff.js. Every command here checks ctx.isOwner.
// "Yul" is the bot's BTG currency (the old bot's Yul). The Owner is the bot owner (OWNER_NUMBER), nobody else.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const btg = require('../game/btg');
const { grantXp } = require('../game/xp');
const { findPlayer } = require('./court');

const BACKUP_KEEP = 20;
const REPO = () => process.env.GITHUB_REPO || 'ultimatebright946-png/Architect-2';
const BRANCH = () => process.env.GITHUB_BRANCH || 'port-old-commands';
const PUSH_ENABLED = () => String(process.env.GITHUB_PUSH || '').toLowerCase() === 'on';
const fmt = (n) => Number(n).toLocaleString('en-US');

const ownerOnly = (fn) => (ctx) => (ctx.isOwner ? fn(ctx) : '🔒 Only the Owner can do that.');

// Amount is the first number; the player is the next token (a mention, a number or a name). No player means the Owner.
function parseGrant(ctx) {
  const amount = Math.floor(Number(ctx.args[0]));
  if (!(amount > 0)) return { amount: 0 };
  const rest = ctx.args.slice(1);
  const target = rest.length ? findPlayer({ ...ctx, args: rest }, rest[0]) : ctx.store.player(ctx.sender.id, ctx.sender.name);
  return { amount, target };
}

function backupDir(store) {
  const base = store.file ? path.dirname(store.file) : path.join(process.cwd(), 'data');
  return path.join(base, 'backups');
}

function writeBackup(store, reason = 'manual') {
  if (!store.file) return null;
  const dir = backupDir(store);
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(dir, `db-${stamp}-${reason}.json`);
  fs.writeFileSync(file, JSON.stringify(store.data, null, 2));
  const old = fs.readdirSync(dir).filter((f) => f.startsWith('db-') && f.endsWith('.json')).sort();
  old.slice(0, Math.max(0, old.length - BACKUP_KEEP)).forEach((f) => fs.unlinkSync(path.join(dir, f)));
  return file;
}

// Pushes the bot's own files to GitHub as a normal (non-force) push. Off unless GITHUB_PUSH=on and GITHUB_TOKEN are set.
function gitPush(message) {
  return new Promise((resolve) => {
    const token = process.env.GITHUB_TOKEN;
    if (!token) return resolve({ ok: false, msg: 'GITHUB_TOKEN is not set on the server.' });
    const cwd = path.join(__dirname, '..', '..');
    const run = (args) => new Promise((res, rej) => execFile('git', args, { cwd }, (err, out) => (err ? rej(err) : res(out))));
    const url = `https://x-access-token:${token}@github.com/${REPO()}.git`;
    (async () => {
      await run(['add', '-A', '--', '.', ':!.env', ':!.env.*', ':!auth', ':!data', ':!node_modules', ':!*.log']);
      await run(['-c', 'user.name=Architect 2', '-c', 'user.email=bot@architect.local', 'commit', '-m', message, '--allow-empty']);
      await run(['push', url, `HEAD:${BRANCH()}`]);
    })().then(
      () => resolve({ ok: true, msg: `Pushed to ${REPO()} (${BRANCH()}).` }),
      (e) => resolve({ ok: false, msg: `Push failed: ${String(e.message || e).replace(token, '***')}` }),
    );
  });
}

function addOwnerCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['dbstatus'], ownerOnly((ctx) => {
    const dir = ctx.store.file ? path.dirname(ctx.store.file) : '(in memory)';
    const backups = ctx.store.file && fs.existsSync(backupDir(ctx.store)) ? fs.readdirSync(backupDir(ctx.store)).length : 0;
    return [
      '🗄️ *Database*',
      `File: ${ctx.store.file || '(in memory)'}`,
      `Folder: ${dir}`,
      `Players: ${Object.keys(ctx.store.data.players).length}`,
      `Backups kept: ${backups}`,
      `Banned: ${Object.values(ctx.store.data.players).filter((p) => p.banned).length}`,
    ].join('\n');
  }));

  add(['backup'], ownerOnly((ctx) => {
    const f = writeBackup(ctx.store, 'manual');
    return f ? `✅ Backup written: ${path.basename(f)}` : '❌ Backup skipped (no database file is set).';
  }));

  add(['saveall', 'savedb'], ownerOnly((ctx) => {
    ctx.store.save();
    return '💾 Saved.';
  }));

  add(['ban'], ownerOnly((ctx) => {
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Player not found. Use: .ban @player';
    if (t.id === ctx.sender.id) return 'You cannot ban yourself.';
    t.banned = true;
    ctx.store.save();
    return `🚫 Banned ${t.name}. Their commands are ignored until you use .unban.`;
  }));

  add(['unban'], ownerOnly((ctx) => {
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Player not found. Use: .unban @player';
    t.banned = false;
    ctx.store.save();
    return `✅ Unbanned ${t.name}.`;
  }));

  add(['addyul', 'addgeo', 'addcurrency', 'addgold', 'addmoney'], ownerOnly((ctx) => {
    const { amount, target } = parseGrant(ctx);
    if (!amount) return 'Use: .addyul <amount> [player]. No player means yourself.';
    if (!target) return 'Player not found.';
    btg.grant(target, amount, 'owner-grant', 'Granted by the Owner');
    ctx.store.save();
    return `🪙 Added *${fmt(amount)}* Yul to *${target.name}*. Balance: ${fmt(target.btg || 0)} Yul`;
  }));

  add(['removeyul', 'takeyul'], ownerOnly((ctx) => {
    const { amount, target } = parseGrant(ctx);
    if (!amount) return 'Use: .removeyul <amount> [player]. No player means yourself.';
    if (!target) return 'Player not found.';
    const take = Math.min(amount, target.btg || 0);
    btg.grant(target, -take, 'owner-take', 'Removed by the Owner');
    ctx.store.save();
    return `➖ Removed *${fmt(take)}* Yul from *${target.name}*. Balance: ${fmt(target.btg || 0)} Yul`;
  }));

  add(['addxp'], ownerOnly((ctx) => {
    const { amount, target } = parseGrant(ctx);
    if (!amount) return 'Use: .addxp <amount> [player]. No player means yourself.';
    if (!target) return 'Player not found.';
    const before = target.level || 1;
    const ups = grantXp(target, amount, ctx.now || Date.now());
    ctx.store.save();
    return `✨ Added *${fmt(amount)}* XP to *${target.name}*. Level ${before} → *${target.level}*${ups ? ` (+${ups})` : ''}`;
  }));

  add(['removexp', 'takexp'], ownerOnly((ctx) => {
    const { amount, target } = parseGrant(ctx);
    if (!amount) return 'Use: .removexp <amount> [player]. No player means yourself.';
    if (!target) return 'Player not found.';
    target.xp = Math.max(0, (target.xp || 0) - amount);
    ctx.store.save();
    return `➖ Removed *${fmt(amount)}* XP from *${target.name}*. XP now ${fmt(target.xp)}.`;
  }));

  add(['github', 'gitpush', 'push'], ownerOnly(async (ctx) => {
    if (String(ctx.args[0] || '').toLowerCase() === 'status') {
      return [
        '🐙 *GitHub push*',
        `Repo: ${REPO()}`,
        `Branch: ${BRANCH()}`,
        `Enabled: ${PUSH_ENABLED() ? 'yes (GITHUB_PUSH=on)' : 'no. Set GITHUB_PUSH=on on Render to allow it.'}`,
        `Token: ${process.env.GITHUB_TOKEN ? 'set' : 'missing (set GITHUB_TOKEN)'}`,
        'Never uploaded: .env, auth, data, node_modules, logs.',
      ].join('\n');
    }
    if (!PUSH_ENABLED()) return '🔒 GitHub push is off. Set GITHUB_PUSH=on and GITHUB_TOKEN on Render, then try again.';
    const message = ctx.args.join(' ').trim() || 'Update from the Architect';
    const r = await gitPush(message);
    return r.ok ? `✅ ${r.msg}` : `❌ ${r.msg}`;
  }));

  return { skipped };
}

module.exports = { addOwnerCommands, writeBackup, parseGrant };
