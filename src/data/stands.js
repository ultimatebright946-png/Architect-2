// Stands: a hunter's awakened ability. A player holds at most one.
const STANDS = [
  { id: 'chaos_genesis', name: 'Chaos Genesis', power: 'S', ability: 'Creates a short-lived chaos field that scrambles enemy agility.' },
  { id: 'void_attack', name: 'Void Attack', power: 'A', ability: 'Strikes through shields, ignoring part of the target DEF.' },
  { id: 'universal_authority', name: 'Universal Authority', power: 'SS', ability: 'Pressures nearby foes, lowering their STR.' },
  { id: 'domain_expansion', name: 'Domain Expansion', power: 'SSS', ability: 'Creates a domain that weakens everyone inside it except the owner.' },
  { id: 'vaporise', name: 'Vaporise', power: 'B', ability: 'Turns a target to mist, dodging one attack.' },
  { id: 'destiny_alteration', name: 'Destiny Alteration', power: 'A', ability: 'Rerolls one failed roll per fight.' },
  { id: 'meteor_fate', name: 'Meteor Fate', power: 'S', ability: 'Calls a meteor that hits one target hard.' },
  { id: 'planet_clash', name: 'Planet Clash', power: 'SS', ability: 'A heavy blow that stuns the target briefly.' },
];

function getStand(id) {
  return STANDS.find((s) => s.id === id) || null;
}

module.exports = { STANDS, getStand };
