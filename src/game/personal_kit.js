'use strict';
// Each player's own picks, chosen from the player's ID with sha256, so the same player always gets the same options
// and different players usually get different ones. Like .myskill, nothing is random at the moment of asking.
const crypto = require('crypto');
const { ROSTER } = require('./stands');
const { STARTERS } = require('../data/pokemon_moves');

// Picks n distinct items from the pool. The salt keeps different systems from drawing the same pattern.
function pickMany(pool, id, salt, n) {
  const digest = crypto.createHash('sha256').update(`${salt}:${String(id)}`).digest();
  const left = pool.slice();
  const out = [];
  for (let i = 0; out.length < Math.min(n, pool.length); i++) {
    const idx = digest.readUInt16BE((2 * i) % 30) % left.length;
    out.push(left.splice(idx, 1)[0]);
  }
  return out;
}

// The three stands this player may choose from with .standawaken.
const standOptions = (id) => pickMany(ROSTER, id, 'stand', 3);

// The one starter Pokémon this player gets from .choosepokemon.
const starterFor = (id) => pickMany(STARTERS, id, 'starter', 1)[0];

module.exports = { pickMany, standOptions, starterFor };
