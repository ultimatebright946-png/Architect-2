'use strict';
// Dungeon item commands from the old bot: dungeons, minerals, sell, weapons, forge, equip.
// Entering and fighting dungeons waits for the combat engine.
const dungeons = require('../game/dungeons');
const hunter = require('../game/hunter');

function addDungeonCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['dungeons'], ({ store }) => {
    const list = dungeons.active(store);
    if (!list.length) return 'No dungeons are open right now.';
    return list.map((d) => {
      const r = dungeons.findRank(d.rank);
      const hours = Math.max(0, Math.round((d.expires - Date.now()) / 3600000));
      return `${d.id} · ${r.name} · ${r.env} · ${hours}h left · needs level ${r.req}`;
    }).join('\n');
  });

  add(['minerals'], ({ store, sender }) => {
    const h = hunter.hunterOf(me(store, sender));
    return [`Mana Stones: ${h.stones || 0}`, dungeons.mineralText(h.minerals || {})].join('\n');
  });

  add(['sell'], ({ store, sender, args }) => {
    const p = me(store, sender);
    const r = dungeons.sell(p, args[0], args[1]);
    if (r.ok) store.save();
    return (r.ok ? '' : '❌ ') + r.msg;
  });

  add(['weapons'], ({ store, sender }) => {
    const h = hunter.hunterOf(me(store, sender));
    const owned = h.weapons || [];
    const lines = dungeons.WEAPONS.map((w) => {
      const mine = owned.some((x) => x.id === w.id) ? ' ✅' : '';
      const cost = w.cost ? Object.keys(w.cost).map((k) => `${k === 'stones' ? 'stones' : k} ${w.cost[k]}`).join(', ') : 'relic (cannot be forged)';
      return `${w.name} [${w.rarity}] +${w.atk}${mine} · ${cost}`;
    });
    return lines.join('\n');
  });

  add(['forge'], ({ store, sender, args }) => {
    const p = me(store, sender);
    const r = dungeons.forge(p, args.join(' '));
    if (r.ok) store.save();
    return (r.ok ? '' : '❌ ') + r.msg;
  });

  add(['equip', 'wield', 'equipweapon'], ({ store, sender, args }) => {
    const p = me(store, sender);
    const r = dungeons.equip(p, args.join(' '));
    if (r.ok) store.save();
    return (r.ok ? '' : '❌ ') + r.msg;
  });

  return { skipped };
}

module.exports = { addDungeonCommands };
