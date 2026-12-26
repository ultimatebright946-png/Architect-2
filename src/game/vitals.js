// HP and MP. Max values come from stats; HP and MP refill at the start of every duel and after each battle.
function maxHp(p) {
  return 100 + (p.stats?.vit || 0) * 10;
}

function maxMp(p) {
  return 50 + (p.stats?.int || 0) * 5;
}

// Make sure a player has hp/mp fields, starting full if they are missing.
function ensure(p) {
  if (p.hp == null) p.hp = maxHp(p);
  if (p.mana == null) p.mana = maxMp(p);
  return p;
}

// Full refill, used at the start of each duel and after each battle.
function refill(p) {
  p.hp = maxHp(p);
  p.mana = maxMp(p);
  return p;
}

module.exports = { maxHp, maxMp, ensure, refill };
