// Neon (serverless Postgres) backup for the player database.
// Talks to Neon over its HTTPS SQL endpoint, so no database driver is needed (same approach as the old bot).
// The local JSON file stays the working copy. After each save, the data is copied to Neon in chunks.
// On startup, if the local file is missing, the data is restored from Neon.
// Neon errors are logged and never thrown into the game.
const fs = require('fs');
const path = require('path');

const CHUNK = 1500000; // characters per row
const TABLE = 'create table if not exists architect_kv (k text primary key, v text not null, updated_at timestamptz not null default now())';
const DEBOUNCE_MS = 5000;

function chunks(text) {
  const out = [];
  for (let i = 0; i < text.length; i += CHUNK) out.push(text.slice(i, i + CHUNK));
  return out.length ? out : [''];
}

function create({ url = process.env.NEON_DATABASE_URL, endpoint = process.env.NEON_HTTP_URL, fetchFn = fetch, log = console.log, debounceMs = DEBOUNCE_MS } = {}) {
  let host = null;
  try { host = url ? new URL(url).hostname : null; } catch (e) { host = null; }
  const ep = endpoint || (host ? `https://${host}/sql` : null);
  const enabled = Boolean(url && ep);

  async function sql(query, params = []) {
    const r = await fetchFn(ep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': url },
      body: JSON.stringify({ query, params }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Neon ${r.status} ${String(j.message || '').slice(0, 160)}`);
    return j.rows || [];
  }

  let ready = false;
  async function ensure() {
    if (ready) return;
    await sql(TABLE);
    ready = true;
  }

  // Write the whole database text to Neon as numbered chunks, and remove any leftover chunks.
  async function push(text) {
    if (!enabled) return;
    await ensure();
    const parts = chunks(text);
    const rows = parts.map((v, i) => ({ k: `db/${i}`, v }));
    await sql(
      'insert into architect_kv(k, v) select r.k, r.v from jsonb_to_recordset($1::jsonb) as r(k text, v text) on conflict (k) do update set v = excluded.v, updated_at = now()',
      [JSON.stringify(rows)],
    );
    const keep = rows.map((r) => r.k);
    await sql(
      'delete from architect_kv where k like $1 and not (k = any(select jsonb_array_elements_text($2::jsonb)))',
      ['db/%', JSON.stringify(keep)],
    );
  }

  // Read the chunks back in order. Returns the text, or null if nothing is stored.
  async function pull() {
    if (!enabled) return null;
    await ensure();
    const rows = await sql('select k, v from architect_kv where k like $1', ['db/%']);
    if (!rows.length) return null;
    const ordered = rows
      .map((r) => ({ i: Number(r.k.slice(3)), v: r.v }))
      .sort((a, b) => a.i - b.i);
    ordered.forEach((r, idx) => { if (r.i !== idx) throw new Error('Neon backup is missing a chunk'); });
    return ordered.map((r) => r.v).join('');
  }

  // Restore the local file from Neon, only if the local file does not exist yet.
  async function restoreIfMissing(file) {
    if (!enabled || fs.existsSync(file)) return false;
    try {
      const text = await pull();
      if (!text) return false;
      JSON.parse(text); // refuse to write a broken file
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
      log('[neon] restored the player database from Neon');
      return true;
    } catch (e) {
      log(`[neon] restore skipped: ${e.message}`);
      return false;
    }
  }

  // Debounced push: many saves in a few seconds send one copy.
  let timer = null;
  let latest = null;
  function schedule(text) {
    if (!enabled) return;
    latest = text;
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      timer = null;
      try {
        await push(latest);
      } catch (e) {
        log(`[neon] backup failed: ${e.message}`);
      }
    }, debounceMs);
    if (timer.unref) timer.unref();
  }

  return { enabled, push, pull, restoreIfMissing, schedule };
}

module.exports = { create, chunks, CHUNK };
