'use strict';
// General commands: .weather, .speak / .tts, .addbot. Ported from the old bot's general.js.
// Weather uses Open-Meteo (free, no key). Speech uses Google Translate's public text-to-speech endpoint (no key, may rate-limit).
const outbox = require('../game/outbox');
const media = require('../game/media_sources');

const ADD_BOT_TEXT = () => process.env.ADD_BOT_TEXT
  || '🤖 *ADD THE BOT TO YOUR GROUP*\nAsk the owner in the official group to add the bot.';

function addGeneralExtraCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['weather'], (ctx) => {
    const city = ctx.args.join(' ').trim() || 'Lagos';
    outbox.later((async () => {
      const g = await media.getJson('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city));
      const place = g && g.results && g.results[0];
      if (!place) return { chat: ctx.chat, message: { text: `City not found: ${city}` } };
      const w = await media.getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto`);
      if (!w || !w.current) return { chat: ctx.chat, message: { text: 'Weather failed. Try again.' } };
      const text = `🌤️ *${place.name}, ${place.country || ''}*\n🌡️ ${w.current.temperature_2m}°C\n💧 ${w.current.relative_humidity_2m}%\n💨 ${w.current.wind_speed_10m} km/h`;
      return { chat: ctx.chat, message: { text } };
    })());
    return '🌤️ Checking the sky...';
  });

  add(['speak', 'tts'], (ctx) => {
    const text = ctx.args.join(' ').trim().slice(0, 190);
    if (!text) return 'Use: .speak hello world';
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=' + encodeURIComponent(text);
    outbox.later(media.buffer(url).then((buf) => (buf
      ? { chat: ctx.chat, message: { audio: buf, mimetype: 'audio/mpeg', ptt: false } }
      : { chat: ctx.chat, message: { text: 'Voice failed. Try again.' } })));
    return '🔊 Speaking...';
  });

  add(['addbot'], () => ADD_BOT_TEXT());

  return { skipped };
}

module.exports = { addGeneralExtraCommands };
