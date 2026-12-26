// Combat: 1v1 duels (turn-based), 4-player free-for-all (pvp4), and Itarim boss fights.
// Duel damage is simple and deterministic, so it can be tested. Balance can change later.
const vitals = require('./vitals');
const honor = require('./honor');
const { getSpell } = require('../data/spells');
const { getArmour } = require('../data/armour');
const gates = require('./gates');

function attackOf(p) {
  return gates.effectiveStat(p, 'str');
}

function defenceOf(p) {
  const armour = p.armour ? getArmour(p.armour) : null;
  return gates.effectiveStat(p, 'def') + (armour ? armour.def : 0);
}

// Damage from a basic attack.
function basicDamage(attacker, defender) {
  return Math.max(1, Math.floor(attackOf(attacker) * 2 - defenceOf(defender) * 0.5));
}

// Damage or healing from a spell. Heal spells restore HP instead of hurting.
function spellEffect(caster, target, spell) {
  const intel = gates.effectiveStat(caster, 'int');
  if (spell.effect === 'heal') {
    const amount = Math.floor(vitals.maxHp(caster) * spell.power);
    caster.hp = Math.min(vitals.maxHp(caster), caster.hp + amount);
    return { kind: 'heal', amount };
  }
  if (spell.effect === 'shield' || spell.effect === 'dodge') return { kind: 'buff', amount: 0 };
  const amount = Math.max(1, Math.floor(intel * 4 * (1 + spell.power)));
  target.hp -= amount;
  return { kind: 'damage', amount };
}

// Start a 1v1 duel. Both fighters are fully refilled.
function startDuel(a, b) {
  vitals.refill(a);
  vitals.refill(b);
  return { kind: 'duel', fighters: [a, b], turn: 0, log: [], over: false, winner: null, used: {} };
}

// Apply one action by the player whose turn it is. action: { type: 'attack' } or { type: 'spell', n }.
function actDuel(duel, actor, action) {
  if (duel.over) throw new Error('Duel is over');
  const current = duel.fighters[duel.turn];
  if (current !== actor) throw new Error('Not your turn');
  const target = duel.fighters[1 - duel.turn];

  let line;
  if (action.type === 'attack') {
    const dmg = basicDamage(actor, target);
    target.hp -= dmg;
    line = `${actor.name} hits for ${dmg}.`;
  } else if (action.type === 'spell') {
    const spell = getSpell(action.n);
    if (!spell) throw new Error('No such spell');
    if (spell.oncePerFight && duel.used[`${actor.id}:${spell.n}`]) throw new Error(`${spell.name} can be used once per fight`);
    if (actor.mana < spell.mana) throw new Error(`Not enough mana for ${spell.name}`);
    actor.mana -= spell.mana;
    if (spell.oncePerFight) duel.used[`${actor.id}:${spell.n}`] = true;
    const eff = spellEffect(actor, target, spell);
    line = eff.kind === 'heal'
      ? `${actor.name} casts ${spell.name} and heals ${eff.amount}.`
      : `${actor.name} casts ${spell.name} for ${eff.amount}.`;
  } else {
    throw new Error('Unknown action');
  }
  duel.log.push(line);

  if (target.hp <= 0) {
    duel.over = true;
    duel.winner = actor;
    duel.log.push(`${actor.name} wins!`);
  } else {
    duel.turn = 1 - duel.turn;
  }
  return duel;
}

// Forfeit: the other fighter wins, and the quitter loses honor.
function forfeitDuel(duel, quitter) {
  const other = duel.fighters.find((f) => f !== quitter);
  duel.over = true;
  duel.winner = other;
  honor.forfeit(quitter);
  duel.log.push(`${quitter.name} forfeited.`);
  return duel;
}

// 4-player free-for-all: turns rotate among living fighters; last one standing wins.
function startFfa(players) {
  if (players.length !== 4) throw new Error('pvp4 needs exactly 4 players');
  players.forEach(vitals.refill);
  return { kind: 'pvp4', fighters: players, turn: 0, log: [], over: false, winner: null, used: {} };
}

function actFfa(match, actor, targetId) {
  if (match.over) throw new Error('Match is over');
  const alive = match.fighters.filter((f) => f.hp > 0);
  if (alive[match.turn % alive.length] !== actor) throw new Error('Not your turn');
  const target = match.fighters.find((f) => f.id === targetId && f.hp > 0);
  if (!target || target === actor) throw new Error('Pick a living opponent');
  const dmg = basicDamage(actor, target);
  target.hp -= dmg;
  match.log.push(`${actor.name} hits ${target.name} for ${dmg}.`);
  const left = match.fighters.filter((f) => f.hp > 0);
  if (left.length === 1) {
    match.over = true;
    match.winner = left[0];
    match.log.push(`${left[0].name} is the last one standing!`);
  } else {
    match.turn += 1;
  }
  return match;
}

// Itarim boss fight: one player vs a boss object { hp, str, def, int }. Returns true if the player wins.
function fightBoss(player, boss) {
  vitals.refill(player);
  let bossHp = boss.hp;
  let rounds = 0;
  while (player.hp > 0 && bossHp > 0 && rounds < 100) {
    rounds += 1;
    bossHp -= Math.max(1, Math.floor(attackOf(player) * 2 - boss.def * 0.5));
    if (bossHp <= 0) break;
    player.hp -= Math.max(1, Math.floor(boss.str * 2 - defenceOf(player) * 0.5));
  }
  return { won: bossHp <= 0, rounds };
}

module.exports = { basicDamage, spellEffect, startDuel, actDuel, forfeitDuel, startFfa, actFfa, fightBoss };
