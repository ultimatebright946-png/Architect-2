// Guilds: a master, members, invites, a BTG treasury, donation levels, an activity log and guild wars
// decided by total member strength. Data lives on store.data.guilds (keyed by lowercase name) and on each
// player as `guild` (that key). Ported from the old bot's lib/guilds.js, with BTG in place of Yul or Gold.
const economy = require('./economy');

const MAX_MEMBERS = 100;
const WAR_COOLDOWN_MS = 10 * 60 * 1000;
const INVITE_MS = 24 * 60 * 60 * 1000;
const CFG = { CREATE_COST: 50, MAX_LOG: 50, MIN_NAME: 3, MAX_NAME: 24, XP_PER_BTG: 1 };

const MAX_MEMBERS_TEXT = `Guilds hold at most ${MAX_MEMBERS} members.`;

function guilds(store) {
  store.data.guilds = store.data.guilds || {};
  return store.data.guilds;
}

// The guild a player is in, or null. Clears a stale pointer to a guild that no longer exists.
function mine(store, p) {
  if (!p || !p.guild) return null;
  const g = guilds(store)[p.guild];
  if (!g) {
    p.guild = null;
    return null;
  }
  return g;
}

const keyOf = (name) => String(name || '').trim().toLowerCase();
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _\-']/gu, '').trim().replace(/\s+/g, ' ');

// Finds a guild by key, name, or tag.
function find(store, q) {
  const k = keyOf(q);
  if (!k) return null;
  const all = Object.entries(guilds(store));
  const hit = all.find(([key]) => key === k) || all.find(([, g]) => keyOf(g.name) === k) || all.find(([, g]) => keyOf(g.tag) === k);
  return hit ? { key: hit[0], g: hit[1] } : null;
}

function level(g) {
  return Math.floor(Math.sqrt((g.xp || 0) / 1000)) + 1;
}

function logEvent(g, text) {
  g.log = g.log || [];
  g.log.push({ t: Date.now(), text });
  if (g.log.length > CFG.MAX_LOG) g.log.splice(0, g.log.length - CFG.MAX_LOG);
}

function memberNames(store, g) {
  const players = store.data.players || {};
  return g.members.map((id) => ({ id, name: (players[id] && players[id].name) || id, level: (players[id] && players[id].level) || 1 }));
}

// What any player sees about a guild.
function info(store, g) {
  const names = memberNames(store, g);
  const master = names.find((m) => m.id === g.master);
  return {
    name: g.name,
    tag: g.tag || '',
    level: level(g),
    xp: g.xp || 0,
    bank: g.bank || 0,
    motto: g.motto || '',
    open: g.open !== false,
    members: names.length,
    owner: master ? master.name : '-',
    wins: g.wins || 0,
    top: names.sort((a, b) => b.level - a.level).slice(0, 5),
  };
}

function list(store) {
  return Object.values(guilds(store))
    .map((g) => ({ name: g.name, tag: g.tag || '', level: level(g), xp: g.xp || 0, open: g.open !== false, members: g.members.length }))
    .sort((a, b) => b.members - a.members || b.xp - a.xp);
}

function create(store, master, name, tag) {
  const clean = cleanName(name);
  if (master.guild) return { ok: false, msg: 'Leave your guild first.' };
  if (clean.length < CFG.MIN_NAME || clean.length > CFG.MAX_NAME) return { ok: false, msg: `Guild names are ${CFG.MIN_NAME} to ${CFG.MAX_NAME} characters.` };
  const key = clean.toLowerCase();
  const all = guilds(store);
  if (all[key]) return { ok: false, msg: 'That guild name is taken.' };
  let t = String(tag || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5);
  if (!t) t = clean.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'GLD';
  if (Object.values(all).some((g) => g.tag === t)) return { ok: false, msg: 'That tag is taken. Pick another (2 to 5 letters).' };
  if (!economy.spend(master, CFG.CREATE_COST, 'guild', `Founded guild ${clean}`)) {
    return { ok: false, msg: `Founding a guild costs ${CFG.CREATE_COST} BTG (you have ${master.btg || 0}).` };
  }
  all[key] = { name: clean, tag: t, master: master.id, members: [master.id], invites: {}, lastWar: null, open: true, motto: '', xp: 0, bank: 0, log: [] };
  master.guild = key;
  logEvent(all[key], `${master.name || 'Someone'} founded ${clean}`);
  return { ok: true, msg: `Guild *${clean}* [${t}] founded.` };
}

function invite(store, master, target) {
  const g = mine(store, master);
  if (!g || g.master !== master.id) return { ok: false, msg: 'Only the guild master can invite.' };
  if (!target) return { ok: false, msg: 'Tag the player you want to invite.' };
  if (target.id === master.id) return { ok: false, msg: 'You cannot invite yourself.' };
  if (target.guild === master.guild) return { ok: false, msg: `${target.name} is already in ${g.name}.` };
  if (target.guild) return { ok: false, msg: `${target.name} is already in another guild.` };
  if (g.members.length >= MAX_MEMBERS) return { ok: false, msg: MAX_MEMBERS_TEXT };
  g.invites[target.id] = Date.now() + INVITE_MS;
  return { ok: true, msg: `${target.name} was invited to ${g.name}. They have 24 hours: .guildaccept or .guildreject.` };
}

function accept(store, player, now = Date.now()) {
  const key = Object.keys(guilds(store)).find((k) => (store.data.guilds[k].invites[player.id] || 0) > now);
  if (!key) return { ok: false, msg: 'No valid invite.' };
  const g = store.data.guilds[key];
  if (player.guild && player.guild !== key) return { ok: false, msg: 'Leave your current guild first (.leaveguild), then accept again.' };
  if (g.members.length >= MAX_MEMBERS) return { ok: false, msg: `${g.name} is full.` };
  delete g.invites[player.id];
  g.members.push(player.id);
  player.guild = key;
  logEvent(g, `${player.name || 'Someone'} joined by invite`);
  return { ok: true, msg: `You joined *${g.name}*.` };
}

function reject(store, player, now = Date.now()) {
  const key = Object.keys(guilds(store)).find((k) => (store.data.guilds[k].invites[player.id] || 0) > now);
  if (!key) return { ok: false, msg: 'You have no guild invite.' };
  const g = store.data.guilds[key];
  delete g.invites[player.id];
  return { ok: true, msg: `You turned down the invite to ${g.name}.` };
}

// Open guilds take anyone; closed ones only take people they invite.
function join(store, player, q) {
  const f = find(store, q);
  if (!f) return { ok: false, msg: 'Guild not found. See .guilds.' };
  const { g } = f;
  if (player.guild === f.key) return { ok: false, msg: `You are already in ${g.name}.` };
  if (player.guild) return { ok: false, msg: 'Leave your current guild first.' };
  if (g.open === false) return { ok: false, msg: `${g.name} is closed to new members. Ask the master for an invite.` };
  if (g.members.length >= MAX_MEMBERS) return { ok: false, msg: `${g.name} is full.` };
  g.members.push(player.id);
  player.guild = f.key;
  logEvent(g, `${player.name || 'Someone'} joined`);
  return { ok: true, msg: `You joined *${g.name}*.` };
}

// Leaving as master hands the guild to the next member, or closes it when no one is left.
function leave(store, player) {
  const g = mine(store, player);
  if (!g) return { ok: false, msg: 'You are not in a guild.' };
  const key = player.guild;
  g.members = g.members.filter((id) => id !== player.id);
  player.guild = null;
  if (!g.members.length) {
    if (g.bank) player.btg = (player.btg || 0) + g.bank;
    delete guilds(store)[key];
    return { ok: true, msg: `You left ${g.name}. With no members left, the guild is closed${g.bank ? ' and its bank went to you' : ''}.` };
  }
  if (g.master === player.id) {
    const next = g.members.slice().sort((a, b) => ((store.data.players[b] || {}).level || 1) - ((store.data.players[a] || {}).level || 1))[0];
    g.master = next;
    logEvent(g, `${(store.data.players[next] || {}).name || 'Someone'} is the new guild master`);
  }
  logEvent(g, `${player.name || 'Someone'} left`);
  return { ok: true, msg: `You left ${g.name}.` };
}

// The master removes a member.
function kick(store, master, target) {
  const g = mine(store, master);
  if (!g || g.master !== master.id) return { ok: false, msg: 'Only the guild master can kick.' };
  if (!target || target.id === master.id || target.guild !== master.guild) return { ok: false, msg: 'That player is not a member you can kick.' };
  g.members = g.members.filter((id) => id !== target.id);
  target.guild = null;
  logEvent(g, `${target.name || 'Someone'} was removed`);
  return { ok: true, msg: `${target.name} was removed from ${g.name}.` };
}

// Donations go to the guild's XP (levels) and its bank.
function deposit(store, p, amount) {
  const g = mine(store, p);
  if (!g) return { ok: false, msg: 'Join a guild first.' };
  const n = Math.floor(Number(amount));
  if (!(n >= 1) || n > 1e9) return { ok: false, msg: 'Enter an amount of 1 BTG or more.' };
  if (!economy.spend(p, n, 'guildbank', `Deposit to ${g.name}`)) return { ok: false, msg: `You only have ${p.btg || 0} BTG.` };
  const before = level(g);
  g.bank = (g.bank || 0) + n;
  g.xp = (g.xp || 0) + n * CFG.XP_PER_BTG;
  logEvent(g, `${p.name || 'Someone'} deposited ${n} BTG`);
  const up = level(g) > before;
  return { ok: true, msg: `Deposited ${n} BTG. Bank: ${g.bank}. ${g.name} is level ${level(g)}${up ? ' (level up!)' : ''}.` };
}

// Only the master can take money out of the bank.
function withdraw(store, master, amount) {
  const g = mine(store, master);
  if (!g) return { ok: false, msg: 'Join a guild first.' };
  if (g.master !== master.id) return { ok: false, msg: 'Only the guild master can withdraw.' };
  const n = Math.floor(Number(amount));
  if (!(n >= 1) || n > (g.bank || 0)) return { ok: false, msg: `The bank holds ${g.bank || 0} BTG.` };
  g.bank -= n;
  master.btg = (master.btg || 0) + n;
  logEvent(g, `${master.name || 'Master'} withdrew ${n} BTG`);
  return { ok: true, msg: `Withdrew ${n} BTG. Bank: ${g.bank}.` };
}

function setOpen(store, master, open) {
  const g = mine(store, master);
  if (!g || g.master !== master.id) return { ok: false, msg: 'Only the guild master can change this.' };
  g.open = !!open;
  return { ok: true, msg: `${g.name} is now ${g.open ? 'open' : 'closed'}.` };
}

function setMotto(store, master, text) {
  const g = mine(store, master);
  if (!g || g.master !== master.id) return { ok: false, msg: 'Only the guild master can change this.' };
  g.motto = String(text || '').slice(0, 80);
  return { ok: true, msg: 'Motto updated.' };
}

// Guild war: compare total STR of members. Ties go to the challenged guild. Starts a cooldown.
function war(store, attacker, defenderKey, memberStrength, now = Date.now()) {
  const a = store.data.guilds[attacker.guild];
  const d = store.data.guilds[defenderKey];
  if (!a || !d) return { ok: false, msg: 'Guild not found.' };
  if (a === d) return { ok: false, msg: 'You cannot war your own guild.' };
  if (a.lastWar != null && now - a.lastWar < WAR_COOLDOWN_MS) return { ok: false, msg: 'Your guild fought too recently.' };
  const aTotal = a.members.reduce((s, id) => s + memberStrength(id), 0);
  const dTotal = d.members.reduce((s, id) => s + memberStrength(id), 0);
  const winner = aTotal > dTotal ? a : d;
  a.lastWar = now;
  return { ok: true, winner: winner.name, msg: `*${a.name}* (${aTotal}) vs *${d.name}* (${dTotal}): ${winner.name} wins.` };
}

module.exports = {
  MAX_MEMBERS, CFG, create, invite, accept, reject, join, leave, kick, deposit, withdraw, setOpen, setMotto, war,
  find, info, list, mine, level, memberNames,
};
