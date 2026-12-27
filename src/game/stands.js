'use strict';
// Stand logic ported from the old bot's origin.js. A player holds at most one stand, forever.
// Built-in catalogue stands are stored as their id (player.stand = 'chaos_genesis').
// Roster and custom stands are stored as a full card on player.standCard, with player.stand = 'custom'.
const { getStand } = require('../data/stands');

const BUDGET = 400;
const STAT_KEYS = ['Power', 'Speed', 'Range', 'Durability', 'Precision'];
const CUSTOM = 'custom';
const MAX_FIELD = 40;

// The roster a player can take with .standawaken <name>.
const ROSTER = [
  { name: 'Star Platinum', type: 'Close range', abilities: ['Ora Rush', 'Precision Jab', 'Star Finger', 'Time Stop'] },
  { name: 'The World', type: 'Close range', abilities: ['Muda Rush', 'Knife Volley', 'Road Roller', 'Time Stop'] },
  { name: 'Crazy Diamond', type: 'Close range', abilities: ['Dora Rush', 'Restore', 'Trap Rebuild', 'Shard Shot'] },
  { name: 'Gold Experience', type: 'Close range', abilities: ['Life Giver', 'Sense Overload', 'Vine Bind', 'Seven Page Muda'] },
  { name: 'Killer Queen', type: 'Close range', abilities: ['First Bomb', 'Sheer Heart Attack', 'Air Bomb', 'Bites the Dust'] },
  { name: 'Stone Free', type: 'Utility', abilities: ['String Lash', 'String Net', 'Stitch Up', 'Mobius Guard'] },
];

// Every stand shares the same stat budget, so a custom one cannot be overpowered.
function rollStats(rng = Math.random) {
  const w = STAT_KEYS.map(() => 1 + rng());
  const sum = w.reduce((a, b) => a + b, 0);
  const s = w.map((x) => Math.floor((x / sum) * BUDGET));
  s[0] += BUDGET - s.reduce((a, b) => a + b, 0);
  return Object.fromEntries(STAT_KEYS.map((k, i) => [k, s[i]]));
}

function cardText(card) {
  return `👊 *${card.name}* (${card.type})\n` +
    STAT_KEYS.map((k) => `${k}: ${card.stats[k]}`).join('\n') + '\n\n' +
    card.abilities.map((a, i) => `${i + 1}. ${a}`).join('\n');
}

// The stand a player holds, as a card, or null. Works for all three kinds.
function standOf(p) {
  if (!p || !p.stand) return null;
  if (p.stand === CUSTOM) return p.standCard || null;
  const s = getStand(p.stand);
  if (!s) return null;
  return { name: s.name, type: `Power ${s.power}`, abilities: [s.ability], stats: null, catalogue: true };
}

// Text for .stand / .mystand / .standinfo.
function standText(p) {
  const s = standOf(p);
  if (!s) return null;
  if (s.catalogue) return `*${s.name}* (${s.power || s.type})\n${s.abilities[0]}`;
  return cardText(s);
}

function holds(p) {
  return !!p.stand;
}

// Give a roster or custom stand. Caller has checked holds(p) unless it is changestand.
function award(p, name, type, abilities) {
  p.stand = CUSTOM;
  p.standCard = { name, type, abilities, stats: rollStats(), level: 0 };
  return p.standCard;
}

function findRoster(name) {
  const q = String(name || '').trim().toLowerCase();
  return ROSTER.find((r) => r.name.toLowerCase() === q) || null;
}

// Parses "name | type | a1 | a2 | a3 | a4". Returns null when the shape is wrong.
function parseCustom(text) {
  const parts = String(text || '').split('|').map((x) => x.trim()).filter(Boolean);
  if (parts.length !== 6 || parts.some((x) => x.length > MAX_FIELD)) return null;
  return { name: parts[0], type: parts[1], abilities: parts.slice(2) };
}

module.exports = { ROSTER, BUDGET, rollStats, cardText, standOf, standText, holds, award, findRoster, parseCustom };
