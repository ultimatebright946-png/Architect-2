'use strict';
// System event log for staff: who was appointed, removed, possessed or released, and when. Newest last, capped.
const CAP = 200;

function add(store, kind, to, by, n, now = Date.now()) {
  store.data.log = store.data.log || [];
  store.data.log.push({ t: now, k: kind, to: to || '', by: by || '', n: n || null });
  if (store.data.log.length > CAP) store.data.log.splice(0, store.data.log.length - CAP);
}

function recent(store, count = 15) {
  return (store.data.log || []).slice(-count).reverse();
}

module.exports = { add, recent };
