// Gates: when a gate breaches, hunters nearby get debuffs.
const BREACH_RADIUS = 2; // map squares
const DEBUFF_MINUTES = 30;

const GATE_RANKS = {
  E: { stat: 'str', penalty: 0.1 },
  C: { stat: 'def', penalty: 0.15 },
  A: { stat: 'agi', penalty: 0.2 },
  S: { stat: 'vit', penalty: 0.3 },
};

function distance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); // Chebyshev distance on the map
}

function openGate(store, { id, rank, at, now = Date.now() }) {
  if (!GATE_RANKS[rank]) throw new Error(`Unknown gate rank ${rank}`);
  store.data.gates[id] = { id, rank, at, opened: now, breached: false };
  return store.data.gates[id];
}

// Breach a gate and debuff every player within range of it.
function breachGate(store, gateId, now = Date.now()) {
  const gate = store.data.gates[gateId];
  if (!gate) throw new Error(`No gate ${gateId}`);
  if (gate.breached) throw new Error(`Gate ${gateId} already breached`);

  const rule = GATE_RANKS[gate.rank];
  const hit = [];
  for (const p of Object.values(store.data.players)) {
    if (distance(p.zone, gate.at) > BREACH_RADIUS) continue;
    p.activeDebuffs.push({
      source: gateId,
      stat: rule.stat,
      penalty: rule.penalty,
      expires: now + DEBUFF_MINUTES * 60 * 1000,
    });
    hit.push(p.id);
  }
  gate.breached = true;
  gate.breachedAt = now;
  return { gate, hit };
}

// Current debuffs for a player, with expired ones dropped.
function activeDebuffs(player, now = Date.now()) {
  player.activeDebuffs = (player.activeDebuffs || []).filter((d) => d.expires > now);
  return player.activeDebuffs;
}

// A stat after debuffs are applied (never below 1).
function effectiveStat(player, stat, now = Date.now()) {
  const base = player.stats[stat] || 0;
  const cut = activeDebuffs(player, now)
    .filter((d) => d.stat === stat)
    .reduce((sum, d) => sum + d.penalty, 0);
  return Math.max(1, Math.floor(base * (1 - Math.min(cut, 0.8))));
}

module.exports = { BREACH_RADIUS, DEBUFF_MINUTES, GATE_RANKS, distance, openGate, breachGate, activeDebuffs, effectiveStat };
