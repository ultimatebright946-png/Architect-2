const fs = require('fs');
const path = require('path');
const MENU_IMAGE = path.join(__dirname, '..', 'media', 'menu.jpg');
// WhatsApp connection via Baileys, plus the AI replies, group link resolution and the anime news poll.
// Not run against a live account yet: Baileys must be installed (`npm install`) on a machine with network access.
const { createBot } = require('./index');
const ai = require('./ai');
const news = require('./game/anime_news');
const groupLinks = require('./game/group_links');
const spawns = require('./game/spawns');
const outbox = require('./game/outbox');
const sentLog = require('./game/sent_log');
const groupops = require('./game/groupops');
const themes = require('./game/themes');
const { splitMenu, chunkMenu } = require('./commands/menu');
let spawnTimer = null;
let outTimer = null;

const META_TTL_MS = 60 * 1000;
const metaCache = new Map();
const num = (id) => String(id || '').split('@')[0].split(':')[0];

// Newer WhatsApp sends some senders as @lid ids, which are not phone numbers. Use the phone number Baileys knows for them,
// so owner checks and anything that shows a number work. If there is no mapping, the id is kept.
async function phoneOf(sock, jid) {
  if (!String(jid || '').endsWith('@lid')) return jid;
  try {
    const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(jid);
    return pn || jid;
  } catch (e) {
    return jid;
  }
}

// Group facts the admin commands need: subject, members, admins, whether the bot is admin. Cached for a minute.
async function groupInfo(sock, jid) {
  const hit = metaCache.get(jid);
  if (hit && Date.now() - hit.at < META_TTL_MS) return hit.info;
  const m = await sock.groupMetadata(jid).catch(() => null);
  if (!m) return null;
  const me = num(sock.user?.id);
  const members = m.participants.map((p) => p.id);
  const info = {
    subject: m.subject,
    size: members.length,
    members,
    admins: m.participants.filter((p) => p.admin).map((p) => p.id),
    botAdmin: m.participants.some((p) => num(p.id) === me && p.admin),
    announce: !!m.announce,
  };
  metaCache.set(jid, { at: Date.now(), info });
  return info;
}

const NEWS_EVERY_MS = 30 * 60 * 1000;

// Group IDs resolved from GAMBLE_GC, GUILDWAR_GC and ANN_GROUP. Filled in when the connection opens.
const groups = { gamble: null, guildwar: null, news: null, errors: {} };

// Post new anime headlines to the news group (resolved from ANN_GROUP), if one is set.
function startNews(sock, { seen = new Set(), channel = process.env.ANN_CHANNEL } = {}) {
  const tick = async () => {
    try {
      const lines = await news.poll({ seen });
      for (const text of lines) {
        for (const jid of [channel, groups.news].filter(Boolean)) await sock.sendMessage(jid, { text });
      }
    } catch (e) {
      console.error('anime news:', e.message);
    }
  };
  tick();
  return setInterval(tick, NEWS_EVERY_MS);
}

async function start({ authDir = './auth', bot = createBot() } = {}) {
  const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage } = require('@whiskeysockets/baileys');
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  // Pairing code instead of QR: set PAIRING_NUMBER (country code, digits only). Only used while the bot is not logged in yet.
  const pairingNumber = String(process.env.PAIRING_NUMBER || '').replace(/\D/g, '');
  const wantPairing = Boolean(pairingNumber) && !state.creds.registered;
  const sock = makeWASocket({ auth: state, printQRInTerminal: !wantPairing });
  if (wantPairing) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(pairingNumber);
        const pretty = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
        console.log(`[pairing] Link code for ${pairingNumber}: ${pretty}`);
        console.log('[pairing] On the phone: WhatsApp > Linked devices > Link a device > Link with phone number instead, then type the code.');
      } catch (e) {
        console.error('[pairing] could not get a code:', e.message);
      }
    }, 3000);
  }

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      Object.assign(groups, await groupLinks.resolveAll(sock));
      console.log('[groups]', JSON.stringify({ gamble: groups.gamble, guildwar: groups.guildwar, news: groups.news, errors: groups.errors }));
      if (groups.gamble) {
        try {
          const code = await sock.groupInviteCode(groups.gamble);
          if (code) groupLinks.setGambleLink(`https://chat.whatsapp.com/${code}`);
        } catch (e) {
          console.log('[groups] could not read the gamble invite link:', e.message);
        }
      }
      startNews(sock);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) start({ authDir, bot });
    }
  });

  // Audio and other messages that finished downloading.
  clearInterval(outTimer);
  outTimer = setInterval(async () => {
    for (const out of outbox.drain()) {
      const sent = await sock.sendMessage(out.chat || '', out.message).catch(() => null);
      if (sent && sent.key && out.chat && out.message && out.message.text && !out.message.edit) sentLog.record(out.chat, sent.key, out.message.text);
    }
    // Group actions queued by the admin commands (tagall, kick, lock, invite links...).
    for (const op of groupops.drain()) {
      try {
        const res = await op.run(sock);
        metaCache.delete(op.jid);
        const out = typeof res === 'string' ? { text: res } : res;
        if (out && out.text) await sock.sendMessage(op.jid, { text: out.text, mentions: out.mentions || [] });
      } catch (e) {
        console.error('group action:', e.message);
      }
    }
  }, 1000);

  // Timed card spawns: checked every ten minutes, one card per group every 17 hours.
  clearInterval(spawnTimer);
  spawnTimer = setInterval(async () => {
    for (const s of spawns.runSpawns(bot.store)) await sock.sendMessage(s.chat, { text: s.text }).catch(() => {});
  }, 10 * 60 * 1000);

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;
      const jid = m.key.remoteJid;
      const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
      const senderId = m.key.participant || jid;
      const sender = { id: senderId, number: await phoneOf(sock, senderId), name: m.pushName || 'Hunter' };

      // Commands first; a message that is not a command and asks a question goes to the AI.
      spawns.recordChat(bot.store, jid);
      const mentions = m.message.extendedTextMessage?.contextInfo?.mentionedJid || [];

      // Group rules: muted people and links (antilink) are deleted before anything else runs.
      let group = null;
      if (jid.endsWith('@g.us')) {
        group = await groupInfo(sock, jid);
        if (group) {
          const isAdmin = group.admins.includes(senderId);
          const cfg = groupops.cfg(bot.store, jid);
          const muted = !isAdmin && groupops.isMuted(bot.store, jid, senderId);
          const link = !isAdmin && cfg.antilink && group.botAdmin && groupops.isLink(text);
          if (muted || link) {
            await sock.sendMessage(jid, { delete: m.key }).catch(() => {});
            continue;
          }
          const flagged = !isAdmin && groupops.flagHit(bot.store, jid, text);
          if (flagged) {
            if (flagged.action === 'delete' && group.botAdmin) {
              await sock.sendMessage(jid, { delete: m.key }).catch(() => {});
              await sock.sendMessage(jid, { text: `🚫 @${num(senderId)} that message was deleted for a flagged word.`, mentions: [senderId] });
              continue;
            }
            await sock.sendMessage(jid, { text: `⚠️ @${num(senderId)} "${flagged.word}" is flagged in this group.`, mentions: [senderId] });
          }
        }
      }

      const target = mentions[0] ? { id: mentions[0], name: num(mentions[0]) } : null;
      // A quoted picture is downloaded for .settheme / .setwallpaper.
      let quotedImage = null;
      const quotedCtx = m.message.extendedTextMessage?.contextInfo;
      const cmdText = text.trim();
      const wantsPicture = /^\.(settheme|setwallpaper|sticker|s|soundsticker|ssticker)\b/i.test(cmdText) && quotedCtx?.quotedMessage?.imageMessage;
      const wantsSticker = /^\.(toimage|toimg)\b/i.test(cmdText) && quotedCtx?.quotedMessage?.stickerMessage;
      // A video for .tomp3: either replied to, or sent with the command as its caption.
      const wantsVideo = /^\.tomp3\b/i.test(cmdText) && quotedCtx?.quotedMessage?.videoMessage;
      const ownVideo = /^\.tomp3\b/i.test(cmdText) && m.message.videoMessage && !quotedCtx?.quotedMessage;
      // A profile picture for .pfp: the mentioned person, or the sender.
      let profileUrl = null;
      if (/^\.pfp\b/i.test(cmdText)) {
        profileUrl = await sock.profilePictureUrl(mentions[0] || senderId, 'image').catch(() => null);
      }
      if (ownVideo) {
        quotedImage = await downloadMediaMessage({ key: m.key, message: m.message }, 'buffer', {}).catch(() => null);
      } else if (wantsPicture || wantsSticker || wantsVideo) {
        quotedImage = await downloadMediaMessage(
          { key: { remoteJid: jid, id: quotedCtx.stanzaId, participant: quotedCtx.participant }, message: quotedCtx.quotedMessage },
          'buffer', {},
        ).catch(() => null);
      }
      let reply = bot.handle(text, sender, { chat: jid, mentions, target, group, quotedImage, profileUrl });
      if (reply === null && /@architect|\?$/i.test(text)) {
        reply = await ai.reply(text);
      }
      // .menu goes out as one picture with the header as its caption, then the full list as text, like the old bot.
      const menuPicture = themes.themeFor(bot.store, jid, senderId) || MENU_IMAGE;
      if (/^\.menu\b/i.test(text.trim()) && reply && fs.existsSync(menuPicture)) {
        const { caption, rest } = splitMenu(reply);
        await sock.sendMessage(jid, { image: fs.readFileSync(menuPicture), caption }, { quoted: m });
        for (const chunk of chunkMenu(rest)) await sock.sendMessage(jid, { text: chunk });
      } else if (reply) {
        await sock.sendMessage(jid, { text: reply }, { quoted: m });
      }
    }
  });

  // Welcome message for people who join a group that has welcome turned on.
  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    metaCache.delete(id);
    if (action !== 'add') return;
    const cfg = groupops.cfg(bot.store, id);
    if (!cfg.welcome) return;
    const info = await groupInfo(sock, id);
    if (!info) return;
    for (const p of participants) {
      const text = groupops.renderWelcome(cfg.welcomeText, { user: num(p), group: info.subject, count: info.size });
      await sock.sendMessage(id, { text, mentions: [p] }).catch(() => {});
    }
  });

  return sock;
}

module.exports = { start, startNews, groups };
