'use strict';
// Dungeon commands the old bot had and the new bot did not: enter/raid, buydungeon, weapon sales and offers, and the
// aliases dungeon/gates, ores/materials, craft and armory. Ported from the old bot's dungeon.js and market.js.
const dungeons = require('../game/dungeons');
const battle = require('../game/battle');
const market = require('../game/market');

const PRIVATE_NAMES = { private: 'your private gate' };

function addDungeonExtraCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const visibleTo = (p, d) => !d.owner || d.owner === p.id;

  add(['dungeon', 'gates'], (ctx) => (table.dungeons ? table.dungeons(ctx) : 'Use .dungeons'));
  add(['ores', 'materials'], (ctx) => (table.minerals ? table.minerals(ctx) : 'Use .minerals'));
  add(['craft'], (ctx) => (table.forge ? table.forge(ctx) : 'Use .forge <weapon>'));
  add(['armory'], (ctx) => (table.weapons ? table.weapons(ctx) : 'Use .weapons'));

  add(['enter', 'raid'], (ctx) => {
    const p = me(ctx);
    const now = ctx.now || Date.now();
    const id = String(ctx.args[0] || '').toLowerCase();
    const open = dungeons.active(ctx.store, now).filter((d) => visibleTo(p, d));
    const d = id ? open.find((x) => x.id === id) : open[0];
    if (!d) return 'No such dungeon. See .dungeons';
    const why = dungeons.mayEnter(p, d);
    if (why) return `🚫 ${why}`;
    if (battle.fightOf(p.id, now)) return 'You are already in a fight. Finish it or .retreat.';
    const text = table.fight ? table.fight(ctx) : 'Use .fight';
    const fight = battle.fightOf(p.id, now);
    if (fight) fight.dungeon = d;
    ctx.store.save();
    return `🌀 *${d.rank}-Rank* gate (${d.where}). Clear it to be rewarded.\n${text}`;
  });

  add(['buydungeon'], (ctx) => {
    const p = me(ctx);
    const r = dungeons.findRank(ctx.args[0]);
    if (!r) return `Buy which rank? ${dungeons.RANKS.map((x) => x.id).join(', ')}\nPrice by rank: ${dungeons.RANKS.map((x) => `${x.id} ${dungeons.priceOf(x)}`).join(' · ')}`;
    const price = dungeons.priceOf(r);
    if ((p.level || 1) < r.req) return `🚫 You need level ${r.req} to buy a ${r.name} dungeon.`;
    if ((p.coins || 0) < price) return `💸 It costs ${price} Gold. You have ${p.coins || 0}.`;
    p.coins -= price;
    const d = dungeons.spawnPrivate(ctx.store, r, p.id, PRIVATE_NAMES.private, ctx.now || Date.now());
    ctx.store.save();
    return `🌀 Bought a private *${r.name}* for ${price} Gold.\nID: ${d.id} · Enter with *.enter ${d.id}*`;
  });

  add(['sellweapon'], (ctx) => {
    const p = me(ctx);
    const args = [...ctx.args];
    const mention = args.find((a) => /^@/.test(a));
    if (!args.length) {
      return `⚒️ *WEAPON PRICES* (selling to the System)\n${dungeons.WEAPONS.map((w) => `${w.name} — ${dungeons.weaponValue(w)} Gold`).join('\n')}\n\n.sellweapon <name>\n.sellweapon @player <name> <price>`;
    }
    if (!mention) {
      const r = market.sellToSystem(p, args.join(' '));
      if (r.ok) ctx.store.save();
      return r.ok ? `✅ ${r.msg}` : `❌ ${r.msg}`;
    }
    const price = args.pop();
    const { findPlayer } = require('./court');
    const buyer = findPlayer(ctx, mention);
    if (!buyer) return 'Player not found.';
    const name = args.filter((a) => !/^@/.test(a)).join(' ');
    const r = market.offer(p, buyer, name, price);
    return r.ok ? `✅ ${r.msg}` : `❌ ${r.msg}`;
  });

  add(['buyweapon'], (ctx) => {
    const r = market.accept(ctx.store, me(ctx));
    if (r.ok) ctx.store.save();
    return r.ok ? `✅ ${r.msg}` : `❌ ${r.msg}`;
  });

  add(['refuseweapon'], (ctx) => {
    const r = market.refuse(me(ctx));
    return r.ok ? `✅ ${r.msg}` : `❌ ${r.msg}`;
  });

  return { skipped };
}

module.exports = { addDungeonExtraCommands };
