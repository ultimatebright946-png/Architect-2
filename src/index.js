// Entry point: parses ".command args" messages and dispatches them.
const path = require('path');
const { createStore } = require('./store');
const { createCommands } = require('./commands');

const PREFIX = '.';

// Turns "2348012345678@s.whatsapp.net", "2348012345678:12@s.whatsapp.net" or "+234 801 234 5678" into "2348012345678".
function normaliseNumber(value) {
  if (!value) return '';
  return String(value).split('@')[0].split(':')[0].replace(/\D/g, '');
}

function createBot({ dataFile = path.join(__dirname, '..', 'data', 'db.json'), ownerNumber = process.env.OWNER_NUMBER } = {}) {
  const store = createStore(dataFile);
  const commands = createCommands();
  const owner = normaliseNumber(ownerNumber);

  // sender: { id, name, number? }; opts: { target, rng, now }
  function handle(text, sender, opts = {}) {
    if (!text || !text.startsWith(PREFIX)) return null;
    const [rawName, ...args] = text.slice(PREFIX.length).trim().split(/\s+/);
    let name = (rawName || '').toLowerCase();

    // .warp_universe_3 -> warp_universe with universe 3
    const warp = name.match(/^warp_universe_(\d+)$/);
    if (warp) {
      name = 'warp_universe';
      args.unshift(warp[1]);
    }

    const fn = commands[name];
    if (!fn) return null;
    return fn({
      store,
      sender,
      name,
      args,
      target: opts.target || null,
      rng: opts.rng,
      now: opts.now || Date.now(),
      isOwner: Boolean(owner) && normaliseNumber(sender.number || sender.id) === owner,
    });
  }

  return { store, handle };
}

module.exports = { createBot, normaliseNumber, PREFIX };

if (require.main === module) {
  createBot();
  console.log('Architect 2 core loaded. Wire this to Baileys next.');
}
