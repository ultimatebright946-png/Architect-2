'use strict';
// Per-chat music queue on top of .play. Songs start from the queue one after another: when a song is sent,
// the next one starts after SONG_MS unless the queue is paused. Volume is per chat and applies to the next songs.
// State lives in memory and is lost on restart, as in the old bot.
const outbox = require('./outbox');
const play = require('./play');

const MAX_QUEUE = 25;
const SONG_MS = 4 * 60 * 1000;   // yt-dlp does not give the length here, so assume about four minutes
const Q = new Map();

function state(chat) {
  if (!Q.has(chat)) Q.set(chat, { list: [], now: null, paused: false, timer: null, vol: 100 });
  return Q.get(chat);
}

function describe(s) {
  return (s.now ? `🎧 Now: *${s.now}*\n` : '') +
    (s.list.length ? s.list.map((t, i) => `${i + 1}. ${t}`).join('\n') : '_Queue is empty_') +
    `\n🔊 Volume ${s.vol}%` + (s.paused ? ' · ⏸️ paused' : '');
}

function schedule(chat, s) {
  clearTimeout(s.timer);
  if (!s.now || s.paused || !s.list.length) return;
  s.timer = setTimeout(() => startNext(chat), SONG_MS);
  if (s.timer.unref) s.timer.unref();
}

// Starts the next song in the queue, if any. Sends the song when it has downloaded.
function startNext(chat) {
  const s = state(chat);
  clearTimeout(s.timer);
  const query = s.list.shift();
  if (!query) {
    s.now = null;
    return null;
  }
  s.now = query;
  outbox.later(play.fetchAudio(query, { volume: s.vol }).then(
    (a) => ({ chat, message: { audio: a.buf, mimetype: a.mimetype, fileName: `${a.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 80)}.mp3` } }),
    (e) => ({ chat, message: { text: `❌ Could not play *${query}*: ${e.message}` } }),
  ));
  schedule(chat, s);
  return query;
}

// Adds a song. If nothing is playing and the queue is not paused, it starts at once.
function add(chat, query) {
  const s = state(chat);
  if (s.list.length >= MAX_QUEUE) return { ok: false, msg: `The queue is full (${MAX_QUEUE}).` };
  s.list.push(query.slice(0, 120));
  if (!s.now && !s.paused) {
    startNext(chat);
    return { ok: true, started: true };
  }
  return { ok: true, pos: s.list.length };
}

function skip(chat) {
  const s = state(chat);
  if (!s.list.length) return null;
  s.paused = false;
  return startNext(chat);
}

function clear(chat) {
  const s = state(chat);
  s.list = [];
  clearTimeout(s.timer);
}

function remove(chat, index) {
  const s = state(chat);
  const i = Number(index) - 1;
  if (!(i >= 0 && i < s.list.length)) return null;
  return s.list.splice(i, 1)[0];
}

function shuffle(chat) {
  const s = state(chat);
  for (let i = s.list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [s.list[i], s.list[j]] = [s.list[j], s.list[i]];
  }
  return s;
}

function pause(chat) {
  const s = state(chat);
  s.paused = true;
  clearTimeout(s.timer);
}

// Resumes the queue. Starts the next song if one is waiting.
function resume(chat) {
  const s = state(chat);
  if (!s.paused) return { ok: false };
  s.paused = false;
  if (s.list.length) startNext(chat);
  return { ok: true, empty: !s.list.length };
}

function setVolume(chat, n) {
  const s = state(chat);
  s.vol = Math.round(n);
  return s.vol;
}

module.exports = { state, describe, startNext, add, skip, clear, remove, shuffle, pause, resume, setVolume, MAX_QUEUE };
