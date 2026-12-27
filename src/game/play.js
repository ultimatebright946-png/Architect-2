'use strict';
// .play: find a song on YouTube with yt-dlp, download it as mp3, and return the file. Needs yt-dlp and ffmpeg
// on the host (the Dockerfile installs both). Files are capped at 16 MB, the WhatsApp limit for this bot.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_BYTES = 16 * 1024 * 1024;

function run(args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    execFile('yt-dlp', args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || '').toString().slice(0, 300)));
      resolve(stdout.toString());
    });
  });
}

// Turns the mp3 at `file` into one at `volume` percent (100 leaves it alone), using ffmpeg.
function applyVolume(file, volume) {
  if (!volume || volume === 100) return fs.readFileSync(file);
  const out = `${file}.vol.mp3`;
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', ['-y', '-i', file, '-filter:a', `volume=${volume / 100}`, '-f', 'mp3', out], { timeout: 120000 }, (err) => {
      if (err) return reject(new Error('could not change the volume'));
      resolve(fs.readFileSync(out));
    });
  });
}

// Returns { buf, mimetype, title } or throws with a readable message. `volume` is a percentage (10-300).
async function fetchAudio(query, { volume = 100 } = {}) {
  const isUrl = /^https?:\/\//i.test(query);
  const target = isUrl ? query : `ytsearch1:${query}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'play-'));
  try {
    const title = (await run(['--no-playlist', '--print', 'title', '--skip-download', target])).trim().split('\n')[0] || query;
    await run(['--no-playlist', '-x', '--audio-format', 'mp3', '--max-filesize', '16M', '-o', path.join(dir, 'song.%(ext)s'), target]);
    const file = fs.readdirSync(dir).map((f) => path.join(dir, f)).find((f) => f.endsWith('.mp3'));
    if (!file) throw new Error('no audio file was produced');
    const buf = await applyVolume(file, volume);
    if (buf.length > MAX_BYTES) throw new Error('the song is larger than 16 MB');
    return { buf, mimetype: 'audio/mpeg', title };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// Downloads a video (mp4, at most 16 MB) from a link or a search. Used by .ytmp4 / .video and .tiktok.
async function fetchVideo(query) {
  const isUrl = /^https?:\/\//i.test(query);
  const target = isUrl ? query : `ytsearch1:${query}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-'));
  try {
    const title = (await run(['--no-playlist', '--print', 'title', '--skip-download', target])).trim().split('\n')[0] || query;
    await run(['--no-playlist', '--max-filesize', '16M',
      '-f', 'best[ext=mp4][filesize<16M]/best[ext=mp4][height<=480]/best[height<=480]/best',
      '--merge-output-format', 'mp4', '-o', path.join(dir, 'clip.%(ext)s'), target], 180000);
    const file = fs.readdirSync(dir).map((x) => path.join(dir, x)).find((x) => /\.(mp4|mkv|webm)$/.test(x));
    if (!file) throw new Error('no video file was produced');
    const buf = fs.readFileSync(file);
    if (buf.length > MAX_BYTES) throw new Error('the video is larger than 16 MB');
    return { buf, mimetype: 'video/mp4', title };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Pulls the sound out of a video (for .tomp3). Needs ffmpeg on the host.
function videoToMp3(videoBuf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tomp3-'));
  const input = path.join(dir, 'in.mp4');
  const output = path.join(dir, 'out.mp3');
  try {
    fs.writeFileSync(input, videoBuf);
    return new Promise((resolve, reject) => {
      execFile('ffmpeg', ['-y', '-i', input, '-vn', '-acodec', 'libmp3lame', '-q:a', '4', output], { timeout: 60000 }, (err) => {
        if (err) return reject(new Error('ffmpeg could not read that video'));
        const buf = fs.readFileSync(output);
        if (buf.length > MAX_BYTES) return reject(new Error('the audio is larger than 16 MB'));
        resolve({ buf, mimetype: 'audio/mpeg' });
      });
    });
  } finally {
    // The output is read inside the callback; cleanup happens once the promise settles.
    setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 90000).unref();
  }
}

module.exports = { fetchAudio, fetchVideo, videoToMp3, MAX_BYTES };
