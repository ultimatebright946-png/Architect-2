// Universe state (exists or deleted) and who may manage them.
const { UNIVERSES } = require('../data/universes');

// Stored at store.data.universes[n] = { exists: boolean }. Missing means it exists.
function exists(store, n) {
  const rec = store.data.universes[n];
  return !rec || rec.exists !== false;
}

function setExists(store, n, value) {
  store.data.universes[n] = { exists: value };
}

function listing(store) {
  const alive = [];
  const gone = [];
  for (const u of UNIVERSES) (exists(store, u.id) ? alive : gone).push(u.id);
  return { alive, gone };
}

// Creator (owner) and anyone holding a monarch or ruler seat may manage universes.
function canManage(store, player, isOwner) {
  if (isOwner) return true;
  return Boolean(player && player.seat);
}

module.exports = { exists, setExists, listing, canManage };
