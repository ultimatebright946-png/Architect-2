'use strict';
// .rob: steal BTG from another player's WALLET. BTG kept in the bank cannot be robbed (the new bot has no bank yet).
const ledger = require('./ledger');
const CFG = { COOLDOWN: 10 * 60000, IMMUNE: 15 * 60000, MIN_WALLET: 3, CHANCE: 0.45, TAKE: [0.10, 0.30], MAX_TAKE: 5, FINE: 0.10, MAX_FINE: 1 };
const wait = (ms) => { const m = Math.ceil(ms / 60000); return `${m} minute${m === 1 ? '' : 's'}`; };

function rob(thief, victim, rng = Math.random, now = Date.now()) {
  if (!victim) return { ok: false, msg: 'Who do you want to rob? Use .rob @player.' };
  if (victim.id === thief.id) return { ok: false, msg: 'You cannot rob yourself.' };
  const left = (thief.robAt || 0) + CFG.COOLDOWN - now;
  if (left > 0) return { ok: false, msg: `🕵️ You are laying low. You can rob again in ${wait(left)}.` };
  const safe = (victim.robbedAt || 0) + CFG.IMMUNE - now;
  if (safe > 0) return { ok: false, msg: `🛡️ ${victim.name} was robbed recently and is on guard for ${wait(safe)}.` };
  const wallet = victim.btg || 0;
  if (wallet < CFG.MIN_WALLET) return { ok: false, msg: `💸 ${victim.name} has under ${CFG.MIN_WALLET} BTG in their wallet.` };
  thief.robAt = now;
  if (rng() < CFG.CHANCE) {
    const pct = CFG.TAKE[0] + rng() * (CFG.TAKE[1] - CFG.TAKE[0]);
    const take = Math.max(1, Math.min(CFG.MAX_TAKE, Math.floor(wallet * pct)));
    victim.btg -= take;
    thief.btg = (thief.btg || 0) + take;
    ledger.log(victim, 'robbed', -take, `Robbed by ${thief.name}`, now);
    ledger.log(thief, 'rob', take, `Robbed ${victim.name}`, now);
    victim.robbedAt = now;
    return { ok: true, win: true, amount: take, msg: `🥷 *Robbery successful!* You stole *${take} BTG* from ${victim.name}.\n💰 Wallet: ${thief.btg} BTG` };
  }
  const fine = Math.min(CFG.MAX_FINE, Math.floor((thief.btg || 0) * CFG.FINE));
  if (fine > 0) {
    thief.btg -= fine;
    victim.btg = (victim.btg || 0) + fine;
    ledger.log(thief, 'rob', -fine, `Caught robbing ${victim.name}`, now);
    ledger.log(victim, 'rob', fine, `Compensation from ${thief.name}`, now);
  }
  return { ok: true, win: false, amount: fine, msg: `🚨 *Caught!* ${victim.name} spotted you.${fine ? ` You paid a fine of *${fine} BTG*.` : ' You had nothing to fine.'}` };
}

module.exports = { rob, CFG };
