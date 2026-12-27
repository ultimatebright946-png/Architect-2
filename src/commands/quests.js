'use strict';
// Quest, travel and charm commands ported from the old bot's commands/quest.js.
// Logic lives in src/game/quests.js. Names already in the table are reported in `skipped` and left alone.
const quests = require('../game/quests');

function addQuestCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  // Every command needs the sender's player, which is created on first use.
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const now = (ctx) => ctx.now || Date.now();
  const rng = (ctx) => ctx.rng || Math.random;
  const done = (ctx, text) => { ctx.store.save(); return text; };

  add(['explore', 'ex'], (ctx) => {
    const p = me(ctx);
    return done(ctx, quests.explore(p, now(ctx), rng(ctx)));
  });

  add(['rest', 'camp', 'bench', 'spot'], (ctx) => {
    const p = me(ctx);
    return done(ctx, quests.rest(p, now(ctx)));
  });

  add(['map', 'zones'], (ctx) => {
    const p = me(ctx);
    if (ctx.args.length) return done(ctx, travelTo(ctx, p));
    return quests.mapText(p);
  });

  add(['travel'], (ctx) => {
    const p = me(ctx);
    if (!ctx.args.length) return 'Use: .travel <zone>  (see .map)';
    return done(ctx, travelTo(ctx, p));
  });

  add(['quests', 'quest', 'journal'], (ctx) => quests.journal(me(ctx)));

  add(['startquest'], (ctx) => {
    const p = me(ctx);
    if (!ctx.args[0]) return 'Use: .startquest q1  (see .quests)';
    const r = quests.accept(p, ctx.args[0]);
    return done(ctx, r.msg);
  });

  add(['abandon'], (ctx) => {
    const p = me(ctx);
    const r = quests.abandon(p, ctx.args[0]);
    return done(ctx, r.msg);
  });

  add(['artifacts'], (ctx) => quests.artifactsText(me(ctx)));

  // The old bot used .equip for charms. Here .equip already equips a weapon, so charms use .equipcharm.
  add(['equipcharm'], (ctx) => {
    const p = me(ctx);
    if (!ctx.args[0]) return 'Use: .equipcharm <charm>  (see .artifacts)';
    return done(ctx, quests.equipCharm(p, ctx.args[0]).msg);
  });

  add(['unequip'], (ctx) => {
    const p = me(ctx);
    if (!ctx.args[0]) return 'Use: .unequip <charm>  (see .artifacts)';
    return done(ctx, quests.unequipCharm(p, ctx.args[0]).msg);
  });

  add(['gear', 'equipment'], (ctx) => quests.gearText(me(ctx)));

  function travelTo(ctx, p) {
    const r = quests.travel(p, ctx.args.join(' '));
    return r.msg;
  }

  return { skipped };
}

module.exports = { addQuestCommands };
