'use strict';
// Download and picture commands ported from the old bot: .ytmp4 / .video, .tiktok / .tt, .pinterest / .img / .image,
// .character / .charimg, .pfp, .tomp3. Downloads use yt-dlp and ffmpeg (both installed by the Dockerfile).
// Names already in the table are reported in `skipped` and left alone.
const outbox = require('../game/outbox');
const play = require('../game/play');
const sources = require('../game/media_sources');

const TIKTOK = /^https?:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i;

function queue(chat, promise, fail) {
  outbox.later(promise.then(
    (message) => ({ chat, message }),
    () => ({ chat, message: { text: fail } }),
  ));
}

function addDownloadCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['ytmp4', 'video'], (ctx) => {
    const q = ctx.args.join(' ').trim();
    if (!q) return 'Use: .ytmp4 <YouTube link or search>';
    queue(ctx.chat, play.fetchVideo(q).then((v) => ({ video: v.buf, mimetype: v.mimetype, caption: '🎬 ' + v.title })),
      `❌ I could not download *${q}*. Check the link, or try a shorter clip.`);
    return '';
  });

  add(['tiktok', 'tt'], (ctx) => {
    const url = ctx.args[0] || '';
    if (!TIKTOK.test(url)) return 'Use: .tiktok <TikTok link>';
    queue(ctx.chat, play.fetchVideo(url).then((v) => ({ video: v.buf, mimetype: v.mimetype, caption: '🎵 TikTok' })),
      '❌ I could not download that TikTok. It may be private or too large.');
    return '';
  });

  add(['pinterest', 'img', 'image'], (ctx) => {
    const q = ctx.args.join(' ').trim();
    if (!q) return 'Use: .pinterest <search>';
    queue(ctx.chat, sources.commonsImage(q).then(async (u) => {
      const b = u && await sources.buffer(u);
      if (!b) throw new Error('no image');
      return { image: b, caption: '🖼️ ' + q };
    }), `❌ No picture found for *${q}*.`);
    return '';
  });

  // ".character Levi" or ".character Levi | Attack on Titan"
  add(['character', 'charimg'], (ctx) => {
    const raw = ctx.args.join(' ').trim();
    if (!raw) return 'Use: .character <name> or .character <name> | <anime>';
    const [name, anime] = raw.split('|').map((s) => s.trim());
    queue(ctx.chat, sources.characterImage(name, anime).then(async (u) => {
      const b = u && await sources.buffer(u);
      if (!b) throw new Error('no image');
      return { image: b, caption: '🎭 ' + name + (anime ? ' · ' + anime : '') };
    }), `❌ I could not find art for *${name}*.`);
    return '';
  });

  // The bot looks up the profile picture of the mentioned person (or the sender) before the command runs.
  add(['pfp'], (ctx) => {
    const who = ctx.target ? ctx.target.name : 'Your';
    if (!ctx.profileUrl) return `❌ ${who} profile picture is hidden or not set.`;
    queue(ctx.chat, sources.buffer(ctx.profileUrl).then((b) => {
      if (!b) throw new Error('no image');
      return { image: b, caption: `🖼️ ${who} profile picture` };
    }), '❌ I could not fetch that profile picture.');
    return '';
  });

  // Reply to a video (or send one with the command as its caption) and get its sound as an MP3.
  add(['tomp3'], (ctx) => {
    if (!ctx.quotedImage) return 'Reply to a video with .tomp3';
    queue(ctx.chat, play.videoToMp3(ctx.quotedImage).then((a) => ({ audio: a.buf, mimetype: a.mimetype })),
      '❌ I could not make an MP3 from that video.');
    return '';
  });

  return { skipped };
}

module.exports = { addDownloadCommands, TIKTOK };
