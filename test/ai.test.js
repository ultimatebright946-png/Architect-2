'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ai = require('../src/ai');

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const fail = (status) => ({ ok: false, status, json: async () => ({}) });

test('with no keys, the reply is a fixed fallback', async () => {
  const r = await ai.reply('hi', { env: {}, fetchFn: async () => { throw new Error('should not call'); }, rng: () => 0 });
  assert.equal(typeof r, 'string');
});

test('with only a Gemini key, the Gemini answer is used and the key is sent in a header', async () => {
  let seen = null;
  const fetchFn = async (url, opts) => {
    seen = { url, opts };
    return ok({ candidates: [{ content: { parts: [{ text: 'Hello hunter.' }] } }] });
  };
  const r = await ai.reply('hi', { env: { GEMINI_API_KEY: 'k123' }, fetchFn });
  assert.equal(r, 'Hello hunter.');
  assert.match(seen.url, /generativelanguage\.googleapis\.com/);
  assert.doesNotMatch(seen.url, /k123/, 'the key must not be in the URL');
  assert.equal(seen.opts.headers['x-goog-api-key'], 'k123');
});

test('Groq is tried first, and Gemini answers when Groq fails', async () => {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    if (url.includes('groq')) return fail(429);
    return ok({ candidates: [{ content: { parts: [{ text: 'From Gemini.' }] } }] });
  };
  const r = await ai.reply('hi', { env: { GROQ_API_KEY: 'g', GEMINI_API_KEY: 'k' }, fetchFn });
  assert.equal(r, 'From Gemini.');
  assert.equal(calls.length, 2);
});

test('a Gemini failure falls back to fixed replies, never throws', async () => {
  const r = await ai.reply('hi', { env: { GEMINI_API_KEY: 'k' }, fetchFn: async () => fail(500), rng: () => 0 });
  assert.equal(r, ai.fallback('hi', () => 0));
});
