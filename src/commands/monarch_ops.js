'use strict';
// Monarch operations, ported from the old bot's commands/monarch.js: .summonarmy, .control and .worldevent.
// Only the Owner or someone who holds a seat (Monarch or Ruler) can use them. The Owner is the bot owner (OWNER_NUMBER).
const monarchs = require('../game/monarchs');
const realm = require('../game/realm');
const dungeons = require('../game/dungeons');
const btg = require('../game/btg');
const { SEAT_TITLES } = require('../data/universes');

const SUBS = ['seal', 'unseal', 'cleanse', 'revive', 'reset'];
const SEAL_MS = 10 * 60 * 1000;
const DOUBLE_XP_MS = 2 * 60 * 60 * 1000;
const MANA_TIDE_BTG = 500;
const world = { xpBoostUntil: 0 }; // read by game/xp.js through xpBoostActive()

const xpBoostActive = (now = Date.now()) => now < world.xpBoostUntil;

function isStaff(ctx, perm) {
  const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
  return Boolean(ctx.isOwner) || realm.staff(p) || Boolean(perm && (p.auth || []).includes(perm));
}
// perm: the authority a delegated player needs (see .grantauthority).
const staffOnly = (fn, perm) => (ctx) => (isStaff(ctx, perm) ? fn(ctx) : '🔒 Only a Monarch, a Ruler or the Owner can do that.');
const ownerOnly = (fn) => (ctx) => (ctx.isOwner ? fn(ctx) : '🔒 Only the Owner can do that.');

function seatTitleOf(ctx) {
  const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
  const n = monarchs.seatNumberOf(p);
  return n ? SEAT_TITLES[n - 1] : 'The Owner';
}

function addMonarchOpsCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const findTarget = (ctx) => {
    const { findPlayer } = require('./court');
    return findPlayer(ctx, ctx.args[0]);
  };

  add(['summonarmy'], staffOnly((ctx) => {
    const title = seatTitleOf(ctx);
    return `「${title.toUpperCase()}」\n\n${ctx.sender.name} summons the army. The shadows stand ready.`;
  }, 'possess'));

  add(['control'], staffOnly((ctx) => {
    const words = ctx.args.map((a) => String(a).toLowerCase());
    const sub = words.find((w) => SUBS.includes(w)) || '';
    const now = ctx.now || Date.now();
    if (words[0] === 'dungeon') {
      const id = String(ctx.args[1] || '');
      const act = String(ctx.args[2] || '').toLowerCase();
      const d = dungeons.active(ctx.store, now).find((x) => x.id === id);
      if (!d) return 'Use: .control dungeon <id> remove|extend';
      if (act === 'remove') { d.expires = 0; ctx.store.save(); return `🌀 Dungeon ${id} closed.`; }
      if (act === 'extend') { d.expires += 3600000; ctx.store.save(); return `🌀 Dungeon ${id} extended by 1 hour.`; }
      return 'Use: .control dungeon <id> remove|extend';
    }
    const t = findTarget({ ...ctx, args: ctx.args.filter((a) => String(a).toLowerCase() !== sub) });
    if (!t || !sub) {
      return 'Use: .control @player seal|unseal|cleanse|revive|reset\n.control dungeon <id> remove|extend';
    }
    if (realm.staff(t) && !ctx.isOwner) return 'You cannot control another Monarch.';
    if (sub === 'seal') t.pvpBlockedUntil = now + SEAL_MS;
    if (sub === 'unseal' || sub === 'cleanse') t.pvpBlockedUntil = 0;
    if (sub === 'revive') { const r = realm.revive(t, ctx.store.player(ctx.sender.id, ctx.sender.name), true); if (!r.ok) return r.msg; }
    if (sub === 'reset') { t.pvpBlockedUntil = 0; t.dead = null; delete t.dungeonThrow; t.lockedUntil = 0; }
    ctx.store.save();
    return `🜲 ${sub.toUpperCase()} applied to ${t.name}.`;
  }, 'control'));

  add(['worldevent', 'event'], staffOnly((ctx) => {
    const k = String(ctx.args[0] || '').toLowerCase();
    const now = ctx.now || Date.now();
    if (k === 'doublexp') {
      world.xpBoostUntil = now + DOUBLE_XP_MS;
      ctx.store.data.world = { ...(ctx.store.data.world || {}), xpBoostUntil: world.xpBoostUntil };
      ctx.store.save();
      return '「WORLD EVENT」\n\n*DOUBLE XP* is active for 2 hours. Hunt, hunters.';
    }
    if (k === 'invasion') {
      const d = dungeons.spawn(ctx.store, 'S', ctx.chat && ctx.group ? (ctx.group.name || 'this group') : 'a private pocket', now);
      ctx.store.save();
      return d ? `「WORLD EVENT: INVASION」\n\nAn S-Rank dungeon has opened. Enter with *.enter ${d.id}*.` : 'Could not open the dungeon.';
    }
    if (k === 'manatide') {
      let n = 0;
      Object.values(ctx.store.data.players).forEach((p) => { btg.grant(p, MANA_TIDE_BTG, 'event', 'Mana tide', now); n += 1; });
      ctx.store.save();
      return `「WORLD EVENT」\n\n*MANA TIDE*: ${n} hunter(s) received ${MANA_TIDE_BTG} BTG.`;
    }
    return 'Events: doublexp, invasion, manatide\nUse: .worldevent <doublexp|invasion|manatide>';
  }, 'grant'));

  return { skipped };
}

module.exports = { addMonarchOpsCommands, xpBoostActive };
