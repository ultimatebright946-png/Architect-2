'use strict';
// Guild commands ported from the old bot's commands/guild.js and the treasury commands in commands/extra.js.
// `.guild` with a subcommand is handled by guildHub, which the existing .guild command in extra.js also calls.
// Names already in the table are reported in `skipped` and left alone.
const guilds = require('../game/guilds');

const P = '.';

// .guild [list|join|leave|create|invite|accept|reject|kick|donate|bank|open|close|motto|activity|war] ...
function guildHub(ctx) {
  const { store, sender, target, args } = ctx;
  const me = store.player(sender.id, sender.name);
  const [sub, ...rest] = args;
  const text = rest.join(' ');
  const finish = (r) => {
    if (r.ok) store.save();
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  };

  if (!sub || sub === 'info') return myGuild(store, me);
  if (sub === 'list') return listText(store);
  if (sub === 'join') return finish(guilds.join(store, me, text));
  if (sub === 'leave') return finish(guilds.leave(store, me));
  if (sub === 'create') {
    const m = /^(.+?)(?:\s+\[?([A-Za-z0-9]{2,5})\]?)?$/.exec(text);
    return finish(m && m[2] ? guilds.create(store, me, m[1], m[2]) : guilds.create(store, me, text));
  }
  if (sub === 'invite') return finish(guilds.invite(store, me, target ? store.player(target.id, target.name) : null));
  if (sub === 'accept') return finish(guilds.accept(store, me));
  if (sub === 'reject') return finish(guilds.reject(store, me));
  if (sub === 'kick') return finish(guilds.kick(store, me, target ? store.player(target.id, target.name) : null));
  if (sub === 'donate') return finish(guilds.deposit(store, me, args[1]));
  if (sub === 'open' || sub === 'close') return finish(guilds.setOpen(store, me, sub === 'open'));
  if (sub === 'motto') return finish(guilds.setMotto(store, me, text));
  if (sub === 'activity') {
    const g = guilds.mine(store, me);
    if (!g) return '🏰 You are not in a guild.';
    const a = (g.log || []).slice(-15).reverse();
    return a.length ? '📜 *Guild activity*\n' + a.map((e) => '• ' + e.text).join('\n') : '📜 No activity yet.';
  }
  if (sub === 'war') {
    const key = text.toLowerCase();
    return finish(guilds.war(store, me, key, (id) => store.player(id).stats.str));
  }
  return `Usage: ${P}guild [list|join|leave|create|invite|accept|reject|kick|donate|open|close|motto|activity|war]`;
}

function myGuild(store, me) {
  const g = guilds.mine(store, me);
  if (!g) return `🏰 You are not in a guild.\n${P}guilds to list · ${P}joinguild <name> · ${P}createguild <name> [TAG]`;
  return guildCard(store, g);
}

function guildCard(store, g) {
  const i = guilds.info(store, g);
  return `🏰 *${i.name}* [${i.tag}] Lv${i.level}\n` +
    (i.motto ? `_${i.motto}_\n` : '') +
    `👑 Master: ${i.owner}\n👥 ${i.members} members · XP ${i.xp} · Bank ${i.bank} BTG\n` +
    `${i.open ? '🔓 Open' : '🔒 Closed'}\nTop: ${i.top.map((t) => `${t.name} (Lv${t.level})`).join(', ') || '-'}`;
}

function listText(store) {
  const all = guilds.list(store).slice(0, 15);
  if (!all.length) return '🏰 No guilds yet. Found one with .createguild <name> [TAG]';
  return '🏰 *Guilds*\n' + all.map((g) => `• [${g.tag}] *${g.name}* Lv${g.level} — ${g.members} members${g.open ? '' : ' 🔒'}`).join('\n');
}

function addGuildCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const act = (fn) => (ctx) => {
    const r = fn(ctx);
    if (r && r.ok !== undefined) {
      if (r.ok) ctx.store.save();
      return (r.ok ? '✅ ' : '❌ ') + r.msg;
    }
    return r;
  };
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const targetOf = (ctx) => (ctx.target ? ctx.store.player(ctx.target.id, ctx.target.name) : null);

  add(['guilds', 'guildlist'], (ctx) => listText(ctx.store));
  add(['createguild', 'guildcreate'], act((ctx) => {
    const text = ctx.args.join(' ');
    const m = /^(.+?)(?:\s+\[?([A-Za-z0-9]{2,5})\]?)?$/.exec(text);
    return m && m[2] ? guilds.create(ctx.store, me(ctx), m[1], m[2]) : guilds.create(ctx.store, me(ctx), text);
  }));
  add(['joinguild', 'guildjoin'], act((ctx) => guilds.join(ctx.store, me(ctx), ctx.args.join(' '))));
  add(['leaveguild', 'guildleave'], act((ctx) => guilds.leave(ctx.store, me(ctx))));
  add(['guildinfo', 'myguild'], (ctx) => {
    if (ctx.args.length) {
      const f = guilds.find(ctx.store, ctx.args.join(' '));
      return f ? guildCard(ctx.store, f.g) : '❌ Guild not found.';
    }
    return myGuild(ctx.store, me(ctx));
  });
  add(['guildmembers'], (ctx) => {
    const g = guilds.mine(ctx.store, me(ctx));
    if (!g) return '❌ You are not in a guild.';
    const names = guilds.memberNames(ctx.store, g).sort((a, b) => b.level - a.level).slice(0, 50);
    return `👥 *${g.name}*\n` + names.map((u) => `${u.id === g.master ? '👑 ' : '• '}${u.name} Lv${u.level}`).join('\n');
  });
  add(['guilddonate'], act((ctx) => guilds.deposit(ctx.store, me(ctx), ctx.args[0])));
  add(['guildinvite'], act((ctx) => guilds.invite(ctx.store, me(ctx), targetOf(ctx))));
  add(['guildaccept'], act((ctx) => guilds.accept(ctx.store, me(ctx))));
  add(['guildreject'], act((ctx) => guilds.reject(ctx.store, me(ctx))));
  add(['guildkick'], act((ctx) => guilds.kick(ctx.store, me(ctx), targetOf(ctx))));
  add(['guildtop'], (ctx) => {
    const all = guilds.list(ctx.store).sort((a, b) => b.xp - a.xp).slice(0, 10);
    if (!all.length) return '🏆 No guilds yet.';
    return '🏆 *TOP GUILDS*\n' + all.map((g, i) => `${i + 1}. ${g.name} Lv${g.level} · ${g.xp} XP`).join('\n');
  });

  // Treasury: the bank is funded by donations and paid out by the master.
  add(['guildbank', 'gbank'], (ctx) => {
    const g = guilds.mine(ctx.store, me(ctx));
    if (!g) return '❌ Join a guild first.';
    return `🏦 *GUILD BANK · ${g.name}*\nBalance: ${g.bank || 0} BTG\nDeposit: ${P}guilddeposit <amount>\nWithdraw (master): ${P}guildwithdraw <amount>`;
  });
  add(['guilddeposit', 'gdeposit'], act((ctx) => guilds.deposit(ctx.store, me(ctx), ctx.args[0])));
  add(['guildwithdraw', 'gwithdraw'], act((ctx) => guilds.withdraw(ctx.store, me(ctx), ctx.args[0])));

  return { skipped };
}

module.exports = { addGuildCommands, guildHub };
