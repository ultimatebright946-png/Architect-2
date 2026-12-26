// Honor score: quitting PvP and standing still cost honor. Below the threshold, RPG play is locked.
const START_HONOR = 100;
const LOCK_BELOW = 70;
const FORFEIT_PENALTY = 5;
const IDLE_PENALTY = 3;
const IDLE_SECONDS = 50;
const PVP_COOLDOWN_MS = 2 * 60 * 1000;

function honorOf(player) {
  return player.honor == null ? START_HONOR : player.honor;
}

function applyPenalty(player, amount) {
  player.honor = Math.max(0, honorOf(player) - amount);
  return player.honor;
}

// .forfeit: leave a PvP fight, lose honor, and block PvP for 2 minutes.
function forfeit(player, now = Date.now()) {
  applyPenalty(player, FORFEIT_PENALTY);
  player.pvpBlockedUntil = now + PVP_COOLDOWN_MS;
  return player.honor;
}

// Standing still for over 50 seconds in a fight costs honor.
function idlePenalty(player, secondsStill) {
  if (secondsStill > IDLE_SECONDS) applyPenalty(player, IDLE_PENALTY);
  return player.honor;
}

function canPvp(player, now = Date.now()) {
  if (honorOf(player) < LOCK_BELOW) return { ok: false, reason: 'Your honor is too low. RPG play is locked.' };
  if ((player.pvpBlockedUntil || 0) > now) return { ok: false, reason: 'You forfeited recently. Wait before PvP.' };
  return { ok: true };
}

function rpgLocked(player) {
  return honorOf(player) < LOCK_BELOW;
}

module.exports = { START_HONOR, LOCK_BELOW, honorOf, forfeit, idlePenalty, canPvp, rpgLocked };
