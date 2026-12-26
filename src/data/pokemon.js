// Pokemon catalogue for the bot. Each player can own and fight with them.
const POKEMON = [
  { id: 'emberfox', name: 'Emberfox', type: 'fire', rarity: 'common', base: { str: 6, agi: 5, int: 4, vit: 4, def: 3 } },
  { id: 'tidalray', name: 'Tidalray', type: 'water', rarity: 'common', base: { str: 4, agi: 6, int: 5, vit: 4, def: 4 } },
  { id: 'thornling', name: 'Thornling', type: 'grass', rarity: 'common', base: { str: 4, agi: 4, int: 5, vit: 6, def: 4 } },
  { id: 'voltpup', name: 'Voltpup', type: 'lightning', rarity: 'uncommon', base: { str: 6, agi: 8, int: 4, vit: 3, def: 3 } },
  { id: 'glacierwyrm', name: 'Glacierwyrm', type: 'ice', rarity: 'rare', base: { str: 7, agi: 5, int: 7, vit: 6, def: 6 } },
  { id: 'shadowmane', name: 'Shadowmane', type: 'shadow', rarity: 'rare', base: { str: 8, agi: 9, int: 5, vit: 4, def: 4 } },
  { id: 'aurorastag', name: 'Aurorastag', type: 'light', rarity: 'epic', base: { str: 9, agi: 8, int: 9, vit: 8, def: 7 } },
  { id: 'voidserpent', name: 'Voidserpent', type: 'void', rarity: 'legendary', base: { str: 12, agi: 10, int: 12, vit: 10, def: 10 } },
];

const CATCH_CHANCE = { common: 0.6, uncommon: 0.4, rare: 0.2, epic: 0.1, legendary: 0.03 };

function getPokemon(id) {
  return POKEMON.find((p) => p.id === id) || null;
}

// Pick a wild Pokemon, weighted toward commoner rarities.
function rollWild(rng = Math.random) {
  const weights = { common: 50, uncommon: 25, rare: 15, epic: 7, legendary: 3 };
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let r = rng() * total;
  let picked = 'common';
  for (const [rarity, w] of Object.entries(weights)) {
    if ((r -= w) < 0) { picked = rarity; break; }
  }
  const pool = POKEMON.filter((p) => p.rarity === picked);
  return pool[Math.floor(rng() * pool.length)];
}

module.exports = { POKEMON, CATCH_CHANCE, getPokemon, rollWild };
