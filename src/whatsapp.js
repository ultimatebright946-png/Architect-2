// WhatsApp connection via Baileys, plus the always-on AI replies and the anime news poll.
// Not run against a live account yet: install with `npm install @whiskeysockets/baileys` on a machine with network access.
const { createBot } = require('./index');
const ai = require('./ai');
const news = require('./game/anime_news');

const NEWS_EVERY_MS = 30 * 60 * 1000;

// Send new anime headlines to the news channel, then to the group, if those ids are set.
function startNews(sock, { seen = new Set(), channel = process.env.ANN_CHANNEL, group = process.env.ANN_GROUP } = {}) {
  const tick = async () => {
    try {
      const lines = await news.poll({ seen });
      for (const text of lines) {
        for (const jid of [channel, group].filter(Boolean)) await sock.sendMessage(jid, { text });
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
  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') startNews(sock);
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

      // Commands first; a message that is not a command goes to the AI.
      let reply = bot.handle(text, sender, {});
      if (reply === null && /@architect|\?$/i.test(text)) {
        reply = await ai.reply(text);
      }
      if (reply) await sock.sendMessage(jid, { text: reply }, { quoted: m });
    }
  });

  return sock;
}

module.exports = { start, startNews };
