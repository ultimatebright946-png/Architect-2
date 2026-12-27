// Commands for classes, stats, duels, pvp4, guilds, bosses, the gem shop and packages.
const vitals = require('../game/vitals');
const classes = require('../game/classes');
const combat = require('../game/combat');
const guilds = require('../game/guilds');
const shop = require('../game/shop');
const { getStand } = require('../data/stands');
const { getBoss, BOSSES } = require('../data/bosses');
const { getSpell } = require('../data/spells');
const honor = require('../game/honor');
const seatSkills = require('../data/seat_skills');

// Hunter details shown in .stats. Nothing here is hidden by privacy settings.
function hunterLines(me) {
  const hunter = require('../game/hunter');
  const s = hunter.stats(me), ra = hunter.raceOf(me), cl = hunter.classOf(me), h = hunter.hunterOf(me);
  return [
    `Race: ${ra.name}   Combat class: ${cl.name}`,
    `Affinity: ${h.affinity}   Potential: ${h.potential}%   Mana pool: ${h.manaPool}`,
    `EVA ${s.eva}   Crit ${s.crit.toFixed(1)}%   Mana Stones ${h.stones}`,
    `Stat points to spend: ${hunter.points(me)}   Power: ${hunter.power(me)}`,
  ];
}

function createExtra({ duels, challenges, matches, lobby }) {
  const t = {};
  const add = (names, fn) => names.forEach((n) => (t[n] = fn));

  // ---------- classes & stats ----------

  // .classes - your player classes (up to 5): add, remove or list.
  add(['classes'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const [sub, ...rest] = args;
    let r;
    if (sub === 'add') r = classes.add(me, rest.join(' '));
    else if (sub === 'remove') r = classes.remove(me, rest.join(' '));
    else if (sub === 'list' || !sub) return `Your classes (${(me.classes || []).length}/${classes.MAX_CLASSES}): ${(me.classes || []).join(', ') || 'none'}`;
    else return 'Usage: .classes add|remove|list <name>';
    store.save();
    return r.msg;
  });

  // .class - your combat class (hunter). Use .class <name> to read about another one.
  add(['class'], ({ store, sender, args }) => {
    const hunter = require('../game/hunter');
    const Combat = require('../data/combat_classes');
    const q = args.join(' ');
    const cl = q ? Combat.get(q) : hunter.classOf(store.player(sender.id, sender.name));
    if (!cl) return '❌ Unknown combat class. See .combatclasses';
    return [`${cl.icon} *${cl.name}*`, `🎯 ${cl.spec}`, `🧬 Passive: ${cl.passive}`, `⚠️ Weakness: ${cl.weak}`, `🌟 Ultimate: ${cl.ultimate.name} (Lv${cl.ultimate.lvl})`].join('\n');
  });

  // .stats - the full stat window: rank, speciality, class, stand level, Pokemon, HP and MP.
  add(['stats'], ({ store, sender }) => {
    const me = vitals.ensure(store.player(sender.id, sender.name));
    const stand = me.stand ? getStand(me.stand) : null;
    const lines = [
      `*${me.name}*`,
      `Rank: ${me.rank}   Level: ${me.level}`,
      `Speciality: ${me.speciality || 'none'}`,
      `Class: ${(me.classes || []).join(', ') || 'none'}`,
      `Stand: ${stand ? `${stand.name} (level ${me.standLevel || 0})` : 'none'}`,
      `Pokemon: ${me.pokemon.length}`,
      me.creator ? 'HP ∞   MP ∞' : `HP ${me.hp}/${vitals.maxHp(me)}   MP ${me.mana}/${vitals.maxMp(me)}`,
      `STR ${me.stats.str}  AGI ${me.stats.agi}  INT ${me.stats.int}  VIT ${me.stats.vit}  DEF ${me.stats.def}`,
      `Honor: ${honor.honorOf(me)}`,
      ...hunterLines(me),
    ];
    store.save();
    return lines.join('\n');
  });

  // ---------- duels ----------

  add(['pvp'], ({ store, sender, target, args, now }) => {
    const me = vitals.ensure(store.player(sender.id, sender.name));
    const other = target ? store.player(target.id, target.name) : null;
    if (!other || other.id === me.id) return 'Usage: .pvp @player';
    const check = honor.canPvp(me, now);
    if (!check.ok) return check.reason;
    if (duels.has(me.id) || duels.has(other.id)) return 'One of you is already in a fight.';
    challenges.set(other.id, { from: me.id, at: now });
    return `${me.name} challenged ${other.name}. Type .accept or .decline.`;
  });

  add(['accept'], ({ store, sender, now }) => {
    const ch = challenges.get(sender.id);
    if (!ch || now - ch.at > 5 * 60 * 1000) return 'No challenge to accept.';
    challenges.delete(sender.id);
    const a = store.player(ch.from);
    const b = store.player(sender.id, sender.name);
    const duel = combat.startDuel(a, b);
    duels.set(a.id, duel);
    duels.set(b.id, duel);
    store.save();
    return `Duel started: ${a.name} vs ${b.name}. ${a.name} goes first. Use .attack or .cast_spell <n>.`;
  });

  add(['decline'], ({ sender }) => {
    if (!challenges.has(sender.id)) return 'No challenge to decline.';
    challenges.delete(sender.id);
    return 'Challenge declined.';
  });

  add(['attack'], ({ store, sender }) => act(store, sender, { type: 'attack' }) || 'You are not in a duel.');

  // Shared handler used by .attack and by .cast_spell when a duel is running. Returns null outside a duel.
  function act(store, sender, action) {
    const duel = duels.get(sender.id);
    if (!duel) return null;
    const me = store.player(sender.id, sender.name);
    try {
      combat.actDuel(duel, me, action);
    } catch (e) {
      return e.message;
    }
    if (duel.over) {
      const [a, b] = duel.fighters;
      duels.delete(a.id);
      duels.delete(b.id);
      duel.winner.standLevel = (duel.winner.standLevel || 0) + 1;
      vitals.refill(a);
      vitals.refill(b);
      store.save();
    }
    return duel.log[duel.log.length - 1];
  }

  add(['pvp4'], ({ store, sender }) => {
    const me = vitals.ensure(store.player(sender.id, sender.name));
    if (matches.has(me.id) || duels.has(me.id)) return 'You are already in a fight.';
    if (lobby.includes(me.id)) return 'You are already in the pvp4 lobby.';
    lobby.push(me.id);
    if (lobby.length < 4) return `pvp4 lobby: ${lobby.length}/4. Type .pvp4 to join.`;
    const players = lobby.splice(0, 4).map((id) => store.player(id));
    const match = combat.startFfa(players);
    players.forEach((p) => matches.set(p.id, match));
    store.save();
    return `pvp4 starts: ${players.map((p) => p.name).join(', ')}. Strike with .hit @player.`;
  });

  // .hit @player - strike in a pvp4 match.
  add(['hit'], ({ store, sender, target }) => {
    const match = matches.get(sender.id);
    if (!match) return 'You are not in a pvp4 match.';
    if (!target) return 'Usage: .hit @player';
    try {
      combat.actFfa(match, store.player(sender.id), target.id);
    } catch (e) {
      return e.message;
    }
    if (match.over) {
      match.fighters.forEach((p) => { matches.delete(p.id); vitals.refill(p); });
      match.winner.standLevel = (match.winner.standLevel || 0) + 1;
      store.save();
    }
    return match.log[match.log.length - 1];
  });

  // ---------- guilds ----------

  add(['guild'], ({ store, sender, target, args }) => {
    const me = store.player(sender.id, sender.name);
    const [sub, ...rest] = args;
    let r;
    if (sub === 'create') r = guilds.create(store, me, rest.join(' '));
    else if (sub === 'invite') r = guilds.invite(store, me, target ? store.player(target.id, target.name) : null);
    else if (sub === 'accept') r = guilds.accept(store, me);
    else if (sub === 'war') {
      const key = rest.join(' ').toLowerCase();
      r = guilds.war(store, me, key, (id) => store.player(id).stats.str);
    } else return 'Usage: .guild create|invite|accept|war <name>';
    store.save();
    return r.msg;
  });

  // ---------- bosses ----------

  // .boss <itarim|terrifying> - a fight against an Itarim boss.
  add(['boss'], ({ store, sender, args }) => {
    const boss = getBoss(args[0]);
    if (!boss) return `Bosses: ${BOSSES.map((b) => b.id).join(', ')}`;
    const me = vitals.ensure(store.player(sender.id, sender.name));
    const result = combat.fightBoss(me, boss);
    if (result.won) me.standLevel = (me.standLevel || 0) + 1;
    vitals.refill(me);
    store.save();
    return result.won
      ? `You defeated *${boss.name}* in ${result.rounds} rounds.`
      : `*${boss.name}* defeated you after ${result.rounds} rounds.`;
  });

  // ---------- shop & packages ----------

  add(['gshop'], () => shop.GEM_SHOP.map((i) => `${i.id}: ${i.name} (${i.gems} gems)`).join('\n'));

  add(['gbuy'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const r = shop.buyGem(me, args[0]);
    if (r.ok) store.save();
    return r.msg;
  });

  add(['packages'], () => {
    const lines = shop.PACKAGES.map((p) => `${p.id}: ${p.btg} BTG = ${p.naira} naira`);
    return lines.join('\n') + '\nPay by bank transfer, then send .transfer <btg>.';
  });

  // ---------- monarch and ruler skills (seat holders only) ----------

  const seatOf = (store, sender) => {
    const me = store.player(sender.id, sender.name);
    return require('../game/monarchs').seatSkillsOf(me);
  };

  // .seat_skills - list your seat's four skills.
  add(['seat_skills'], ({ store, sender }) => {
    const seat = seatOf(store, sender);
    if (!seat) return 'Only monarchs and rulers have seat skills.';
    return seat.skills.map((k, i) => `${i + 1}. ${k.name}${k.ult ? ' (ultimate)' : ''}: ${k.nerf}`).join('\n');
  });

  // .seat_skill <1-4> - in a duel: uses the skill in the fight (mana, cooldown in turns, ultimate once per fight).
  // Outside a duel: normal skills only, with a cooldown in minutes. Ultimates only work in duels.
  add(['seat_skill'], ({ store, sender, args, now }) => {
    const seat = seatOf(store, sender);
    if (!seat) return 'Only monarchs and rulers have seat skills.';
    const k = seat.skills[Number(args[0]) - 1];
    if (!k) return 'Usage: .seat_skill <1-4>';
    if (duels.has(sender.id)) return act(store, sender, { type: 'seat', skill: k }) || 'You are not in a duel.';
    if (k.ult) return `${k.name} only works in a duel, once per fight.`;
    const me = vitals.ensure(store.player(sender.id, sender.name));
    me.cooldowns = me.cooldowns || {};
    const readyAt = me.cooldowns[k.name] || 0;
    if (readyAt > now) return `${k.name} is on cooldown.`;
    if (me.mana < k.mp) return `${k.name} needs ${k.mp} mana. You have ${me.mana}.`;
    me.mana -= k.mp;
    // Cooldown is in turns in duels; out of a duel we count it in minutes.
    me.cooldowns[k.name] = now + k.cd * 60 * 1000;
    store.save();
    return `You used *${k.name}*. ${k.nerf}`;
  });

  return { table: t, act };
}

module.exports = { createExtra };
