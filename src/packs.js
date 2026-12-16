// Study packs: questions made from uploaded study material (photos, PDFs, pasted text)
const { tok, str, wrap } = require('./util');

const AI_PROMPT = `You turn a middle school student's study material into quiz questions for a football study game. The student has exams coming up.
Read everything you are given (photos of study guides, worksheets, notes, PDFs, pasted text). Use only facts that are in the material or that are plainly the correct answers to questions in it. If you are not sure of an answer, leave that question out.
Write simple, clear language for a 12-year-old. Return ONLY JSON, no other text, in this shape:
{"subject":"<best guess: Math, Science, Social Studies, English, Reading, Spanish, or another subject name>","title":"<short name for this material>","items":[ ... ]}
Each item is one of:
{"type":"term","t":"<term>","d":"<short definition>"}
{"type":"mc","q":"<question>","a":"<correct answer>","wrong":["<wrong 1>","<wrong 2>","<wrong 3>"]}
{"type":"tf","s":"<statement>","a":true or false}
{"type":"order","prompt":"<what to order, e.g. Steps of mitosis>","items":["<first>","<second>","..."]}
Every item also has "diff":"easy"|"med"|"hard", "why":"<one sentence on why the answer is right>", and "steps":["<2 or 3 short steps showing how to work it out or remember it>"].
Wrong answers must be plausible but clearly wrong. For math problems in the material, make mc items with the worked answer. Use order items for timelines, processes and cycles. Aim for 20 to 60 items, covering everything in the material, with a mix of easy, med and hard.`;

module.exports = function packs(ctx) {
  const { store, QB, app, limits } = ctx;
  const loaded = new Set();

  async function load(ids) {
    for (const id of ids || []) {
      if (loaded.has(id)) continue;
      const pk = await store.get('pack:' + id);
      if (pk && QB.addPack(pk)) loaded.add(id);
    }
  }
  function cleanItems(items) {
    const out = [];
    for (const it of Array.isArray(items) ? items.slice(0, 200) : []) {
      if (!it || typeof it !== 'object') continue;
      const base = { diff: ['easy', 'med', 'hard'].includes(it.diff) ? it.diff : 'med', why: str(it.why, 300), steps: Array.isArray(it.steps) ? it.steps.map(x => str(x, 200)).filter(Boolean).slice(0, 4) : [] };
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
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 150000);
    try {
      const r = await fetch((process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages', {
        method: 'POST', signal: ac.signal,
        headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: 16000, system: AI_PROMPT, messages: [{ role: 'user', content }] }),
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

  // Make a draft from files and/or text. Nothing is saved yet.
  app.post('/api/packs/build', wrap(async (req, res) => {
    if (!limits.build(req.ip)) return ctx.bad(res, 'Too many uploads this hour. Try again later.', 429);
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
};
