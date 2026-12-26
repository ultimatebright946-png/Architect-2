// Skill catalogue. Skills are mana-costed abilities, discovered the same way as spells.
// Names and numbers are placeholders I wrote; send me your own list and I'll replace these.
const SKILLS = [
  { n: 1, name: 'Shadow Dash', mana: 10, effect: 'speed', power: 0.1 },
  { n: 2, name: 'Iron Skin', mana: 15, effect: 'def', power: 0.15 },
  { n: 3, name: 'Blood Focus', mana: 20, effect: 'crit', power: 0.12 },
  { n: 4, name: 'Mana Surge', mana: 25, effect: 'mana', power: 0.3 },
  { n: 5, name: 'Battle Cry', mana: 30, effect: 'str', power: 0.2 },
  { n: 6, name: 'Phantom Guard', mana: 35, effect: 'shield', power: 0.25 },
  { n: 7, name: 'Gale Strike', mana: 40, effect: 'damage', power: 0.22 },
  { n: 8, name: 'Night Sight', mana: 20, effect: 'reveal', power: 0 },
  { n: 9, name: 'Soul Drain', mana: 45, effect: 'drain', power: 0.18 },
  { n: 10, name: 'Sovereign Will', mana: 70, effect: 'buff', power: 0.4 },
];

function getSkill(n) {
  return SKILLS.find((s) => s.n === Number(n)) || null;
}

module.exports = { SKILLS, getSkill };
