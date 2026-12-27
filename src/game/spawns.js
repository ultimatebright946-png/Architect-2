'use strict';
// Timed wild-card spawns. Every group the bot is in gets one card every 17 hours. The card's rarity (its tier)
// comes from how many players were active in the last 24 hours: more active players, rarer cards.
const cards = require('./cards');

const INTERVAL = 17 * 60 * 60 * 1000;
const ACTIVE_WINDOW = 24 * 60 * 60 * 1000;
// Active players at least this many -> this rarity. Checked from the top down.
const TIERS = [[200, 'mythic'], [100, 'legendary'], [50, 'epic'], [20, 'rare'], [5, 'uncommon'], [0, 'common']];

const isGroup = (jid) => typeof jid === 'string' && jid.endsWith('@g.us');

function recordChat(store, jid, now = Date.now()) {
  if (!isGroup(jid)) return;
  store.data.chats = store.data.chats || {};
  if (store.data.chats[jid] === undefined) store.save();   // a new group is kept across restarts
  store.data.chats[jid] = now;
}

function markActive(player, now = Date.now()) {
  player.lastActive = now;
}

function activeCount(store, now = Date.now()) {
  return Object.values(store.data.players).filter((p) => p.lastActive && now - p.lastActive <= ACTIVE_WINDOW).length;
}

function tierFor(count) {
  return (TIERS.find(([min]) => count >= min) || TIERS[TIERS.length - 1])[1];
}

// Returns the announcements due now: [{ chat, text }]. A group first seen starts its 17-hour wait from that moment.
function runSpawns(store, now = Date.now()) {
  store.data.chats = store.data.chats || {};
  store.data.spawnAt = store.data.spawnAt || {};
  const out = [];
  Object.keys(store.data.chats).forEach((chat) => {
    if (store.data.spawnAt[chat] === undefined) { store.data.spawnAt[chat] = now; return; }
    if (now - store.data.spawnAt[chat] < INTERVAL) return;
    const count = activeCount(store, now);
    const rarity = tierFor(count);
    const { code, card } = cards.spawnRarity(chat, rarity, now);
    store.data.spawnAt[chat] = now;
    out.push({
      chat,
      text: `🃏 *A wild ${rarity} card appeared!*\n${cards.label(card)}\n\nFirst to send *.claim ${code}* keeps it. Five minutes.\n_Tier set by ${count} active hunter${count === 1 ? '' : 's'} in the last 24 hours._`,
    });
  });
  if (out.length) store.save();
  return out;
}

module.exports = { INTERVAL, ACTIVE_WINDOW, TIERS, recordChat, markActive, activeCount, tierFor, runSpawns };
