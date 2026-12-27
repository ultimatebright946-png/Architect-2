'use strict';
// Turn-based battle engine ported from the old bot's lib/combat.js. Used for hunts (PvE) and duels (PvP).
// Each turn: punch, kick, slash (attacks), parry, dodge, jump, block (stances), counter, charge, skill, ultimate,
// retreat and finish. Stamina gates the moves, mana gates skills. Statuses tick at the end of the fighter's turn.
// Seated players (monarchs and rulers) get their seat's moves from seat_moves.js. In a duel they start with the
// seat's base HP and mana (16,000 / 5,000 monarch, 18,000 / 6,000 ruler).
// Not yet ported here: race and class passives, weapon effects, and the seat authority powers.
const vitals = require('./vitals');
const hunter = require('./hunter');
const xp = require('./xp');
const honor = require('./honor');
const records = require('./records');
const btg = require('./btg');
const { SEAT_MOVES, BASE } = require('../data/seat_moves');

const PVP_HIT_CAP = 1500;                    // max damage of a normal hit
const PVP_ULT_CAP = 4000;                    // max damage of an ultimate
const TTL = 10 * 60 * 1000;                  // a fight expires after 10 minutes of silence
const CHALLENGE_MS = 2 * 60 * 1000;
const ATK = { punch: { sta: 8, pow: 0.9, type: 'mid' }, kick: { sta: 12, pow: 1.1, type: 'ground' }, slash: { sta: 14, pow: 1.35, type: 'ground' } };
const STA = { parry: 10, dodge: 8, jump: 6, block: 5, charge: 10, counter: 12 };
const DOT_PCT = { bleed: 0.05, poison: 0.04, burn: 0.06 };   // share of max HP per turn, used when no flat sdmg is set
const DOT = Object.keys(DOT_PCT);
const ONE_TURN = ['stun', 'freeze', 'silence'];
const MAX_STATUS_TURNS = 2;

const fights = new Map();                    // user id -> fight
const challenges = new Map();                // target id -> { challenger, at }
const rnd = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const bar = (c, m) => { const n = 10, f = Math.max(0, Math.min(n, Math.round((c / Math.max(1, m)) * n))); return '█'.repeat(f) + '░'.repeat(n - f); };
const say = (f, text) => f.log.push(text);

// A fighter built from a player. Seated players get their seat moves. In a duel they get the seat's base HP and mana.
function fighterFromPlayer(p, { pvp = false } = {}) {
  const s = hunter.stats(p), h = hunter.hunterOf(p);
  const v = vitals.ensure(p);
  const seat = p.seat ? SEAT_MOVES[p.seat] : null;
  const base = seat && pvp ? BASE[seat.kind] : null;
  const max = base ? base.hp : s.maxHp;
  const maxMp = base ? base.mp : s.maxMp;
  const seatSkills = seat ? seat.moves.map((m, i) => Object.assign({ id: `seat${i + 1}`, sys: seat.title, seat: true }, m)) : [];
  return {
    kind: 'player', id: p.id, name: p.name, lvl: p.level || 1,
    hp: base ? max : Math.max(1, Math.min(s.maxHp, v.hp == null ? s.maxHp : v.hp)), max,
    mp: base ? maxMp : Math.min(s.maxMp, v.mana == null ? s.maxMp : v.mana), maxMp,
    sta: 100, maxSta: 100,
    str: s.str, agi: s.agi, int: s.int, def: s.def, eva: s.eva, crit: s.crit,
    skills: hunter.skillList(p).filter((x) => x.unlocked).concat(seatSkills),
    cd: {}, st: {}, sd: {}, stance: null, charge: false, counterReady: false, shield: 0,
    ultUsed: false, shadow: null,
    creator: !!p.creator,
  };
}

function monster(level) {
  const L = Math.max(1, level);
  const hp = Math.round(90 + L * 11);
  return {
    kind: 'npc', name: 'Goblin Raider', lvl: L, hp, max: hp, mp: 99, maxMp: 99, sta: 100, maxSta: 100,
    str: Math.round(8 + L * 1.1), agi: Math.round(8 + L * 0.8), int: Math.round(8 + L), def: Math.round(5 + L * 0.7), eva: Math.round(3 + L * 0.2), crit: 6,
    skills: [
      { id: 'm1', name: 'Savage Strike', mp: 0, cd: 2, pow: 1.7, sys: 'Beast' },
      { id: 'm2', name: 'Venom Bite', mp: 0, cd: 3, pow: 1.3, sys: 'Poison', status: 'poison', chance: 0.6 },
      { id: 'm3', name: 'Crushing Roar', mp: 0, cd: 4, pow: 1.5, sys: 'Martial', status: 'stun', chance: 0.3 },
    ],
    cd: {}, st: {}, sd: {}, stance: null, charge: false, counterReady: false, shield: 0, ultUsed: false, shadow: null,
  };
}

const fightOf = (id, now = Date.now()) => {
  const f = fights.get(id);
  if (!f) return null;
  if (f.over || now - f.t > TTL) { fights.delete(id); return null; }
  return f;
};

// Damage for one hit: attack power against defence, with crits and the attacker's charge.
function damageOf(a, d, pow, extra = {}) {
  let atk = (a.str * 0.9 + a.int * 0.2) * pow;
  if (extra.magic) atk = (a.int * 1.1 + a.str * 0.15) * pow;
  if (a.charge) { atk *= 2; a.charge = false; }
  const dd = d.def * (1 - (extra.pierce || 0));
  let dmg = atk * (1 - dd / (dd + 90 + d.lvl)) * rnd(0.9, 1.1);
  let crit = false;
  if (chance(Math.min(0.75, a.crit / 100))) { crit = true; dmg *= 1.6; }
  return { d: Math.max(1, Math.round(dmg)), crit };
}

// Put damage on a defender: cap, armour, freeze, shield, then the Creator's immunity.
function takeDamage(f, d, amount, label, cap) {
  let taken = Math.round(amount);
  if (cap) taken = Math.min(taken, cap);
  if (d.st.armor > 0) taken = Math.round(taken * 0.6);
  if (d.st.freeze > 0) taken = Math.round(taken * 1.15);
  if (d.shield > 0) {
    const ab = Math.min(d.shield, taken);
    d.shield -= ab;
    taken -= ab;
    if (ab) say(f, `🛡️ Shield absorbs ${ab}.`);
  }
  if (d.creator) { say(f, `🛡️ ${d.name} takes no damage.`); return 0; }
  d.hp -= taken;
  say(f, `${label} hits ${d.name} for ${taken}.`);
  return taken;
}

const STATUS_NAMES = { bleed: 'bleeding 🩸', poison: 'poisoned ☠️', burn: 'burning 🔥', stun: 'stunned 💫', freeze: 'frozen 🧊', silence: 'silenced 🤐', armor: 'armoured 🛡️', mark: 'marked 🎯' };
// Apply a status. Turns are capped at two, except the one-turn statuses (stun, freeze, silence).
function addStatus(f, t, name, turns, sdmg) {
  const fallback = ONE_TURN.includes(name) ? 1 : MAX_STATUS_TURNS;
  t.st[name] = Math.min(turns || fallback, ONE_TURN.includes(name) ? 1 : MAX_STATUS_TURNS);
  if (DOT.includes(name)) t.sd[name] = sdmg || Math.max(1, Math.round(t.max * DOT_PCT[name]));
  say(f, `✨ ${t.name} is ${STATUS_NAMES[name] || name}.`);
}

// Resolve one normal hit: dodge, jump, parry, block, then damage.
function hit(f, a, d, label, pow, type, extra = {}) {
  const dmg = damageOf(a, d, pow, extra);
  let taken = dmg.d;
  const stance = d.stance;
  d.stance = null;
  if (stance === 'dodge' && !d.st.freeze) {
    const p = Math.max(0.1, Math.min(0.8, (20 + d.eva * 1.5 + (d.agi - a.agi) * 0.8) / 100)) * (type === 'all' ? 0.5 : 1);
    if (chance(p)) { say(f, `💨 ${d.name} dodges ${label}!`); return 0; }
    say(f, `💥 ${d.name} fails to dodge.`);
  }
  if (stance === 'jump') {
    if (type === 'ground') { say(f, `🦘 ${d.name} leaps over ${label}!`); return 0; }
    taken = Math.round(taken * 1.1);
    say(f, `🦘 The jump does not avoid ${label}.`);
  }
  if (stance === 'parry') {
    const p = Math.max(0.25, Math.min(0.85, (50 + (d.agi + d.int - a.agi - a.int) * 0.6) / 100));
    if (chance(p) && type !== 'all') { d.counterReady = true; say(f, `🛡️ ${d.name} PARRIES ${label}! Counter window open.`); return 0; }
    say(f, `❌ ${d.name}'s parry fails.`);
  }
  if (stance === 'block') { taken = Math.round(taken * 0.4); say(f, `🧱 ${d.name} blocks.`); }
  const done = takeDamage(f, d, taken, `${dmg.crit ? '💥 CRIT! ' : ''}${a.name} → ${label}`, extra.cap);
  if (extra.status && d.hp > 0 && chance(extra.chance || 0.5)) addStatus(f, d, extra.status);
  return done;
}

// Flat-damage and special seat moves (the monarch and ruler balance sheet).
// Returns a reason the move cannot fire yet, or null when it can. Checked before any cost is paid.
function seatBlock(sk, me, foe) {
  if (sk.ult && me.ultUsed) return 'Your ultimate was already used this fight.';
  if (sk.cond === 'below40' && foe.hp >= foe.max * 0.4) return `${sk.name} fails: the enemy must be below 40% HP.`;
  return null;
}

function seatMove(f, me, foe, sk) {
  if (sk.ult) me.ultUsed = true;
  if (sk.self && !me.creator) { me.hp -= sk.self; say(f, `${me.name} pays ${sk.self} HP.`); }
  if (sk.summon) { me.shadow = { hp: sk.summon.hp, dmg: sk.summon.dmg, turns: sk.summon.turns }; say(f, `🌑 A shadow rises: ${sk.summon.dmg} damage a turn.`); }
  if (sk.armor) { me.st.armor = sk.armor; say(f, `🛡️ ${me.name} hardens: 40% less damage taken.`); }
  if (sk.skillLock) { me.st.silence = sk.skillLock + 1; say(f, `${me.name} cannot use skills next turn.`); }
  if (sk.steal) {
    const take = Math.min(sk.steal, Math.max(0, foe.hp));
    foe.hp -= take;
    me.hp = Math.min(me.max, me.hp + take);
    say(f, `🩸 ${me.name} steals ${take} HP from ${foe.name}.`);
  }
  const amount = sk.random ? Math.round(rnd(sk.random[0], sk.random[1])) : sk.flat || 0;
  if (amount) takeDamage(f, foe, amount, `✨ ${me.name} → ${sk.name}`, f.mode === 'pvp' ? (sk.ult ? PVP_ULT_CAP : PVP_HIT_CAP) : undefined);
  if (sk.mark && foe.hp > 0) addStatus(f, foe, 'mark', sk.mark);
  // Conditional statuses only land when their condition holds: notFull needs the target below full HP, marked needs the target's mark.
  const landed = (sk.cond !== 'notFull' || foe.hp < foe.max) && (sk.cond !== 'marked' || foe.st.mark > 0);
  if (sk.status && foe.hp > 0 && landed) addStatus(f, foe, sk.status, sk.turns, sk.sdmg);
  if (sk.silence && foe.hp > 0) addStatus(f, foe, 'silence', sk.silence);
  return null;
}

// Hit points lost in a turn-end tick: damage-over-time and the summoned shadow strike.
function endTurn(f, x, foe) {
  const ticks = [];
  DOT.forEach((k) => {
    if (x.st[k] > 0) {
      const d = x.sd[k] || Math.max(1, Math.round(x.max * DOT_PCT[k]));
      x.hp -= d;
      ticks.push(`${k} ${d}`);
    }
  });
  if (ticks.length) say(f, `⏳ ${x.name} suffers ${ticks.join(', ')}.`);
  if (x.shadow && x.shadow.turns > 0 && foe && foe.hp > 0) {
    x.shadow.turns -= 1;
    takeDamage(f, foe, x.shadow.dmg, `🌑 ${x.name}'s shadow`, PVP_HIT_CAP);
    if (x.shadow.turns <= 0) say(f, `🌑 ${x.name}'s shadow fades.`);
  }
  // Statuses count down at the end of the fighter's own turn, so a status set on the opponent lasts through their next turn.
  Object.keys(x.st).forEach((k) => {
    x.st[k] -= 1;
    if (x.st[k] <= 0) { delete x.st[k]; delete x.sd[k]; }
  });
  x.sta = Math.min(x.maxSta, x.sta + 12);
  if (x.kind === 'player') x.mp = Math.min(x.maxMp, x.mp + 5);
  Object.keys(x.cd).forEach((k) => { if (x.cd[k] > 0) x.cd[k] -= 1; });
}

// A stunned or frozen fighter loses the turn.
function skipped(x) {
  if (x.st.stun > 0) return 'stunned 💫';
  if (x.st.freeze > 0) return 'frozen 🧊';
  return null;
}

// Perform one move for fighter `me` against `foe`. Returns an error string, or null when the move worked.
// Nothing is spent or changed when the move is refused.
function perform(f, me, foe, action, arg) {
  const need = (sta, mp = 0) => {
    if (me.sta < sta) return `Not enough stamina (${Math.floor(me.sta)}/${sta}).`;
    if (me.kind === 'player' && me.mp < mp) return `Not enough mana (${Math.floor(me.mp)}/${mp}).`;
    return null;
  };
  const cap = f.mode === 'pvp' ? PVP_HIT_CAP : undefined;
  if (ATK[action]) {
    const a = ATK[action], e = need(a.sta);
    if (e) return e;
    me.sta -= a.sta;
    hit(f, me, foe, action, a.pow, a.type, { cap });
    return null;
  }
  if (['parry', 'dodge', 'jump', 'block'].includes(action)) {
    const e = need(STA[action]);
    if (e) return e;
    me.sta -= STA[action];
    me.stance = action;
    say(f, `🛡️ ${me.name} readies ${action.toUpperCase()}.`);
    return null;
  }
  if (action === 'charge') {
    const e = need(STA.charge);
    if (e) return e;
    me.sta -= STA.charge;
    me.charge = true;
    say(f, `⚡ ${me.name} gathers power: the next attack deals double damage.`);
    return null;
  }
  if (action === 'counter') {
    if (!me.counterReady) return 'No opening. You need to PARRY successfully first.';
    const e = need(STA.counter);
    if (e) return e;
    me.sta -= STA.counter;
    me.counterReady = false;
    hit(f, me, foe, 'counter', 1.9, 'all', { cap });
    return null;
  }
  if (action === 'finish') {
    if (foe.hp > foe.max * 0.2) return 'The target must be below 20% HP to FINISH.';
    foe.hp = 0;
    say(f, `☠️ ${me.name} delivers the FINISHING blow!`);
    return null;
  }
  if (action === 'retreat') {
    const p = Math.max(0.2, Math.min(0.85, 0.5 + (me.agi - foe.agi) / 100));
    if (chance(p)) { f.over = true; f.winner = foe === f.player ? 'player' : 'foe'; f.fled = true; say(f, `🏃 ${me.name} retreats.`); return null; }
    say(f, `🏃 ${me.name} fails to escape!`);
    return null;
  }
  if (action === 'skill' || action === 'ultimate') {
    if (me.st.silence > 0) return `${me.name} is silenced and cannot use skills this turn.`;
    let sk;
    if (action === 'ultimate') sk = me.skills.find((s) => s.ult || s.lvl >= 100);
    else {
      const q = String(arg || '').toLowerCase();
      sk = /^\d+$/.test(q) ? me.skills[Number(q) - 1] : me.skills.find((s) => s.id === q || s.name.toLowerCase() === q) || me.skills.find((s) => s.name.toLowerCase().includes(q));
    }
    if (!sk) return action === 'ultimate' ? 'You have not unlocked your ultimate (level 100).' : 'No such skill.';
    if (sk.seat) {
      const block = seatBlock(sk, me, foe);
      if (block) return block;
    }
    if ((me.cd[sk.id] || 0) > 0) return `${sk.name} is recharging (${me.cd[sk.id]} turns).`;
    const cost = sk.mp || 0;
    const e = need(10, cost);
    if (e) return e;
    me.sta -= 10;
    if (me.kind === 'player') me.mp -= cost;
    me.cd[sk.id] = sk.cd || 2;
    say(f, `✨ ${me.name} uses ${sk.name}${sk.sys ? ` [${sk.sys}]` : ''}!`);
    if (sk.seat) return seatMove(f, me, foe, sk);
    const isUlt = action === 'ultimate';
    const n = sk.hits || 1;
    for (let i = 0; i < n && foe.hp > 0; i++) {
      if (i > 0) foe.stance = null;
      hit(f, me, foe, sk.name + (n > 1 ? ` #${i + 1}` : ''), sk.pow / (n > 1 ? Math.max(1, n * 0.6) : 1), isUlt ? 'all' : 'mid',
        { magic: true, status: sk.status, chance: sk.chance, cap: f.mode === 'pvp' ? (isUlt ? PVP_ULT_CAP : PVP_HIT_CAP) : undefined });
    }
    return null;
  }
  return 'Unknown action.';
}

// One whole turn for a fighter: a stunned fighter loses it, otherwise the move runs. Ticks happen at the end.
// Returns an error string (nothing changes) or null.
function takeTurn(f, me, foe, action, arg) {
  if (skipped(me)) {
    say(f, `⏭️ ${me.name} is ${skipped(me)} and loses the turn.`);
    endTurn(f, me, foe);
    return null;
  }
  const err = perform(f, me, foe, action, arg);
  if (err) return err;
  endTurn(f, me, foe);
  return null;
}

// The monster's turn: it picks a random usable move.
function enemyTurn(f) {
  const me = f.foe;
  const ready = me.skills.filter((x) => (me.cd[x.id] || 0) <= 0);
  const options = ['punch', 'kick', 'slash', 'dodge', 'block', 'parry', 'charge'];
  if (ready.length) options.push('skill', 'skill');
  const pick = options[Math.floor(Math.random() * options.length)];
  const arg = ready.length ? ready[Math.floor(Math.random() * ready.length)].id : '';
  const err = takeTurn(f, me, f.player, pick, arg);
  if (err) takeTurn(f, me, f.player, 'punch');
}

function checkEnd(f) {
  if (f.over) return;
  if (f.player.hp <= 0 || f.foe.hp <= 0) {
    f.over = true;
    f.winner = f.foe.hp <= 0 ? 'player' : 'foe';
    say(f, f.winner === 'player' ? `🏆 ${f.player.name} wins!` : `💔 ${f.player.name} is defeated.`);
  }
}

// ---- Hunts (PvE) ----
function startHunt(p, now = Date.now()) {
  if (fightOf(p.id, now)) return { ok: false, text: 'You are already in a fight. Finish it or .retreat.' };
  const player = fighterFromPlayer(p);
  const f = { mode: 'hunt', player, foe: monster(p.level || 1), log: [], over: false, winner: null, round: 1, t: now, playerId: p.id };
  fights.set(p.id, f);
  return { ok: true, text: render(f) };
}

// ---- Duels (PvP) ----
function challenge(p, target, now = Date.now()) {
  if (target.id === p.id) return { ok: false, msg: 'You cannot duel yourself.' };
  if (fightOf(p.id, now) || fightOf(target.id, now)) return { ok: false, msg: 'One of you is already in a fight.' };
  if (p.pvpBlockedUntil && now < p.pvpBlockedUntil) return { ok: false, msg: 'You cannot duel right now.' };
  challenges.set(target.id, { challenger: p.id, at: now });
  return { ok: true, msg: `${p.name} challenges ${target.name} to a duel. ${target.name} has 2 minutes to send .accept or .decline.` };
}

function decline(p) {
  if (!challenges.get(p.id)) return { ok: false, msg: 'No pending challenge.' };
  challenges.delete(p.id);
  return { ok: true, msg: `${p.name} declined the duel.` };
}

// Accept starts a duel. Both fighters start at full HP and MP (monarchs and rulers at their seat's base).
function accept(p, lookup, now = Date.now()) {
  const c = challenges.get(p.id);
  if (!c || now - c.at > CHALLENGE_MS) { challenges.delete(p.id); return { ok: false, msg: 'No pending challenge.' }; }
  const challenger = lookup(c.challenger);
  challenges.delete(p.id);
  if (!challenger) return { ok: false, msg: 'The challenger is no longer here.' };
  const a = fighterFromPlayer(challenger, { pvp: true }), b = fighterFromPlayer(p, { pvp: true });
  a.hp = a.max; a.mp = a.maxMp; b.hp = b.max; b.mp = b.maxMp;
  const f = { mode: 'pvp', player: a, foe: b, log: [], over: false, winner: null, round: 1, t: now, turn: challenger.id, ids: { [challenger.id]: a, [p.id]: b }, playerId: challenger.id, foeId: p.id };
  fights.set(challenger.id, f);
  fights.set(p.id, f);
  return { ok: true, text: render(f) };
}

// Apply a turn move. In a hunt the monster answers; in a duel the other player moves next.
function act(p, action, arg, now = Date.now()) {
  const f = fightOf(p.id, now);
  if (!f) return { ok: false, text: 'You are not in a fight. Start one with .fight or .pvp @player' };
  f.t = now;
  f.log = [];
  if (f.mode === 'pvp') return actPvp(f, p, action, arg);
  const err = takeTurn(f, f.player, f.foe, action, arg);
  if (err) return { ok: false, text: `❌ ${err}` };
  checkEnd(f);
  if (!f.over) { enemyTurn(f); checkEnd(f); f.round += 1; }
  return finish(f, p);
}

function actPvp(f, p, action, arg) {
  if (f.turn !== p.id) return { ok: false, text: '⏳ It is not your turn.' };
  const me = f.ids[p.id], foe = f.ids[p.id === f.playerId ? f.foeId : f.playerId];
  const err = takeTurn(f, me, foe, action, arg);
  if (err) return { ok: false, text: `❌ ${err}` };
  checkEnd(f);
  if (!f.over) { f.turn = p.id === f.playerId ? f.foeId : f.playerId; f.round += 1; }
  return finish(f, p);
}

// When a fight ends: store the results (hunt) or clear both fighters (duel). A duel restores both to full.
function finish(f, p) {
  if (!f.over) return { ok: true, done: false, text: render(f) };
  if (f.mode === 'pvp') {
    fights.delete(f.playerId);
    fights.delete(f.foeId);
    const winnerId = f.winner === 'player' ? f.playerId : f.foeId;
    const loserId = winnerId === f.playerId ? f.foeId : f.playerId;
    const w = f.winner === 'player' ? f.player : f.foe;
    f.log.push(`${w.name} wins the duel. Both fighters are restored to full HP and MP.`);
    return { ok: true, done: true, winnerId, loserId, text: render(f) };
  }
  fights.delete(p.id);
  p.hp = Math.max(1, Math.round(Math.max(0, f.player.hp)));
  p.mana = Math.max(0, Math.round(f.player.mp));
  if (f.winner === 'player') {
    records.bump(p, 'wins');
    records.bump(p, 'kills');
    require('./army').offerRecruit(p, f.foe.name, false);
    if (f.survival) p.survivalWave = (p.survivalWave || 0) + 1;
    if (f.dungeon) require('./dungeons').clear(p, f.dungeon, Date.now());
    if (f.dungeon && f.dungeon.rank) require('./army').offerRecruit(p, 'the gate boss', true);
    if (records.of(p).wins % 10 === 0) btg.earnFromPlay(p, 1);
    const gain = Math.round(40 + f.foe.lvl * 12);
    const gained = xp.grantXp(p, gain);
    p.coins = (p.coins || 0) + Math.round(30 + f.foe.lvl * 9);
    f.log.push(`+${gain} XP${gained ? ` · LEVEL UP x${gained}` : ''}`);
  }
  return { ok: true, done: true, text: render(f) };
}

// Forfeit: in a duel the other player wins and the quitter takes the honor penalty; in a hunt the fight ends with no reward.
function forfeit(p, now = Date.now()) {
  const f = fightOf(p.id, now);
  if (!f) return { ok: false, msg: 'You are not in a fight.' };
  f.log = [];
  f.over = true;
  if (f.mode === 'pvp') {
    f.winner = p.id === f.playerId ? 'foe' : 'player';
    say(f, `🏳️ ${p.name} forfeited.`);
    honor.forfeit(p, now);
    const result = finish(f, p);
    return { ok: true, text: result.text, result };
  }
  f.winner = 'foe';
  say(f, `🏳️ ${p.name} forfeited.`);
  fights.delete(p.id);
  return { ok: true, text: render(f) };
}

function render(f) {
  const line = (x) => `${x.kind === 'player' ? '🧑' : '👹'} *${x.name}* Lv${x.lvl}\n❤️ ${bar(x.hp, x.max)} ${Math.max(0, Math.round(x.hp))}/${x.max}  ⚡ ${Math.floor(x.sta)}${Object.keys(x.st).length ? `  ${Object.keys(x.st).join(',')}` : ''}${x.counterReady ? '  ↩️counter' : ''}${x.shadow && x.shadow.turns > 0 ? `  🌑${x.shadow.turns}` : ''}`;
  const turnLine = f.mode === 'pvp' ? `▶️ Turn: *${f.turn === f.playerId ? f.player.name : f.foe.name}*` : '▶️ Your move';
  const tail = f.over ? '' : `\n${turnLine}\n_.punch .kick .slash .parry .dodge .jump .block .counter .charge .skill .ultimate .retreat .finish_`;
  return `⚔️ *${f.mode === 'hunt' ? 'HUNT' : 'FIGHT'}* · round ${f.round}\n${f.log.join('\n')}\n\n${line(f.player)}\n${line(f.foe)}${tail}`;
}

module.exports = { challenge, accept, decline, forfeit, startHunt, act, fightOf, fighterFromPlayer, monster, damageOf, hit, perform, takeTurn, endTurn, skipped, TTL, _reset: () => fights.clear() };
