// Guilds: a master, invites, and guild wars decided by total member strength.
const MAX_MEMBERS = 100;
const WAR_COOLDOWN_MS = 10 * 60 * 1000;

function create(store, master, name) {
  const key = name.toLowerCase();
  if (store.data.guilds[key]) return { ok: false, msg: 'That guild already exists.' };
  if (master.guild) return { ok: false, msg: 'Leave your guild first.' };
  store.data.guilds[key] = { name, master: master.id, members: [master.id], invites: {}, lastWar: null };
  master.guild = key;
  return { ok: true, msg: `Guild *${name}* created.` };
}

function invite(store, master, target) {
  const g = store.data.guilds[master.guild];
  if (!g || g.master !== master.id) return { ok: false, msg: 'Only the guild master can invite.' };
  if (g.members.length >= MAX_MEMBERS) return { ok: false, msg: `Guilds hold at most ${MAX_MEMBERS} members.` };
  g.invites[target.id] = Date.now() + 24 * 60 * 60 * 1000;
  return { ok: true, msg: `Invite sent to ${target.name}. It lasts 24 hours.` };
}

function accept(store, player, now = Date.now()) {
  const key = Object.keys(store.data.guilds).find((k) => (store.data.guilds[k].invites[player.id] || 0) > now);
  if (!key) return { ok: false, msg: 'No valid invite.' };
  const g = store.data.guilds[key];
  if (g.members.length >= MAX_MEMBERS) return { ok: false, msg: 'That guild is full.' };
  delete g.invites[player.id];
  g.members.push(player.id);
  player.guild = key;
  return { ok: true, msg: `You joined *${g.name}*.` };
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

module.exports = { MAX_MEMBERS, create, invite, accept, war };
