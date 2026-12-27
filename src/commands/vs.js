'use strict';
// Power comparison (.vs, .cc, .powerscale, .battlecard) and the duel aliases (.duel, .team, .4v4, .teamduel). Ported from the old bot's extras2.js and play.js.
// The 4v4 team rooms ran on the old website's real-time arena. The new bot has no arena yet, so .team / .4v4 / .teamduel say so.
const hunter = require('../game/hunter');
const { findPlayer } = require('./court');

function addVsCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['vs', 'cc', 'powerscale', 'battlecard'], (ctx) => {
    const me = ctx.store.player(ctx.sender.id, ctx.sender.name);
    const mine = hunter.power(me);
    const token = ctx.mentions && ctx.mentions[0] ? ctx.mentions[0] : (ctx.args.find((a) => /^@|^\d{6,}$/.test(a)) || ctx.args[0]);
    const other = token ? findPlayer(ctx, token) : null;
    if (!other) return `⚔️ ${me.name}: power ${mine}\nTag a player to compare. Example: .vs @player`;
    if (other.id === me.id) return 'Pick someone else to compare with.';
    const theirs = hunter.power(other);
    const total = mine + theirs || 1;
    const pct = Math.round((mine / total) * 100);
    return `⚔️ ${me.name} (${mine}) ${pct}%\n🆚 ${other.name} (${theirs}) ${100 - pct}%`;
  });

  add(['duel'], (ctx) => (table.pvp ? table.pvp(ctx) : 'Use .pvp @player'));

  add(['team', '4v4', 'teamduel'], () => [
    '🛡️ *4 vs 4 TEAM ROOMS*',
    'Team matches run in the real-time arena on the website. The new bot does not have that arena yet.',
    'For a one-on-one turn-based duel, use .pvp @player (or .duel @player).',
  ].join('\n'));

  return { skipped };
}

module.exports = { addVsCommands };
