'use strict';
// Pokemon party commands: catch, party, switch, starter and the partner moves .pc1-.pc4. Ported from the old bot's extras2.js and personal.js.
// The collection is p.pokemon (see .hunt). The party is p.party: up to 6 positions into that collection, with p.active the one out.
const { getPokemon, rollWild, CATCH_CHANCE } = require('../data/pokemon');
const { MOVES, STARTERS } = require('../data/pokemon_moves');
const battle = require('../game/battle');
const personalKit = require('../game/personal_kit');
const powers = require('./powers');

const CATCH_COOLDOWN_MS = 60 * 1000;
const PARTY_MAX = 6;

function addPokemonPartyCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);
  const nameOf = (entry) => getPokemon(entry.species).name;
  const partyOf = (p) => (p.party = p.party || []);
  const activeEntry = (p) => {
    const slot = partyOf(p)[p.active || 0];
    return slot === undefined ? null : p.pokemon[slot] || null;
  };

  add(['catch'], (ctx) => {
    const p = me(ctx);
    const now = ctx.now || Date.now();
    if (partyOf(p).length >= PARTY_MAX) return `Your party is full (${PARTY_MAX}). Use .party to see it.`;
    const wait = CATCH_COOLDOWN_MS - (now - (p.lastCatch || 0));
    if (wait > 0) return `Try again in ${Math.ceil(wait / 1000)}s.`;
    p.lastCatch = now;
    const roll = ctx.rng || Math.random;
    const wild = rollWild(roll);
    if (roll() >= CATCH_CHANCE[wild.rarity]) return `A wild *${wild.name}* appeared and got away.`;
    p.pokemon.push({ species: wild.id, caughtAt: now });
    const index = p.pokemon.length - 1;
    if (!partyOf(p).length) p.active = 0;
    partyOf(p).push(index);
    ctx.store.save();
    return `🐾 You caught *${wild.name}* (${wild.rarity})!`;
  });

  add(['party'], (ctx) => {
    const p = me(ctx);
    if (!p.pokemon.length) return 'No Pokemon yet. Try .hunt or .catch';
    if (!partyOf(p).length) return 'Your party is empty. Use .choosepokemon to pick a starter.';
    return partyOf(p).map((slot, i) => `${i === (p.active || 0) ? '▶️ ' : ''}${i + 1}. ${nameOf(p.pokemon[slot])}`).join('\n');
  });

  add(['switch'], (ctx) => {
    const p = me(ctx);
    const i = Number(ctx.args[0]) - 1;
    if (!partyOf(p)[i] && partyOf(p)[i] !== 0) return 'Use .switch <1-6>. See .party';
    if (i === (p.active || 0)) return 'That one is already out.';
    if (battle.fightOf(p.id)) return 'You cannot switch during a fight yet. Finish the fight first.';
    p.active = i;
    ctx.store.save();
    return `🔁 Go, ${nameOf(activeEntry(p))}!`;
  });

  add(['choosepokemon', 'starter'], (ctx) => {
    const p = me(ctx);
    if (p.starter || partyOf(p).length) return 'You already have a partner. Use .catch for more.';
    // Each player has one starter of their own (see game/personal_kit). Only that one can be taken.
    const own = personalKit.starterFor(p.id);
    const pick = String(ctx.args.join(' ')).trim().toLowerCase();
    if (!pick) return `Your starter is *${getPokemon(own).name}*. Use .choosepokemon ${getPokemon(own).name}`;
    const id = pick === own || getPokemon(own).name.toLowerCase() === pick ? own : null;
    if (!id) return `That is not your starter. Your starter is *${getPokemon(own).name}*.`;
    p.pokemon.push({ species: id, caughtAt: Date.now(), starter: true });
    p.starter = id;
    p.party = [p.pokemon.length - 1];
    p.active = 0;
    ctx.store.save();
    return `🐾 *${getPokemon(id).name}* is your partner.`;
  });

  // .pc1-.pc4: the partner uses one of its four moves in a duel. Outside a duel it says so.
  [1, 2, 3, 4].forEach((n) => add([`pc${n}`], (ctx) => {
    const p = me(ctx);
    const entry = activeEntry(p);
    if (!entry) return 'No Pokemon yet. Send .choosepokemon or .catch';
    const move = (MOVES[entry.species] || [])[n - 1];
    if (!move) return 'That move does not exist for this Pokemon.';
    const [moveName, mp, cd, pct] = move;
    const skill = { name: `${nameOf(entry)} ${moveName}`, mp, cd, pct };
    const act = powers.getDuelAct && powers.getDuelAct();
    if (!act) return 'Duels are not available right now.';
    const r = act(ctx.store, ctx.sender, { type: 'seat', skill });
    if (r === null) return `🐾 ${skill.name} needs an enemy. Start a duel (.pvp @player) and use it there.`;
    return r;
  }));

  return { skipped };
}

module.exports = { addPokemonPartyCommands };
