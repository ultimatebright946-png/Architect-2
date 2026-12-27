'use strict';
// Bank commands ported from the old bot: bank, deposit (dep), withdraw (wd).
const bank = require('../game/bank');

function addBankCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['bank'], ({ store, sender }) => {
    const p = me(store, sender);
    return `🏦 *BANK*\nWallet: *${p.btg || 0} BTG*\nBank: *${bank.balance(p)} BTG* (safe from robbers)\n\n.deposit <amount|all> · .withdraw <amount|all>`;
  });

  add(['deposit', 'dep'], ({ store, sender, args, now }) => {
    const r = bank.deposit(me(store, sender), args[0], now);
    if (r.ok) store.save();
    return `${r.ok ? '✅ ' : '❌ '}${r.msg}`;
  });

  add(['withdraw', 'wd'], ({ store, sender, args, now }) => {
    const r = bank.withdraw(me(store, sender), args[0], now);
    if (r.ok) store.save();
    return `${r.ok ? '✅ ' : '❌ '}${r.msg}`;
  });

  return { skipped };
}

module.exports = { addBankCommands };
