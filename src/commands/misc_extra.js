'use strict';
// Commands from the old bot's economy, player, anime, architect and combat groups: vault, arena, code, restore codes,
// manhwa picks, .edit, .survival, battle1, and grantauthority. Ported from the old bot's play.js, web.js, restore.js,
// hunter.js and monarch.js.
const crypto = require('crypto');
const outbox = require('../game/outbox');
const media = require('../game/media_sources');
const sentLog = require('../game/sent_log');
const battle = require('../game/battle');
const { MANHWA } = require('../data/manhwa');

const AUTHORITY_OK = ['control', 'grant', 'possess', 'announce'];
const GENRES = ['action', 'fantasy', 'romance', 'horror', 'drama', 'comedy', 'school', 'martial', 'thriller', 'isekai', 'sports', 'supernatural', 'psychological', 'adventure', 'superpower'];
const RESTORE_TTL_MS = 30 * 24 * 60 * 60 * 1000;


async function manhwaCover(title) {
  const query = 'query($s:String){Media(search:$s,type:MANGA,countryOfOrigin:"KR"){coverImage{extraLarge large}siteUrl}}';
  const d = await media.postJson('https://graphql.anilist.co', { query, variables: { s: title } });
  const m = d && d.data && d.data.Media;
  return m ? { img: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || null, url: m.siteUrl || null } : null;
}

function addMiscExtraCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  // ---------- economy ----------
  add(['vault'], (ctx) => (table.bank ? table.bank(ctx) : 'Use .bank'));

  add(['minigame', 'arena'], () => {
    const site = process.env.SITE_URL || process.env.PUBLIC_URL;
    return site
      ? `🎮 *SYSTEM ARENA*\nThe arena is not on the new website yet. Your website account is at ${site}`
      : '🎮 *SYSTEM ARENA*\nThe arena is not set up yet. It needs the website (SITE_URL) first.';
  });

  add(['code', 'otp'], (ctx) => {
    if (ctx.group) return 'Send this in a private chat with me.';
    return 'Sign-up, login and reset codes are sent to this chat when you ask for one on the website. Ask again there for a new code. Codes last a few minutes and are never stored in readable form.';
  });

  // ---------- restore codes (move a character to a new copy of the bot) ----------
  add(['rc'], (ctx) => {
    const p = me(ctx);
    const codes = (ctx.store.data.restoreCodes = ctx.store.data.restoreCodes || {});
    Object.keys(codes).forEach((k) => { if (codes[k].owner === p.id) delete codes[k]; });
    let code;
    do { code = crypto.randomBytes(4).toString('hex').toUpperCase(); } while (codes[code]);
    codes[code] = {
      owner: p.id, name: p.name, at: ctx.now || Date.now(),
      level: p.level || 1, btg: p.btg || 0, stats: { ...(p.stats || {}) }, rank: p.rank || 'E',
    };
    ctx.store.save();
    return `🔑 Your restore code: *${code}*\nIt carries your level, rank, BTG and stats. Send .redeem ${code} to use it. Making a new code cancels this one. It expires after 30 days.`;
  });

  add(['redeem'], (ctx) => {
    const p = me(ctx);
    const code = String(ctx.args[0] || '').trim().toUpperCase();
    const codes = ctx.store.data.restoreCodes || {};
    const r = codes[code];
    if (!code || !r) return 'Use: .redeem <code>. The code is wrong, used, or expired.';
    if ((ctx.now || Date.now()) - r.at > RESTORE_TTL_MS) { delete codes[code]; ctx.store.save(); return 'That code has expired.'; }
    if ((p.level || 1) > 1 || p.restored) return 'Only a new hunter (level 1, never restored) can redeem a restore code.';
    p.level = r.level;
    p.rank = r.rank;
    p.btg = (p.btg || 0) + r.btg;
    p.stats = { ...(p.stats || {}), ...r.stats };
    p.restored = true;
    delete codes[code];
    ctx.store.save();
    return `♻️ Restored *${r.name}*: level ${r.level}, rank ${r.rank}, ${r.btg} BTG.`;
  });

  // ---------- anime ----------
  add(['smanhwa', 'manhwa', 'readlist'], async (ctx) => {
    const want = String(ctx.args[0] || '').toLowerCase();
    if (want && !GENRES.includes(want)) return `Pick a genre: ${GENRES.join(', ')}\nExample: *.smanhwa romance*`;
    const pool = MANHWA.filter((m) => !want || m[1].split(' ').includes(want));
    const picks = pool.slice().sort(() => Math.random() - 0.5).slice(0, 5);
    const covers = await Promise.all(picks.map((p) => manhwaCover(p[0]).catch(() => null)));
    const text = `📚 *MANHWA FOR YOU*${want ? ` (${want})` : ''}\n\n${picks.map((p, i) => `${i + 1}. *${p[0]}*\n    🏷️ ${p[1].split(' ').join(', ')}\n    ${p[2]}${covers[i] && covers[i].url ? `\n    🔗 ${covers[i].url}` : ''}`).join('\n\n')}\n\n🔁 Send *.smanhwa* again for new picks, or add a genre.`;
    const first = covers.find((x) => x && x.img);
    if (first) {
      outbox.later(Promise.resolve({ chat: ctx.chat, message: { image: { url: first.img }, caption: text } }));
      return '📚 Finding picks...';
    }
    return text;
  });

  // ---------- architect: edit the bot's last message ----------
  add(['edit', 'editmsg'], (ctx) => {
    const text = ctx.args.join(' ').trim();
    if (!text) return 'Use: .edit <new text>. I edit my last message in this chat.';
    const last = sentLog.lastEditable(ctx.chat, ctx.now || Date.now());
    if (!last) return '❌ I can only edit my own recent messages (WhatsApp allows about 15 minutes).';
    outbox.later(Promise.resolve({ chat: ctx.chat, message: { text, edit: last.key } }));
    return '✏️ Editing my last message...';
  });

  // ---------- combat ----------
  add(['battle1'], (ctx) => (table.fightstatus ? table.fightstatus(ctx) : 'Use .fightstatus'));

  // .survival: hunt, and each win in a row adds a wave. .survival reset starts the count again.
  add(['survival'], (ctx) => {
    const p = me(ctx);
    if (String(ctx.args[0] || '').toLowerCase() === 'reset') { p.survivalWave = 0; ctx.store.save(); return '🌊 Survival wave reset to 0.'; }
    if (!table.fight) return 'Use .fight';
    const text = table.fight(ctx);
    const fight = battle.fightOf(p.id, ctx.now || Date.now());
    if (fight) fight.survival = true;
    return `🌊 *SURVIVAL* · wave ${p.survivalWave || 0} cleared\n${text}`;
  });

  // ---------- creator: delegated authority ----------
  add(['grantauthority'], (ctx) => {
    if (!ctx.isOwner) return '🔒 Only the Owner can do that.';
    const perm = String(ctx.args[ctx.args.length - 1] || '').toLowerCase();
    const targetToken = ctx.args.length > 1 ? ctx.args[0] : null;
    const { findPlayer } = require('./court');
    const t = targetToken ? findPlayer(ctx, targetToken) : null;
    if (!t || !AUTHORITY_OK.includes(perm)) {
      return `Use: .grantauthority @player <${AUTHORITY_OK.join('|')}>\ncontrol → .control · grant → .worldevent · possess → .summonarmy · announce → .announce`;
    }
    t.auth = Array.from(new Set([...(t.auth || []), perm]));
    ctx.store.save();
    return `🗝️ ${t.name} may now use the "${perm}" authority.`;
  });

  return { skipped };
}

module.exports = { addMiscExtraCommands };
