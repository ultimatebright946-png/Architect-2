// Simple JSON-backed store. Swap for a real DB later without touching commands.
const fs = require('fs');
const path = require('path');

function createStore(file) {
  let data = { players: {}, gates: {}, pokemon: {}, transfers: [], nextTransferId: 1, universes: {}, guilds: {} };
  if (file && fs.existsSync(file)) {
    try {
      data = { ...data, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (e) {
      throw new Error(`Could not read store at ${file}: ${e.message}`);
    }
  }
  return {
    data,
    file,
    save() {
      if (!file) return;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data, null, 2));
    },
    player(id, name = 'Hunter') {
      if (!data.players[id]) {
        data.players[id] = {
          id,
          name,
          rank: 'E',
          level: 1,
          xp: 0,
          coins: 0,
          btg: 0,
          gems: 0,
          stats: { str: 5, agi: 5, int: 5, vit: 5, def: 5 },
          stand: null,
          pokemon: [],
          activeDebuffs: [],
          zone: { x: 0, y: 0 },
          privacy: { hidden: true, shown: [] }, // profile fields the owner chose to show
        };
      }
      return data.players[id];
    },
  };
}

module.exports = { createStore };
