// Study packs: questions made from uploaded study material (photos, PDFs, pasted text)
const { tok, str, wrap } = require('./util');

const AI_PROMPT = `You turn a middle school student's study material into quiz questions for a football study game. The student has exams coming up, and the game should drill them the way the exam will test them.
Read everything you are given (photos of study guides, worksheets, practice tests, outlines, notes, PDFs, pasted text). First work out what kind of material it is, then follow the matching rule:
1. A practice test or worksheet (numbered questions with answer choices): make one mc item for every question, keeping its wording style and answer choices. Work out the correct answer yourself; if a question cannot be answered for sure, leave it out. Then add NEW practice questions of the same kinds, with fresh example sentences or numbers, so the student learns the skill instead of memorizing these exact questions (about one new question for each original).
2. A study outline or topic list (topics with little or no explanation): teach every listed topic with standard, grade-level knowledge. For each topic make a term item (short kid-friendly definition) and at least one application question, such as "Which literary device is used in: 'The wind whispered through the trees'?" or "What is the climax of a story?". If the outline says the exam tests application, favor application questions over pure definitions.
3. Notes, vocabulary lists or textbook pages: make term items for the key words and mc/tf questions on the key facts.
Rules for all material:
- When the material points to a bolded, underlined or circled word, name the word in the question instead, in quotes. Example: "In 'The leaves turned yellow,' what kind of verb is 'turned'?"
- Skip essay and short-written-response questions. You can turn their idea into an mc or tf question.
- Never invent facts about a specific story, poem or reading the student studied in class but that is not in the material. General skills and definitions are fine.
- Simple, clear language for a 12-year-old. Wrong answers must be plausible but clearly wrong.
Return ONLY JSON, no other text, in this shape:
{"subject":"<best guess: Math, Science, Social Studies, English, Grammar, Literature, Reading, Spanish, or another subject name>","title":"<short name for this material>","items":[ ... ]}
Each item is one of:
{"type":"term","t":"<term>","d":"<short definition>"}
{"type":"mc","q":"<question>","a":"<correct answer>","wrong":["<wrong 1>","<wrong 2>","<wrong 3>"]}
{"type":"tf","s":"<statement>","a":true or false}
{"type":"order","prompt":"<what to order, e.g. Parts of a plot>","items":["<first>","<second>","..."]}
Every item also has "topic":"<the skill or topic it tests, 1 to 4 words>", "diff":"easy"|"med"|"hard", "why":"<one sentence on why the answer is right>", and "steps":["<2 or 3 short steps showing how to work it out or remember it>"].
For math problems, make mc items with the worked answer. Use order items for timelines, processes, cycles and plot structure. Aim for 30 to 90 items, covering everything in the material, with a mix of easy, med and hard.`;

const QB = require('../public/questions.js');

function cleanItems(items) {
  const out = [];
  for (const it of Array.isArray(items) ? items.slice(0, 200) : []) {
    if (!it || typeof it !== 'object') continue;
    const base = { topic: str(it.topic, 40), diff: ['easy', 'med', 'hard'].includes(it.diff) ? it.diff : 'med', why: str(it.why, 300), steps: Array.isArray(it.steps) ? it.steps.map(x => str(x, 200)).filter(Boolean).slice(0, 4) : [] };
    let c = null;
    if (it.type === 'term') c = { type: 'term', t: str(it.t, 80), d: str(it.d, 300) };
    else if (it.type === 'mc') { const a = str(it.a, 150); c = { type: 'mc', q: str(it.q, 300), a, wrong: [...new Set((Array.isArray(it.wrong) ? it.wrong : []).map(x => str(x, 150)))].filter(x => x && x !== a).slice(0, 3) }; }
    else if (it.type === 'tf') c = { type: 'tf', s: str(it.s, 300), a: it.a === true || it.a === 'true' };
    else if (it.type === 'order') c = { type: 'order', prompt: str(it.prompt, 200), items: (Array.isArray(it.items) ? it.items : []).map(x => str(x, 100)).filter(Boolean).slice(0, 6) };
    if (c && QB.okItem(c)) out.push(Object.assign(c, base));
  }
  return out;
}
async function aiBuild(text, files) {
  const content = [];
  for (const f of files) {
    if (/^image\/(jpeg|png|gif|webp)$/.test(f.type)) content.push({ type: 'image', source: { type: 'base64', media_type: f.type, data: f.data } });
    else if (f.type === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } });
  }
  content.push({ type: 'text', text: (text ? 'Pasted text:\n' + text.slice(0, 60000) + '\n\n' : '') + 'Make the quiz questions now. JSON only.' });
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 270000);
  try {
    const r = await fetch((process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages', {
      method: 'POST', signal: ac.signal,
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: 24000, system: AI_PROMPT, messages: [{ role: 'user', content }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || 'The AI service did not answer');
    const out = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const a = out.indexOf('{'), b = out.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('Could not read the AI answer. Try again, or paste the text instead.');
    try { return JSON.parse(out.slice(a, b + 1)); } catch (e) { throw new Error('Could not read the AI answer. Try again, or paste the text instead.'); }
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Reading took too long. Try fewer pages at a time.' : e.message);
  } finally { clearTimeout(timer); }
}


function packs(ctx) {
  const { store, app, limits } = ctx;
  const loaded = new Set();

  async function load(ids) {
    for (const id of ids || []) {
      if (loaded.has(id)) continue;
      const pk = await store.get('pack:' + id);
      if (pk && QB.addPack(pk)) loaded.add(id);
    }
  }
  // Only signed-in users can make or save study material, so strangers can't spend the AI key or fill the database.
  // Local testing (no Clerk keys, not on Render) stays open.
  const who = (req, res) => {
    if (ctx.authMode === 'dev') return 'dev';
    const uid = ctx.userOf(req);
    if (!uid) { ctx.bad(res, 'Sign in first to add study material.', 401); return null; }
    return uid;
  };

  // Make a draft from files and/or text. Nothing is saved yet.
  app.post('/api/packs/build', wrap(async (req, res) => {
    const uid = who(req, res); if (!uid) return;
    if (!limits.build(req.ip)) return ctx.bad(res, 'Too many uploads this hour. Try again later.', 429);
    if (uid !== 'dev' && !limits.buildUser(uid)) return ctx.bad(res, 'That\'s 20 uploads today on this account. Try again tomorrow.', 429);
    const { text = '', subject = '', title = '' } = req.body || {};
    const files = (Array.isArray(req.body.files) ? req.body.files : []).filter(f => f && typeof f.data === 'string' && typeof f.type === 'string').slice(0, 20);
    if (!files.length && !String(text).trim()) return ctx.bad(res, 'Add a photo, a file, or some text first');
    let draft = null, ai = false;
    if (process.env.ANTHROPIC_API_KEY) {
      try { draft = await aiBuild(String(text), files); ai = true; } catch (e) { if (files.length) return ctx.bad(res, e.message, 502); }
    } else if (files.length) return ctx.bad(res, 'Reading photos and PDFs needs the ANTHROPIC_API_KEY setting on the server (see the README). You can paste text instead: one "term - definition" per line.');
    if (!draft) draft = { items: QB.parseText(text) };
    const items = cleanItems(draft.items);
    if (!items.length) return ctx.bad(res, ai ? 'No questions could be made from that. Try clearer photos or more text.' : 'No "term - definition" lines found. Put one per line, like: Product - the result of multiplying numbers');
    res.json({ ai, draft: { subject: str(subject, 40) || str(draft.subject, 40) || 'Study', title: str(title, 60) || str(draft.title, 60) || 'Study pack', items } });
  }));

  // Save a pack. If a league member saves it, it joins that league's subjects.
  app.post('/api/packs', wrap(async (req, res) => {
    if (!who(req, res)) return;
    if (!limits.save(req.ip)) return ctx.bad(res, 'Too many saves this hour. Try again later.', 429);
    const { pack = {}, code } = req.body || {};
    const items = cleanItems(pack.items);
    if (!items.length) return ctx.bad(res, 'The pack has no questions');
    const pk = { id: tok(5), subject: str(pack.subject, 40) || 'Study', title: str(pack.title, 60) || 'Study pack', created: Date.now(), items };
    if (!QB.addPack(pk)) return ctx.bad(res, 'Need at least 2 terms or 1 question');
    await store.set('pack:' + pk.id, pk); loaded.add(pk.id);
    if (code) {
      const L = await ctx.leagues.get(code), p = L && ctx.leagues.byToken(L, ctx.tokenOf(req));
      if (p) {
        L.packs.push(pk.id);
        L.packMeta.push({ id: pk.id, subject: pk.subject, title: pk.title, count: items.length, by: p.id, created: pk.created });
        L.settings.subjects = [...new Set([...(L.settings.subjects || ['math']), 'pack:' + pk.id])];
        ctx.leagues.save(L); ctx.emitLeague(L);
      }
    }
    res.json({ id: pk.id, subject: pk.subject, title: pk.title, count: items.length });
  }));
  app.get('/api/packs/:id', wrap(async (req, res) => {
    const id = String(req.params.id).replace(/[^a-f0-9]/g, '');
    const pk = id && await store.get('pack:' + id);
    if (!pk) return ctx.bad(res, 'Pack not found', 404);
    res.json(pk);
  }));

  return { load };
}
module.exports = packs;
module.exports.cleanItems = cleanItems;
module.exports.aiBuild = aiBuild;
