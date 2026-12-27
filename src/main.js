// Process entry point (used by the Dockerfile and `npm start`).
// One bot store is shared by the WhatsApp side and the website, so website logins see the same players.
const { createBot } = require('./index');
const { start } = require('./whatsapp');
const web = require('./web');

const bot = createBot();
web.serve({ store: bot.store });

start({ bot }).catch((e) => {
  console.error('Architect 2 failed to start:', e.message);
  process.exit(1);
});
