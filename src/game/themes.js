'use strict';
// Menu pictures ("themes") and view-once text cards.
// WhatsApp's own chat wallpaper cannot be set through Baileys, so a theme here is a picture the bot uses for
// its .menu image: one per group (set by admins for everyone) or one per person.
// A view-once text card is the text drawn onto an image, sent with viewOnce, because WhatsApp view-once covers media only through Baileys.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', '..', 'data', 'themes');
const MAX_TEXT = 500;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Splits text into lines of at most `width` characters, and keeps at most `max` lines.
function wrap(text, width = 30, max = 8) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= width) line += ' ' + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    lines.length = max;
    lines[max - 1] = lines[max - 1].slice(0, width - 1) + '…';
  }
  return lines;
}

// A dark card with the text on it, returned as a PNG buffer.
async function textCard(text) {
  const body = String(text || '').slice(0, MAX_TEXT);
  const lines = wrap(body);
  const height = 170 + lines.length * 46;
  const rows = lines.map((l, i) => `<text x="40" y="${130 + i * 46}" fill="#FFFFFF" font-family="sans-serif" font-size="32">${esc(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}">
    <rect width="800" height="${height}" fill="#111B21"/>
    <text x="40" y="70" fill="#00A884" font-family="sans-serif" font-size="36" font-weight="bold">VIEW ONCE</text>
    ${rows}
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// Saves a picture for a theme key (a group id or a person's id) and returns the file path.
async function saveTheme(key, imageBuffer) {
  fs.mkdirSync(DIR, { recursive: true });
  const file = path.join(DIR, key.replace(/[^\w@.-]/g, '_') + '.jpg');
  const jpeg = await sharp(imageBuffer).jpeg().toBuffer();
  fs.writeFileSync(file, jpeg);
  return file;
}

// The picture to use for .menu: the group's theme, then the person's, then null (use the default).
function themeFor(store, jid, senderId) {
  const themes = store.data.themes || {};
  const file = themes[jid] || themes[senderId] || null;
  return file && fs.existsSync(file) ? file : null;
}

module.exports = { wrap, textCard, saveTheme, themeFor };
