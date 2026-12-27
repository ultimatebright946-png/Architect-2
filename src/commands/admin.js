'use strict';
// Group admin commands ported from the old bot's commands/admin.js. Commands queue their WhatsApp actions with
// groupops.push; whatsapp.js runs them and sends back the text. Names already in the table are left alone.
const groupops = require('../game/groupops');

const isGroup = (ctx) => Boolean(ctx.chat && ctx.chat.endsWith('@g.us'));
const num = (id) => String(id || '').split('@')[0].split(':')[0];

// Returns an error reply, or null when the command may run.
function gate(ctx, { admin = true, bot = false } = {}) {
  if (!isGroup(ctx)) return 'Use this inside a group.';
  if (!ctx.group) return 'Group info is not ready yet. Try again in a moment.';
  if (admin && !ctx.group.admins.includes(ctx.sender.id)) return '🔒 Only group admins can use this.';
  if (bot && !ctx.group.botAdmin) return '⚠️ Make me admin first.';
  return null;
}

const queue = (ctx, run) => groupops.push({ jid: ctx.chat, run });

function addAdminCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['infogc', 'groupinfo', 'gcinfo'], (ctx) => {
    if (!isGroup(ctx)) return 'Only in groups.';
    if (!ctx.group) return '❌ Could not read group info.';
    const g = ctx.group;
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    return '╭━━『 👥 *GROUP INFO* 』━━╮\n\n' +
      `📛 *${g.subject}*\n🆔 ${num(ctx.chat)}\n` +
      `👥 Members: *${g.size}*\n🛡️ Admins: *${g.admins.length}*\n` +
      `🔒 Messages: ${g.announce ? 'Admins only' : 'Everyone'}\n` +
      `🔗 Antilink: ${cfg.antilink ? 'ON' : 'OFF'}\n👋 Welcome: ${cfg.welcome ? 'ON' : 'OFF'}\n` +
      '╰━━━━━━━━━━━━━━━━━╯';
  });

  add(['tagall', 'everyone'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const ids = ctx.group.members;
    const message = ctx.args.join(' ') || 'Attention, everyone';
    const text = [`╭━━★彡 ARCHITECT 彡★━━╮`, `┃ 𖤓 Group: ${ctx.group.subject}`, `┃ 𖤓 Members: ${ids.length}`,
      `┃ 𖤓 Message: ${message}`, '╰━━━━━━━━━━━━━╯', '', ...ids.map((i) => `ꕥ @${num(i)}`)].join('\n');
    queue(ctx, async () => ({ text, mentions: ids }));
    return '';
  });

  add(['hidetag'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const ids = ctx.group.members;
    queue(ctx, async () => ({ text: ctx.args.join(' ') || '📢', mentions: ids }));
    return '';
  });

  add(['remove', 'kick'], (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    const t = ctx.target;
    if (!t) return 'Use: .remove @user';
    if (ctx.group.admins.includes(t.id)) return 'Cannot remove an admin.';
    queue(ctx, async (sock) => {
      await sock.groupParticipantsUpdate(ctx.chat, [t.id], 'remove');
      return { text: `👢 Removed @${num(t.id)}`, mentions: [t.id] };
    });
    return '';
  });

  add(['add'], (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    const n = ctx.args.join('').replace(/\D/g, '');
    if (n.length < 8) return 'Use: .add 2348012345678';
    queue(ctx, async (sock) => {
      const res = await sock.groupParticipantsUpdate(ctx.chat, [`${n}@s.whatsapp.net`], 'add');
      const ok = res && res[0] && String(res[0].status) === '200';
      return ok ? `✅ Added ${n}` : '⚠️ Could not add (privacy settings?). Send them the invite link: .link';
    });
    return '';
  });

  const change = (action, verb, text) => (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    const t = ctx.target;
    if (!t) return `Use: .${verb} @user`;
    queue(ctx, async (sock) => {
      await sock.groupParticipantsUpdate(ctx.chat, [t.id], action);
      return { text: text(num(t.id)), mentions: [t.id] };
    });
    return '';
  };
  add(['promote'], change('promote', 'promote', (n) => `⬆️ @${n} is now admin`));
  add(['demote'], change('demote', 'demote', (n) => `⬇️ @${n} is no longer admin`));

  add(['mute', 'silence'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const t = ctx.target;
    if (!t) return 'Use: .mute @user';
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    if (!cfg.muted.includes(t.id)) cfg.muted.push(t.id);
    ctx.store.save();
    return `🔇 @${num(t.id)} is muted. Their messages in this group will be deleted until you use .unmute.`;
  });

  add(['unmute'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const t = ctx.target;
    if (!t) return 'Use: .unmute @user';
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    cfg.muted = cfg.muted.filter((i) => i !== t.id);
    ctx.store.save();
    return `🔊 @${num(t.id)} unmuted`;
  });

  add(['warn'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const t = ctx.target;
    if (!t) return 'Use: .warn @user';
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    cfg.warns[t.id] = (cfg.warns[t.id] || 0) + 1;
    const count = cfg.warns[t.id];
    if (count >= 3 && ctx.group.botAdmin && !ctx.group.admins.includes(t.id)) {
      cfg.warns[t.id] = 0;
      ctx.store.save();
      queue(ctx, async (sock) => {
        await sock.groupParticipantsUpdate(ctx.chat, [t.id], 'remove');
        return { text: `🚫 @${num(t.id)} reached 3 warns and was removed.`, mentions: [t.id] };
      });
      return '';
    }
    ctx.store.save();
    return `⚠️ @${num(t.id)} warned (${count}/3)`;
  });

  add(['close', 'lock'], (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    queue(ctx, async (sock) => {
      await sock.groupSettingUpdate(ctx.chat, 'announcement');
      return '🔒 Group closed: only admins can send.';
    });
    return '';
  });

  add(['open', 'unlock'], (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    queue(ctx, async (sock) => {
      await sock.groupSettingUpdate(ctx.chat, 'not_announcement');
      return '🔓 Group open.';
    });
    return '';
  });

  add(['link', 'invite'], (ctx) => {
    const err = gate(ctx, { bot: true });
    if (err) return err;
    queue(ctx, async (sock) => `🔗 https://chat.whatsapp.com/${await sock.groupInviteCode(ctx.chat)}`);
    return '';
  });

  add(['antilink'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    const a = (ctx.args[0] || '').toLowerCase();
    if (a !== 'on' && a !== 'off') return `Use: .antilink on/off (now ${cfg.antilink ? 'ON' : 'OFF'})`;
    cfg.antilink = a === 'on';
    ctx.store.save();
    return `🔗 Antilink ${a.toUpperCase()}${cfg.antilink && !ctx.group.botAdmin ? '\n⚠️ Make me admin so I can delete links.' : ''}`;
  });

  add(['welcome'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    const a = (ctx.args[0] || '').toLowerCase();
    if (a !== 'on' && a !== 'off') return `Use: .welcome on/off (now ${cfg.welcome ? 'ON' : 'OFF'})`;
    cfg.welcome = a === 'on';
    ctx.store.save();
    return `👋 Welcome ${a.toUpperCase()}`;
  });

  add(['setwelcome'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    const text = ctx.args.join(' ').trim();
    if (!text) {
      return `Use: .setwelcome Welcome {user} to {group}! You are member {count}.\n.setwelcome reset\n\nCurrent (${cfg.welcome ? 'ON' : 'OFF'}):\n${cfg.welcomeText || groupops.WELCOME_DEFAULT}`;
    }
    if (/^(reset|default)$/i.test(text)) {
      delete cfg.welcomeText;
      ctx.store.save();
      return '👋 Welcome message reset to the default.';
    }
    cfg.welcomeText = text.slice(0, 1000);
    cfg.welcome = true;
    ctx.store.save();
    return '✅ Welcome message saved and turned ON.';
  });

  add(['flag'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    const word = (ctx.args[0] || '').toLowerCase();
    const action = (ctx.args[1] || '').toLowerCase();
    if (!word || !['warn', 'delete', 'off'].includes(action)) {
      return 'Use: .flag <word> warn/delete\nRemove one with: .flag <word> off';
    }
    const cfg = groupops.cfg(ctx.store, ctx.chat);
    if (action === 'off') {
      if (!cfg.flags[word]) return `"${word}" is not flagged.`;
      delete cfg.flags[word];
      ctx.store.save();
      return `🏳️ "${word}" is no longer flagged.`;
    }
    cfg.flags[word] = action;
    ctx.store.save();
    return action === 'delete'
      ? `🚩 "${word}" is flagged: messages with it are deleted.`
      : `🚩 "${word}" is flagged: the sender is warned.`;
  });

  add(['flaglist'], (ctx) => {
    const err = gate(ctx, { admin: false });
    if (err) return err;
    const flags = Object.entries(groupops.cfg(ctx.store, ctx.chat).flags);
    if (!flags.length) return 'No flagged words in this group.';
    return '🚩 *FLAGGED WORDS*\n' + flags.map(([w, a]) => `• ${w} - ${a}`).join('\n');
  });

  add(['out'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    queue(ctx, async (sock) => {
      await sock.sendMessage(ctx.chat, { text: '👋 Bye!' });
      await sock.groupLeave(ctx.chat);
      return null;
    });
    return '';
  });

  // The old bot's full member scan used a registration system that the new bot does not have yet.
  add(['registerall', 'announceall', 'scanhunters'], (ctx) => {
    const err = gate(ctx);
    if (err) return err;
    return 'The member scan is not ported yet.';
  });

  return { skipped };
}

module.exports = { addAdminCommands };
