'use strict';
// Social commands ported from the old bot: kill (murder), the fun meters (gay, les, ...), and play (song, music, ytmp3).
const social = require('../game/social');
const meters = require('../game/meters');
const play = require('../game/play');
const outbox = require('../game/outbox');
const anime = require('../game/anime');
const reactions = require('./reactions');

function addSocialCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  // Meters send a picture with the result when one can be fetched, and the text alone otherwise.
  Object.keys(meters.METERS).forEach((key) => add([key], ({ chat, sender, target }) => {
    const t = target || { id: sender.id, name: sender.name };
    return reactions.sendPicture(chat, 'waifu', meters.render(key, t), () => anime.waifuUrl());
  }));

  // .play <song or YouTube link>: the reply says it is searching, then the audio is sent when it has downloaded.
  add(['play', 'song', 'music', 'ytmp3'], ({ chat, args }) => {
    const query = args.join(' ').trim();
    if (!query) return 'Use: .play Asake - Lonely at the top';
    if (!chat) return 'Songs are sent to a chat. Use .play in a chat.';
    outbox.later(play.fetchAudio(query).then(
      (a) => ({ chat, message: { audio: a.buf, mimetype: a.mimetype, fileName: `${a.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 80)}.mp3` } }),
      (e) => ({ chat, message: { text: `❌ Could not play *${query}*: ${e.message}` } }),
    ));
    return `🎵 Searching for *${query}*...`;
  });

  return { skipped };
}

module.exports = { addSocialCommands };
