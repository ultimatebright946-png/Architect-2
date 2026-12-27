// Combat: 1v1 duels (turn-based), 4-player free-for-all (pvp4), Itarim boss fights, and seat skills.
// Balance numbers are placeholders until they are tuned.
const vitals = require('./vitals');
const honor = require('./honor');
const { getSpell } = require('../data/spells');
const { getArmour } = require('../data/armour');
const gates = require('./gates');

const DOT = ['bleed', 'burn', 'poison'];      // damage over time
const SKIP = ['stun', 'freeze'];              // lose the turn
const STATUS_TURNS = 2;
const ULT_STATUS_TURNS = 2;              // the balance sheet caps statuses at 2 turns
const PVP_HIT_CAP = 1500;                 // max damage of a normal hit
const PVP_ULT_CAP = 4000;                 // max damage of an ultimate
// The Creator and anyone with god mode cannot be damaged.
const isGod = (p) => !!(p && (p.god || p.creator));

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
  if (!isGod(target)) target.hp -= amount;
  return { kind: 'damage', amount };
}

// Apply a status effect (replaces an existing one of the same kind).
function addStatus(f, kind, turns) {
  f.statuses = (f.statuses || []).filter((s) => s.kind !== kind);
  f.statuses.push({ kind, turns });
}

// Seat skill: damage scales with the skill's percentage. Skills with no damage percentage heal a little instead.
function seatEffect(actor, target, skill) {
  if (skill.pct == null) {
    const amount = Math.floor(vitals.maxHp(actor) * 0.1);
    actor.hp = Math.min(vitals.maxHp(actor), actor.hp + amount);
    return { kind: 'heal', amount };
  }
  const raw = Math.max(1, Math.floor(attackOf(actor) * 2 * (1 + skill.pct * 4) - defenceOf(target) * 0.5));
  const amount = Math.min(skill.ult ? PVP_ULT_CAP : PVP_HIT_CAP, raw);
  if (!isGod(target)) target.hp -= amount;
  if (skill.status) addStatus(target, skill.status, skill.ult ? ULT_STATUS_TURNS : STATUS_TURNS);
  return { kind: 'damage', amount };
}

// After every PvP fight (win, loss or forfeit) both fighters are back to full HP and MP, with no status effects.
function restAfterFight(fighters) {
  fighters.forEach((f) => { vitals.refill(f); f.statuses = []; });
}

function endDuel(duel, winner) {
  duel.over = true;
  duel.winner = winner;
  duel.log.push(`${winner.name} wins!`);
  restAfterFight(duel.fighters);
}

// Move the turn on: apply damage over time, and skip turns for stunned or frozen fighters.
function advance(duel) {
  duel.turn = 1 - duel.turn;
  for (let guard = 0; guard < 4; guard++) {
    const f = duel.fighters[duel.turn];
    f.statuses = f.statuses || [];
    for (const s of f.statuses) {
      if (!DOT.includes(s.kind)) continue;
      const d = Math.max(1, Math.floor(vitals.maxHp(f) * 0.03));
      if (!isGod(f)) f.hp -= d;
      duel.log.push(`${f.name} takes ${d} from ${s.kind}.`);
    }
    if (f.hp <= 0) {
      endDuel(duel, duel.fighters[1 - duel.turn]);
      return;
    }
    const skipped = f.statuses.find((s) => SKIP.includes(s.kind));
    f.statuses = f.statuses
      .map((s) => ({ ...s, turns: s.turns - 1 }))
      .filter((s) => s.turns > 0);
    if (!skipped) return;
    duel.log.push(`${f.name} is ${skipped.kind} and loses the turn.`);
    duel.turn = 1 - duel.turn;
  }
}

// Start a 1v1 duel. Both fighters are fully refilled.
function startDuel(a, b) {
  vitals.refill(a);
  vitals.refill(b);
  a.statuses = [];
  b.statuses = [];
  return { kind: 'duel', fighters: [a, b], turn: 0, log: [], over: false, winner: null, used: {}, cooldownUntil: {}, round: 0 };
}

// Apply one action by the player whose turn it is.
// action: { type: 'attack' } | { type: 'spell', n } | { type: 'seat', skill }
function actDuel(duel, actor, action) {
  if (duel.over) throw new Error('Duel is over');
  const current = duel.fighters[duel.turn];
  if (current !== actor) throw new Error('Not your turn');
  const target = duel.fighters[1 - duel.turn];
  duel.round += 1;

  let line;
  if (action.type === 'attack') {
    const dmg = basicDamage(actor, target);
    if (!isGod(target)) target.hp -= dmg;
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
  } else if (action.type === 'seat') {
    const k = action.skill;
    if (!k) throw new Error('No such seat skill');
    if (k.ult && duel.used[`${actor.id}:${k.name}`]) throw new Error(`${k.name} can be used once per fight`);
    const key = `${actor.id}:${k.name}`;
    if ((duel.cooldownUntil[key] || 0) > duel.round) throw new Error(`${k.name} is on cooldown`);
    if (actor.mana < k.mp) throw new Error(`Not enough mana for ${k.name}`);
    actor.mana -= k.mp;
    if (k.ult) duel.used[key] = true;
    duel.cooldownUntil[key] = duel.round + k.cd;
    const eff = seatEffect(actor, target, k);
    line = eff.kind === 'heal'
      ? `${actor.name} uses ${k.name} and heals ${eff.amount}.`
      : `${actor.name} uses ${k.name} for ${eff.amount}.`;
  } else {
    throw new Error('Unknown action');
  }
  duel.log.push(line);

  if (target.hp <= 0) {
    endDuel(duel, actor);
  } else {
    advance(duel);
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
  restAfterFight(duel.fighters);
  return duel;
}

// 4-player free-for-all: turns rotate among living fighters; last one standing wins.
function startFfa(players) {
  if (players.length !== 4) throw new Error('pvp4 needs exactly 4 players');
  players.forEach((p) => { vitals.refill(p); p.statuses = []; });
  return { kind: 'pvp4', fighters: players, turn: 0, log: [], over: false, winner: null, used: {} };
}

function actFfa(match, actor, targetId) {
  if (match.over) throw new Error('Match is over');
  const alive = match.fighters.filter((f) => f.hp > 0);
  if (alive[match.turn % alive.length] !== actor) throw new Error('Not your turn');
  const target = match.fighters.find((f) => f.id === targetId && f.hp > 0);
  if (!target || target === actor) throw new Error('Pick a living opponent');
  const dmg = basicDamage(actor, target);
  if (!isGod(target)) target.hp -= dmg;
  match.log.push(`${actor.name} hits ${target.name} for ${dmg}.`);
  const left = match.fighters.filter((f) => f.hp > 0);
  if (left.length === 1) {
    match.over = true;
    match.winner = left[0];
    match.log.push(`${left[0].name} is the last one standing!`);
    restAfterFight(match.fighters);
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
    if (!isGod(player)) player.hp -= Math.max(1, Math.floor(boss.str * 2 - defenceOf(player) * 0.5));
  }
  return { won: bossHp <= 0, rounds };
}

module.exports = { restAfterFight, basicDamage, spellEffect, seatEffect, startDuel, actDuel, forfeitDuel, startFfa, actFfa, fightBoss, advance };
