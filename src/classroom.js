// Class planner for school mode: teachers schedule study material, practice and tests for their own classes,
// invite students by email, and see how ready each student is. Students see only what their teachers released,
// a "this week" card and smart practice.
// Teachers come from the approved school roster (src/school.js) and see only the classes it gives them.
// Students join a class with a roster seat (src/school.js) or a single-use email invitation from the teacher,
// accepted while signed in with that same email address.
const { randomBytes, createHash } = require('node:crypto');
const { wrap, str } = require('./util');
const { prepare, seatKey, hash } = require('./school');
const { cleanItems, aiBuild } = require('./packs');
const QB = require('../public/questions.js');
const PLAN = require('../public/plan.js');
const WEEKLY = require('./weekly');

const DAY = 864e5;
const LIMIT = { assignments: 400, tests: 120, items: 200, notes: 20000, members: 200, invitesPerDay: 80, nudgesPerDay: 6, nudgesKept: 1000, testMailsPerDay: 5 };
const MAIL_DAYS = [5, 6, 0, 1]; // the weekly email can go out Friday, Saturday, Sunday or Monday
const MAIL_DEFAULT = { on: true, day: 0, hour: 16 }; // Sunday at 4 PM, in the teacher's time zone
const INVITE_DAYS = 7;
const id = () => randomBytes(5).toString('hex');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const time = x => (x === null || x === undefined || x === '' ? null : Number.isFinite(+x) && +x > 946684800000 && +x < 4102444800000 ? Math.round(+x) : undefined);
const tzOf = x => (Number.isFinite(+x) ? Math.max(-840, Math.min(840, Math.round(+x))) : 0);
const sha = t => createHash('sha256').update(String(t)).digest('hex');
const emailOk = e => typeof e === 'string' && e.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(e);
const mask = e => { const [u, d] = e.split('@'); return (u.length <= 2 ? u[0] + '*' : u.slice(0, 2) + '*'.repeat(Math.min(6, u.length - 2))) + '@' + d; };

// Email through Nylas (v3 send, from the school mailbox connected as a Nylas grant)
// when NYLAS_API_KEY and NYLAS_GRANT_ID are set. Without them the teacher copies the link.
const mailReady = () => !!(process.env.NYLAS_API_KEY && process.env.NYLAS_GRANT_ID);
async function nylasMail({ to, subject, text, html }) {
  if (!mailReady()) return false;
  const base = (process.env.NYLAS_API_URI || 'https://api.us.nylas.com').replace(/\/$/, '');
  const body = html ? { to: [{ email: to }], subject, body: html } : { to: [{ email: to }], subject, body: text, is_plaintext: true };
  // Optional sender: an address the grant may send as. Without it Nylas uses the grant's own address and name.
  if (process.env.MAIL_FROM) body.from = [{ email: process.env.MAIL_FROM, ...(process.env.MAIL_FROM_NAME ? { name: process.env.MAIL_FROM_NAME } : {}) }];
  const r = await fetch(`${base}/v3/grants/${encodeURIComponent(process.env.NYLAS_GRANT_ID)}/messages/send`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.NYLAS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('The email service did not accept the email');
  return true;
}
// Verified email addresses on a Clerk account, the primary address first
async function clerkEmails(uid) {
  const { clerkClient } = require('@clerk/express');
  const u = await clerkClient.users.getUser(uid);
  return (u.emailAddresses || []).filter(e => !e.verification || e.verification.status === 'verified')
    .sort((a, b) => (b.id === u.primaryEmailAddressId) - (a.id === u.primaryEmailAddressId)).map(e => e.emailAddress.toLowerCase());
}

function planner(config, store, opts = {}) {
  const { students, staff } = prepare(config);
  const now = opts.now || (() => Date.now());
  const ask = opts.aiBuild || aiBuild;
  const send = opts.sendMail || nylasMail;
  const emailsOf = opts.emailsOf || clerkEmails;
  const termStart = Date.parse(config.termStart || '');
  const scope = name => [config.school, config.grade, config.term, name];
  const classKey = c => 'plan:' + hash(scope(c.name));
  const invKey = c => 'inv:' + hash(scope(c.name));
  const memberKey = uid => 'member:' + hash([config.school, config.grade, config.term, uid]);
  const tokKey = token => 'invtok:' + sha(token);
  const mastKey = (c, uid) => 'mast:' + hash([...scope(c.name), uid]);
  const nudgeKey = c => 'nudge:' + hash(scope(c.name));
  const mailKey = uid => 'tmail:' + hash([config.school, config.grade, config.term, uid]);
  const zone = WEEKLY.zoneOk(config.timeZone) ? config.timeZone : 'America/Chicago';
  const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
  const denied = () => fail('Access unavailable. Check with your teacher.', 403);
  const live = () => now() < Date.parse(config.expires);
  const drop = k => (store.del ? store.del(k) : store.set(k, null));

  // One write at a time for each record, so two quick saves can't undo each other
  const queues = new Map();
  function serial(key, fn) {
    const run = (queues.get(key) || Promise.resolve()).then(fn);
    const tail = run.catch(() => {}); queues.set(key, tail);
    tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
    return run;
  }
  const load = async c => Object.assign({ assignments: [], tests: [] }, (await store.get(classKey(c))) || {});
  const loadInv = async c => ((await store.get(invKey(c))) || { list: [] }).list;

  /* ---------- who is asking ---------- */
  function teacherClass(uid, name) {
    if (!uid || !live() || !staff.has(uid)) denied();
    const c = config.classes.find(x => x.name === name && x.teacher === uid);
    if (!c) denied();
    return c;
  }
  // Every class a student belongs to: a roster seat they accepted, and classes they joined by email invitation
  async function studentClasses(uid) {
    if (!uid || !live() || staff.has(uid)) denied();
    const out = [], row = students.get(uid);
    if (row) {
      const entry = await store.get(seatKey(config, row.c, row.student));
      if (entry && entry.status === 'active') out.push(row.c);
    }
    const m = await store.get(memberKey(uid));
    for (const name of (m && m.classes) || []) {
      const c = config.classes.find(x => x.name === name);
      if (c && !out.includes(c)) out.push(c);
    }
    if (!out.length) denied();
    return out;
  }
  async function me(uid) {
    if (!uid || !live()) denied();
    const base = { school: config.school, grade: config.grade, term: config.term };
    if (staff.has(uid)) return { ...base, role: 'teacher', classes: config.classes.filter(c => c.teacher === uid).map(c => c.name) };
    const list = await studentClasses(uid);
    return { ...base, role: 'student', groups: list.map(c => c.name) };
  }
  // The students in a class, as the teacher sees them: roster seats that accepted, and email invitations that joined
  async function members(c) {
    const out = [];
    for (const s of c.students) {
      const e = await store.get(seatKey(config, c, s));
      if (e && e.status === 'active') out.push({ uid: s.uid, label: s.seat });
    }
    for (const i of await loadInv(c)) if (i.status === 'joined' && i.uid) out.push({ uid: i.uid, label: i.name || i.email });
    return out;
  }

  /* ---------- email invitations ---------- */
  const inviteView = (i, t) => ({ id: i.id, email: i.email, name: i.name, status: ['sent', 'opened'].includes(i.status) && t > i.expires ? 'expired' : i.status,
    emailed: i.emailed, sentAt: i.sentAt, openedAt: i.openedAt || null, joinedAt: i.joinedAt || null, expires: i.expires, sends: i.sends });
  async function invites(uid, cls) {
    const c = teacherClass(uid, cls), t = now();
    const list = (await loadInv(c)).filter(i => i.status !== 'removed').map(i => inviteView(i, t)).sort((a, b) => b.sentAt - a.sentAt);
    const seats = [];
    for (const s of c.students) { const e = await store.get(seatKey(config, c, s)); seats.push({ seat: s.seat, status: (e && e.status) || 'waiting' }); }
    return { invites: list, seats, emailReady: !!(opts.sendMail || mailReady()) };
  }
  // A new single-use link: the old one stops working
  async function issue(c, i, origin) {
    if (i.token) await drop(tokKey(i.token));
    const token = randomBytes(18).toString('base64url');
    i.token = token; i.sentAt = now(); i.expires = now() + INVITE_DAYS * DAY; i.sends = (i.sends || 0) + 1;
    if (i.status !== 'joined') i.status = 'sent';
    await store.set(tokKey(token), { cls: c.name, id: i.id });
    const link = `${origin}/?invite=${token}`;
    try {
      i.emailed = !!(await send({ to: i.email, subject: `You're invited to ${c.name} on Blitz Grade`,
        text: `Your teacher invited you to the class "${c.name}" at ${config.school} on Blitz Grade, where you study for your tests and practice what you miss.\n\nOpen this link and sign in with this email address (${i.email}):\n${link}\n\nThe link works once and expires in ${INVITE_DAYS} days. If you weren't expecting this, you can ignore it.` }));
      i.error = '';
    } catch (e) { i.emailed = false; i.error = e.message; }
    return link;
  }
  async function invite(uid, cls, b = {}, origin = '') {
    const c = teacherClass(uid, cls);
    const email = String(b.email || '').trim().toLowerCase();
    if (!emailOk(email)) fail('Type a real email address');
    return serial(invKey(c), async () => {
      const list = await loadInv(c), t = now();
      if (list.filter(i => t - i.sentAt < DAY).reduce((n, i) => n + 1, 0) >= LIMIT.invitesPerDay) fail('That\'s a lot of invites today. Try again tomorrow.', 429);
      let i = list.find(x => x.email === email);
      if (i && i.status === 'joined') fail('That student is already in this class');
      if (!i) {
        if (list.filter(x => x.status !== 'removed').length >= LIMIT.members) fail('This class is full');
        i = { id: id(), email, created: t }; list.push(i);
      }
      i.name = str(b.name, 60) || i.name || '';
      const link = await issue(c, i, origin);
      await store.set(invKey(c), { list });
      return { ...inviteView(i, now()), link };
    });
  }
  async function resendInvite(uid, cls, iid, origin = '') {
    const c = teacherClass(uid, cls);
    return serial(invKey(c), async () => {
      const list = await loadInv(c), i = list.find(x => x.id === iid);
      if (!i || i.status === 'removed') fail('That invite is gone. Refresh the page.', 404);
      if (i.status === 'joined') fail('That student already joined');
      const link = await issue(c, i, origin);
      await store.set(invKey(c), { list });
      return { ...inviteView(i, now()), link };
    });
  }
  // Cancel an invitation, or take a joined student out of the class. The invite record, with the student's email
  // and name, is deleted outright, so the school keeps no contact details for students who are gone.
  async function removeInvite(uid, cls, iid) {
    const c = teacherClass(uid, cls);
    return serial(invKey(c), async () => {
      const list = await loadInv(c), i = list.find(x => x.id === iid);
      if (!i) fail('That invite is gone. Refresh the page.', 404);
      if (i.token) { await drop(tokKey(i.token)); i.token = null; }
      if (i.uid) await serial(memberKey(i.uid), async () => {
        const m = (await store.get(memberKey(i.uid))) || { classes: [] };
        m.classes = m.classes.filter(x => x !== c.name); await store.set(memberKey(i.uid), m);
      });
      await store.set(invKey(c), { list: list.filter(x => x !== i) });
      return { ok: true };
    });
  }
  async function findInvite(token) {
    const ref = typeof token === 'string' && token.length >= 20 && token.length <= 64 ? await store.get(tokKey(token)) : null;
    const c = ref && config.classes.find(x => x.name === ref.cls);
    const list = c ? await loadInv(c) : [], i = list.find(x => x.id === ref.id && x.token === token);
    if (!i || !live() || !['sent', 'opened'].includes(i.status) || now() > i.expires) fail('This invite link isn\'t working anymore. Ask your teacher to send a new one.', 404);
    return { c, list, i };
  }
  // The student opened the link (no sign-in yet): mark it opened and show which class it is for
  async function openInvite(token) {
    const { c } = await findInvite(token);
    return serial(invKey(c), async () => {
      const { list, i } = await findInvite(token);
      if (i.status === 'sent') { i.status = 'opened'; i.openedAt = now(); await store.set(invKey(c), { list }); }
      return { school: config.school, class: c.name, email: mask(i.email) };
    });
  }
  async function acceptInvite(uid, token) {
    if (!uid || !live()) denied();
    if (staff.has(uid)) fail('Teacher accounts can\'t join a class as a student. Sign in with the student\'s account.', 403);
    const { c } = await findInvite(token);
    const emails = await emailsOf(uid);
    return serial(invKey(c), async () => {
      const { list, i } = await findInvite(token);
      if (!emails.includes(i.email)) fail(`This invite is for ${mask(i.email)}. Sign in with that email address.`, 403);
      await serial(memberKey(uid), async () => {
        const m = (await store.get(memberKey(uid))) || { classes: [] };
        if (!m.classes.includes(c.name)) m.classes.push(c.name);
        await store.set(memberKey(uid), m);
      });
      await drop(tokKey(i.token));
      Object.assign(i, { status: 'joined', uid, joinedAt: now(), token: null, openedAt: i.openedAt || now() });
      await store.set(invKey(c), { list });
      return { class: c.name };
    });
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
  const keysOf = a => a.items.map(it => a.id + ':' + it.id);
  // How ready each student is: for every upcoming test, for every subject, and which topics the class misses most.
  // Students show by seat label, or by the name or email the teacher invited them with.
  async function readiness(uid, cls) {
    const c = teacherClass(uid, cls), p = await load(c), t = now();
    const open = p.assignments.filter(a => playOpen(a, t));
    const people = await members(c);
    const marks = await Promise.all(people.map(async m => ((await store.get(mastKey(c, m.uid))) || {}).m || {}));
    const rows = keys => people.map((m, k) => { const r = PLAN.readiness(keys, marks[k]); return { student: m.label, pct: r.pct, lv: r.lv, title: r.title, mastered: r.mastered, total: r.total }; });
    const avg = list => (list.length ? Math.round(list.reduce((s, x) => s + x.pct, 0) / list.length) : 0);
    const tests = p.tests.filter(x => x.at > t - 2 * DAY).sort((a, b) => a.at - b.at).map(x => {
      const keys = open.filter(a => x.covers.includes(a.id)).flatMap(keysOf), list = rows(keys);
      return { id: x.id, title: x.title, at: x.at, questions: keys.length, avg: avg(list), ready: list.filter(s => s.lv === 5).length, students: list };
    });
    const bySubject = new Map();
    for (const a of open) { const s = a.subject || 'General'; bySubject.set(s, [...(bySubject.get(s) || []), ...keysOf(a)]); }
    const subjects = [...bySubject].map(([subject, keys]) => { const list = rows(keys); return { subject, questions: keys.length, avg: avg(list), students: list }; })
      .sort((a, b) => a.avg - b.avg);
    const info = new Map();
    for (const a of p.assignments) for (const it of a.items) info.set(a.id + ':' + it.id, [it.topic || a.title || 'General', it.topic ? a.title : '']);
    const topics = new Map();
    marks.forEach((m, k) => {
      for (const [key, x] of Object.entries(m)) {
        const meta = info.get(key); if (!meta) continue;
        const name = meta.join('\n'), row = topics.get(name) || { topic: meta[0], from: meta[1], right: 0, wrong: 0, students: new Set() };
        row.right += x.r; row.wrong += x.w; row.students.add(k); topics.set(name, row);
      }
    });
    return { students: people.length, tests, subjects,
      topics: [...topics.values()].map(x => ({ topic: x.topic, from: x.from, accuracy: Math.round((100 * x.right) / Math.max(1, x.right + x.wrong)), answers: x.right + x.wrong, students: x.students.size }))
        .sort((a, b) => a.accuracy - b.accuracy || b.answers - a.answers) };
  }

  /* ---------- student views ---------- */
  // Everything one student can see, across all their classes
  async function studentData(uid) {
    const list = await studentClasses(uid), t = now();
    return Promise.all(list.map(async c => ({ c, p: await load(c), m: ((await store.get(mastKey(c, uid))) || {}).m || {} })))
      .then(all => ({ all, t }));
  }
  function upcoming(p, t, tz) {
    return p.tests.map(x => ({ x, days: PLAN.daysUntil(x.at, t, tz) })).filter(y => y.days >= 0).sort((a, b) => a.x.at - b.x.at);
  }
  // For each practice question: days until the nearest test that covers it. Keys carry the class, so histories never mix.
  function practiceList(all, t, tz, only) {
    const list = [];
    for (const { c, p } of all) {
      const tests = upcoming(p, t, tz);
      for (const a of p.assignments) {
        if (!playOpen(a, t) || (only && a.id !== only)) continue;
        const near = tests.find(y => y.x.covers.includes(a.id));
        for (const it of a.items) list.push({ key: c.name + '\n' + a.id + ':' + it.id, mk: a.id + ':' + it.id, days: near ? near.days : null, a, it, c });
      }
    }
    return list;
  }
  async function week(uid, tz) {
    tz = tzOf(tz);
    const { all, t } = await studentData(uid);
    const assignments = [], testCards = [], focus = new Map();
    for (const { c, p, m } of all) {
      const tests = upcoming(p, t, tz);
      const soonIds = new Set(tests.filter(y => y.days <= 21).flatMap(y => y.x.covers));
      for (const a of p.assignments) {
        if (!(a.studyAt && a.studyAt <= t && (soonIds.has(a.id) || (a.dueAt ? a.dueAt > t - 7 * DAY : a.studyAt > t - 21 * DAY)))) continue;
        const out = { id: a.id, group: c.name, title: a.title, subject: a.subject, notes: a.notes, studyAt: a.studyAt, playAt: playAt(a), dueAt: a.dueAt, playOpen: playOpen(a, t),
          terms: a.items.filter(it => it.type === 'term').map(it => ({ t: it.t, d: it.d })) };
        if (out.playOpen) { out.questions = a.items.length; out.ready = PLAN.readiness(keysOf(a), m); }
        assignments.push(out);
      }
      for (const { x, days } of tests.slice(0, 4)) {
        const covered = p.assignments.filter(a => x.covers.includes(a.id) && a.studyAt && a.studyAt <= t);
        testCards.push({ id: x.id, group: c.name, title: x.title, notes: x.notes, at: x.at, days, reminder: PLAN.reminder(days), covers: covered.map(a => a.title),
          ready: PLAN.readiness(covered.filter(a => playOpen(a, t)).flatMap(keysOf), m) });
      }
    }
    // The three topics this student misses most, among what is open to practice
    const byClass = new Map(all.map(x => [x.c, x.m]));
    for (const { mk, a, it, c } of practiceList(all, t, tz)) {
      const x = byClass.get(c)[mk]; if (!x || !x.w || x.b >= PLAN.MASTER) continue;
      const name = it.topic || a.title, f = focus.get(name) || { topic: name, misses: 0 };
      f.misses += x.w; focus.set(name, f);
    }
    assignments.sort((a, b) => b.studyAt - a.studyAt); testCards.sort((a, b) => a.at - b.at);
    return { groups: all.map(x => x.c.name), now: t, week: Number.isFinite(termStart) && t >= termStart ? Math.floor((t - termStart) / (7 * DAY)) + 1 : null,
      assignments, tests: testCards, focus: [...focus.values()].sort((a, b) => b.misses - a.misses).slice(0, 3).map(f => f.topic), levels: PLAN.LEVELS,
      nudges: { options: PLAN.NUDGES, sent: await sentBy(uid, all) } };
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
    const tz = tzOf(b.tz), { all, t } = await studentData(uid);
    const list = practiceList(all, t, tz, typeof b.assignment === 'string' ? b.assignment : null);
    if (!list.length) fail('Nothing to practice yet. Your teacher will open it soon.', 404);
    const mast = {};
    for (const { c, m } of all) for (const [k, v] of Object.entries(m)) mast[c.name + '\n' + k] = v;
    const last = pending.get(uid), avoid = (last && last.recent) || [];
    const choice = PLAN.pick(list, mast, avoid), q = question(choice.a, choice.it), qid = id();
    pending.set(uid, { qid, cls: choice.c.name, mk: choice.mk, ans: q.ans, choices: q.choices, it: choice.it, recent: [choice.key, ...avoid].slice(0, Math.min(4, list.length - 1)) });
    return { qid, group: choice.c.name, assignment: choice.a.title, topic: choice.it.topic || '', prompt: q.prompt, show: q.show || '', choices: q.choices };
  }
  async function answer(uid, b = {}) {
    const list = await studentClasses(uid), q = pending.get(uid);
    if (!q || q.qid !== b.qid || !Number.isInteger(b.choice) || b.choice < 0 || b.choice >= q.choices.length) fail('That question changed. Tap Next for a new one.', 409);
    const c = list.find(x => x.name === q.cls); if (!c) denied();
    q.qid = null; // each question scores once
    const correct = b.choice === q.ans, rec = await writeMark(c, uid, q.mk, correct);
    return { correct, answer: q.choices[q.ans], why: q.it.why || '', steps: q.it.steps || [], box: rec.b, mastered: rec.b >= PLAN.MASTER };
  }
  /* ---------- games (football practice and Castle Riot) ---------- */
  // The games ask the class's released questions and the server keeps the answers. Every graded answer moves the
  // same readiness record as practice, so the teacher's levels include game play. Games are against the computer only.
  const GAME_TIERS = { kr: 'easy', run: 'easy', pass: 'med', bomb: 'hard', fg: 'med', kick: 'easy', two: 'hard', def: 'any' };
  // A practice question in the games' format: HTML-safe text, the answer index, and the teaching bits for after a miss
  function gameQuestion(a, it) {
    const q = question(a, it), e = QB.esc;
    const long = q.choices.some(c => String(c).length > 24);
    return { cat: 'class', kind: 'mc', prompt: e(q.prompt), show: q.show ? `<span class="def">${e(q.show)}</span>` : '', choices: q.choices.map(e), ans: q.ans,
      txt: long ? 1 : 0, why: it.why ? e(it.why) : `The answer is <b>${e(q.choices[q.ans])}</b>.`, w: { pk: 1, steps: (it.steps || []).map(e), why: it.why ? e(it.why) : '' } };
  }
  async function writeMark(c, uid, mk, ok) {
    const k = mastKey(c, uid);
    return serial(k, async () => {
      const d = (await store.get(k)) || { m: {} };
      d.m[mk] = PLAN.step(d.m[mk], ok, now());
      await store.set(k, d); return d.m[mk];
    });
  }
  // One assignment as a question source for a game. Checked when the game starts: open for play, in one of the student's classes.
  async function gameSource(uid, aid, tz) {
    const { all, t } = await studentData(uid);
    const row = all.find(x => x.p.assignments.some(a => a.id === aid));
    const a = row && row.p.assignments.find(x => x.id === aid);
    if (!a || !playOpen(a, t) || !a.items.length) fail('That game is not open yet', 404);
    const list = practiceList([row], t, tzOf(tz), aid), mast = {};
    for (const [k, v] of Object.entries(row.m)) mast[row.c.name + '\n' + k] = v;
    let recent = [];
    return {
      cls: row.c.name, id: a.id, title: a.title, subject: a.subject || 'Study', questions: a.items.length,
      // Smart pick (what the student misses comes back more), nudged toward the play's difficulty when the class has enough of it
      make(tier) {
        const fits = list.filter(x => (x.it.diff || 'med') === tier);
        const use = tier && tier !== 'any' && fits.length >= 3 ? fits : list;
        const choice = PLAN.pick(use, mast, recent);
        recent = [choice.key, ...recent].slice(0, Math.min(4, use.length - 1));
        const q = gameQuestion(choice.a, choice.it);
        Object.defineProperty(q, 'src', { value: { key: choice.key, mk: choice.mk }, enumerable: false });
        return q;
      },
      // A graded answer. Timeouts are left out: a game can keep a student busy, and that isn't a wrong answer.
      async record(q, ok) {
        if (!q || !q.src) return null;
        const rec = await writeMark(row.c, uid, q.src.mk, !!ok);
        mast[q.src.key] = rec;
        return rec;
      },
    };
  }
  // Football practice: one question per play, graded here. Matches the friends league "drill" shape the football page uses.
  const drills = new Map();
  async function drill(uid, b = {}) {
    if (b.key) {
      const d = drills.get(uid);
      if (!d || d.key !== b.key) fail('That play changed. Try a fresh question.', 409);
      drills.delete(uid);
      const value = b.value === null || b.value === undefined ? null : b.value;
      const ok = value !== null && QB.check(d.q, value);
      const rec = value === null ? null : await d.src.record(d.q, ok);
      return { ok, earned: 0, solution: d.q, why: d.q.why, correct: d.q.ans, mastered: !!(rec && rec.b >= PLAN.MASTER) };
    }
    if (!Object.hasOwn(GAME_TIERS, b.play)) fail('Pick a play first');
    const aid = typeof b.assignment === 'string' ? b.assignment : '';
    let d = drills.get(uid);
    // Keep the question source for the game, so the smart pick remembers this game's answers
    const src = d && d.src.id === aid && now() - d.at < 2 * 3600e3 ? d.src : await gameSource(uid, aid, b.tz);
    const q = src.make(GAME_TIERS[b.play]);
    d = { key: id() + id(), q, src, at: d && d.src === src ? d.at : now() };
    drills.set(uid, d);
    return { key: d.key, q: QB.pub(q), label: src.title };
  }
  /* ---------- student requests (preset nudges) ---------- */
  // A student taps one of PLAN.NUDGES, optionally about an assignment they can see or an upcoming test.
  // No free text: the server stores only the preset's id and what it is about.
  const NUDGE = new Map(PLAN.NUDGES.map(n => [n.id, n]));
  const loadNudges = async c => ((await store.get(nudgeKey(c))) || { list: [] }).list;
  function aboutOf(p, kind, about, t) {
    if (!kind.about || !about) { if (kind.need) fail('Pick what it\'s about'); return null; }
    if (kind.about === 'a') {
      const a = p.assignments.find(x => x.id === about && x.studyAt && x.studyAt <= t);
      if (!a) fail('Pick something from your list'); return { type: 'a', id: a.id };
    }
    const x = p.tests.find(y => y.id === about && y.at > t - DAY);
    if (!x) fail('Pick a test from your list'); return { type: 't', id: x.id };
  }
  async function nudge(uid, b = {}) {
    const list = await studentClasses(uid), t = now();
    const c = list.find(x => x.name === b.group) || (list.length === 1 && !b.group ? list[0] : null);
    if (!c) fail('Pick your class');
    const kind = NUDGE.get(b.kind);
    if (!kind) fail('Pick one of the messages');
    const p = await load(c), about = aboutOf(p, kind, typeof b.about === 'string' ? b.about : '', t);
    return serial(nudgeKey(c), async () => {
      let all = await loadNudges(c);
      const mine = all.filter(n => n.uid === uid && t - n.at < DAY);
      if (mine.some(n => n.kind === kind.id && (n.about && n.about.id) === (about && about.id))) fail('You already sent that today. Your teacher will see it.', 429);
      if (mine.length >= LIMIT.nudgesPerDay) fail('That\'s a lot of messages today. Try again tomorrow.', 429);
      const n = { id: id(), kind: kind.id, about, uid, at: t, status: 'new' };
      all.push(n);
      all = all.filter(x => t - x.at < 120 * DAY).slice(-LIMIT.nudgesKept);
      await store.set(nudgeKey(c), { list: all });
      return { ok: true, group: c.name, kind: kind.id, text: kind.text };
    });
  }
  const titleOf = (p, about) => {
    if (!about) return '';
    const x = about.type === 'a' ? p.assignments.find(a => a.id === about.id) : p.tests.find(y => y.id === about.id);
    return x ? x.title : '(deleted)';
  };
  // What this student sent in the last week, and whether the teacher has seen it
  async function sentBy(uid, all) {
    const out = [], t = now();
    for (const { c, p } of all) for (const n of await loadNudges(c)) if (n.uid === uid && t - n.at < 7 * DAY)
      out.push({ group: c.name, kind: n.kind, about: n.about ? n.about.id : null, title: titleOf(p, n.about), at: n.at, status: n.status });
    return out.sort((a, b) => b.at - a.at);
  }
  // Teacher view: open requests grouped by message and what they are about, with who sent them
  async function nudges(uid, cls) {
    const c = teacherClass(uid, cls), p = await load(c), t = now();
    const names = new Map((await members(c)).map(m => [m.uid, m.label]));
    const groups = new Map(), done = [];
    for (const n of await loadNudges(c)) {
      const kind = NUDGE.get(n.kind); if (!kind) continue;
      const key = n.kind + ':' + ((n.about && n.about.id) || '');
      if (n.status === 'done') { if (t - n.doneAt < 14 * DAY) done.push(n); continue; }
      const g = groups.get(key) || { key, kind: n.kind, text: kind.text, about: n.about ? { type: n.about.type, id: n.about.id, title: titleOf(p, n.about) } : null, count: 0, unread: 0, students: [], first: n.at, latest: 0 };
      const who = names.get(n.uid) || 'A former student';
      if (!g.students.includes(who)) { g.students.push(who); g.count++; }
      if (n.status === 'new') g.unread++;
      g.latest = Math.max(g.latest, n.at); groups.set(key, g);
    }
    const open = [...groups.values()].sort((a, b) => b.latest - a.latest);
    const recent = new Map();
    for (const n of done) {
      const key = n.kind + ':' + ((n.about && n.about.id) || ''), r = recent.get(key) || { key, text: NUDGE.get(n.kind).text, about: titleOf(p, n.about), count: 0, doneAt: 0 };
      r.count++; r.doneAt = Math.max(r.doneAt, n.doneAt); recent.set(key, r);
    }
    return { open, unread: open.reduce((k, g) => k + g.unread, 0), done: [...recent.values()].sort((a, b) => b.doneAt - a.doneAt).slice(0, 20), presets: PLAN.NUDGES };
  }
  // The teacher opened the requests page: students see "Seen". Done takes a group off the list.
  async function markNudges(uid, cls, b = {}) {
    const c = teacherClass(uid, cls), to = b.status === 'done' ? 'done' : 'seen';
    return serial(nudgeKey(c), async () => {
      const all = await loadNudges(c), t = now(); let n = 0;
      for (const x of all) {
        if (x.status === 'done' || (to === 'seen' && x.status !== 'new')) continue;
        if (b.key && x.kind + ':' + ((x.about && x.about.id) || '') !== b.key) continue;
        x.status = to; if (to === 'done') x.doneAt = t; n++;
      }
      if (n) await store.set(nudgeKey(c), { list: all });
      return { changed: n };
    });
  }

  /* ---------- weekly email to teachers ---------- */
  const teachers = () => [...new Set(config.classes.map(c => c.teacher))];
  const mailSettings = async uid => ({ ...MAIL_DEFAULT, tz: zone, ...((await store.get(mailKey(uid))) || {}) });
  const teacherEmail = opts.teacherEmail || (async uid => (await emailsOf(uid))[0] || null);
  const settingsView = s => ({ on: s.on, day: s.day, hour: s.hour, tz: s.tz, days: MAIL_DAYS, lastSent: s.lastSent || null, lastError: s.lastError || '', saved: !!s.saved, emailReady: !!(opts.sendMail || mailReady()) });
  async function emailSettings(uid) {
    if (!uid || !live() || !staff.has(uid)) denied();
    return settingsView(await mailSettings(uid));
  }
  async function saveEmailSettings(uid, b = {}) {
    if (!uid || !live() || !staff.has(uid)) denied();
    return serial(mailKey(uid), async () => {
      const s = await mailSettings(uid);
      if (b.on != null) s.on = b.on === true;
      if (b.day != null) { if (!MAIL_DAYS.includes(b.day)) fail('Pick Friday, Saturday, Sunday or Monday'); s.day = b.day; }
      if (b.hour != null) { if (!Number.isInteger(b.hour) || b.hour < 5 || b.hour > 21) fail('Pick a time between 5 AM and 9 PM'); s.hour = b.hour; }
      if (b.tz != null) { if (!WEEKLY.zoneOk(b.tz)) fail('Unknown time zone'); s.tz = b.tz; }
      s.saved = true;
      await store.set(mailKey(uid), s);
      return settingsView(s);
    });
  }
  // The email for one teacher, covering every class they teach
  async function digest(uid, origin = '') {
    if (!uid || !live() || !staff.has(uid)) denied();
    const s = await mailSettings(uid), t = now(), start = WEEKLY.weekStart(t, s.tz);
    const mine = config.classes.filter(c => c.teacher === uid);
    const classes = await Promise.all(mine.map(async c => ({ name: c.name, plan: await load(c), ready: await readiness(uid, c.name), nudges: (await nudges(uid, c.name)).open })));
    const url = (origin || (process.env.SITE_URL || '').replace(/\/$/, '')) + '/teach';
    return { start, tz: s.tz, ...WEEKLY.compose({ school: config.school, classes, start, tz: s.tz, url, now: t }) };
  }
  async function sendDigest(uid, origin) {
    const to = await teacherEmail(uid);
    if (!to) fail('Your account has no verified email address');
    const d = await digest(uid, origin);
    const ok = await send({ to, subject: d.subject, html: d.html });
    if (!ok) fail('Email sending isn\'t switched on yet', 503);
    return { to, d };
  }
  const testSends = new Map();
  async function testEmail(uid, origin) {
    if (!uid || !live() || !staff.has(uid)) denied();
    const day = Math.floor(now() / DAY), k = uid + ':' + day;
    if ((testSends.get(k) || 0) >= LIMIT.testMailsPerDay) fail('That\'s enough test emails for today', 429);
    testSends.set(k, (testSends.get(k) || 0) + 1);
    const { to } = await sendDigest(uid, origin);
    return { sent: true, to: mask(to) };
  }
  // Runs every few minutes: sends each teacher's email once a week, at their chosen local day and hour.
  // A failed send tries again an hour later, until that day ends.
  async function weeklyTick() {
    if (!live() || !(opts.sendMail || mailReady())) return [];
    const sent = [];
    for (const uid of teachers()) {
      try {
        const s = await mailSettings(uid), t = now();
        if (!s.on) continue;
        const local = WEEKLY.parts(t, s.tz), week = String(WEEKLY.weekStart(t, s.tz));
        if (local.wd !== s.day || local.h < s.hour || s.lastWeek === week) continue;
        if (s.triedAt && t - s.triedAt < 3600e3) continue;
        await serial(mailKey(uid), async () => {
          const cur = await mailSettings(uid); if (cur.lastWeek === week) return;
          cur.triedAt = now();
          try { await sendDigest(uid); cur.lastWeek = week; cur.lastSent = now(); cur.lastError = ''; sent.push(uid); }
          catch (e) { cur.lastError = e.message; }
          await store.set(mailKey(uid), cur);
        });
      } catch (e) { console.error('weekly email', e.message); }
    }
    return sent;
  }

  // What a game screen needs to say before it starts. No questions or answers here: games get those one at a time.
  async function pack(uid, aid) {
    const src = await gameSource(uid, aid);
    return { id: src.id, group: src.cls, title: src.title, subject: src.subject, questions: src.questions };
  }

  return { me, plan, build, saveAssignment, moveAssignment, copyAssignment, deleteAssignment, saveTest, deleteTest, readiness, exportPlan, importPlan,
    invites, invite, resendInvite, removeInvite, openInvite, acceptInvite, week, next, answer, pack, gameSource, drill,
    nudge, nudges, markNudges, emailSettings, saveEmailSettings, digest, testEmail, weeklyTick };
}

function mount(ctx, config, opts) {
  const P = planner(config, ctx.store, opts), { app, limits } = ctx;
  const { limiter } = require('./util');
  const daily = limiter(40, 24 * 3600e3), opens = limiter(60, 3600e3);
  const run = fn => wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { res.json(await fn(ctx.userOf(req), req)); } catch (e) { if (!e.status) throw e; ctx.bad(res, e.message, e.status); }
  });
  const too = () => { throw Object.assign(new Error('Too many tries. Wait a bit.'), { status: 429 }); };
  const origin = req => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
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
  app.get('/api/class/t/:cls/readiness', run((uid, req) => P.readiness(uid, cls(req))));
  app.get('/api/class/t/:cls/export', run((uid, req) => P.exportPlan(uid, cls(req))));
  app.post('/api/class/t/:cls/import', run((uid, req) => P.importPlan(uid, cls(req), req.body)));
  app.get('/api/class/t/:cls/invites', run((uid, req) => P.invites(uid, cls(req))));
  app.post('/api/class/t/:cls/invites', run((uid, req) => P.invite(uid, cls(req), req.body, origin(req))));
  app.post('/api/class/t/:cls/invites/:id/resend', run((uid, req) => P.resendInvite(uid, cls(req), req.params.id, origin(req))));
  app.post('/api/class/t/:cls/invites/:id/remove', run((uid, req) => P.removeInvite(uid, cls(req), req.params.id)));
  // invitation link (opening it needs no sign-in; accepting does)
  app.post('/api/class/invite/open', run((uid, req) => { if (!opens(req.ip)) too(); return P.openInvite((req.body || {}).token); }));
  app.post('/api/class/invite/accept', run((uid, req) => { if (!opens(req.ip)) too(); return P.acceptInvite(uid, (req.body || {}).token); }));
  // student
  app.get('/api/class/s/week', run((uid, req) => P.week(uid, req.query.tz)));
  app.post('/api/class/s/next', run((uid, req) => P.next(uid, req.body)));
  app.post('/api/class/s/answer', run((uid, req) => P.answer(uid, req.body)));
  app.get('/api/class/s/pack/:id', run((uid, req) => P.pack(uid, req.params.id)));
  app.post('/api/class/s/drill', run((uid, req) => P.drill(uid, req.body)));
  app.post('/api/class/s/nudge', run((uid, req) => { if (!opens(req.ip)) too(); return P.nudge(uid, req.body); }));
  // teacher: student requests and the weekly email
  app.get('/api/class/t/:cls/nudges', run((uid, req) => P.nudges(uid, cls(req))));
  app.post('/api/class/t/:cls/nudges/mark', run((uid, req) => P.markNudges(uid, cls(req), req.body)));
  app.get('/api/class/teacher/email', run(uid => P.emailSettings(uid)));
  app.post('/api/class/teacher/email', run((uid, req) => P.saveEmailSettings(uid, req.body)));
  app.get('/api/class/teacher/email/preview', run(async (uid, req) => { const d = await P.digest(uid, origin(req)); return { subject: d.subject, html: d.html, tz: d.tz }; }));
  app.post('/api/class/teacher/email/test', run((uid, req) => P.testEmail(uid, origin(req))));
  if (opts?.timer !== false) setInterval(() => P.weeklyTick().catch(e => console.error('weekly email', e)), 10 * 6e4).unref();
  return P;
}
module.exports = { planner, mount, nylasMail };
