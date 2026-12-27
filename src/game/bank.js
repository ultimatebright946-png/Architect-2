'use strict';
// The bank: BTG kept safe here cannot be robbed. Deposits and withdrawals move BTG between wallet and bank.
const ledger = require('./ledger');

function balance(p) {
  return (p.bank && p.bank.bal) || 0;
}

function deposit(p, v, now = Date.now()) {
  const n = String(v || '').toLowerCase() === 'all' ? (p.btg || 0) : Math.floor(Number(String(v || '').replace(/[,_]/g, '')));
  if (!(n >= 1)) return { ok: false, msg: 'Use: .deposit <amount|all>' };
  if (n > (p.btg || 0)) return { ok: false, msg: `You only have ${p.btg || 0} BTG in your wallet.` };
  p.btg -= n;
  p.bank = { bal: balance(p) + n };
  ledger.log(p, 'deposit', -n, 'Deposited to the bank', now);
  return { ok: true, msg: `🏦 Deposited ${n} BTG. Bank: ${p.bank.bal} BTG.` };
}

function withdraw(p, v, now = Date.now()) {
  const n = String(v || '').toLowerCase() === 'all' ? balance(p) : Math.floor(Number(String(v || '').replace(/[,_]/g, '')));
  if (!(n >= 1)) return { ok: false, msg: 'Use: .withdraw <amount|all>' };
  if (n > balance(p)) return { ok: false, msg: `Your bank holds ${balance(p)} BTG.` };
  p.bank.bal -= n;
  p.btg = (p.btg || 0) + n;
  ledger.log(p, 'withdraw', n, 'Withdrew from the bank', now);
  return { ok: true, msg: `🏦 Withdrew ${n} BTG. Wallet: ${p.btg} BTG.` };
}

module.exports = { balance, deposit, withdraw };
