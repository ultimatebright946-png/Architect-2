'use strict';
// XP and levels. Same curve and level cap as the old bot. Blessed players gain double XP.
const LEVEL_CAP = require('./realm').LEVEL_CAP;
const BLESS_MS = 10 * 60 * 1000;
const LOCK_MS = 2 * 60 * 1000;

const xpFor = (level) => Math.floor(100 * Math.pow(level, 1.8));

// Grant XP, level up as far as the XP goes, and return how many levels were gained.
function grantXp(p, amount, now = Date.now()) {
  const mult = (p.blessedUntil && now < p.blessedUntil ? 2 : 1) * require('./wat').xpMultiplier(now) * (require('../commands/monarch_ops').xpBoostActive(now) ? 2 : 1);
  p.level = p.level || 1;
  p.xp = (p.xp || 0) + amount * mult;
  let gained = 0;
  while (p.level < LEVEL_CAP && p.xp >= xpFor(p.level)) {
    p.xp -= xpFor(p.level);
    p.level += 1;
    gained += 1;
  }
  if (p.level >= LEVEL_CAP) p.xp = 0;
  return gained;
}

// Authority effects on a target. Returns the text shown to the group.
function applyAuthority(p, fx, now = Date.now()) {
  if (fx === 'lock') {
    p.lockedUntil = now + LOCK_MS;
    return 'is bound and cannot act for 2 minutes';
  }
  if (fx === 'curse') {
    const lost = Math.floor((p.xp || 0) * 0.1);
    p.xp = (p.xp || 0) - lost;
    return `is cursed and loses ${lost} XP`;
  }
  if (fx === 'bless') {
    p.blessedUntil = now + BLESS_MS;
    return 'is blessed: double XP for 10 minutes';
  }
  if (fx === 'heal') {
    require('./vitals').refill(p);
    p.statuses = [];
    return 'is healed to full (and revived if fallen)';
  }
  return 'is affected';
}

const isLocked = (p, now = Date.now()) => !!(p && p.lockedUntil && now < p.lockedUntil);

module.exports = { LEVEL_CAP, xpFor, grantXp, applyAuthority, isLocked };
