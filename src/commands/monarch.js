'use strict';
// Monarch and ruler commands. The owner (Creator) appoints holders. Holders possess and release vessels.
// Names already used elsewhere are skipped, the same as the hunter commands.
const monarchs = require('../game/monarchs');
const { AUTHORITY } = require('../data/seat_authority');
const xp = require('../game/xp');

function addMonarchCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  // .setmonarch <seat 1-22> <player> - owner only. Moving a seat takes it from its last holder.
  add(['setmonarch', 'setruler'], ({ store, isOwner, args }) => {
    if (!isOwner) return 'Only the owner can appoint monarchs and rulers.';
    const n = Number(args[0]);
    const p = store.player(args[1], args[1]);
    const r = monarchs.appoint(store, n, p);
    if (r.ok) store.save();
    return r.msg;
  });

  // .monarchs - every seat and who holds it.
  add(['monarchs', 'rulers', 'seats'], ({ store }) => {
    const lines = monarchs.SEAT_TITLES.map((t, i) => {
      const h = monarchs.holderOf(store, i + 1);
      return `${i + 1}. ${t} - ${h ? h.name : 'vacant'}`;
    });
    return lines.join('\n');
  });

  // .seat <1-22> - one seat's holder and its skills.
  add(['seat'], ({ store, args }) => {
    const n = Number(args[0]);
    if (!monarchs.isSeat(n)) return `Usage: .seat <1-${monarchs.MAX_SEAT}>`;
    const h = monarchs.holderOf(store, n);
    return `${n}. ${monarchs.SEAT_TITLES[n - 1]} - ${h ? h.name : 'vacant'}`;
  });

  // .possess @player - a holder makes a hunter their vessel. It lasts until released.
  add(['possess'], ({ store, sender, isOwner, target }) => {
    if (!target) return 'Tag a hunter: .possess @player';
    const r = monarchs.possess(store, me(store, sender), store.player(target.id, target.name), isOwner);
    if (r.ok) { require('../game/eventlog').add(store, 'possess', target.name, sender.name, null); store.save(); }
    return r.msg;
  });

  // .release @player - the seat's holder (or the owner) frees a vessel.
  add(['release'], ({ store, sender, isOwner, target }) => {
    if (!target) return 'Tag a vessel: .release @player';
    const r = monarchs.release(store, me(store, sender), store.player(target.id, target.name), isOwner);
    if (r.ok) { require('../game/eventlog').add(store, 'release', target.name, sender.name, null); store.save(); }
    return r.msg;
  });

  // .vessels - everyone currently possessed.
  add(['vessels', 'possessed'], ({ store }) => {
    const list = monarchs.vessels(store);
    if (!list.length) return 'No vessels right now.';
    return list.map((p) => `${p.name} - ${monarchs.SEAT_TITLES[p.vessel.seat - 1]} (permanent until released)`).join('\n');
  });

  // Each seat's own authority command. The holder or a vessel of that seat (or the owner) can use it.
  // Bless and heal default to the user if no target is tagged.
  AUTHORITY.forEach((row) => {
    const seatTitle = monarchs.SEAT_TITLES[row.seat - 1];
    add([row.cmd], ({ store, sender, isOwner, target }) => {
      const me = me(store, sender);
      if (!isOwner && monarchs.seatNumberOf(me) !== row.seat) return `Only the ${seatTitle} can use that.`;
      const t = target ? store.player(target.id, target.name) : (row.fx === 'bless' || row.fx === 'heal' ? me : null);
      if (!t) return `Tag a target: .${row.cmd} @player`;
      if (t.seat && row.fx !== 'bless' && row.fx !== 'heal') return 'Another monarch or ruler cannot be touched by that.';
      const what = xp.applyAuthority(t, row.fx);
      store.save();
      return `${seatTitle} invokes .${row.cmd}.\n${t.name} ${what}.`;
    });
  });

  return { skipped };
}

module.exports = { addMonarchCommands };
