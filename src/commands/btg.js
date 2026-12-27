'use strict';
// Commands for BTG earning and achievements: .claimbtg, .earnbtg, .achievements.
const btg = require('../game/btg');
const achievements = require('../game/achievements');

function addBtgCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['claimbtg', 'dailybtg'], ({ store, sender, now }) => {
    const p = me(store, sender);
    const r = btg.claimDaily(p, now);
    store.save();
    if (!r.ok) return r.msg;
    const extra = r.bonus ? `\n🔥 ${r.streak}-day streak bonus: +${r.bonus} BTG.` : '';
    return `🎁 You claimed *${r.amount} BTG*. Streak: ${r.streak} day${r.streak === 1 ? '' : 's'}.${extra}\nBalance: ${p.btg} BTG`;
  });

  add(['earnbtg', 'btgways'], () => `💎 *WAYS TO EARN BTG*\n${btg.WAYS.join('\n')}`);

  add(['achievements', 'achievement', 'badges'], ({ store, sender }) => {
    const p = me(store, sender);
    const news = achievements.check(p);
    store.save();
    const head = news.length ? news.join('\n') + '\n\n' : '';
    return `${head}🏆 *ACHIEVEMENTS*\n${achievements.list(p).join('\n')}`;
  });

  // .equipbadge <name> - show one unlocked achievement as your badge.
  add(['equipbadge'], ({ store, sender, args }) => {
    const p = me(store, sender);
    const unlocked = achievements.ACH.filter((a) => p.achievements?.[a.id]);
    const q = args.join(' ').trim().toLowerCase();
    if (!q) return `Your badges: ${unlocked.map((a) => a.name).join(', ') || 'none yet'}`;
    const pick = unlocked.find((a) => a.name.toLowerCase() === q);
    if (!pick) return 'You have not unlocked that achievement. Send .achievements to see yours.';
    p.badge = pick.id;
    store.save();
    return `🎖️ Equipped *${pick.name}*`;
  });

  return { skipped };
}

module.exports = { addBtgCommands };
