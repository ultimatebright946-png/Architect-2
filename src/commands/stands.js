'use strict';
// Stand commands ported from the old bot's origin.js: standawaken, standcreate, changestand, mystand, standinfo.
// Names already in the table are reported in `skipped` and left alone.
const stands = require('../game/stands');
const personalKit = require('../game/personal_kit');

function addStandCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);
  const usageCreate = 'standcreate name | type | ability1 | ability2 | ability3 | ability4';

  add(['standawaken'], ({ store, sender, args }) => {
    const p = me(store, sender);
    // Each player only sees and may choose their own three stands (see game/personal_kit).
    const options = personalKit.standOptions(p.id);
    const roster = options.map((r) => '• ' + r.name).join('\n');
    if (!args.length) return `Your stands, choose once, forever:\n${roster}\n\n.standawaken <name>\nOr .standcreate`;
    if (stands.holds(p)) return `You already have *${stands.standOf(p).name}*. A stand is forever.`;
    const r = stands.findRoster(args.join(' '));
    if (!r || !options.some((o) => o.name === r.name)) return `That stand is not one of yours.\nYour stands:\n${roster}`;
    const card = stands.award(p, r.name, r.type, r.abilities);
    store.save();
    return stands.cardText(card);
  });

  add(['standcreate'], ({ store, sender, args }) => {
    const p = me(store, sender);
    if (stands.holds(p)) return `You already have *${stands.standOf(p).name}*. A stand is forever.`;
    const parsed = stands.parseCustom(args.join(' '));
    if (!parsed) return '.' + usageCreate;
    const card = stands.award(p, parsed.name, parsed.type, parsed.abilities);
    store.save();
    return stands.cardText(card);
  });

  // Creator only: replace your stand with a new one, same format as standcreate.
  add(['changestand'], ({ store, sender, args, isOwner }) => {
    if (!isOwner) return '🔒 Only the Creator can change a stand.';
    const parsed = stands.parseCustom(args.join(' '));
    if (!parsed) return '.changestand name | type | ability1 | ability2 | ability3 | ability4';
    const p = me(store, sender);
    delete p.stand;
    delete p.standCard;
    const card = stands.award(p, parsed.name, parsed.type, parsed.abilities);
    store.save();
    return stands.cardText(card);
  });

  add(['mystand', 'standinfo'], ({ store, sender }) => {
    const text = stands.standText(me(store, sender));
    return text || 'No stand yet. Send .standawaken or .standcreate';
  });

  return { skipped };
}

module.exports = { addStandCommands };
