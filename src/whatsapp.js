const fs = require('fs');
const path = require('path');
const MENU_IMAGE = path.join(__dirname, '..', 'media', 'menu.jpg');
// WhatsApp connection via Baileys, plus the AI replies, group link resolution and the anime news poll.
// Not run against a live account yet: Baileys must be installed (`npm install`) on a machine with network access.
const { createBot } = require('./index');
const ai = require('./ai');
const news = require('./game/anime_news');
const groupLinks = require('./game/group_links');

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
  const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const sock = makeWASocket({ auth: state, printQRInTerminal: true });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      Object.assign(groups, await groupLinks.resolveAll(sock));
      console.log('[groups]', JSON.stringify({ gamble: groups.gamble, guildwar: groups.guildwar, news: groups.news, errors: groups.errors }));
      startNews(sock);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) start({ authDir, bot });
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;
      const jid = m.key.remoteJid;
      const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
      const senderId = m.key.participant || jid;
      const sender = { id: senderId, number: senderId, name: m.pushName || 'Hunter' };

      // Commands first; a message that is not a command and asks a question goes to the AI.
      let reply = bot.handle(text, sender, {});
      if (reply === null && /@architect|\?$/i.test(text)) {
        reply = await ai.reply(text);
      }
      // .menu goes out with the Solo Leveling picture first, then the list.
      if (/^\.menu\b/i.test(text.trim()) && reply && fs.existsSync(MENU_IMAGE)) {
        await sock.sendMessage(jid, { image: fs.readFileSync(MENU_IMAGE) }, { quoted: m });
      }
      if (reply) await sock.sendMessage(jid, { text: reply }, { quoted: m });
    }
  });

  return sock;
}

module.exports = { start, startNews, groups };
