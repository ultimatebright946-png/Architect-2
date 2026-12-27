'use strict';
// Division and army-war commands ported from the old bot (commands/extras2.js and commands/armywar.js).
// Logic lives in src/game/divisions.js and src/game/armywar.js. Names already in the table are left alone.
// .accept and .decline are wrapped so an army challenge is answered first, then the PvP challenge as before.
const D = require('../game/divisions');
const war = require('../game/armywar');

function addWarCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const save = (ctx, r) => { ctx.store.save(); return r.msg; };

  add(['divisions'], (ctx) => D.show(me(ctx)));
  add(['dcreate'], (ctx) => save(ctx, D.create(me(ctx), ctx.args.join(' '))));
  add(['dassign'], (ctx) => save(ctx, D.assign(me(ctx), ctx.args[0], Number(ctx.args[1]))));
  add(['dmerge'], (ctx) => save(ctx, D.merge(me(ctx), ctx.args[0], ctx.args[1])));
  add(['dsplit'], (ctx) => save(ctx, D.split(me(ctx), ctx.args[0], Number(ctx.args[1]))));
  add(['drename'], (ctx) => save(ctx, D.rename(me(ctx), ctx.args[0], ctx.args.slice(1).join(' '))));

  // .d1 forward, .d2 siege ... During an army war the same command is that turn's order.
  for (let n = 1; n <= D.MAX_DIVISIONS; n++) {
    const key = 'd' + n;
    add([key], (ctx) => {
      const p = me(ctx);
      if (war.inWar(p)) {
        const r = war.turnOrder(ctx.store, p, key, ctx.args[0]);
        ctx.store.save();
        return r;
      }
      return save(ctx, D.order(p, key, ctx.args[0], ctx.args[1]));
    });
  }

  add(['armywar', 'shadowwar'], (ctx) => {
    const p = me(ctx);
    const t = ctx.target ? ctx.store.player(ctx.target.id, ctx.target.name) : null;
    const r = war.challenge(ctx.store, p, t, ctx.now || Date.now());
    return r.msg;
  });

  add(['armystatus', 'warstatus'], (ctx) => war.status(ctx.store, me(ctx)));

  // Wrap accept / decline: an army challenge is answered first, otherwise the existing PvP handler runs.
  const origAccept = table.accept;
  if (origAccept) {
    table.accept = (ctx) => {
      const r = war.accept(ctx.store, me(ctx), ctx.now || Date.now());
      if (r) { ctx.store.save(); return r.msg; }
      return origAccept(ctx);
    };
  }
  const origDecline = table.decline;
  if (origDecline) {
    table.decline = (ctx) => {
      const r = war.decline(me(ctx));
      if (r) return r.msg;
      return origDecline(ctx);
    };
  }

  return { skipped };
}

module.exports = { addWarCommands };
