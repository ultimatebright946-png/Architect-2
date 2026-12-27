'use strict';
// Menu themes and view-once text: .vt, .settheme / .setwallpaper, .resettheme.
// Names already in the table are reported in `skipped` and left alone.
const themes = require('../game/themes');
const outbox = require('../game/outbox');

function addThemeCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const isGroup = (ctx) => Boolean(ctx.chat && ctx.chat.endsWith('@g.us'));

  // Who the theme is for: "everyone" (the group, admins only) or "you" (the sender).
  function scopeKey(ctx, scope) {
    if (scope === 'everyone') {
      if (!isGroup(ctx)) return { error: 'The group theme works inside a group.' };
      if (!ctx.group || !ctx.group.admins.includes(ctx.sender.id)) return { error: '🔒 Only group admins can set the theme for everyone.' };
      return { key: ctx.chat };
    }
    return { key: ctx.sender.id };
  }

  add(['vt'], (ctx) => {
    const text = ctx.args.join(' ').trim();
    if (!text) return 'Use: .vt <text>';
    if (!ctx.chat) return 'Use this inside a chat.';
    outbox.later(themes.textCard(text).then((png) => ({ chat: ctx.chat, message: { image: png, viewOnce: true } })));
    return '';
  });

  // WhatsApp wallpapers cannot be set by a bot, so .setwallpaper sends the picture back for the player to save and set by hand.
  add(['setwallpaper'], (ctx) => {
    if (!ctx.quotedImage) return 'Reply to a picture with .setwallpaper';
    outbox.later(Promise.resolve({ chat: ctx.chat, message: { image: ctx.quotedImage, caption: '🖼️ Here is your wallpaper. Save it, then set it yourself: WhatsApp > Settings > Chats > Wallpaper. I cannot change the wallpaper for you.' } }));
    return '';
  });

  add(['settheme'], (ctx) => {
    const scope = (ctx.args[0] || 'you').toLowerCase();
    if (!['you', 'everyone'].includes(scope)) return 'Use: reply to a picture with .settheme everyone (or .settheme you)';
    if (!ctx.quotedImage) return 'Reply to a picture with .settheme everyone';
    const k = scopeKey(ctx, scope);
    if (k.error) return k.error;
    // Saving the picture is async, so the reply goes through the outbox once it is stored.
    outbox.later((async () => {
      const file = await themes.saveTheme(k.key, ctx.quotedImage);
      ctx.store.data.themes = ctx.store.data.themes || {};
      ctx.store.data.themes[k.key] = file;
      ctx.store.save();
      return { chat: ctx.chat, message: { text: `✅ Theme set for *${scope}*. The .menu picture will use it.` } };
    })());
    return '';
  });

  add(['resettheme'], (ctx) => {
    const scope = (ctx.args[0] || 'you').toLowerCase();
    const k = scopeKey(ctx, scope);
    if (k.error) return k.error;
    const map = ctx.store.data.themes || {};
    if (!map[k.key]) return `No ${scope} theme is set.`;
    delete map[k.key];
    ctx.store.save();
    return `✅ Theme reset for *${scope}*.`;
  });

  return { skipped };
}

module.exports = { addThemeCommands };
