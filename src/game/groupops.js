'use strict';
// Group administration. Commands cannot touch WhatsApp directly, so they queue a `run` action here,
// and whatsapp.js runs each one against the socket and sends back the text it returns.
// Per-group settings (antilink, welcome, mutes) live on the store under data.groups.
const LINK = /(https?:\/\/|chat\.whatsapp\.com)/i;
const WELCOME_DEFAULT = 'Welcome {user} to {group}! You are member {count}.';

const queue = [];

function push(run) {
  queue.push(run);
}

// Returns every queued action and empties the queue.
function drain() {
  return queue.splice(0, queue.length);
}

function size() {
  return queue.length;
}

function cfg(store, jid) {
  store.data.groups = store.data.groups || {};
  const g = (store.data.groups[jid] = store.data.groups[jid] || {});
  g.antilink = !!g.antilink;
  g.welcome = !!g.welcome;
  g.muted = g.muted || [];
  g.warns = g.warns || {};
  g.flags = g.flags || {};
  return g;
}

function isMuted(store, jid, id) {
  return cfg(store, jid).muted.includes(id);
}

// The flagged word found in a message, with its action ("warn" or "delete"), or null.
// Whole words only, ignoring case, so a flag on "ass" does not match "class".
function flagHit(store, jid, text) {
  const flags = cfg(store, jid).flags;
  const body = String(text || '');
  for (const [word, action] of Object.entries(flags)) {
    const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\function isLink(text) {');
    const re = new RegExp('(^|[^\\p{L}\\p{N}])' + esc + '($|[^\\p{L}\\p{N}])', 'iu');
    if (re.test(body)) return { word, action };
  }
  return null;
}

function isLink(text) {
  return LINK.test(text || '');
}

// {user}, {group} and {count} in a welcome message.
function renderWelcome(text, { user, group, count }) {
  return String(text || WELCOME_DEFAULT)
    .replace(/\{user\}/g, `@${user}`)
    .replace(/\{group\}/g, group || 'the group')
    .replace(/\{count\}/g, String(count));
}

module.exports = { push, drain, size, cfg, isMuted, isLink, flagHit, renderWelcome, WELCOME_DEFAULT };
