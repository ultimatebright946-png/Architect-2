'use strict';
// Monarch and dungeon staff commands ported from the old bot: grantmonarch, removemonarch (removeruler, dismissmonarch),
// monarchinfo, possesslog (hunterlog), announce (systemmsg), spawndungeon (opengate, spawn), spawnboss (worldboss).
const monarchs = require('../game/monarchs');
const dungeons = require('../game/dungeons');
const eventlog = require('../game/eventlog');

function addMonarchAdminCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);
  // Staff: the Creator, or anyone holding a seat.
  const isStaff = (store, sender, isOwner) => isOwner || !!me(store, sender).seat;
  const deny = 'Staff only: the Creator or a monarch or ruler.';

  // .grantmonarch @player [seat] - Creator only. Without a seat, takes the first free one.
  add(['grantmonarch'], ({ store, isOwner, target, args }) => {
    if (!isOwner) return 'Only the Creator can seat a monarch or ruler.';
    if (!target) return 'Tag a player: .grantmonarch @player [seat]';
    const p = store.player(target.id, target.name);
    let n = parseInt(args.find((a) => /^\d+$/.test(a)), 10);
    if (!n) {
      const taken = new Set(Object.values(store.data.players).map((q) => q.seat).filter(Boolean));
      n = Array.from({ length: monarchs.MAX_SEAT }, (_, i) => i + 1).find((s) => !taken.has(s));
      if (!n) return 'Every seat is taken. Pick one: .grantmonarch @player <seat>';
    }
    const r = monarchs.appoint(store, n, p);
    if (r.ok) { eventlog.add(store, 'seat', p.name, 'Creator', n); store.save(); }
    return r.msg;
  });

  // .removemonarch @player - Creator only. Clears whatever seat the player holds.
  add(['removemonarch', 'removeruler', 'dismissmonarch'], ({ store, isOwner, target }) => {
    if (!isOwner) return 'Only the Creator can remove a monarch or ruler.';
    if (!target) return 'Tag a player: .removemonarch @player';
    const p = store.player(target.id, target.name);
    if (!p.seat) return `${p.name} holds no seat.`;
    const was = p.seat;
    p.seat = null;
    eventlog.add(store, 'unseat', p.name, 'Creator', was);
    store.save();
    return `${p.name} no longer holds ${monarchs.SEAT_TITLES[was - 1]}.`;
  });

  add(['monarchinfo'], (ctx) => (table.seat ? table.seat(ctx) : 'Use .seat <title>'));

  // .possesslog / .hunterlog - staff: recent seat and possession events.
  add(['possesslog', 'hunterlog'], ({ store, sender, isOwner }) => {
    if (!isStaff(store, sender, isOwner)) return deny;
    const rows = eventlog.recent(store, 15);
    if (!rows.length) return '📜 *SYSTEM LOG*\n\nNothing recorded yet.';
    return `📜 *SYSTEM LOG*\n\n${rows.map((x) => `${new Date(x.t).toISOString().slice(5, 16).replace('T', ' ')} ${x.k} ${x.to}${x.by ? ` by ${x.by}` : ''}${x.n ? ` (${x.n})` : ''}`).join('\n')}`;
  });

  // .announce <message> - staff: an official System announcement.
  add(['announce', 'systemmsg'], ({ store, sender, isOwner, args }) => {
    if (!isStaff(store, sender, isOwner)) return deny;
    const text = args.join(' ').trim();
    if (!text) return 'Use: .announce <message>';
    const seat = me(store, sender).seat;
    const by = seat ? monarchs.SEAT_TITLES[seat - 1] : 'The Creator';
    return `「SYSTEM ANNOUNCEMENT」\n\n${text}\n\n— ${by}`;
  });

  // .spawndungeon <rank> (opengate, spawn) - staff: open a gate in this group.
  add(['spawndungeon', 'opengate', 'spawn'], ({ store, sender, isOwner, args, chat, now }) => {
    if (!isStaff(store, sender, isOwner)) return deny;
    const rank = dungeons.findRank(args[0] || 'E');
    if (!rank) return `Ranks: ${dungeons.RANKS.map((r) => r.id).join(', ')}`;
    const where = chat ? 'this group' : 'a private pocket';
    const d = dungeons.spawn(store, rank, where, now);
    store.save();
    const hours = Math.round((d.expires - d.at) / 3600000);
    return `🌀 *A ${rank.name} gate has opened in ${where}!*\nEnvironment: ${rank.env}\nBoss: ${rank.boss}\nThe gate closes in ${hours} hours.`;
  });

  // .spawnboss <rank> (worldboss) - staff: a rank's boss breaks through.
  add(['spawnboss', 'worldboss'], ({ store, sender, isOwner, args, chat, now }) => {
    if (!isStaff(store, sender, isOwner)) return deny;
    const rank = dungeons.findRank(args[0] || 'S');
    if (!rank) return 'Use: .spawnboss <rank>';
    const where = chat ? 'this group' : 'a private pocket';
    dungeons.spawn(store, rank, where, now);
    store.save();
    return `「WORLD BOSS DETECTED」\n\n*${rank.boss}* has broken through in ${where}. Rank ${rank.name}.`;
  });

  return { skipped };
}

module.exports = { addMonarchAdminCommands };
