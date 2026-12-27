'use strict';
// Hunter Association commands ported from the old bot: .association, .nationalboard / .natboard / .countryboard,
// .greatest / .greatesthunter, .setcountry. Logic lives in src/game/association.js.
// Names already in the table are reported in `skipped` and left alone.
const assoc = require('../game/association');
const hunter = require('../game/hunter');

const fmt = (n) => Number(n).toLocaleString('en-US');

function addAssociationCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['association', 'hunterassociation', 'branch'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    const mine = assoc.countryOf(me, sender.id);
    const lines = [`Your branch: *${mine}*${assoc.greatestOf(store, me) ? ' 👑 Greatest Hunter' : ''}`, '', '*Top branches*'];
    assoc.branches(store).slice(0, 10).forEach((b, i) => {
      lines.push(`${i + 1}. ${b.country} (${b.count}) · ${b.greatest.name} ⚡${fmt(b.power)}`);
    });
    return lines.join('\n');
  });

  add(['nationalboard', 'natboard', 'countryboard'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const q = args.join(' ').trim() || assoc.countryOf(me, sender.id);
    const list = assoc.board(store, q, 10);
    if (!list.length) return `No hunters found in *${q}*.`;
    return [`🌍 *NATIONAL BOARD · ${q.toUpperCase()}*`].concat(
      list.map((x, i) => `${i + 1}. ${x.p.name} · Lv${x.p.level} · ${hunter.rankOf(x.p.level)} · ⚡${fmt(x.power)}`),
    ).join('\n');
  });

  add(['greatest', 'greatesthunter'], ({ store }) => {
    const bs = assoc.branches(store);
    if (!bs.length) return 'No hunters registered yet.';
    const w = bs[0];
    return [`👑 *GREATEST HUNTERS*`, `*World:* ${w.greatest.name} (${w.country}) ⚡${fmt(w.power)}`, '']
      .concat(bs.slice(0, 15).map((b) => `🇺🇳 ${b.country}: *${b.greatest.name}* ⚡${fmt(b.power)}`)).join('\n');
  });

  add(['setcountry'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const r = assoc.setCountry(me, args.join(' '));
    store.save();
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  });

  return { skipped };
}

module.exports = { addAssociationCommands };
