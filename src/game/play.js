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

module.exports = { fetchAudio, MAX_BYTES };
