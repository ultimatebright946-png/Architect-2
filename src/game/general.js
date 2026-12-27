'use strict';
// General utilities for the General group: dice, coin, 8-ball, a calculator, jokes and facts, AFK status, links.
const JOKES = [
  'Why did the hunter bring a ladder? To reach the Gates.',
  'What do you call a sleepy monarch? A rest-ruler.',
  'Why do goblins never win at chess? They keep attacking the king.',
  'I asked the Architect for a raise. It gave me a quest instead.',
];
const FACTS = [
  'Gates open in ranks, from E up to National Level.',
  'Monarchs and rulers each hold one seat of the 22 universes.',
  'BTG can be earned by daily claims, achievements and wins, and bought in packages.',
  'Every hunter has a race, a combat class and a stand, all picked for you.',
];
const QUOTES = [
  '"I alone level up." - Sung Jin-Woo',
  '"Only the strong survive." - Architect',
  '"Get stronger, every day." - Architect',
];
const EIGHT = ['It is certain.', 'Without a doubt.', 'Ask again later.', 'Do not count on it.', 'Very doubtful.', 'Signs point to yes.', 'My sources say no.'];

const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];

// A safe calculator: only digits, operators, parentheses and spaces. Returns the value or null.
function calc(expr) {
  const s = String(expr || '').replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().%^]+$/.test(s)) return null;
  const js = s.replace(/\^/g, '**');
  if (/\*\*\*|\/\/|[+\-*/]{2,}/.test(js.replace(/\*\*/g, ''))) return null;
  try {
    const v = Function(`"use strict"; return (${js});`)();
    return Number.isFinite(v) ? v : null;
  } catch (e) { return null; }
}

function dice(sides, rng = Math.random) {
  const n = Math.min(1000, Math.max(2, parseInt(sides, 10) || 6));
  return { n, roll: 1 + Math.floor(rng() * n) };
}

function uptime(seconds) {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${sec}s`].filter(Boolean).join(' ');
}

module.exports = { JOKES, FACTS, QUOTES, EIGHT, pick, calc, dice, uptime };
