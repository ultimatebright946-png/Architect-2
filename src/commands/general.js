'use strict';
// General commands ported from the old bot: help, ping, uptime, owner, ai/ask, joke, fact, quote, calc, dice,
// flip, 8ball, leaderboard, rank, guide, afk, support links, and a command count.
const general = require('../game/general');
const outbox = require('../game/outbox');
const ai = require('../ai');

const STARTED = Date.now();

function addGeneralCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);
  const link = (envName) => process.env[envName] || '';
  const linkReply = (label, envName) => (link(envName) ? `${label}: ${link(envName)}` : `${label} is not set yet.`);

  add(['help', 'howto', 'tutorial', 'start'], () => 'Type .menu to see every command. Start with .register <name>, then .profile, then .hunt.');
  add(['guide'], () => '📘 *GUIDE*\n1. .register <name>\n2. .profile to see your hunter\n3. .hunt to fight\n4. .daily and .work to earn BTG\n5. .menu for everything');

  add(['ping', 'alive'], () => '🏓 Pong! The Architect is awake.');
  add(['uptime', 'runtime'], () => `⏱️ Uptime: ${general.uptime((Date.now() - STARTED) / 1000)}`);
  add(['owner', 'creator'], () => (process.env.OWNER_NUMBER ? `👑 The Creator: wa.me/${process.env.OWNER_NUMBER}` : '👑 The Creator is not listed yet.'));

  add(['commands'], () => `${Object.keys(table).length} commands. Type .menu to see them.`);

  // .ask <question> - AI answer, sent when ready.
  add(['ai', 'chat', 'ask'], ({ chat, args }) => {
    const q = args.join(' ').trim();
    if (!q) return 'Use: .ask <question>';
    outbox.later(ai.reply(q).then((text) => ({ chat, message: { text } })));
    return '🤖 Thinking...';
  });

  add(['joke'], () => `😂 ${general.pick(general.JOKES)}`);
  add(['fact'], () => `📚 ${general.pick(general.FACTS)}`);
  add(['quote'], () => `💬 ${general.pick(general.QUOTES)}`);
  add(['calc', 'math'], ({ args }) => {
    const v = general.calc(args.join(' '));
    return v === null ? 'Use: .calc <sum>, e.g. .calc (12+3)*4. Only numbers and + - * / % ^ ( ) work.' : `🧮 = *${v}*`;
  });
  add(['dice', 'roll'], ({ args }) => {
    const d = general.dice(args[0]);
    return `🎲 d${d.n} → *${d.roll}*`;
  });
  add(['flip', 'coin'], () => `🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}!`);
  add(['8ball'], ({ args }) => (args.length ? `🎱 ${general.pick(general.EIGHT)}` : 'Ask a question: .8ball will it rain?'));

  add(['rank', 'exp', 'xp', 'level'], ({ store, sender }) => {
    const p = me(store, sender);
    return `🏅 *${p.name}* · Level ${p.level || 1} · XP ${p.xp || 0} · Rank ${p.rank || 'F'}`;
  });
  add(['top', 'leaderboard', 'lb'], (ctx) => (table.hunterboard ? table.hunterboard(ctx) : 'Leaderboard is not ready.'));

  // .afk [reason] - marks you as away. Your status shows up when someone tags you.
  add(['afk', 'away', 'brb'], ({ store, sender, args }) => {
    const p = me(store, sender);
    p.afk = { reason: args.join(' ').trim() || 'away', since: Date.now() };
    store.save();
    return `💤 ${p.name} is away: ${p.afk.reason}`;
  });

  add(['support'], () => linkReply('🛟 Support', 'SUPPORT_LINK'));
  add(['officialgc', 'group', 'community', 'communitygc'], () => linkReply('👥 Official group', 'OFFICIAL_GROUP_LINK'));
  add(['botgc'], () => linkReply('🤖 Bot group', 'BOT_GROUP_LINK'));

  return { skipped };
}

module.exports = { addGeneralCommands };
