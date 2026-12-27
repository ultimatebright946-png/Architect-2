'use strict';
// Court commands ported from the old bot (commands/roles.js, commands/staff.js): hierarchy, queen, throne, titles,
// monarch appointments, exile, pardon, warnings, modlist, revive / raise, fallen, and broadcast / bc.
// Logic lives in src/game/court.js. Names already in the table are left alone.
const court = require('../game/court');
const realm = require('../game/realm');
const monarchs = require('../game/monarchs');
const outbox = require('../game/outbox');

const BC_LIMIT = 1000;
const BC_GAP_MS = 120000;
const BC_DELAY_MS = Number(process.env.BROADCAST_DELAY_MS) || 2000;

// Finds a player by mention, by number, or by name.
function findPlayer(ctx, token) {
  if (ctx.target) return ctx.store.player(ctx.target.id, ctx.target.name);
  const raw = String(token || '').trim();
  if (!raw) return null;
  const n = raw.replace(/\D/g, '');
  if (n.length >= 6) {
    const hit = ctx.store.data.players[n + '@s.whatsapp.net'];
    if (hit) return hit;
  }
  const byName = Object.values(ctx.store.data.players).find((p) => String(p.name || '').toLowerCase() === raw.toLowerCase());
  return byName || null;
}

function addCourtCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const isOwner = (ctx) => Boolean(ctx.isOwner) || court.isKing(ctx.store, me(ctx));
  const canModerate = (ctx) => court.canModerate(ctx.store, me(ctx), Boolean(ctx.isOwner));
  const denyStaff = 'Only the King, the Queen and the Monarchs may use this command.';
  const denyKing = 'Only the Creator may appoint Monarchs or change court titles.';
  const label = (ctx, p) => { const r = court.info(ctx.store, p); return `${r.icon} ${r.title}`; };
  const rest = (ctx) => ctx.args.slice(ctx.target ? 0 : 1).join(' ').trim();

  add(['hierarchy'], (ctx) => {
    const lines = court.hierarchy().map((r, i) => `${i + 1}. ${r.icon} *${r.title}* — ${r.desc}`);
    return `⚜️ *THE IMPERIAL HIERARCHY*\n\n${lines.join('\n')}\n\nYour standing: *${label(ctx, me(ctx))}*`;
  });

  add(['setqueen', 'crownqueen'], (ctx) => {
    if (!isOwner(ctx)) return denyKing;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: setqueen @player';
    const r = court.setQueen(ctx.store, t, me(ctx));
    return (r.ok ? '👸 ' : '❌ ') + r.msg;
  });

  add(['removequeen', 'dethrone'], (ctx) => {
    if (!isOwner(ctx)) return denyKing;
    return '👸 ' + court.setQueen(ctx.store, null, me(ctx)).msg;
  });

  add(['throne', 'royals', 'king', 'queen'], (ctx) => {
    const all = Object.values(ctx.store.data.players);
    const king = all.find((p) => court.isKing(ctx.store, p));
    const queen = all.find((p) => court.isQueen(p));
    return `👑 *THE THRONE*\n\nKing: *${king ? king.name : 'the Creator'}*\nQueen: *${queen ? queen.name : 'vacant'}*`;
  });

  add(['title', 'mytitle'], (ctx) => {
    const t = findPlayer(ctx, ctx.args[0]) || me(ctx);
    const warns = t.warns ? `\nWarnings: ${t.warns}` : '';
    return `⚜️ *${t.name}*\nStanding: *${label(ctx, t)}*${court.isExiled(t) ? '\nStatus: ACCESS SUSPENDED' : ''}${warns}`;
  });

  add(['mod'], (ctx) => {
    if (!isOwner(ctx)) return denyKing;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: mod @player [seat number] (the player takes that seat).';
    const squad = Number(ctx.args[ctx.target ? 0 : 1]);
    const seat = Number.isInteger(squad) && squad >= 1 ? squad : null;
    const r = court.setMonarch(ctx.store, t, true, me(ctx), seat);
    return (r.ok ? '🎗️ ' : '❌ ') + r.msg;
  });

  add(['unmod'], (ctx) => {
    if (!isOwner(ctx)) return denyKing;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: unmod @player or unmod <player number or name>.';
    const r = court.setMonarch(ctx.store, t, false, me(ctx));
    return (r.ok ? '⬇️ ' : '❌ ') + r.msg;
  });

  add(['settitle'], (ctx) => {
    if (!isOwner(ctx)) return denyKing;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: settitle @player <noble|knight|citizen|peasant>.';
    const title = ctx.args[ctx.target ? 0 : 1];
    const r = court.setTitle(ctx.store, t, title, me(ctx));
    return (r.ok ? '⚜️ ' : '❌ ') + r.msg;
  });

  add(['exile'], (ctx) => {
    if (!canModerate(ctx)) return denyStaff;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: exile @player [reason].';
    const r = court.exile(ctx.store, t, me(ctx), rest(ctx), Boolean(ctx.isOwner));
    return (r.ok ? '⛓️ ' : '❌ ') + r.msg;
  });

  add(['pardon'], (ctx) => {
    if (!canModerate(ctx)) return denyStaff;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: pardon @player.';
    const r = court.pardon(ctx.store, t, me(ctx), Boolean(ctx.isOwner));
    return (r.ok ? '🕊️ ' : '❌ ') + r.msg;
  });

  add(['warnplayer'], (ctx) => {
    if (!canModerate(ctx)) return denyStaff;
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: warnplayer @player [reason].';
    const r = court.warn(ctx.store, t, me(ctx), rest(ctx), Boolean(ctx.isOwner));
    return (r.ok ? '⚠️ ' : '❌ ') + r.msg;
  });

  add(['warnings'], (ctx) => {
    if (!canModerate(ctx)) return denyStaff;
    const t = findPlayer(ctx, ctx.args[0]) || me(ctx);
    const hist = (t.modHistory || []).filter((x) => /^warning/.test(x.action)).slice(-10);
    const rows = hist.length ? hist.map((x) => `• ${new Date(x.at).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })} — ${x.reason}`).join('\n') : 'No recorded warnings.';
    return `⚠️ *Warnings — ${t.name}*\nTotal: *${t.warns || 0}*\n${rows}`;
  });

  add(['modlist'], (ctx) => {
    if (!canModerate(ctx)) return 'Only the Creator and the Monarchs can see the staff list.';
    const rows = monarchs.SEAT_TITLES.map((title, i) => {
      const h = monarchs.holderOf(ctx.store, i + 1);
      return `${i + 1}. 🜲 ${title} — ${h ? '*' + h.name + '*' : '_vacant_'}`;
    });
    const filled = monarchs.SEAT_TITLES.filter((_, i) => monarchs.holderOf(ctx.store, i + 1)).length;
    return `🜲 *MONARCHS & RULERS* (${filled}/${monarchs.MAX_SEAT})\n${rows.join('\n')}\n\n👑 The Creator: owner`;
  });

  add(['revive', 'raise'], (ctx) => {
    const actor = me(ctx);
    if (!(ctx.isOwner || actor.seat)) {
      return '🔒 Only a *Monarch*, a *Ruler* or the *Creator* can revive the fallen.';
    }
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: .revive @player';
    const r = realm.revive(t, actor, Boolean(ctx.isOwner));
    ctx.store.save();
    return r.ok ? r.msg : '❌ ' + r.msg;
  });

  add(['fallen'], (ctx) => {
    if (!canModerate(ctx)) return '🔒 Only the Creator and the Monarchs/Rulers can see the fallen.';
    const dead = Object.values(ctx.store.data.players).filter((p) => realm.isDead(p, ctx.now || Date.now()));
    if (!dead.length) return '✨ Nobody is dead right now.';
    return `💀 *THE FALLEN* (${dead.length})\n` + dead.slice(0, 40).map((p) => `• ${p.name}${p.dead.where ? ' in ' + p.dead.where : ''}`).join('\n') + '\n\nRevive: .revive @player';
  });

  // Sends an announcement to every group the bot has seen. Spaced out so WhatsApp does not flag the number.
  add(['broadcast', 'bc'], (ctx) => {
    if (!canModerate(ctx)) return '🔒 Only the *Creator* and the *Monarchs/Rulers* can broadcast.';
    const text = ctx.args.join(' ').trim();
    if (!text) return 'Use: .broadcast <message>\nSends your announcement to every group the bot is in.';
    if (text.length > BC_LIMIT) return `❌ Keep it under ${BC_LIMIT} characters (yours: ${text.length}).`;
    const actor = me(ctx);
    const now = ctx.now || Date.now();
    if (!ctx.isOwner && now - (actor.bcLast || 0) < BC_GAP_MS) {
      return `⏳ Wait ${Math.ceil((BC_GAP_MS - (now - actor.bcLast)) / 1000)}s between broadcasts.`;
    }
    const groups = Object.keys(ctx.store.data.chats || {}).filter((j) => j.endsWith('@g.us'));
    if (!groups.length) return 'The bot has not seen any groups yet.';
    actor.bcLast = now;
    const who = ctx.isOwner ? '👑 The Creator' : (actor.seat ? '🜲 ' + monarchs.SEAT_TITLES[actor.seat - 1] : 'Staff');
    const msg = `📣 *system announcement*\n${text}\n— ${who} *${actor.name}*`;
    groups.forEach((g, i) => {
      outbox.later(new Promise((r) => setTimeout(r, i * BC_DELAY_MS)).then(() => ({ chat: g, message: { text: msg } })));
    });
    ctx.store.data.broadcasts = (ctx.store.data.broadcasts || []).concat([{ t: now, by: actor.id, n: groups.length, text: text.slice(0, 200) }]).slice(-50);
    ctx.store.save();
    return `📣 Broadcasting to *${groups.length}* groups (about ${Math.ceil(groups.length * BC_DELAY_MS / 1000)}s).`;
  });

  return { skipped };
}

module.exports = { addCourtCommands, findPlayer };
