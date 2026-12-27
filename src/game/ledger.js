'use strict';
// BTG transaction log, kept on the player (newest last, capped) so .transactions can show it.
const CAP = 100;
const LAGOS = 'Africa/Lagos';

function log(p, kind, amount, note, now = Date.now()) {
  p.tx = p.tx || [];
  p.tx.push({ k: kind, a: amount, n: note, t: now, b: p.btg || 0 });
  if (p.tx.length > CAP) p.tx.splice(0, p.tx.length - CAP);
}

function fmtTime(ts) {
  return new Date(ts).toLocaleString('en-GB', { timeZone: LAGOS, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

const ICON = { claim: '🎁', work: '💼', mine: '⛏️', reward: '🏆', play: '⚔️', give_out: '📤', give_in: '📥', shop: '🛒', admin: '👑' };

module.exports = { log, fmtTime, ICON };
