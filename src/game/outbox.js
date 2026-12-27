'use strict';
// Messages that finish later (such as audio that is still downloading). A command queues a promise that resolves
// to { chat, message }. The WhatsApp layer calls drain() once a second and sends whatever has finished.
const entries = [];

function later(promise) {
  const e = { done: false, ok: false, value: null };
  Promise.resolve(promise).then(
    (value) => { e.done = true; e.ok = true; e.value = value; },
    () => { e.done = true; e.ok = false; },
  );
  entries.push(e);
}

// Returns the finished messages and keeps the rest queued.
function drain() {
  const ready = entries.filter((e) => e.done);
  for (const e of ready) entries.splice(entries.indexOf(e), 1);
  return ready.filter((e) => e.ok && e.value).map((e) => e.value);
}

function size() { return entries.length; }

module.exports = { later, drain, size };
