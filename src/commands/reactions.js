'use strict';
// Reaction commands ported from the old bot: .hug, .kiss, .slap, ..., .kill (kill is in social.js). Each one sends
// an anime GIF or picture with a caption. If the picture cannot be fetched, the caption goes out as text.
const anime = require('../game/anime');
const outbox = require('../game/outbox');
const social = require('../game/social');

const ACT = {
  hug: ['hugged', '🤗'], kiss: ['kissed', '😘'], slap: ['slapped', '👋'], pat: ['patted', '🥰'], cuddle: ['cuddled', '💞'],
  bite: ['bit', '😈'], poke: ['poked', '👉'], wave: ['waved at', '👋'], shoot: ['shot', '🔫'], bonk: ['bonked', '🔨'],
  yeet: ['yeeted', '🚀'], highfive: ['high-fived', '🙌'], handhold: ['held hands with', '🤝'], tickle: ['tickled', '🤭'], feed: ['fed', '🍙'],
};

// Queue the picture with its caption. Returns '' so the immediate reply stays empty.
function sendPicture(chat, kind, caption, urlFinder) {
  outbox.later((async () => {
    const url = await urlFinder(kind);
    if (!url) return { chat, message: { text: caption } };
    try {
      const { buf, gif } = await anime.fetchMedia(url);
      return { chat, message: gif ? { video: buf, gifPlayback: true, caption } : { image: buf, caption } };
    } catch (e) {
      return { chat, message: { text: caption } };
    }
  })());
  return '';
}

function addReactionCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  Object.keys(ACT).forEach((key) => {
    const [verb, icon] = ACT[key];
    add([key], ({ chat, sender, target }) => {
      const who = target ? `@${target.name}` : 'everyone';
      const caption = `${icon} *${sender.name}* ${verb} ${who}!`;
      return sendPicture(chat, key, caption, anime.actionUrl);
    });
  });

  // .kill with a picture: the old bot used the same GIF service. Falls back to the text line when it fails.
  add(['kill', 'murder'], ({ chat, sender, target }) => {
    const text = social.kill(sender.name, target ? target.name : null);
    return sendPicture(chat, 'kill', text, anime.actionUrl);
  });

  return { skipped };
}

module.exports = { addReactionCommands, ACT, sendPicture };
