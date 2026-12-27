'use strict';
// Creator (owner) commands ported from the old bot's commands/monarch.js.
// Only the owner can use these. Commands that need systems not yet in Architect 2 (armies, dungeons,
// world events, reset, shutdown) are not here yet.
const hunter = require('../game/hunter');
const Races = require('../data/races');
const Combat = require('../data/combat_classes');

const fmt = (n) => Number(n).toLocaleString('en-US');
const words = (args) => args.filter((a) => !a.startsWith('@'));
const ownerOnly = (fn) => (ctx) => (ctx.isOwner ? fn(ctx) : 'Only the Creator can do that.');

function addCreatorCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = ownerOnly(fn);
  });
  const target = (ctx) => (ctx.target ? ctx.store.player(ctx.target.id, ctx.target.name) : null);
  const who = (ctx) => target(ctx) || ctx.store.player(ctx.sender.id, ctx.sender.name);

  // .grantmoney @player <amount> [gold|stones|gems|btg]
  add(['grantmoney', 'givegold'], (ctx) => {
    const t = target(ctx), a = words(ctx.args);
    const kinds = ['gold', 'stones', 'gems', 'btg'];
    const kind = kinds.includes((a[a.length - 1] || '').toLowerCase()) ? a.pop().toLowerCase() : 'gold';
    const amt = Math.floor(Number(a[a.length - 1]));
    if (!t || !(amt > 0)) return 'Use: .grantmoney @player <amount> [gold|stones|gems|btg]';
    if (kind === 'gold') t.coins = (t.coins || 0) + amt;
    else if (kind === 'stones') hunter.hunterOf(t).stones = (hunter.hunterOf(t).stones || 0) + amt;
    else t[kind] = (t[kind] || 0) + amt;
    ctx.store.save();
    return `Granted ${fmt(amt)} ${kind} to ${t.name}.`;
  });

  // .setlevel <level> [@player] - sets the level, which also sets the stat points the player has earned
  add(['setlevel'], (ctx) => {
    const p = who(ctx), n = Math.floor(Number(words(ctx.args).pop()));
    if (!(n >= 1 && n <= 500)) return 'Use: .setlevel <1-500> [@player]';
    p.level = n;
    ctx.store.save();
    return `${p.name} is now level ${p.level}.`;
  });

  // .setrank <E|D|C|B|A|S|...> [@player] - sets the level to the start of that rank
  add(['setrank'], (ctx) => {
    const p = who(ctx), q = (words(ctx.args)[0] || '').toUpperCase().replace('-RANK', '');
    const r = hunter.RANKS.find((x) => x.id === q);
    if (!r || r.id === 'U' || r.id === 'FF') return 'Use: .setrank <E|D|C|B|A|S|SS|SSS|Z|OMEGA> [@player]';
    p.level = r.lvl;
    ctx.store.save();
    return `${p.name} is now ${r.name} (level ${r.lvl}).`;
  });

  // .setrace <race> [@player]
  add(['setrace'], (ctx) => {
    const p = who(ctx), ra = Races.get(words(ctx.args).join(' '));
    if (!ra) return `Use: .setrace <race> [@player]. Races: ${Races.LIST.map((r) => r.name).join(', ')}`;
    hunter.hunterOf(p).race = ra.id;
    ctx.store.save();
    return `${p.name} is now a ${ra.name}.`;
  });

  // .setclass <combat class> [@player]
  add(['setclass'], (ctx) => {
    const p = who(ctx), cl = Combat.get(words(ctx.args).join(' '));
    if (!cl) return 'Use: .setclass <combat class> [@player]. See .combatclasses';
    hunter.hunterOf(p).cls = cl.id;
    ctx.store.save();
    return `${p.name} is now a ${cl.name}.`;
  });

  // .grantpower @player <str|agi|int|vit|def|sense> <amount> - permanent stat gain
  add(['grantpower', 'powerup'], (ctx) => {
    const p = target(ctx), a = words(ctx.args);
    const stat = (a[0] || '').toLowerCase().replace('sense', 'eva');
    const n = Math.floor(Number(a[1]));
    if (!p || !(n !== 0) || !['str', 'agi', 'int', 'vit', 'def', 'eva'].includes(stat)) {
      return 'Use: .grantpower @player <str|agi|int|vit|def|sense> <amount>';
    }
    const h = hunter.hunterOf(p);
    h.attr[stat] = (h.attr[stat] || 0) + n;
    ctx.store.save();
    return `${p.name} gains ${n} permanent ${stat.toUpperCase()}.`;
  });

  // .heal [@player] - full HP and MP
  add(['heal', 'restore'], (ctx) => {
    const p = who(ctx);
    require('../game/vitals').refill(p);
    p.statuses = [];
    ctx.store.save();
    return `${p.name} is restored to full health.`;
  });

  // .grantxp @player <amount> - grants XP and levels the player up as far as it goes
  add(['grantxp', 'givexp'], (ctx) => {
    const p = target(ctx), n = Math.floor(Number(words(ctx.args).pop()));
    if (!p || !(n > 0)) return 'Use: .grantxp @player <amount>';
    const before = p.level || 1;
    const gained = require('../game/xp').grantXp(p, n);
    ctx.store.save();
    return `Granted ${fmt(n)} XP to ${p.name}${gained ? ` (level ${before} → ${p.level})` : ''}.`;
  });

  // .monitor @player - the hunter card, for the owner (this is the one place a player's details can be seen in full)
  add(['monitor', 'inspect'], (ctx) => {
    const p = target(ctx);
    if (!p) return 'Use: .monitor @player';
    const s = hunter.stats(p), ra = hunter.raceOf(p), cl = hunter.classOf(p);
    return [`${p.name} · Level ${p.level} · ${hunter.rankOf(p.level).name}`,
      `${ra.name} · ${cl.name}`,
      `STR ${s.str} · AGI ${s.agi} · INT ${s.int} · VIT ${s.vit} · DEF ${s.def} · EVA ${s.eva}`,
      p.creator ? `HP ∞ · MP ∞ · Power ${hunter.power(p)}` : `HP ${s.maxHp} · MP ${s.maxMp} · Power ${hunter.power(p)}`,
      `Coins ${fmt(p.coins || 0)} · BTG ${p.btg || 0} · Gems ${p.gems || 0}`,
      `God mode ${p.god ? 'ON' : 'off'} · Locked ${p.lockedUntil > Date.now() ? 'yes' : 'no'}`].join('\n');
  });

  // .creator / .creatorpanel - a summary of the world
  add(['creator', 'creatorpanel'], (ctx) => {
    const players = Object.values(ctx.store.data.players);
    const hunters = players.filter((p) => p.hunter).length;
    const seats = players.filter((p) => p.seat).length;
    const vessels = players.filter((p) => p.vessel).length;
    return [`Hunters: ${hunters}`, `Monarchs/Rulers seated: ${seats}/22`, `Vessels: ${vessels}`,
      `Architect: ${ctx.store.data.locked ? 'DORMANT' : 'awake'}`].join('\n');
  });

  // .godmode - toggle invincibility for yourself
  add(['godmode'], (ctx) => {
    const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
    p.god = !p.god;
    ctx.store.save();
    return p.god ? 'GOD MODE: ON. You cannot be defeated.' : 'God mode off.';
  });

  // .giveall [@player] - stones, gems, BTG, max skills
  add(['giveall'], (ctx) => {
    const p = who(ctx), h = hunter.hunterOf(p);
    h.stones = (h.stones || 0) + 9999;
    p.gems = (p.gems || 0) + 999;
    p.btg = (p.btg || 0) + 999;
    hunter.skillList(p).forEach((s) => { h.skills[s.id] = hunter.MAX_SKILL_LEVEL; });
    ctx.store.save();
    return `${p.name} received stones, gems, BTG and max skills.`;
  });

  // .setall [@player] [level] - level and base attributes at once
  add(['setall'], (ctx) => {
    const p = who(ctx), n = Math.floor(Number(words(ctx.args).pop())) || require('../game/xp').LEVEL_CAP;
    const h = hunter.hunterOf(p);
    p.level = Math.min(require('../game/xp').LEVEL_CAP, Math.max(1, n));
    p.xp = 0;
    h.spent = 0;
    ['str', 'agi', 'int', 'vit', 'def', 'eva'].forEach((k) => { h.attr[k] = 50; });
    ctx.store.save();
    return `${p.name} is set to level ${p.level} with maxed base stats.`;
  });

  // .shutdown - the Architect goes dormant (only the owner can use it). .shutdown again wakes it.
  // .shutdown restart restarts the process.
  add(['shutdown'], (ctx) => {
    const data = ctx.store.data;
    if ((words(ctx.args)[0] || '').toLowerCase() === 'restart') {
      ctx.store.save();
      setTimeout(() => process.exit(0), 1500).unref();
      return 'Restarting the Architect…';
    }
    data.locked = !data.locked;
    ctx.store.save();
    return data.locked
      ? 'The Architect is dormant. Only the Creator can command it. Use .shutdown again to wake it.'
      : 'The Architect is awake.';
  });

  // .resetworld confirm - clears gates (players are not touched)
  add(['resetworld'], (ctx) => {
    if ((words(ctx.args)[0] || '').toLowerCase() !== 'confirm') {
      return 'This clears all gates. Players are NOT touched. Confirm with .resetworld confirm';
    }
    ctx.store.data.gates = {};
    ctx.store.save();
    return 'The world has been reset. Hunters and their progress are untouched.';
  });

  // .deleteconcept <name> - no one can use skills or spells of that element or system until restored
  add(['deleteconcept'], (ctx) => {
    const r = require('../game/concepts').deleteConcept(ctx.store, ctx.args.join(' '));
    if (r.ok) ctx.store.save();
    return r.msg;
  });
  add(['restoreconcept'], (ctx) => {
    const r = require('../game/concepts').restoreConcept(ctx.store, ctx.args.join(' '));
    if (r.ok) ctx.store.save();
    return r.msg;
  });
  add(['concepts'], (ctx) => {
    const list = require('../game/concepts').deletedOf(ctx.store);
    return list.length ? 'Deleted: ' + list.join(', ') : 'No concepts are deleted.';
  });

  // .heavens_decree @player - the target's current HP moves to the Creator. The target is left on 1 HP.
  add(['heavens_decree'], (ctx) => {
    const t = target(ctx);
    if (!t) return 'Use: .heavens_decree @player';
    if (t.id === ctx.sender.id) return 'You cannot decree your own HP.';
    const vitals = require('../game/vitals');
    const me = ctx.store.player(ctx.sender.id, ctx.sender.name);
    vitals.ensure(me);
    const taken = Math.max(0, (t.hp == null ? vitals.maxHp(t) : t.hp) - 1);
    t.hp = 1;
    me.hp = Math.min(vitals.maxHp(me), me.hp + taken);
    ctx.store.save();
    return `Heaven's decree: ${taken} HP is taken from ${t.name} and added to the Creator.`;
  });

  // .revive @player - staff revive the fallen right away
  add(['revive'], (ctx) => {
    const p = target(ctx);
    if (!p) return 'Use: .revive @player';
    const realm = require('../game/realm');
    const r = realm.revive(p, ctx.store.player(ctx.sender.id, ctx.sender.name), true);
    if (r.ok) ctx.store.save();
    return r.msg;
  });

  return { skipped };
}

module.exports = { addCreatorCommands };
