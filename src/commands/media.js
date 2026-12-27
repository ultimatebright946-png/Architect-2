'use strict';
// Media commands ported from the old bot: .waifu / .anime, .neko, and .sticker / .s (a sticker made from a quoted picture).
// Pictures are fetched in the background and queued through outbox. The view-once opener is not ported.
// Names already in the table are reported in `skipped` and left alone.
const sharp = require('sharp');
const anime = require('../game/anime');
const outbox = require('../game/outbox');
const play = require('../game/play');

function queuePicture(chat, caption, urlFinder) {
  outbox.later((async () => {
    const url = await urlFinder();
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

// WhatsApp stickers are 512x512 WebP files.
async function toSticker(buf) {
  return sharp(buf).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
}

function addMediaCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['waifu', 'anime'], (ctx) => queuePicture(ctx.chat, '💖 Waifu', () => anime.waifuUrl()));
  add(['neko'], (ctx) => queuePicture(ctx.chat, '🐱 Neko', () => anime.actionUrl('neko')));

  add(['sticker', 's'], (ctx) => {
    if (!ctx.quotedImage) return 'Reply to a picture with .sticker';
    outbox.later((async () => {
      try {
        const sticker = await toSticker(ctx.quotedImage);
        return { chat: ctx.chat, message: { sticker } };
      } catch (e) {
        return { chat: ctx.chat, message: { text: '❌ I could not make a sticker from that picture.' } };
      }
    })());
    return '';
  });

  // A sticker made from a quoted picture, with a song after it. WhatsApp cannot join audio to a sticker,
  // so the sticker goes out first and the song right after it.
  add(['soundsticker', 'ssticker'], (ctx) => {
    if (!ctx.quotedImage) return 'Reply to a picture with .soundsticker <song>';
    const query = ctx.args.join(' ').trim();
    if (!query) return 'Use: reply to a picture with .soundsticker <song name or link>';
    const stickerP = toSticker(ctx.quotedImage);
    outbox.later(stickerP.then((sticker) => ({ chat: ctx.chat, message: { sticker } }),
      () => ({ chat: ctx.chat, message: { text: '❌ I could not make a sticker from that picture.' } })));
    outbox.later(stickerP.then(() => play.fetchAudio(query)).then(
      (a) => ({ chat: ctx.chat, message: { audio: a.buf, mimetype: 'audio/mpeg', ptt: false } }),
      () => ({ chat: ctx.chat, message: { text: '❌ I made the sticker, but could not find audio for *' + query + '*.' } }),
    ));
    return '';
  });

  // A sticker turned back into a picture. Animated stickers give their first frame.
  add(['toimage', 'toimg'], (ctx) => {
    if (!ctx.quotedImage) return 'Reply to a sticker with .toimage';
    outbox.later(sharp(ctx.quotedImage).png().toBuffer().then(
      (image) => ({ chat: ctx.chat, message: { image } }),
      () => ({ chat: ctx.chat, message: { text: '❌ I could not turn that sticker into a picture.' } }),
    ));
    return '';
  });

  return { skipped };
}

module.exports = { addMediaCommands, toSticker };
