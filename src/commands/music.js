'use strict';
// Music queue commands ported from the old bot's commands/music.js. Logic lives in src/game/musicqueue.js.
// Names already in the table are reported in `skipped` and left alone.
const mq = require('../game/musicqueue');

const P = '.';

function addMusicCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const inChat = (ctx) => (ctx.chat ? null : 'Use the music queue inside a chat.');

  add(['queue', 'q'], (ctx) => {
    const none = inChat(ctx);
    if (none) return none;
    const query = ctx.args.join(' ').trim();
    if (!query) return `🎶 *Music queue*\n${mq.describe(mq.state(ctx.chat))}`;
    const r = mq.add(ctx.chat, query);
    if (!r.ok) return `❌ ${r.msg}`;
    return r.started ? `🎵 Searching for *${query}*...` : `➕ Queued #${r.pos}: *${query}*`;
  });

  add(['next', 'skip'], (ctx) => {
    const none = inChat(ctx);
    if (none) return none;
    const s = mq.state(ctx.chat);
    if (!s.list.length) return `❌ Nothing queued. Use ${P}queue <song>`;
    return `⏭️ Skipping to *${mq.skip(ctx.chat)}*`;
  });

  add(['nowplaying', 'np'], (ctx) => `🎶 ${mq.describe(mq.state(ctx.chat))}`);

  add(['clearqueue', 'cq'], (ctx) => {
    mq.clear(ctx.chat);
    return '🧹 Queue cleared.';
  });

  add(['removequeue', 'rq'], (ctx) => {
    const r = mq.remove(ctx.chat, ctx.args[0]);
    return r ? `➖ Removed *${r}*` : `❌ Use ${P}removequeue <number>`;
  });

  add(['shufflequeue', 'shuffle'], (ctx) => `🔀 Queue shuffled.\n${mq.describe(mq.shuffle(ctx.chat))}`);

  add(['pause'], (ctx) => {
    mq.pause(ctx.chat);
    return `⏸️ Queue paused. The next song will not start on its own. Use ${P}resume.`;
  });

  add(['resume'], (ctx) => {
    const r = mq.resume(ctx.chat);
    if (!r.ok) return '▶️ The queue is not paused.';
    return r.empty ? '▶️ Resumed. Queue is empty.' : '▶️ Resumed.';
  });

  add(['volume', 'vol'], (ctx) => {
    const n = Number(ctx.args[0]);
    const s = mq.state(ctx.chat);
    if (!(n >= 10 && n <= 300)) return `🔊 Volume is ${s.vol}%. Use ${P}volume 10-300 (applies to the next song).`;
    return `🔊 Volume set to ${mq.setVolume(ctx.chat, n)}% for the next songs in this chat.`;
  });

  return { skipped };
}

module.exports = { addMusicCommands };
