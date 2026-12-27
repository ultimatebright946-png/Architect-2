'use strict';
// Consumables sold for BTG (replaces the old bot's Yul shop). Prices are proposals; adjust here.
const CONSUMABLES = [
  { id: 'lifeblood', name: 'Lifeblood', emoji: '🧪', btg: 3, desc: 'Restores all your HP.', use: 'heal' },
  { id: 'soultonic', name: 'Soultonic', emoji: '🔵', btg: 2, desc: 'Restores all your mana.', use: 'mana' },
  { id: 'xpscroll', name: 'XP Scroll', emoji: '📜', btg: 10, desc: 'Grants 400 XP.', use: 'xp' },
  { id: 'speed', name: 'Speed Boost', emoji: '⚡', btg: 2, desc: 'Halves the next miner run.', use: 'speed' },
];

const find = (id) => CONSUMABLES.find((c) => c.id === String(id || '').toLowerCase());

module.exports = { CONSUMABLES, find };
