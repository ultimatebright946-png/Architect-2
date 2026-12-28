// Entry point: parses ".command args" messages and dispatches them.
const path = require('path');
const { createStore } = require('./store');
const { createCommands } = require('./commands');
const achievements = require('./game/achievements');
const spawns = require('./game/spawns');

const PREFIX = process.env.PREFIX || '.';

// Turns "2348012345678@s.whatsapp.net", "2348012345678:12@s.whatsapp.net" or "+234 801 234 5678" into "2348012345678".
function normaliseNumber(value) {
  if (!value) return '';
  return String(value).split('@')[0].split(':')[0].replace(/\D/g, '');
}

function createBot({ dataFile = path.join(__dirname, '..', 'data', 'db.json'), ownerNumber = process.env.OWNER_NUMBER } = {}) {
  const store = createStore(dataFile);
  const commands = createCommands();
  // OWNER_NUMBER may list several numbers, separated by commas. Each one is checked on its own.
  const owners = String(ownerNumber || '').split(',').map(normaliseNumber).filter(Boolean);
  const isOwnerNumber = (sender) => owners.includes(normaliseNumber(sender.number || sender.id));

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

    // .delete_gravity -> .deleteconcept gravity (delete_universe keeps its own command)
    const del = name.match(/^delete_(.+)$/);
    if (del && !commands[name]) {
      name = 'deleteconcept';
      args.unshift(del[1]);
    }

    const fn = commands[name];
    if (!fn) return null;

    // A dormant Architect answers only the owner. A bound player cannot send commands.
    const ownerSender = isOwnerNumber(sender);
    if (store.data.locked && !ownerSender) return null;
    if (!ownerSender && store.data.players[sender.id] && store.data.players[sender.id].banned) return null;
    const me = store.player(sender.id, sender.name);
    if (isOwnerNumber(sender)) me.creator = true;
    me.history = me.history || { commands: 0 };
    me.history.commands += 1;
    spawns.markActive(me, opts.now || Date.now());
    const bound = store.data.players[sender.id];
    if (!ownerSender && bound && bound.lockedUntil && Date.now() < bound.lockedUntil) {
      return 'You are bound and cannot act right now.';
    }
    const out = fn({
      store,
      sender,
      name,
      args,
      target: opts.target || null,
      rng: opts.rng,
      now: opts.now || Date.now(),
      chat: opts.chat || null,
      mentions: opts.mentions || [],
      group: opts.group || null,
      quotedImage: opts.quotedImage || null,
      profileUrl: opts.profileUrl || null,
      isOwner: isOwnerNumber(sender),
    });
    // Achievements earned by this command are announced under its reply.
    const news = achievements.check(me);
    if (news.length) store.save();
    if (!news.length) return out;
    return out ? `${out}\n\n${news.join('\n')}` : news.join('\n');
  }

  return { store, handle };
}

module.exports = { createBot, normaliseNumber, PREFIX };

if (require.main === module) {
  createBot();
  console.log('Architect 2 core loaded. Wire this to Baileys next.');
}
