'use strict';
// World rules shared by every system: level cap, death and revive, the Creator and Monarch/Ruler immunity,
// and the bonuses that vessels and staff get. Ported from the old bot's lib/realm.js.
const LEVEL_CAP = Math.max(10, Number(process.env.MAX_LEVEL) || 500);
const REVIVE_MIN = Number(process.env.REVIVE_MINUTES || 15);

// The Creator and every seated Monarch or Ruler.
const staff = (p) => !!(p && (p.creator || p.seat));
const isVessel = (p) => !!(p && p.vessel);

// A dead player stays dead for REVIVE_MIN minutes, unless a staff member revives them first.
function isDead(p, now = Date.now()) {
  if (!p || !p.dead) return false;
  if (now - p.dead.at > REVIVE_MIN * 60000) { p.dead = null; return false; }
  return true;
}

// Mark a player dead. Staff cannot die.
function die(p, where, now = Date.now()) {
  if (staff(p)) return false;
  p.dead = { at: now, where: String(where || '').slice(0, 40) };
  return true;
}

// Only staff can revive before the timer runs out. `force` is for system revives.
function revive(target, actor, force) {
  if (!force && !staff(actor)) return { ok: false, msg: `Only a Monarch, a Ruler or the Creator can revive the fallen. Otherwise wait ${REVIVE_MIN} minutes.` };
  if (!isDead(target)) return { ok: false, msg: `${target.name} is not dead.` };
  target.dead = null;
  return { ok: true, msg: `${target.name} was revived by ${force ? 'the system' : actor.name} with full HP.` };
}

const baseHearts = (p) => 7 + Math.min(33, Math.floor((p.level || 1) / 5));

// Bonuses for staff and vessels (applied where combat and stats are ported).
function bonus(p) {
  if (staff(p)) return { dmgPct: 60, hp: 10, crit: 10 };
  if (isVessel(p)) return { dmgPct: 50, crit: 8 };
  return {};
}

// XP multiplier: vessels and blessed players gain double.
function xpMult(p, now = Date.now()) {
  let m = 1;
  if (isVessel(p)) m *= 2;
  if (p.blessedUntil && p.blessedUntil > now) m *= 2;
  return m;
}

module.exports = { LEVEL_CAP, REVIVE_MIN, staff, isVessel, isDead, die, revive, baseHearts, bonus, xpMult };
