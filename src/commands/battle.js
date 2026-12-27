'use strict';
// Battle commands ported from the old bot: fight (hunt), fightstatus and the turn moves.
// Names already used elsewhere are skipped. The old PvP duel is not here yet.
const battle = require('../game/battle');
const vitals = require('../game/vitals');
const records = require('../game/records');
const guildwar = require('../game/guildwar');
const btg = require('../game/btg');

const MOVES = ['punch', 'kick', 'slash', 'parry', 'dodge', 'jump', 'block', 'counter', 'charge', 'skill', 'ultimate', 'retreat', 'finish'];

function addBattleCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['fight', 'hunt1'], ({ store, sender }) => {
    const r = battle.startHunt(me(store, sender));
    if (r.ok) store.save();
    return r.text;
  });

  add(['fightstatus', 'battlestatus'], ({ store, sender }) => {
    const f = battle.fightOf(sender.id);
    return f ? 'Your fight is in progress. Use a move, e.g. .punch' : 'You are not in a fight.';
  });

  // PvP: these replace the older duel commands (pvp, accept, decline) for the battle engine.
  const refillBoth = (store, r) => {
    if (!r || !r.done || !r.winnerId) return;
    const won = store.data.players[r.winnerId];
    if (won) { records.bump(won, 'wins'); records.bump(won, 'pvpWins'); btg.earnFromPlay(won, 1); }
    [r.winnerId, r.loserId].forEach((id) => {
      const q = store.data.players[id];
      if (q) { vitals.refill(q); q.statuses = []; }
    });
  };
  // After a duel ends, a guild war matchup may be recorded and the next one starts. Returns the text to append.
  const warNote = (store, r) => {
    if (!r || !r.done || !r.winnerId) return '';
    const out = guildwar.onDuelEnd(store, r.winnerId, r.loserId);
    return out ? `\n\n${out.text}` : '';
  };
  const lookup = (store) => (id) => store.data.players[id];

  table.pvp = ({ store, sender, target }) => {
    if (!target) return 'Tag a hunter: .pvp @player';
    const r = battle.challenge(store.player(sender.id, sender.name), store.player(target.id, target.name));
    if (r.ok) store.save();
    return r.msg;
  };
  table.accept = ({ store, sender }) => {
    const r = battle.accept(store.player(sender.id, sender.name), lookup(store));
    if (r.ok) store.save();
    return r.ok ? r.text : r.msg;
  };
  table.decline = ({ store, sender }) => battle.decline(store.player(sender.id, sender.name)).msg;

  // .attack is a basic attack (the same as .punch). .forfeit ends the fight; in a duel the other player wins.
  table.attack = ({ store, sender }) => {
    const r = battle.act(store.player(sender.id, sender.name), 'punch', '');
    refillBoth(store, r);
    const note = warNote(store, r);
    store.save();
    return r.text + note;
  };
  const coreForfeit = table.forfeit;          // the existing forfeit, used when no fight is running
  table.forfeit = (ctx) => {
    const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
    if (!battle.fightOf(p.id)) return coreForfeit(ctx);
    const r = battle.forfeit(p);
    if (r.result) refillBoth(ctx.store, r.result);
    const note = r.result ? warNote(ctx.store, r.result) : '';
    ctx.store.save();
    return r.ok ? r.text + note : r.msg;
  };

  MOVES.forEach((move) => {
    add([move], ({ store, sender, args }) => {
      const r = battle.act(me(store, sender), move, args.join(' '));
      refillBoth(store, r);
      const note = warNote(store, r);
      store.save();
      return r.text + note;
    });
  });

  return { skipped };
}

module.exports = { addBattleCommands, MOVES };
