// Process entry point (used by the Dockerfile and `npm start`).
const { start } = require('./whatsapp');
require('./web').serve();

start().catch((e) => {
  console.error('Architect 2 failed to start:', e.message);
  process.exit(1);
});
