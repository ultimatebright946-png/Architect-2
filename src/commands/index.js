// Command registry: names -> handler. Each handler gets a context object and returns a reply string.
const { getStand, STANDS } = require('../data/stands');
const { getPokemon, rollWild, CATCH_CHANCE } = require('../data/pokemon');
const { getSpell, SPELLS } = require('../data/spells');
const { getSkill, SKILLS } = require('../data/skills');
const { getArmour, ARMOUR } = require('../data/armour');
const { WARP_COST, getUniverse, UNIVERSES, SEAT_TITLES } = require('../data/universes');
const gates = require('../game/gates');
const discovery = require('../game/discovery');
const universes = require('../game/universes');
const honor = require('../game/honor');
const events = require('../game/events');
const stands = require('../game/stands');

const PROFILE_FIELDS = ['rank', 'level', 'stats', 'stand', 'pokemon', 'btg', 'coins', 'zone', 'mana', 'spells', 'skills', 'universe'];
const DEFAULT_MANA = 100;

function createCommands() {
  const table = {};
  const add = (names, fn) => names.forEach((n) => (table[n] = fn));

  // ---------- profile & stands ----------

  // .profile - anyone can view; the owner decides what shows.
  add(['profile'], ({ store, sender, args, target }) => {
    const sub = (args[0] || '').toLowerCase();
    const me = store.player(sender.id, sender.name);

    if (sub === 'show' || sub === 'hide') {
      const field = (args[1] || '').toLowerCase();
      if (!PROFILE_FIELDS.includes(field)) return `Fields: ${PROFILE_FIELDS.join(', ')}`;
      const shown = new Set(me.privacy.shown);
      sub === 'show' ? shown.add(field) : shown.delete(field);
      me.privacy.shown = [...shown];
      store.save();
      return `${sub === 'show' ? 'Showing' : 'Hiding'} ${field} on your profile.`;
    }

    const who = target ? store.player(target.id, target.name) : me;
    const isOwner = who.id === me.id;
    const lines = [`*${who.name}*`, `Rank: ${who.rank}`, `Level: ${who.level}`];
    const visible = (field) => isOwner || who.privacy.shown.includes(field);

    if (visible('stats')) lines.push(`STR ${who.stats.str} AGI ${who.stats.agi} INT ${who.stats.int} VIT ${who.stats.vit} DEF ${who.stats.def}`);
    if (visible('stand')) lines.push(`Stand: ${stands.standOf(who)?.name || 'none'}`);
    if (visible('pokemon')) lines.push(`Pokemon: ${who.pokemon.length}`);
    if (visible('btg')) lines.push(`BTG: ${who.btg}`);
    if (visible('coins')) lines.push(`Coins: ${who.coins}`);
    if (visible('gems')) lines.push(`Gems: ${who.gems || 0}`);
    if (visible('mana')) lines.push(`Mana: ${who.mana ?? DEFAULT_MANA}`);
    if (visible('zone')) lines.push(`Zone: ${who.zone.x},${who.zone.y}`);
    if (visible('spells')) lines.push(`Spells known: ${(who.progress?.spells || []).length}`);
    if (visible('skills')) lines.push(`Skills known: ${(who.progress?.skills || []).length}`);
    if (visible('universe')) lines.push(`Universe: ${who.universe || 'none'}`);
    if (!isOwner) lines.push('(Only what the player chooses to show is visible.)');
    return lines.join('\n');
  });

  // .stand - show your stand, or list all stands.
  add(['stand'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    if (!me.stand) return 'No stand yet.\nStands: ' + STANDS.map((s) => s.name).join(', ');
    return stands.standText(me);
  });

  // .awaken <stand_id> - a player may only take a stand once.
  add(['awaken'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    if (me.stand) return `You already have ${stands.standOf(me).name}.`;
    const s = getStand(args[0]);
    if (!s) return 'Usage: .awaken <stand_id>\n' + STANDS.map((x) => x.id).join(', ');
    me.stand = s.id;
    store.save();
    return `You awakened *${s.name}*.`;
  });

  // ---------- spells & skills (mana only, discovered by moving) ----------

  add(['spells'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    const known = me.progress?.spells || [];
    if (!known.length) return 'No spells yet. Move around with .move to discover some.';
    return known.map((n) => { const s = getSpell(n); return `${s.n}. ${s.name} (${s.mana} mana)`; }).join('\n');
  });

  add(['cast_spell'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const spell = getSpell(args[0]);
    if (!spell || !(me.progress?.spells || []).includes(spell.n)) return 'You do not know that spell. Usage: .cast_spell <number>';
    const gone = require('../game/concepts').blocked(store, spell);
    if (gone) return gone;
    const mana = me.mana ?? DEFAULT_MANA;
    if (mana < spell.mana) return `Not enough mana: ${spell.name} needs ${spell.mana}, you have ${mana}.`;
    me.mana = mana - spell.mana;
    store.save();
    return `You cast *${spell.name}* (-${spell.mana} mana). Mana left: ${me.mana}.`;
  });

  // .learned - skills you discovered by moving (use with .use_skill). .skills now shows your fight skills.
  add(['learned'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    const known = me.progress?.skills || [];
    if (!known.length) return 'No skills yet. Move around with .move to discover some.';
    return known.map((n) => { const s = getSkill(n); return `${s.n}. ${s.name} (${s.mana} mana)`; }).join('\n');
  });

  add(['use_skill'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const skill = getSkill(args[0]);
    if (!skill || !(me.progress?.skills || []).includes(skill.n)) return 'You do not know that skill. Usage: .use_skill <number>';
    const mana = me.mana ?? DEFAULT_MANA;
    if (mana < skill.mana) return `Not enough mana: ${skill.name} needs ${skill.mana}, you have ${mana}.`;
    me.mana = mana - skill.mana;
    store.save();
    return `You used *${skill.name}* (-${skill.mana} mana). Mana left: ${me.mana}.`;
  });

  // ---------- hunting & pokemon ----------

  add(['hunt'], ({ store, sender, rng }) => {
    const me = store.player(sender.id, sender.name);
    const roll = rng || Math.random;
    const wild = rollWild(roll);
    const caught = roll() < CATCH_CHANCE[wild.rarity];
    if (caught) {
      me.pokemon.push({ species: wild.id, caughtAt: Date.now() });
      store.save();
      return `A wild *${wild.name}* (${wild.rarity}) appeared. You caught it!`;
    }
    return `A wild *${wild.name}* (${wild.rarity}) appeared and got away.`;
  });

  add(['pokemon', 'pokedex'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    if (!me.pokemon.length) return 'You have no Pokemon yet. Try .hunt';
    return me.pokemon.map((p, i) => `${i + 1}. ${getPokemon(p.species).name}`).join('\n');
  });

  // ---------- movement, gates, honor ----------

  // .move <x> <y> - sets position; travelling unlocks spells and skills.
  add(['move'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const x = Number(args[0]);
    const y = Number(args[1]);
    if (!Number.isInteger(x) || !Number.isInteger(y)) return 'Usage: .move <x> <y>';
    const squares = Math.max(Math.abs(x - me.zone.x), Math.abs(y - me.zone.y));
    me.zone = { x, y };
    const unlocked = discovery.travel(me, squares);
    store.save();
    const found = [
      ...unlocked.spells.map((n) => `spell: ${getSpell(n).name}`),
      ...unlocked.skills.map((n) => `skill: ${getSkill(n).name}`),
    ];
    return `You moved to ${x},${y}.` + (found.length ? `\nDiscovered ${found.join(', ')}!` : '');
  });

  add(['gate'], ({ store, isOwner, args }) => {
    if (!isOwner) return 'Only the owner can open or breach gates.';
    const [sub, ...rest] = args;
    if (sub === 'open') {
      const [rank, x, y] = rest;
      const id = `g${Date.now().toString(36)}`;
      const g = gates.openGate(store, { id, rank: (rank || '').toUpperCase(), at: { x: Number(x), y: Number(y) } });
      store.save();
      return `Gate ${g.id} (${g.rank}-rank) opened at ${g.at.x},${g.at.y}.`;
    }
    if (sub === 'breach') {
      const { hit } = gates.breachGate(store, rest[0]);
      store.save();
      return `Dungeon Break! ${hit.length} hunter(s) nearby are debuffed for ${gates.DEBUFF_MINUTES} minutes.`;
    }
    return 'Usage: .gate open <E|C|A|S> <x> <y>  |  .gate breach <id>';
  });

  add(['forfeit'], ({ store, sender, now }) => {
    const me = store.player(sender.id, sender.name);
    const left = honor.forfeit(me, now);
    store.save();
    return `You forfeited. Honor: ${left}. PvP is blocked for 2 minutes.`;
  });

  // ---------- events ----------

  add(['claim_gift', 'xmas', 'newyear'], ({ store, sender, now }) => {
    const me = store.player(sender.id, sender.name);
    const gift = events.claimGift(me, new Date(now));
    if (!gift) return 'No gift right now. The Christmas and New Year event runs 25 Dec to 1 Jan, once per player.';
    store.save();
    return `Merry Christmas and Happy New Year! You got ${gift.coins} coins and ${gift.gems} gems.`;
  });

  // ---------- economy ----------

  // .transfer <btg> - ask the owner to approve a bank transfer (100 BTG = 200 naira).
  add(['transfer'], ({ store, sender, args }) => {
    const amount = Number(args[0]);
    if (!Number.isInteger(amount) || amount < 100) return 'Usage: .transfer <btg>  (minimum 100 BTG = 200 naira)';
    const id = store.data.nextTransferId++;
    store.data.transfers.push({ id, from: sender.id, btg: amount, naira: amount * 2, status: 'pending' });
    store.save();
    return `Transfer #${id} for ${amount} BTG (${amount * 2} naira) sent to the owner for approval.`;
  });

  // .approve <id> / .reject <id> - owner only.
  add(['approve', 'reject'], ({ store, isOwner, name, args }) => {
    if (!isOwner) return 'Only the owner can approve transfers.';
    const t = store.data.transfers.find((x) => x.id === Number(args[0]));
    if (!t || t.status !== 'pending') return 'No pending transfer with that id.';
    t.status = name === 'approve' ? 'approved' : 'rejected';
    if (t.status === 'approved') store.player(t.from).btg += t.btg;
    store.save();
    return `Transfer #${t.id} ${t.status}.`;
  });

  // .armour - list armour sets. .buy_armour <id> spends BTG.
  add(['armour'], () =>
    ARMOUR.map((a) => `${a.name}: ${a.btg.toLocaleString('en-US')} BTG (DEF +${a.def})`).join('\n'));

  add(['buy_armour'], ({ store, sender, args }) => {
    const a = getArmour(args[0]);
    if (!a) return 'Usage: .buy_armour <scout|warden|knight|sentinel|omega>';
    const me = store.player(sender.id, sender.name);
    if (me.btg < a.btg) return `${a.name} costs ${a.btg} BTG. You have ${me.btg}.`;
    me.btg -= a.btg;
    me.armour = a.id;
    store.save();
    return `You equipped *${a.name}* armour.`;
  });

  // ---------- owner: seats ----------

  // .setseat <universe_number> <player_number> - owner gives a monarch/ruler seat.
  add(['setseat'], ({ store, isOwner, args }) => {
    if (!isOwner) return 'Only the owner can set seats.';
    const p = store.player(args[1], args[1]);
    const r = require('../game/monarchs').appoint(store, Number(args[0]), p);
    if (r.ok) store.save();
    return r.msg;
  });

  // ---------- universes ----------

  // .delete_universe / .create_universe / .bring_back_universe <number>: creator or a monarch/ruler.
  const managed = (fn) => ({ store, sender, isOwner, args }) => {
    const me = store.player(sender.id, sender.name);
    if (!universes.canManage(store, me, isOwner)) return 'Only the creator, monarchs and rulers can do that.';
    const n = Number(args[0]);
    if (!getUniverse(n)) return `Universes run 1-${UNIVERSES.length}.`;
    return fn(store, n);
  };

  add(['delete_universe'], managed((store, n) => {
    if (!universes.exists(store, n)) return `Universe ${n} is already deleted.`;
    universes.setExists(store, n, false);
    store.save();
    return `Universe ${n} deleted.`;
  }));

  add(['create_universe'], managed((store, n) => {
    if (universes.exists(store, n)) return `Universe ${n} already exists.`;
    universes.setExists(store, n, true);
    store.save();
    return `Universe ${n} created.`;
  }));

  add(['bring_back_universe'], managed((store, n) => {
    if (universes.exists(store, n)) return `Universe ${n} already exists.`;
    universes.setExists(store, n, true);
    store.save();
    return `Universe ${n} brought back.`;
  }));

  add(['list_universe+'], ({ store, sender, isOwner }) => {
    const me = store.player(sender.id, sender.name);
    if (!universes.canManage(store, me, isOwner)) return 'Only the creator, monarchs and rulers can do that.';
    const { alive } = universes.listing(store);
    return alive.length ? `Existing universes: ${alive.join(', ')}` : 'No universes exist.';
  });

  add(['list_universe-'], ({ store, sender, isOwner }) => {
    const me = store.player(sender.id, sender.name);
    if (!universes.canManage(store, me, isOwner)) return 'Only the creator, monarchs and rulers can do that.';
    const { gone } = universes.listing(store);
    return gone.length ? `Deleted universes: ${gone.join(', ')}` : 'No universes are deleted.';
  });

  // .warp_universe_<n> - costs 50 mana and 3 BTG, takes you into universe n.
  add(['warp_universe'], ({ store, sender, args }) => {
    const n = Number(args[0]);
    const u = getUniverse(n);
    if (!u) return `Universes run 1-${UNIVERSES.length}.`;
    if (!universes.exists(store, n)) return `Universe ${n} is deleted right now.`;
    const me = store.player(sender.id, sender.name);
    const mana = me.mana ?? DEFAULT_MANA;
    if (mana < WARP_COST.mana) return `Warping needs ${WARP_COST.mana} mana. You have ${mana}.`;
    if (me.btg < WARP_COST.btg) return `Warping needs ${WARP_COST.btg} BTG. You have ${me.btg}.`;
    me.mana = mana - WARP_COST.mana;
    me.btg -= WARP_COST.btg;
    me.universe = n;
    store.save();
    return `You warped into *${u.name}*.`;
  });

  // .star_tl - the universes that still exist, in order.
  add(['star_tl'], ({ store }) => {
    const { alive } = universes.listing(store);
    return alive.map((n) => `${n}. ${getUniverse(n).name}`).join('\n') || 'No universes exist.';
  });

  // .star_info <number> - locations inside a universe.
  add(['star_info'], ({ store, args }) => {
    const u = getUniverse(args[0]);
    if (!u) return `Usage: .star_info <1-${UNIVERSES.length}>`;
    const status = universes.exists(store, u.id) ? '' : ' (deleted)';
    return `*${u.name}*${status}\nLocations: ${u.locations.join(', ')}`;
  });

  // Duels, pvp4 and guilds share state here.
  const duels = new Map();
  const challenges = new Map();
  const matches = new Map();
  const lobby = [];
  const { createExtra } = require('./extra');
  const { table: extra, act } = createExtra({ duels, challenges, matches, lobby });
  Object.assign(table, extra);

  // .cast_spell and .forfeit: inside a duel they act on the duel instead.
  const castOutsideDuel = table.cast_spell;
  table.cast_spell = (ctx) => {
    const spell = getSpell(ctx.args[0]);
    if (spell && duels.has(ctx.sender.id)) {
      const gone = require('../game/concepts').blocked(ctx.store, spell);
      if (gone) return gone;
      return act(ctx.store, ctx.sender, { type: 'spell', n: spell.n });
    }
    return castOutsideDuel(ctx);
  };

  const forfeitOutsideDuel = table.forfeit;
  table.forfeit = (ctx) => {
    const duel = duels.get(ctx.sender.id);
    if (!duel) return forfeitOutsideDuel(ctx);
    const me = ctx.store.player(ctx.sender.id);
    const other = duel.fighters.find((f) => f.id !== me.id);
    combatForfeit(duel, me);
    duels.delete(me.id);
    duels.delete(other.id);
    ctx.store.save();
    return `You forfeited the duel. ${other.name} wins.`;
  };

  // Hunter commands from the old bot. Names already taken here are skipped (see commands/hunter.js).
  const { addHunterCommands } = require('./hunter');
  addHunterCommands(table);
  const { addMonarchCommands } = require('./monarch');
  addMonarchCommands(table);
  const { addCreatorCommands } = require('./creator');
  addCreatorCommands(table);
  require('./skillgen').addSkillGenCommands(table);
  require('./dungeon').addDungeonCommands(table);
  require('./battle').addBattleCommands(table);
  require('./btg').addBtgCommands(table);
  require('./economy').addEconomyCommands(table);
  require('./cards').addCardCommands(table);
  require('./bank').addBankCommands(table);
  require('./guildwar').addGuildWarCommands(table);
  require('./monarchadmin').addMonarchAdminCommands(table);
  require('./social').addSocialCommands(table);
  require('./reactions').addReactionCommands(table);
  require('./general').addGeneralCommands(table);
  require('./stands').addStandCommands(table);
  require('./admin').addAdminCommands(table);
  require('./theme').addThemeCommands(table);
  require('./guilds').addGuildCommands(table);
  require('./casino').addCasinoCommands(table);
  require('./music').addMusicCommands(table);
  require('./media').addMediaCommands(table);
  require('./association').addAssociationCommands(table);
  require('./accounts').addAccountCommands(table);
  require('./quests').addQuestCommands(table);
  require('./wat').addWatCommands(table);
  require('./downloads').addDownloadCommands(table);
  require('./war').addWarCommands(table);
  require('./court').addCourtCommands(table);
  require('./throne').addThroneCommands(table);
  require('./powers').addPowerCommands(table);
  require('./monarch_ops').addMonarchOpsCommands(table);
  require('./owner').addOwnerCommands(table);
  require('./system').addSystemCommands(table);
  require('./social_extra').addSocialExtraCommands(table);
  require('./general_extra').addGeneralExtraCommands(table);
  require('./hunter_army').addHunterArmyCommands(table);
  require('./pokemon_party').addPokemonPartyCommands(table);
  require('./misc_extra').addMiscExtraCommands(table);
  require('./dungeon_extra').addDungeonExtraCommands(table);
  require('./vs').addVsCommands(table);
  require('./origin').addOriginCommands(table);

  // .menu - the list of commands.
  const { menuText } = require('./menu');
  table.menu = () => menuText(Object.keys(table));

  return table;
}

const combatForfeit = (duel, quitter) => require('../game/combat').forfeitDuel(duel, quitter);

module.exports = { createCommands, PROFILE_FIELDS, SPELLS, SKILLS, DEFAULT_MANA };
