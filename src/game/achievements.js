'use strict';
// Achievements, merged from the old bot's two lists (commands/origin.js and lib/social.js).
// Each one pays once: coins from the old bot's rule, plus BTG for the new bot.
const records = require('./records');
const btg = require('./btg');

const r = (p) => records.of(p);
const ACH = [
  { id: 'stand_user', name: 'Stand User', desc: 'Awaken your stand.', test: (p) => !!p.stand, btg: 1 },
  { id: 'first_blood', name: 'First Blood', desc: 'Win your first battle.', test: (p) => r(p).wins >= 1, btg: 1 },
  { id: 'rising_hunter', name: 'Rising Hunter', desc: 'Reach level 10.', test: (p) => (p.level || 1) >= 10, btg: 1 },
  { id: 'veteran', name: 'Veteran', desc: 'Win 25 battles.', test: (p) => r(p).wins >= 25, btg: 2 },
  { id: 'warlord', name: 'Warlord', desc: 'Win 100 battles.', test: (p) => r(p).wins >= 100, btg: 4 },
  { id: 'duelist', name: 'Duelist', desc: 'Win 10 PvP duels.', test: (p) => r(p).pvpWins >= 10, btg: 3 },
  { id: 'boss_breaker', name: 'Boss Breaker', desc: 'Defeat 5 bosses.', test: (p) => r(p).bosses >= 5, btg: 3 },
  { id: 'dungeon_delver', name: 'Dungeon Delver', desc: 'Clear 10 dungeons.', test: (p) => r(p).dungeons >= 10, btg: 3 },
  { id: 'tycoon', name: 'Tycoon', desc: 'Hold 100,000 gold.', test: (p) => (p.coins || 0) >= 100000, btg: 2 },
  { id: 'millionaire', name: 'Millionaire', desc: 'Hold 1,000,000 gold.', test: (p) => (p.coins || 0) >= 1000000, btg: 5 },
  { id: 'ascendant', name: 'Ascendant', desc: 'Reach level 50.', test: (p) => (p.level || 1) >= 50, btg: 5 },
  { id: 'loyal', name: 'Loyal Hunter', desc: 'Claim your BTG seven days in a row.', test: (p) => r(p).streak >= 7, btg: 2 },
];

const COIN_REWARD = 500;

// Unlock anything newly earned. Returns the announcement lines (empty when nothing new).
function check(p) {
  p.achievements = p.achievements || {};
  const news = [];
  ACH.forEach((a) => {
    if (p.achievements[a.id]) return;
    if (!a.test(p)) return;
    p.achievements[a.id] = Date.now();
    p.coins = (p.coins || 0) + COIN_REWARD;
    btg.grant(p, a.btg);
    news.push(`🏆 Unlocked *${a.name}* (+${COIN_REWARD} gold, +${a.btg} BTG)`);
  });
  return news;
}

// The full list with progress, for .achievements.
function list(p) {
  p.achievements = p.achievements || {};
  return ACH.map((a) => `${p.achievements[a.id] ? '✅' : '🔒'} *${a.name}* - ${a.desc} (${a.btg} BTG)`);
}

module.exports = { ACH, check, list };
