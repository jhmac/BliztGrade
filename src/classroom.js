// Class planner for school mode: teachers schedule study material, practice and tests for their own classes;
// students see only what their teacher released, plus a "this week" card and smart practice.
// Built on the approved school roster (src/school.js): a teacher sees only the classes the roster gives them,
// and a student sees only their own class, and only after accepting the teacher's invitation.
const { randomBytes } = require('node:crypto');
const { wrap, str } = require('./util');
const { prepare, seatKey, hash } = require('./school');
const { cleanItems, aiBuild } = require('./packs');
const QB = require('../public/questions.js');
const PLAN = require('../public/plan.js');

const DAY = 864e5;
const LIMIT = { assignments: 400, tests: 120, items: 200, notes: 20000 };
const id = () => randomBytes(5).toString('hex');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const time = x => (x === null || x === undefined || x === '' ? null : Number.isFinite(+x) && +x > 946684800000 && +x < 4102444800000 ? Math.round(+x) : undefined);
const tzOf = x => (Number.isFinite(+x) ? Math.max(-840, Math.min(840, Math.round(+x))) : 0);

function planner(config, store, opts = {}) {
  const { students, staff } = prepare(config);
  const now = opts.now || (() => Date.now());
  const ask = opts.aiBuild || aiBuild;
  const termStart = Date.parse(config.termStart || '');
  const classKey = c => 'plan:' + hash([config.school, config.grade, config.term, c.name]);
  const mastKey = (c, uid) => 'mast:' + hash([config.school, config.grade, config.term, c.name, uid]);
  const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
  const denied = () => fail('Access unavailable. Check with your teacher.', 403);
  const live = () => now() < Date.parse(config.expires);

  // One write at a time for each record, so two quick saves can't undo each other
  const queues = new Map();
  function serial(key, fn) {
    const run = (queues.get(key) || Promise.resolve()).then(fn);
    const tail = run.catch(() => {}); queues.set(key, tail);
    tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
    return run;
  }
  const load = async c => Object.assign({ assignments: [], tests: [] }, (await store.get(classKey(c))) || {});

  /* ---------- who is asking ---------- */
  function teacherClass(uid, name) {
    if (!uid || !live() || !staff.has(uid)) denied();
    const c = config.classes.find(x => x.name === name && x.teacher === uid);
    if (!c) denied();
    return c;
  }
  async function studentSeat(uid) {
    if (!uid || !live()) denied();
    const row = students.get(uid);
    if (!row) denied();
    const entry = await store.get(seatKey(config, row.c, row.student));
    if (!entry || entry.status !== 'active') denied();
    return row;
  }
  async function me(uid) {
    if (!uid || !live()) denied();
    const base = { school: config.school, grade: config.grade, term: config.term };
    if (staff.has(uid)) return { ...base, role: 'teacher', classes: config.classes.filter(c => c.teacher === uid).map(c => c.name) };
    const { c } = await studentSeat(uid);
    return { ...base, role: 'student', group: c.name };
  }

  /* ---------- assignments ---------- */
  // Keep each question's id when a teacher edits it, so a student's practice history stays with it
  function cleanList(items) {
    if (!Array.isArray(items)) return [];
    const out = [], seen = new Set();
    for (const raw of items.slice(0, LIMIT.items)) {
      const [it] = cleanItems([raw]);
      if (!it) continue;
      let iid = typeof (raw && raw.id) === 'string' && /^[a-f0-9]{6,16}$/.test(raw.id) ? raw.id : id();
      if (seen.has(iid)) iid = id();
      seen.add(iid); out.push({ id: iid, ...it });
    }
    return out;
  }
  const statusOf = (a, t) => !a.studyAt ? 'draft' : t < a.studyAt ? 'scheduled' : a.playAt && t < a.playAt ? 'study' : 'play';
  const playAt = a => a.playAt || a.studyAt;
  const playOpen = (a, t) => !!a.studyAt && playAt(a) <= t;
  function schedule(a, b) {
    const s = time(b.studyAt), p = time(b.playAt), d = time(b.dueAt);
    if ([s, p, d].includes(undefined)) fail('Pick a real date and time');
    if (!s && (p || d)) fail('Set when study opens first');
    if (s && p && p < s) fail('Play can\'t open before study opens');
    if (s && d && d < s) fail('The due date has to be after study opens');
    a.studyAt = s; a.playAt = s ? p || s : null; a.dueAt = s ? d : null;
  }
  async function saveAssignment(uid, cls, b = {}) {
    const c = teacherClass(uid, cls);
    return serial(classKey(c), async () => {
      const plan = await load(c);
      let a = b.id ? plan.assignments.find(x => x.id === b.id) : null;
      if (b.id && !a) fail('That assignment is gone. Refresh the planner.', 404);
      if (!a) {
        if (plan.assignments.length >= LIMIT.assignments) fail('This class has the most assignments it can hold. Delete old ones first.');
        a = { id: id(), title: '', subject: '', notes: '', items: [], approved: false, studyAt: null, playAt: null, dueAt: null, created: now() };
        plan.assignments.push(a);
      }
      if (b.title != null) a.title = str(b.title, 80);
      if (b.subject != null) a.subject = str(b.subject, 40);
      if (b.notes != null) a.notes = str(b.notes, LIMIT.notes);
      if (b.items != null) { a.items = cleanList(b.items); if (!b.approved) a.approved = false; }
      if (b.approved != null) a.approved = b.approved === true;
      if (!a.title) a.title = 'Untitled assignment';
      if (a.approved && !a.items.length) a.approved = false;
      if ('studyAt' in b || 'playAt' in b || 'dueAt' in b) schedule(a, { studyAt: a.studyAt, playAt: a.playAt, dueAt: a.dueAt, ...b });
      // Questions go to students only after the teacher has checked them
      if (a.studyAt && !a.approved) fail('Check and approve the questions before you schedule this assignment');
      a.updated = now();
      await store.set(classKey(c), plan);
      return view(a, now());
    });
  }
  async function moveAssignment(uid, cls, aid, to) {
    // Drag a scheduled card to another day: study, play and due dates all move by the same amount
    const c = teacherClass(uid, cls), start = time(to);
    if (!start) fail('Pick a day');
    return serial(classKey(c), async () => {
      const plan = await load(c), a = plan.assignments.find(x => x.id === aid);
      if (!a) fail('That assignment is gone. Refresh the planner.', 404);
      if (!a.approved) fail('Check and approve the questions before you schedule this assignment');
      const shift = a.studyAt ? start - a.studyAt : 0;
      a.playAt = a.studyAt ? a.playAt + shift : start; a.dueAt = a.dueAt ? a.dueAt + shift : null; a.studyAt = start;
      a.updated = now(); await store.set(classKey(c), plan); return view(a, now());
    });
  }
  async function copyAssignment(uid, cls, aid, b = {}) {
    const from = teacherClass(uid, cls), to = teacherClass(uid, b.to || cls);
    const weeks = Number.isInteger(b.weeks) && Math.abs(b.weeks) <= 60 ? b.weeks : null;
    const src = (await load(from)).assignments.find(x => x.id === aid);
    if (!src) fail('That assignment is gone. Refresh the planner.', 404);
    return serial(classKey(to), async () => {
      const plan = await load(to);
      if (plan.assignments.length >= LIMIT.assignments) fail('That class has the most assignments it can hold.');
      const shift = weeks == null ? null : weeks * 7 * DAY;
      const a = { ...structuredClone(src), id: id(), created: now(), updated: now(),
        studyAt: shift == null || !src.studyAt ? null : src.studyAt + shift,
        playAt: shift == null || !src.playAt ? null : src.playAt + shift,
        dueAt: shift == null || !src.dueAt ? null : src.dueAt + shift };
      // Each copy gets fresh question ids, so practice history never carries between classes
      a.items = a.items.map(it => ({ ...it, id: id() }));
      plan.assignments.push(a); await store.set(classKey(to), plan);
      return view(a, now());
    });
  }
  async function deleteAssignment(uid, cls, aid) {
    const c = teacherClass(uid, cls);
    return serial(classKey(c), async () => {
      const plan = await load(c);
      plan.assignments = plan.assignments.filter(x => x.id !== aid);
      for (const t of plan.tests) t.covers = t.covers.filter(x => x !== aid);
      await store.set(classKey(c), plan); return { ok: true };
    });
  }

  /* ---------- tests ---------- */
  async function saveTest(uid, cls, b = {}) {
    const c = teacherClass(uid, cls);
    return serial(classKey(c), async () => {
      const plan = await load(c);
      let t = b.id ? plan.tests.find(x => x.id === b.id) : null;
      if (b.id && !t) fail('That test is gone. Refresh the planner.', 404);
      const at = time(b.at);
      if (!t && !at) fail('Pick the test date');
      if (at === undefined) fail('Pick a real date');
      if (!t) {
        if (plan.tests.length >= LIMIT.tests) fail('This class has the most tests it can hold. Delete old ones first.');
        t = { id: id(), title: '', notes: '', covers: [], at, created: now() }; plan.tests.push(t);
      }
      if (at) t.at = at;
      if (b.title != null) t.title = str(b.title, 80);
      if (b.notes != null) t.notes = str(b.notes, 2000);
      if (Array.isArray(b.covers)) t.covers = [...new Set(b.covers)].filter(x => plan.assignments.some(a => a.id === x));
      if (!t.title) t.title = 'Test';
      await store.set(classKey(c), plan); return { ...t };
    });
  }
  async function deleteTest(uid, cls, tid) {
    const c = teacherClass(uid, cls);
    return serial(classKey(c), async () => {
      const plan = await load(c); plan.tests = plan.tests.filter(x => x.id !== tid);
      await store.set(classKey(c), plan); return { ok: true };
    });
  }

  /* ---------- teacher views ---------- */
  const view = (a, t) => ({ ...structuredClone(a), status: statusOf(a, t) });
  async function plan(uid, cls) {
    const c = teacherClass(uid, cls), p = await load(c), t = now();
    return { class: c.name, classes: config.classes.filter(x => x.teacher === uid).map(x => x.name), now: t,
      assignments: p.assignments.map(a => view(a, t)), tests: p.tests };
  }
  async function build(uid, cls, b = {}) {
    teacherClass(uid, cls);
    const text = typeof b.text === 'string' ? b.text : '';
    const files = (Array.isArray(b.files) ? b.files : []).filter(f => f && typeof f.data === 'string' && typeof f.type === 'string').slice(0, 20);
    if (!files.length && !text.trim()) fail('Add a photo, a file, or some text first');
    let draft = null;
    if (opts.aiKey !== false && (opts.aiKey || process.env.ANTHROPIC_API_KEY)) {
      try { draft = await ask(text, files); } catch (e) { if (files.length) fail(e.message, 502); }
    } else if (files.length) fail('Reading photos and PDFs needs the ANTHROPIC_API_KEY setting on the server. You can paste text instead: one "term - definition" per line.');
    if (!draft) draft = { items: QB.parseText(text) };
    const items = cleanList(draft.items);
    if (!items.length) fail('No questions could be made from that. Try clearer photos or more text.');
    return { subject: str(b.subject, 40) || str(draft.subject, 40), title: str(b.title, 80) || str(draft.title, 80), items };
  }
  async function exportPlan(uid, cls) {
    const c = teacherClass(uid, cls), p = await load(c);
    return { kind: 'blitz-grade-plan', version: 1, class: c.name, exported: now(),
      assignments: p.assignments.map(({ title, subject, notes, items, studyAt, playAt, dueAt }) => ({ title, subject, notes, items, studyAt, playAt, dueAt })),
      tests: p.tests.map(({ title, notes, at }) => ({ title, notes, at })) };
  }
  // Reuse a plan (next year, or another class): everything comes in as drafts to check and schedule again
  async function importPlan(uid, cls, data) {
    const c = teacherClass(uid, cls);
    if (!data || data.kind !== 'blitz-grade-plan' || !Array.isArray(data.assignments)) fail('That file is not a Blitz Grade plan');
    return serial(classKey(c), async () => {
      const p = await load(c); let n = 0;
      for (const x of data.assignments) {
        if (p.assignments.length >= LIMIT.assignments) break;
        const items = cleanList(x && x.items);
        p.assignments.push({ id: id(), title: str(x && x.title, 80) || 'Untitled assignment', subject: str(x && x.subject, 40), notes: str(x && x.notes, LIMIT.notes), items, approved: false, studyAt: null, playAt: null, dueAt: null, created: now(), updated: now() });
        n++;
      }
      await store.set(classKey(c), p); return { added: n };
    });
  }
  const keysOf = (a, filter) => a.items.filter(filter || (() => true)).map(it => a.id + ':' + it.id);
  function coveredKeys(p, test, t) {
    const list = test ? p.assignments.filter(a => test.covers.includes(a.id)) : p.assignments;
    return list.filter(a => playOpen(a, t)).flatMap(a => keysOf(a));
  }
  // Which topics the class misses most, and how ready each seat is for a test (seat labels only, never accounts)
  async function insights(uid, cls, testId) {
    const c = teacherClass(uid, cls), p = await load(c), t = now();
    const test = testId ? p.tests.find(x => x.id === testId) : null;
    if (testId && !test) fail('That test is gone. Refresh the planner.', 404);
    const keys = coveredKeys(p, test, t), keySet = new Set(keys);
    const topicOf = new Map();
    for (const a of p.assignments) for (const it of a.items) topicOf.set(a.id + ':' + it.id, [it.topic || a.title || 'General', it.topic ? a.title : '']);
    const seats = [], topics = new Map(); let waiting = 0;
    for (const s of c.students) {
      const entry = await store.get(seatKey(config, c, s));
      if (!entry || entry.status !== 'active') { waiting++; continue; }
      const m = ((await store.get(mastKey(c, s.uid))) || {}).m || {};
      const r = PLAN.readiness(keys, m);
      let tried = 0;
      for (const [k, x] of Object.entries(m)) {
        if (!keySet.has(k)) continue;
        tried++;
        const [name, from] = topicOf.get(k) || ['General', ''], row = topics.get(name + '\n' + from) || { topic: name, from, right: 0, wrong: 0, mastered: 0, seen: 0, students: new Set() };
        row.right += x.r; row.wrong += x.w; row.seen++; if (x.b >= PLAN.MASTER) row.mastered++; row.students.add(s.seat);
        topics.set(name + '\n' + from, row);
      }
      seats.push({ seat: s.seat, pct: r.pct, lv: r.lv, title: r.title, mastered: r.mastered, total: r.total, tried });
    }
    const list = [...topics.values()].map(x => ({ topic: x.topic, from: x.from, accuracy: Math.round((100 * x.right) / Math.max(1, x.right + x.wrong)), answers: x.right + x.wrong, mastered: Math.round((100 * x.mastered) / Math.max(1, x.seen)), students: x.students.size }))
      .sort((a, b) => a.accuracy - b.accuracy || b.answers - a.answers);
    return { test: test ? { id: test.id, title: test.title, at: test.at } : null, questions: keys.length, seats, waiting, topics: list };
  }

  /* ---------- student views ---------- */
  async function studentPlan(uid) {
    const row = await studentSeat(uid), p = await load(row.c);
    const m = ((await store.get(mastKey(row.c, uid))) || {}).m || {};
    return { row, p, m, t: now() };
  }
  function upcoming(p, t, tz) {
    return p.tests.map(x => ({ x, days: PLAN.daysUntil(x.at, t, tz) })).filter(y => y.days >= 0).sort((a, b) => a.x.at - b.x.at);
  }
  // For each practice question: days until the nearest test that covers it
  function practiceList(p, t, tz, only) {
    const tests = upcoming(p, t, tz), list = [];
    for (const a of p.assignments) {
      if (!playOpen(a, t) || (only && a.id !== only)) continue;
      const near = tests.find(y => y.x.covers.includes(a.id));
      for (const it of a.items) list.push({ key: a.id + ':' + it.id, days: near ? near.days : null, a, it });
    }
    return list;
  }
  async function week(uid, tz) {
    tz = tzOf(tz);
    const { row, p, m, t } = await studentPlan(uid);
    const tests = upcoming(p, t, tz);
    const soonIds = new Set(tests.filter(y => y.days <= 21).flatMap(y => y.x.covers));
    const open = p.assignments.filter(a => a.studyAt && a.studyAt <= t &&
      (soonIds.has(a.id) || (a.dueAt ? a.dueAt > t - 7 * DAY : a.studyAt > t - 21 * DAY)))
      .sort((a, b) => b.studyAt - a.studyAt);
    const assignments = open.map(a => {
      const out = { id: a.id, title: a.title, subject: a.subject, notes: a.notes, studyAt: a.studyAt, playAt: playAt(a), dueAt: a.dueAt, playOpen: playOpen(a, t),
        terms: a.items.filter(it => it.type === 'term').map(it => ({ t: it.t, d: it.d })) };
      if (out.playOpen) { out.questions = a.items.length; out.ready = PLAN.readiness(keysOf(a), m); }
      return out;
    });
    const testCards = tests.slice(0, 4).map(({ x, days }) => {
      const covered = p.assignments.filter(a => x.covers.includes(a.id) && a.studyAt && a.studyAt <= t);
      return { id: x.id, title: x.title, notes: x.notes, at: x.at, days, reminder: PLAN.reminder(days), covers: covered.map(a => a.title),
        ready: PLAN.readiness(covered.filter(a => playOpen(a, t)).flatMap(a => keysOf(a)), m) };
    });
    // The three topics this student misses most, among what is open to practice
    const focus = new Map();
    for (const { key, a, it } of practiceList(p, t, tz)) {
      const x = m[key]; if (!x || !x.w || x.b >= PLAN.MASTER) continue;
      const name = it.topic || a.title, f = focus.get(name) || { topic: name, misses: 0 };
      f.misses += x.w; focus.set(name, f);
    }
    return { group: row.c.name, now: t, week: Number.isFinite(termStart) && t >= termStart ? Math.floor((t - termStart) / (7 * DAY)) + 1 : null,
      assignments, tests: testCards, focus: [...focus.values()].sort((a, b) => b.misses - a.misses).slice(0, 3).map(f => f.topic),
      levels: PLAN.LEVELS };
  }

  // One practice question, picked by PLAN.pick. Answers stay on the server.
  const pending = new Map();
  function question(a, it) {
    const others = a.items.filter(x => x !== it);
    if (it.type === 'mc') { const ch = shuffle([it.a, ...it.wrong]); return { prompt: it.q, choices: ch, ans: ch.indexOf(it.a) }; }
    if (it.type === 'tf') return { prompt: 'True or false?', show: it.s, choices: ['True', 'False'], ans: it.a ? 0 : 1 };
    if (it.type === 'term') {
      const terms = shuffle(others.filter(x => x.type === 'term').map(x => x.t).filter(x => x !== it.t)).slice(0, 3);
      if (!terms.length) return { prompt: 'True or false?', show: `"${it.t}" means: ${it.d}`, choices: ['True', 'False'], ans: 0 };
      const ch = shuffle([it.t, ...terms]); return { prompt: 'Which word or term means this?', show: it.d, choices: ch, ans: ch.indexOf(it.t) };
    }
    // order: what comes right after one step
    const k = Math.floor(Math.random() * (it.items.length - 1)), right = it.items[k + 1];
    const ch = shuffle([right, ...shuffle(it.items.filter((x, i) => i !== k && i !== k + 1)).slice(0, 3)]);
    return { prompt: `${it.prompt}: what comes right after "${it.items[k]}"?`, choices: ch, ans: ch.indexOf(right) };
  }
  async function next(uid, b = {}) {
    const tz = tzOf(b.tz), { m, p, t } = await studentPlan(uid);
    const list = practiceList(p, t, tz, typeof b.assignment === 'string' ? b.assignment : null);
    if (!list.length) fail('Nothing to practice yet. Your teacher will open it soon.', 404);
    const last = pending.get(uid), avoid = (last && last.recent) || [];
    const choice = PLAN.pick(list, m, avoid), q = question(choice.a, choice.it), qid = id();
    pending.set(uid, { qid, key: choice.key, ans: q.ans, choices: q.choices, it: choice.it, title: choice.a.title, assignment: b.assignment || null, recent: [choice.key, ...avoid].slice(0, Math.min(4, list.length - 1)) });
    return { qid, assignment: choice.a.title, topic: choice.it.topic || '', prompt: q.prompt, show: q.show || '', choices: q.choices };
  }
  async function answer(uid, b = {}) {
    const row = await studentSeat(uid), q = pending.get(uid);
    if (!q || q.qid !== b.qid || !Number.isInteger(b.choice) || b.choice < 0 || b.choice >= q.choices.length) fail('That question changed. Tap Next for a new one.', 409);
    q.qid = null; // each question scores once
    const correct = b.choice === q.ans;
    const k = mastKey(row.c, uid);
    const rec = await serial(k, async () => {
      const d = (await store.get(k)) || { m: {} };
      d.m[q.key] = PLAN.step(d.m[q.key], correct, now());
      await store.set(k, d); return d.m[q.key];
    });
    return { correct, answer: q.choices[q.ans], why: q.it.why || '', steps: q.it.steps || [], box: rec.b, mastered: rec.b >= PLAN.MASTER };
  }
  // The released questions as a study pack, for the games to use once they open in school mode
  async function pack(uid, aid) {
    const { p, t } = await studentPlan(uid), a = p.assignments.find(x => x.id === aid);
    if (!a || !playOpen(a, t)) fail('That game is not open yet', 404);
    return { id: 'class' + a.id, subject: a.subject || 'Study', title: a.title, items: a.items.map(({ id: _id, ...it }) => it) };
  }

  return { me, plan, build, saveAssignment, moveAssignment, copyAssignment, deleteAssignment, saveTest, deleteTest, insights, exportPlan, importPlan, week, next, answer, pack };
}

function mount(ctx, config) {
  const P = planner(config, ctx.store), { app, limits } = ctx;
  const daily = require('./util').limiter(40, 24 * 3600e3);
  const run = fn => wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { res.json(await fn(ctx.userOf(req), req)); } catch (e) { if (!e.status) throw e; ctx.bad(res, e.message, e.status); }
  });
  const cls = req => String(req.params.cls || '');
  app.get('/api/class/me', run(uid => P.me(uid)));
  // teacher
  app.get('/api/class/t/:cls/plan', run((uid, req) => P.plan(uid, cls(req))));
  app.post('/api/class/t/:cls/build', run((uid, req) => {
    if (!limits.build(req.ip) || !daily(uid || req.ip)) throw Object.assign(new Error('Too many uploads for now. Try again later.'), { status: 429 });
    return P.build(uid, cls(req), req.body);
  }));
  app.post('/api/class/t/:cls/assignment', run((uid, req) => P.saveAssignment(uid, cls(req), req.body)));
  app.post('/api/class/t/:cls/assignment/:id/move', run((uid, req) => P.moveAssignment(uid, cls(req), req.params.id, (req.body || {}).studyAt)));
  app.post('/api/class/t/:cls/assignment/:id/copy', run((uid, req) => P.copyAssignment(uid, cls(req), req.params.id, req.body)));
  app.post('/api/class/t/:cls/assignment/:id/delete', run((uid, req) => P.deleteAssignment(uid, cls(req), req.params.id)));
  app.post('/api/class/t/:cls/test', run((uid, req) => P.saveTest(uid, cls(req), req.body)));
  app.post('/api/class/t/:cls/test/:id/delete', run((uid, req) => P.deleteTest(uid, cls(req), req.params.id)));
  app.get('/api/class/t/:cls/insights', run((uid, req) => P.insights(uid, cls(req), req.query.test ? String(req.query.test) : null)));
  app.get('/api/class/t/:cls/export', run((uid, req) => P.exportPlan(uid, cls(req))));
  app.post('/api/class/t/:cls/import', run((uid, req) => P.importPlan(uid, cls(req), req.body)));
  // student
  app.get('/api/class/s/week', run((uid, req) => P.week(uid, req.query.tz)));
  app.post('/api/class/s/next', run((uid, req) => P.next(uid, req.body)));
  app.post('/api/class/s/answer', run((uid, req) => P.answer(uid, req.body)));
  app.get('/api/class/s/pack/:id', run((uid, req) => P.pack(uid, req.params.id)));
  return P;
}
module.exports = { planner, mount };
