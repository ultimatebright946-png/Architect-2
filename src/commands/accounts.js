'use strict';
// Website account commands: .signup, .website / .site, .linkaccount, .unlinkaccount, .2fa / .twofa, .weblogin.
// Logic lives in src/game/accounts.js. Names already in the table are reported in `skipped` and left alone.
const accounts = require('../game/accounts');

const siteUrl = () => (process.env.SITE_URL || process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const siteLine = () => (siteUrl() ? siteUrl() : '(the owner has not set SITE_URL yet)');

function addAccountCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['signup'], ({ store, sender }) => {
    const me = accounts.byUid(store, sender.id);
    if (me) return `You already have a website login: *${me.username}*. Sign in at ${siteLine()}/login`;
    return `🌐 Create your website login here:\n${siteLine()}/signup\n\nUse the same WhatsApp number. I will send you a code to confirm it.`;
  });

  add(['website', 'site'], () => `🌐 *Architect 2 website*\nHome: ${siteLine()}\nSign up: ${siteLine()}/signup\nSign in: ${siteLine()}/login`);

  add(['linkaccount'], ({ store, sender }) => {
    const r = accounts.linkStart(store, sender.id);
    return r.msg;
  });

  add(['unlinkaccount'], ({ store, sender, args }) => {
    if ((args[0] || '').toLowerCase() !== 'yes') {
      return '⚠️ This removes your website login (your game progress stays). To confirm, send *.unlinkaccount yes*';
    }
    const r = accounts.unlink(store, sender.id);
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  });

  add(['2fa', 'twofa'], ({ store, sender, args }) => {
    const mode = (args[0] || '').toLowerCase();
    if (mode !== 'on' && mode !== 'off') {
      const acc = accounts.byUid(store, sender.id);
      if (!acc) return 'Set up your website login first. Send .signup for the link.';
      return `2FA is currently *${acc.twofa ? 'ON' : 'OFF'}*. Use *.2fa on* or *.2fa off*.`;
    }
    const r = accounts.setTwoFactor(store, sender.id, mode === 'on');
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  });

  add(['weblogin'], ({ store, sender, args }) => {
    if (args[0]) return 'Send just *.weblogin* and I will send you a sign-in code here.';
    const r = accounts.requestWeblogin(store, sender.id);
    if (!r.ok) return '❌ ' + r.msg;
    return `🔑 Your website sign-in code is sent to you here. Enter it on ${siteLine()}/login with your username or number. It works for 10 minutes.`;
  });

  return { skipped };
}

module.exports = { addAccountCommands };
