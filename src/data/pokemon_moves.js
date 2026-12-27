'use strict';
// Moves for each Pokemon in the catalogue (src/data/pokemon.js), used by .pc1-.pc4 in a duel. Ported in spirit from the old bot's DEX.
// Each move: name, mana cost, cooldown in rounds, and the share of attack damage it deals.
const MOVES = {
  emberfox: [['Ember', 6, 1, 0.12], ['Fire Fang', 8, 2, 0.16], ['Flame Burst', 12, 3, 0.22], ['Inferno Dive', 18, 4, 0.3]],
  tidalray: [['Water Gun', 6, 1, 0.12], ['Bubble Slash', 8, 2, 0.16], ['Tidal Wave', 12, 3, 0.22], ['Hydro Pump', 18, 4, 0.3]],
  thornling: [['Vine Whip', 6, 1, 0.12], ['Razor Leaf', 8, 2, 0.16], ['Thorn Storm', 12, 3, 0.22], ['Solar Beam', 18, 4, 0.3]],
  voltpup: [['Thunder Shock', 6, 1, 0.12], ['Quick Attack', 7, 1, 0.1], ['Spark Bite', 10, 2, 0.18], ['Thunderbolt', 16, 4, 0.28]],
  glacierwyrm: [['Frost Breath', 8, 2, 0.14], ['Ice Shard', 10, 2, 0.18], ['Blizzard', 14, 3, 0.24], ['Glacial Crown', 20, 5, 0.34]],
  shadowmane: [['Shadow Claw', 8, 2, 0.14], ['Night Shade', 10, 2, 0.18], ['Shadow Ball', 14, 3, 0.24], ['Abyssal Howl', 20, 5, 0.34]],
  aurorastag: [['Light Ray', 10, 2, 0.16], ['Dawn Strike', 12, 2, 0.2], ['Aurora Beam', 16, 3, 0.26], ['Radiant Judgement', 24, 5, 0.38]],
  voidserpent: [['Void Bite', 12, 2, 0.2], ['Rift Coil', 16, 3, 0.26], ['Event Horizon', 22, 4, 0.34], ['Void Cataclysm', 30, 6, 0.46]],
};
const STARTERS = ['emberfox', 'tidalray', 'thornling'];

module.exports = { MOVES, STARTERS };
