// Spell catalogue. Costs are mana only. Players discover spells as they move (see game/discovery.js).
const SPELLS = [
  { n: 1, name: 'Ember Lash', element: 'fire', mana: 15, effect: 'damage', power: 0.12 },
  { n: 2, name: 'Frost Lance', element: 'ice', mana: 20, effect: 'slow', power: 0.1 },
  { n: 3, name: 'Thunder Veil', element: 'lightning', mana: 25, effect: 'stun', power: 0.1 },
  { n: 4, name: 'Shadow Step', element: 'shadow', mana: 20, effect: 'dodge', power: 0 },
  { n: 5, name: 'Stone Ward', element: 'earth', mana: 30, effect: 'shield', power: 0.3 },
  { n: 6, name: 'Tide Surge', element: 'water', mana: 35, effect: 'damage', power: 0.18 },
  { n: 7, name: 'Verdant Mend', element: 'nature', mana: 30, effect: 'heal', power: 0.25 },
  { n: 8, name: 'Void Nova', element: 'void', mana: 50, effect: 'area', power: 0.2 },
  { n: 9, name: 'Star Fall', element: 'light', mana: 60, effect: 'damage', power: 0.35 },
  { n: 10, name: 'Omega Burst', element: 'chaos', mana: 80, effect: 'damage', power: 0.5, oncePerFight: true },
];

function getSpell(n) {
  return SPELLS.find((s) => s.n === Number(n)) || null;
}

module.exports = { SPELLS, getSpell };
