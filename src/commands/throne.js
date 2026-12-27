'use strict';
// The Second Throne (Zarkiel), dungeon throws, and the monarch rankings. Ported from the old bot's commands/throne.js.
//   .setsecondthrone @player     Creator only: the player becomes Zarkiel (one at a time)
//   .removesecondthrone          Creator only
//   .throwdungeon @player [time] Creator or Zarkiel: the player becomes a dungeon fighter
//   .releasedungeon @player      Creator or Zarkiel
// Time: 30s, 10m, 2h, 3d, 1w, 2mon, 1yrs. No time means until released.
// The dungeon flag is recorded on the player. Combat does not halve their stats yet (see the summary).
const court = require('../game/court');
const monarchs = require('../game/monarchs');
const hunter = require('../game/hunter');
const { findPlayer } = require('./court');

const UNITS = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000, mon: 2592000000, yrs: 31536000000, y: 31536000000 };
// "10m" -> milliseconds, or 0 when it is not a valid duration.
function parseDuration(text) {
  const m = String(text || '').trim().toLowerCase().match(/^(\d+)(s|m|h|d|w|mon|yrs|y)$/);
  if (!m) return 0;
  const n = Number(m[1]);
  return n > 0 ? n * UNITS[m[2]] : 0;
}
function humanDuration(ms) {
  const days = Math.round(ms / 86400000);
  if (days >= 1) return `${days} day${days === 1 ? '' : 's'}`;
  const hours = Math.round(ms / 3600000);
  if (hours >= 1) return `${hours} hour${hours === 1 ? '' : 's'}`;
  return `${Math.max(1, Math.round(ms / 60000))} minute(s)`;
}

function addThroneCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const onlyCreator = (fn) => (ctx) => (ctx.isOwner ? fn(ctx) : '🔒 Only the Creator can do that.');
  const creatorOrZarkiel = (fn) => (ctx) => (court.isKing(ctx.store, me(ctx)) || ctx.isOwner ? fn(ctx) : '🔒 Only the Creator and Zarkiel can do that.');
  const afterTarget = (ctx) => ctx.args.filter((a) => !String(a).startsWith('@')).slice(ctx.target ? 0 : 1).join(' ').trim();

  add(['setsecondthrone'], onlyCreator((ctx) => {
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: .setsecondthrone @player';
    if (court.isRealCreatorId(t.id)) return 'The Creator cannot take the Second Throne.';
    ctx.store.data.secondThrone = t.id;
    ctx.store.save();
    return `👑 *${t.name}* now holds the Second Throne as *Zarkiel*. Zarkiel has the Creator's powers.`;
  }));

  add(['removesecondthrone'], onlyCreator((ctx) => {
    if (!ctx.store.data.secondThrone) return 'The Second Throne is already empty.';
    ctx.store.data.secondThrone = null;
    ctx.store.save();
    return 'The Second Throne is empty. Zarkiel has been removed.';
  }));

  add(['throwdungeon'], creatorOrZarkiel((ctx) => {
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: .throwdungeon @player [time]\nTime: 30s, 10m, 2h, 3d, 1w, 2mon, 1yrs. No time means until released.';
    if (court.isRealCreatorId(t.id)) return 'The Creator cannot be thrown into a dungeon.';
    const txt = afterTarget(ctx);
    let ms = 0;
    if (txt) {
      ms = parseDuration(txt);
      if (!ms) return 'I did not understand the time. Use 30s, 10m, 2h, 3d, 1w, 2mon or 1yrs.';
    }
    const now = ctx.now || Date.now();
    t.dungeonThrow = { until: ms ? now + ms : 0, by: me(ctx).name, at: now };
    ctx.store.save();
    return `🌀 *${t.name}* has been thrown into a dungeon. They are a dungeon fighter ${ms ? 'for ' + humanDuration(ms) : 'until released'}.`;
  }));

  add(['releasedungeon'], creatorOrZarkiel((ctx) => {
    const t = findPlayer(ctx, ctx.args[0]);
    if (!t) return 'Use: .releasedungeon @player';
    if (!t.dungeonThrow) return `${t.name} is not in a dungeon.`;
    delete t.dungeonThrow;
    ctx.store.save();
    return `🚪 *${t.name}* has been released from the dungeon.`;
  }));

  // Every Monarch and Ruler, ranked by power from strongest to weakest.
  add(['monarchboard', 'rulerboard', 'monarchleaderboard'], (ctx) => {
    const rows = Object.values(ctx.store.data.players)
      .filter((p) => p.seat)
      .map((p) => ({ p, title: monarchs.SEAT_TITLES[p.seat - 1], power: hunter.power(p) }))
      .sort((a, b) => b.power - a.power);
    if (!rows.length) return 'No Monarchs or Rulers have been appointed yet.';
    return '👑 *MONARCH & RULER RANKINGS* (strongest to weakest)\n\n' +
      rows.map((r, i) => `${i + 1}. ${r.p.name} · ${r.title} · power ${r.power}`).join('\n');
  });

  return { skipped };
}

module.exports = { addThroneCommands, parseDuration };
