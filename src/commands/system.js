'use strict';
// System commands: daily quest, lore, version/host, Architect settings. Ported from the old bot's powers.js and hunter.js.
const os = require('os');
const { DAILY_QUEST, LORE } = require('../data/characters');
const btg = require('../game/btg');
const xp = require('../game/xp');
const { version } = require('../../package.json');

const MOODS = ['savage', 'cold', 'playful', 'calm'];
const PERSONALITY = 'The Architect is cold, intelligent and sarcastic. It speaks in short lines, like a game System. It never cruel about real life.';
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const dayOf = (ms) => new Date(ms + 3600000).toISOString().slice(0, 10); // Lagos time (UTC+1)

function hostName() {
  if (process.env.RENDER) return 'Render';
  if (process.env.VERCEL) return 'Vercel';
  if (process.env.RAILWAY_ENVIRONMENT) return 'Railway';
  return 'PC/VPS';
}

function addSystemCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  add(['dailyquest', 'dq'], (ctx) => {
    const p = me(ctx);
    const now = ctx.now || Date.now();
    const today = dayOf(now);
    const yesterday = dayOf(now - 86400000);
    const dq = p.dq || (p.dq = { streak: 0, last: null });
    if (String(ctx.args[0] || '').toLowerCase() !== 'complete') {
      return ['📜 *DAILY QUEST*', '「Getting Ready to Become Strong」', ...DAILY_QUEST.map((x) => '⬜ ' + x), '',
        dq.last === today ? `✅ Already completed today. Streak: ${dq.streak}` : 'Do them in real life, then send *.dailyquest complete*',
        'Skip a day and the streak breaks.'].join('\n');
    }
    if (dq.last === today) return '✅ You already completed today\'s quest. Come back tomorrow.';
    dq.streak = dq.last === yesterday ? dq.streak + 1 : 1;
    dq.last = today;
    const bonus = Math.min(dq.streak, 30);
    const gain = 60 + bonus * 8;
    const gold = 40 + bonus * 5;
    xp.grantXp(p, gain, now);
    btg.grant(p, gold, 'dailyquest', 'Daily quest', now);
    ctx.store.save();
    return `「QUEST COMPLETE」\n${DAILY_QUEST.join(', ')}\n\n✨ +${gain} XP · 🪙 +${gold} BTG\n🔥 Streak: ${dq.streak} day${dq.streak > 1 ? 's' : ''}${dq.streak >= 7 ? ' (the System is watching)' : ''}`;
  });

  add(['lore', 'sololeveling', 'sl'], (ctx) => {
    const q = slug(ctx.args.join(' '));
    const key = Object.keys(LORE).find((x) => q && (x === q || (slug(LORE[x][0]).indexOf(q) === 0)));
    if (!key) return `📖 *LORE*\nUse: .lore <name>\n${Object.keys(LORE).join(' · ')}`;
    return `📖 *${LORE[key][0].toUpperCase()}*\n${LORE[key][1]}`;
  });

  add(['version', 'host', 'whoami'], () => [
    '🖥️ *THIS COPY OF THE BOT*',
    `Version: ${version}`,
    `Host: ${hostName()} (${os.hostname()})`,
    `Uptime: ${Math.floor(process.uptime() / 60)} min`,
    'If two different answers come back, two copies are running. Stop the older one.',
  ].join('\n'));

  // .architect on|off|mood <m>|personality (group admins). .system / .systemstatus show the status.
  add(['architect'], (ctx) => {
    const sub = String(ctx.args[0] || '').toLowerCase();
    const chats = (ctx.store.data.architect = ctx.store.data.architect || {});
    if (!sub) return `🜏 *THE ARCHITECT*\nStatus: ONLINE\nHunters registered: ${Object.keys(ctx.store.data.players).length}\nAuto-speech here: ${chats[ctx.chat] ? (chats[ctx.chat].on ? 'ON' : 'OFF') + ' · mood ' + chats[ctx.chat].mood : 'OFF'}\n\n.architect on|off|mood <${MOODS.join('|')}>|personality`;
    if (sub === 'personality') return PERSONALITY;
    if (!ctx.group) return 'Group only.';
    if (!ctx.isOwner) return '🔒 Group admins only.';
    const cfg = chats[ctx.chat] || (chats[ctx.chat] = { on: false, mood: 'calm' });
    if (sub === 'on' || sub === 'off') {
      cfg.on = sub === 'on';
      ctx.store.save();
      return cfg.on ? '🜏 The Architect will now speak when it pleases.' : '🜏 The Architect falls silent. It is still watching.';
    }
    if (sub === 'mood') {
      const m = String(ctx.args[1] || '').toLowerCase();
      if (!MOODS.includes(m)) return `Moods: ${MOODS.join(', ')}`;
      cfg.mood = m;
      ctx.store.save();
      return `🎭 Mood set to *${m}*.`;
    }
    return '.architect on | off | mood <name> | personality';
  });

  add(['system', 'systemstatus'], (ctx) => [
    '🜏 *SYSTEM STATUS*',
    `Players: ${Object.keys(ctx.store.data.players).length}`,
    `Uptime: ${Math.floor(process.uptime() / 60)} min`,
    `Memory: ${Math.round(process.memoryUsage().rss / 1048576)} MB`,
    `Database: ${ctx.store.file ? 'saved to disk' : 'in memory only'}`,
  ].join('\n'));

  return { skipped };
}

module.exports = { addSystemCommands, MOODS };
