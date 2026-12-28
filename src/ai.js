// Always-on AI replies. Uses GROQ_API_KEY or GEMINI_API_KEY from the environment if either is set.
// With no key, it falls back to fixed replies, so the bot never goes silent.
const FALLBACK = [
  'The Architect is listening. Try .profile or .hunt.',
  'Hunter, the gates are restless. Keep moving.',
  'Ask me again when you have a stand.',
];

function fallback(text, rng = Math.random) {
  return FALLBACK[Math.floor(rng() * FALLBACK.length)];
}

const ARCH_SYSTEM = 'You are the Architect, a calm narrator in a Solo Leveling style RPG chat. Keep replies short.';

async function askGroq(prompt, key, fetchFn, system = ARCH_SYSTEM) {
  const res = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  const json = await res.json();
  return json.choices[0].message.content;
}


// Google Gemini (GEMINI_API_KEY). The key goes in a header, not the URL. Model: GEMINI_MODEL, default gemini-2.5-flash.
async function askGemini(prompt, key, fetchFn, system = ARCH_SYSTEM, model = 'gemini-2.5-flash') {
  const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 300, temperature: 0.8 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const json = await res.json();
  const text = json.candidates && json.candidates[0] && json.candidates[0].content
    && json.candidates[0].content.parts.map((p) => p.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned no text');
  return text;
}

// Groq first (GROQ_API_KEY), then Gemini (GEMINI_API_KEY), then fixed replies. A failing provider falls through to the next.
async function reply(text, { env = process.env, fetchFn = fetch, rng, persona } = {}) {
  const groq = env.GROQ_API_KEY;
  const gemini = env.GEMINI_API_KEY;
  if (!groq && !gemini) return fallback(text, rng);
  const system = persona ? `You are ${persona}, a funny, sassy anime character chatting on WhatsApp. Reply short, in English, with emojis. Max 3 lines.` : ARCH_SYSTEM;
  if (groq) {
    try {
      return allowed(await askGroq(text, groq, fetchFn, system), text, rng);
    } catch (e) {
      console.error('[ai] Groq failed, trying Gemini:', e.message);
    }
  }
  if (gemini) {
    try {
      return allowed(await askGemini(text, gemini, fetchFn, system, env.GEMINI_MODEL || undefined), text, rng);
    } catch (e) {
      console.error('[ai] Gemini failed, using fixed replies:', e.message);
    }
  }
  return fallback(text, rng);
}

// Sexual violence is never sent, whatever the prompt. Such a reply is swapped for a fixed one.
const BLOCKED = /\brap(e|ed|es|ing)?\b|sexual assault/i;
function allowed(answer, prompt, rng) {
  return BLOCKED.test(String(answer)) ? fallback(prompt, rng) : answer;
}

module.exports = { reply, fallback, askGemini };
