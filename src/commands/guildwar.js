'use strict';
// Guild war commands: .guildwars <guild> @fighters..., .guildwars accept @fighters..., .guildwars (status).
// Old names .gwars, .guildwar and .gwar also work.
const guildwar = require('../game/guildwar');

function addGuildWarCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['guildwars', 'gwars', 'guildwar', 'gwar'], ({ store, sender, chat, args, mentions, now }) => {
    const master = me(store, sender);
    const sub = String(args[0] || '').toLowerCase();
    if (!args.length) return guildwar.status(store, chat, now);
    if (sub === 'accept') {
      const r = guildwar.accept(store, chat, master, mentions, now);
      if (!r.ok) return `❌ ${r.msg}`;
      store.save();
      const first = guildwar.startNext(store, guildwar.activeWar(store, chat));
      return `${guildwar.render(store, guildwar.activeWar(store, chat), now)}${first ? `\n\n${first}` : ''}`;
    }
    const name = args.filter((a) => !a.startsWith('@')).join(' ');
    const r = guildwar.declare(store, chat, master, name, mentions, now);
    if (r.ok) store.save();
    return r.ok ? r.msg : `❌ ${r.msg}`;
  });

  return { skipped };
}

module.exports = { addGuildWarCommands };
