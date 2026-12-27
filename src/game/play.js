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

// Returns { buf, mimetype, title } or throws with a readable message.
async function fetchAudio(query) {
  const isUrl = /^https?:\/\//i.test(query);
  const target = isUrl ? query : `ytsearch1:${query}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'play-'));
  try {
    const title = (await run(['--no-playlist', '--print', 'title', '--skip-download', target])).trim().split('\n')[0] || query;
    await run(['--no-playlist', '-x', '--audio-format', 'mp3', '--max-filesize', '16M', '-o', path.join(dir, 'song.%(ext)s'), target]);
    const file = fs.readdirSync(dir).map((f) => path.join(dir, f)).find((f) => f.endsWith('.mp3'));
    if (!file) throw new Error('no audio file was produced');
    const buf = fs.readFileSync(file);
    if (buf.length > MAX_BYTES) throw new Error('the song is larger than 16 MB');
    return { buf, mimetype: 'audio/mpeg', title };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { fetchAudio, MAX_BYTES };
