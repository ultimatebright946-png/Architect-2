'use strict';
// Guild wars: two guilds, up to five matchups, each fought turn by turn as a duel. A war lasts 48 hours.
// The master of one guild declares it (tagging fighters), the other master accepts (tagging their fighters),
// and the matchups then run one after another through the duel engine.
const battle = require('./battle');

const WINDOW = 48 * 60 * 60 * 1000;
const ACCEPT_MS = 5 * 60 * 1000;
const MAX_MATCHES = 5;
const KEYCAP = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];

const wars = (store) => (store.data.wars = store.data.wars || {});
const guildOf = (store, p) => (p && p.guild ? store.data.guilds[p.guild] : null);
const isMaster = (store, p, g) => !!g && g.master === p.id;
const fmtTime = (ms) => { const h = Math.max(0, Math.floor(ms / 3600000)), m = Math.max(0, Math.floor((ms % 3600000) / 60000)); return `${h}h ${m}m`; };

function activeWar(store, chat) {
  return wars(store)[chat] || null;
}

// Fighters: the tagged players of this guild, else the five strongest members by level.
function pickFighters(store, guild, mentionIds, master) {
  const members = guild.members.map((id) => store.data.players[id]).filter(Boolean);
  if (mentionIds && mentionIds.length) {
    const tagged = mentionIds.map((id) => store.data.players[id]).filter(Boolean);
    const ok = tagged.length && tagged.every((p) => p.guild && store.data.guilds[p.guild] === guild);
    return ok ? tagged.slice(0, MAX_MATCHES) : null;
  }
  return members.filter((p) => !p.creator).sort((a, b) => (b.level || 1) - (a.level || 1)).slice(0, MAX_MATCHES);
}

// Declare: the attacker's master starts a war. The defender's master then has five minutes to accept.
function declare(store, chat, master, targetName, mentionIds, now = Date.now()) {
  const mine = guildOf(store, master);
  if (!mine || !isMaster(store, master, mine)) return { ok: false, msg: 'Only a guild master can start a guild war.' };
  if (activeWar(store, chat)) return { ok: false, msg: 'A guild war is already on in this chat.' };
  const key = String(targetName || '').toLowerCase();
  const theirs = store.data.guilds[key] || Object.values(store.data.guilds).find((g) => g.name.toLowerCase() === key);
  if (!theirs || theirs === mine) return { ok: false, msg: 'Use: .guildwars <other guild name> @fighter1 @fighter2 ...' };
  const x = pickFighters(store, mine, mentionIds, master);
  if (!x || !x.length) return { ok: false, msg: `Tag your own members as fighters: .guildwars ${theirs.name} @fighter1 @fighter2` };
  wars(store)[chat] = { chat, a: mine.name, aKey: master.guild, b: theirs.name, bKey: Object.keys(store.data.guilds).find((k) => store.data.guilds[k] === theirs), state: 'Pending', x: x.map((p) => p.id), y: [], startedAt: now, acceptBy: now + ACCEPT_MS, endsAt: now + WINDOW, score: [0, 0], matches: [] };
  return { ok: true, msg: `🏰 *${mine.name}* challenges *${theirs.name}*!\n${theirs.name}'s master: send .guildwars accept @fighter1 @fighter2 ... within 5 minutes.` };
}

// Accept: the defender's master picks fighters and the matchups begin.
function accept(store, chat, master, mentionIds, now = Date.now()) {
  const w = activeWar(store, chat);
  if (!w || w.state !== 'Pending') return { ok: false, msg: 'There is no guild war waiting for an answer here.' };
  const theirs = store.data.guilds[w.bKey];
  if (!isMaster(store, master, theirs)) return { ok: false, msg: `Only the master of ${w.b} can accept.` };
  if (now > w.acceptBy) { delete wars(store)[chat]; return { ok: false, msg: 'The challenge expired.' }; }
  const y = pickFighters(store, theirs, mentionIds, master);
  if (!y || !y.length) return { ok: false, msg: 'Tag your own members as fighters: .guildwars accept @fighter1 @fighter2' };
  w.y = y.map((p) => p.id);
  const n = Math.min(w.x.length, w.y.length, MAX_MATCHES);
  w.matches = Array.from({ length: n }, (_, i) => ({ x: w.x[i], y: w.y[i], status: 'Pending', winner: null }));
  w.state = 'Battle';
  w.startedAt = now;
  w.endsAt = now + WINDOW;
  return { ok: true, msg: 'Guild war accepted. The matches begin.' };
}

// Start the next pending matchup as a duel. Returns the fight text, or null when none is left.
function startNext(store, w) {
  const m = w.matches.find((mm) => mm.status === 'Pending');
  if (!m) return null;
  const x = store.data.players[m.x], y = store.data.players[m.y];
  if (!x || !y) { m.status = 'Completed'; m.winner = null; return startNext(store, w); }
  const ch = battle.challenge(x, y);
  if (!ch.ok) { m.status = 'Completed'; m.winner = null; return startNext(store, w); }
  const acc = battle.accept(y, (id) => store.data.players[id]);
  if (!acc.ok) { m.status = 'Completed'; m.winner = null; return startNext(store, w); }
  m.status = 'Live';
  return acc.text;
}

// Call after a duel ends. Records the matchup if the pair belongs to a war, then starts the next matchup.
function onDuelEnd(store, winnerId, loserId, now = Date.now()) {
  const w = Object.values(wars(store)).find((ww) => ww.state === 'Battle' && ww.matches.some((m) => m.status === 'Live' && [m.x, m.y].includes(winnerId) && [m.x, m.y].includes(loserId)));
  if (!w) return null;
  const m = w.matches.find((mm) => mm.status === 'Live' && [mm.x, mm.y].includes(winnerId));
  m.status = 'Completed';
  m.winner = winnerId === m.x ? 0 : 1;
  w.score = [w.matches.filter((mm) => mm.winner === 0).length, w.matches.filter((mm) => mm.winner === 1).length];
  const next = startNext(store, w);
  const finished = refresh(store, w.chat, now);
  if (finished) return { text: render(store, w, now) };
  return { text: `${render(store, w, now)}${next ? `\n\n${next}` : ''}` };
}

// Ends a war when every matchup is done or the window has passed. Returns true when it just ended.
function refresh(store, chat, now = Date.now()) {
  const w = activeWar(store, chat);
  if (!w || w.state !== 'Battle') return false;
  const allDone = w.matches.every((m) => m.status === 'Completed');
  if (!allDone && now < w.endsAt) return false;
  w.state = 'Finished';
  const [s, t] = w.score;
  const aG = store.data.guilds[w.aKey], bG = store.data.guilds[w.bKey];
  if (s !== t) {
    const win = s > t ? aG : bG, lose = s > t ? bG : aG;
    if (win) win.warWins = (win.warWins || 0) + 1;
    if (lose) lose.warLosses = (lose.warLosses || 0) + 1;
  }
  delete wars(store)[chat];
  return true;
}

function render(store, w, now = Date.now()) {
  const left = Math.max(0, w.endsAt - now);
  const state = w.state === 'Pending' ? 'Waiting for accept' : w.state === 'Battle' ? 'Battle' : 'Finished';
  const name = (id) => (store.data.players[id] ? store.data.players[id].name : 'Unknown');
  const matches = w.matches.length ? w.matches.map((m, i) => `${KEYCAP[i]} ${name(m.x)} 🆚 ${name(m.y)} [${m.status}]`).join('\n') : 'Matchups are set when the war is accepted.';
  return `╭─❒ ⚔️ *[ 𝐆𝐔𝐈𝐋𝐃 𝐖𝐀𝐑 𝐒𝐓𝐀𝐓𝐔𝐒 ]* ❒─╮\n┃ 🔹 *State:* ${state}\n┃ ⏱️ *Time Remaining:* ${fmtTime(left)}\n┃\n┃ 🐺 *${w.a}* vs 🐉 *${w.b}*\n┃ 🏅 Score: ${w.score[0]} - ${w.score[1]}\n┃\n┃ *Matchups:*\n${matches.split('\n').map((l) => `┃ ${l}`).join('\n')}\n╰────────────❒`;
}

function status(store, chat, now = Date.now()) {
  const w = activeWar(store, chat);
  if (!w) return 'No guild war is on in this chat.';
  refresh(store, chat, now);
  const cur = activeWar(store, chat);
  return cur ? render(store, cur, now) : 'The guild war has ended.';
}

module.exports = { WINDOW, ACCEPT_MS, MAX_MATCHES, declare, accept, startNext, onDuelEnd, refresh, status, render, activeWar };
