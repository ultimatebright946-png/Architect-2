'use strict';
// Remembers the last few messages the bot sent in each chat, so .edit can change one (WhatsApp allows edits for about 15 minutes).
const EDIT_WINDOW_MS = 15 * 60 * 1000;
const KEEP = 20;
const sent = new Map(); // chat -> [{ key, text, at }]

function record(chat, key, text, now = Date.now()) {
  if (!chat || !key) return;
  const list = sent.get(chat) || [];
  list.push({ key, text: String(text || '').slice(0, 200), at: now });
  while (list.length > KEEP) list.shift();
  sent.set(chat, list);
}

// The bot's most recent message in this chat that can still be edited.
function lastEditable(chat, now = Date.now()) {
  const list = sent.get(chat) || [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (now - list[i].at <= EDIT_WINDOW_MS) return list[i];
  }
  return null;
}

function _reset() { sent.clear(); }

module.exports = { record, lastEditable, EDIT_WINDOW_MS, _reset };
