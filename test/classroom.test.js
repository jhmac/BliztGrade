const test = require('node:test');
const assert = require('node:assert/strict');
const { pilot } = require('../src/school');
const { planner } = require('../src/classroom');
const PLAN = require('../public/plan.js');

const DAY = 864e5;
const store = () => { const m = new Map(); return { m, get: async k => structuredClone(m.get(k)), set: async (k, v) => m.set(k, structuredClone(v)) }; };
const staff = 'demo_staff', student = 'demo_student_01', other = 'demo_student_02';
const items = [
  { type: 'mc', q: 'What is 1/2 as a decimal?', a: '0.5', wrong: ['0.2', '1.2', '0.12'], topic: 'Decimals' },
  { type: 'tf', s: '3/4 is larger than 1/2', a: true, topic: 'Comparing' },
  { type: 'term', t: 'Numerator', d: 'The top number of a fraction', topic: 'Vocabulary' },
  { type: 'term', t: 'Denominator', d: 'The bottom number of a fraction', topic: 'Vocabulary' },
];

async function setup() {
  const config = structuredClone(require('../docs/school.example.json'));
  config.expires = new Date(Date.now() + 365 * DAY).toISOString();
  const blue = structuredClone(config.classes[0]);
  blue.name = 'Blue'; blue.teacher = 'blue_staff'; blue.students.forEach(s => { s.uid += '_blue'; });
  config.classes.push(blue);
  const s = store(); let clock = Date.parse('2027-01-11T15:00:00Z');
  const school = pilot(config, s);
  await school(staff, { action: 'invite', group: 'Green', seat: 'Desk 01' });
  await school(student, { action: 'accept' });
  const mail = [];
  const P = planner(config, s, { now: () => clock, aiKey: false, sendMail: async m => { mail.push(m); return true; }, emailsOf: async uid => ({ kid_a: ['ana@example.org'], kid_b: ['ben@example.org'] })[uid] || [] });
  return { P, config, s, mail, tick: ms => { clock += ms; }, now: () => clock };
}
async function released(P, now, extra = {}) {
  return P.saveAssignment(staff, 'Green', { title: 'Fractions week', subject: 'Math', notes: 'Read pages 10-12', items, approved: true, studyAt: now() - DAY, playAt: now() - 1000, ...extra });
}

test('teachers reach only their own classes, students only after accepting', async () => {
  const { P } = await setup();
  await assert.rejects(P.plan('blue_staff', 'Green'), /Access unavailable/);
  await assert.rejects(P.plan(student, 'Green'), /Access unavailable/);
  await assert.rejects(P.plan(null, 'Green'));
  assert.equal((await P.me(staff)).role, 'teacher');
  assert.deepEqual((await P.me(staff)).classes, ['Green']);
  assert.deepEqual((await P.me(student)).groups, ['Green']);
  await assert.rejects(P.me(other), /Access unavailable/); // never accepted an invitation
  await assert.rejects(P.week(other));
  await assert.rejects(P.copyAssignment(staff, 'Green', 'x', { to: 'Blue' }));
});

test('questions must be approved before an assignment can be scheduled', async () => {
  const { P, now } = await setup();
  const a = await P.saveAssignment(staff, 'Green', { title: 'Draft', items });
  assert.equal(a.status, 'draft');
  assert.equal(a.items.length, 4);
  await assert.rejects(P.saveAssignment(staff, 'Green', { id: a.id, studyAt: now() + DAY }), /approve/);
  const ok = await P.saveAssignment(staff, 'Green', { id: a.id, approved: true, studyAt: now() + DAY });
  assert.equal(ok.status, 'scheduled');
  assert.equal(ok.playAt, ok.studyAt, 'play opens with study when not set');
  await assert.rejects(P.saveAssignment(staff, 'Green', { id: a.id, playAt: now() }), /before study/);
  // Editing the questions keeps their ids, so practice history stays with them
  const edited = await P.saveAssignment(staff, 'Green', { id: a.id, approved: true, items: ok.items.map(x => x.type === 'mc' ? { ...x, q: 'Half as a decimal?' } : x) });
  assert.deepEqual(edited.items.map(x => x.id), ok.items.map(x => x.id));
});

test('students see nothing before study opens, and practice only once play opens', async () => {
  const { P, now, tick } = await setup();
  await P.saveAssignment(staff, 'Green', { title: 'Secret', items, approved: true, studyAt: now() + DAY, playAt: now() + 2 * DAY });
  let w = await P.week(student, 0);
  assert.equal(w.assignments.length, 0);
  await assert.rejects(P.next(student), /Nothing to practice/);
  tick(DAY + 1);
  w = await P.week(student, 0);
  assert.equal(w.assignments.length, 1);
  assert.equal(w.assignments[0].playOpen, false);
  assert.equal(w.assignments[0].terms.length, 2);
  assert.equal(w.assignments[0].ready, undefined);
  await assert.rejects(P.next(student));
  tick(DAY);
  const q = await P.next(student, { tz: 0 });
  assert.ok(q.choices.length >= 2);
  assert.equal(q.ans, undefined, 'the answer stays on the server');
});

test('each practice answer counts once and moves the readiness level', async () => {
  const { P, now } = await setup();
  const a = await released(P, now);
  await P.saveTest(staff, 'Green', { title: 'Unit test', at: now() + 2 * DAY, covers: [a.id] });
  let right = 0;
  for (let i = 0; i < 40; i++) {
    const q = await P.next(student, { tz: 0 });
    const r = await P.answer(student, { qid: q.qid, choice: 0 });
    await assert.rejects(P.answer(student, { qid: q.qid, choice: 0 }), /changed/);
    if (r.correct) right++;
  }
  assert.ok(right > 0);
  const w = await P.week(student, 0);
  assert.equal(w.tests.length, 1);
  assert.equal(w.tests[0].days, 2);
  assert.match(w.tests[0].reminder.text, /2 days/);
  assert.ok(w.tests[0].ready.pct > 0);
  assert.ok(w.tests[0].ready.lv >= 1);
});

test('readiness reaches the top level only when every question is mastered', () => {
  const keys = ['a', 'b', 'c'];
  let m = {};
  for (const k of keys) for (let i = 0; i < 3; i++) m[k] = PLAN.step(m[k], true);
  assert.equal(PLAN.readiness(keys, m).lv, 5);
  assert.equal(PLAN.readiness(keys, m).pct, 100);
  m.c = PLAN.step(m.c, false);
  const r = PLAN.readiness(keys, m);
  assert.ok(r.pct < 100 && r.lv < 5);
  assert.equal(PLAN.readiness([], {}).lv, 1);
});

test('smart practice favors missed questions, more so as the test nears', () => {
  const missed = PLAN.step(PLAN.step(null, true), false), known = [true, true, true].reduce(m => PLAN.step(m, true), null);
  assert.ok(PLAN.weight(missed, null) > PLAN.weight(known, null) * 5);
  assert.ok(PLAN.weight(missed, 1) > PLAN.weight(missed, 13));
  assert.equal(PLAN.weight(known, 1), PLAN.weight(known, null), 'mastered questions do not get the test boost');
  const picks = { a: 0, b: 0 }, mast = { a: missed, b: known };
  let seed = 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2000; i++) picks[PLAN.pick([{ key: 'a', days: 2 }, { key: 'b', days: 2 }], mast, [], rand).key]++;
  assert.ok(picks.a > picks.b * 10);
});

test('test reminders by days left', () => {
  assert.equal(PLAN.reminder(0).level, 'today');
  assert.match(PLAN.reminder(1).text, /tomorrow/);
  assert.equal(PLAN.reminder(3).level, 'soon');
  assert.equal(PLAN.reminder(12), null);
  assert.equal(PLAN.reminder(-1), null);
  // Days count calendar days in the student's time zone
  const at = Date.parse('2027-01-12T14:00:00Z'), now = Date.parse('2027-01-12T03:00:00Z');
  assert.equal(PLAN.daysUntil(at, now, 0), 0);
  assert.equal(PLAN.daysUntil(at, now, -360), 1, 'still the evening before in Chicago');
});

test('copy to another week, move by drag, delete removes it from tests', async () => {
  const { P, now } = await setup();
  const a = await released(P, now, { dueAt: now() + 3 * DAY });
  const c = await P.copyAssignment(staff, 'Green', a.id, { weeks: 1 });
  assert.equal(c.studyAt - a.studyAt, 7 * DAY);
  assert.equal(c.dueAt - a.dueAt, 7 * DAY);
  assert.notEqual(c.items[0].id, a.items[0].id);
  const d = await P.copyAssignment(staff, 'Green', a.id, {});
  assert.equal(d.status, 'draft');
  const moved = await P.moveAssignment(staff, 'Green', c.id, c.studyAt + 2 * DAY);
  assert.equal(moved.dueAt - c.dueAt, 2 * DAY);
  const t = await P.saveTest(staff, 'Green', { at: now() + 5 * DAY, covers: [a.id, c.id, 'nope'] });
  assert.deepEqual(t.covers, [a.id, c.id]);
  await P.deleteAssignment(staff, 'Green', c.id);
  const plan = await P.plan(staff, 'Green');
  assert.deepEqual(plan.tests[0].covers, [a.id]);
  assert.equal(plan.assignments.length, 2);
});

test('readiness by test, by subject and weakest topics, by seat or invited name only', async () => {
  const { P, now } = await setup();
  const a = await released(P, now);
  await P.saveTest(staff, 'Green', { title: 'Unit test', at: now() + 3 * DAY, covers: [a.id] });
  for (let i = 0; i < 6; i++) { const q = await P.next(student, { tz: 0 }); await P.answer(student, { qid: q.qid, choice: q.choices.length - 1 }); }
  const r = await P.readiness(staff, 'Green');
  assert.equal(r.students, 1);
  assert.equal(r.tests.length, 1);
  assert.equal(r.tests[0].questions, 4);
  assert.equal(r.tests[0].students[0].student, 'Desk 01');
  assert.equal(r.subjects[0].subject, 'Math');
  assert.ok(r.topics.length >= 1 && r.topics.every(x => x.accuracy >= 0 && x.accuracy <= 100));
  assert.equal(JSON.stringify(r).includes(student), false, 'no student accounts in the teacher view');
  await assert.rejects(P.readiness('blue_staff', 'Green'));
});

test('email invites: sent, opened, joined only with the invited email, single use, removable', async () => {
  const { P, s, now, mail, tick } = await setup();
  await assert.rejects(P.invite(staff, 'Green', { email: 'not an email' }), /real email/);
  await assert.rejects(P.invite('blue_staff', 'Green', { email: 'ana@example.org' }));
  const inv = await P.invite(staff, 'Green', { email: 'Ana@Example.org', name: 'Ana R.' }, 'https://bg.test');
  assert.equal(inv.status, 'sent');
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, 'ana@example.org');
  const token = new URL(inv.link).searchParams.get('invite');
  assert.ok(mail[0].text.includes(inv.link));
  let list = (await P.invites(staff, 'Green')).invites;
  assert.equal(list[0].status, 'sent');
  assert.equal(list[0].openedAt, null, 'never opened yet');
  const seen = await P.openInvite(token);
  assert.equal(seen.class, 'Green');
  assert.equal(seen.email.includes('ana@'), false, 'email is masked');
  assert.equal((await P.invites(staff, 'Green')).invites[0].status, 'opened');
  await assert.rejects(P.acceptInvite('kid_b', token), /Sign in with that email/);
  await assert.rejects(P.acceptInvite(staff, token), /Teacher accounts/);
  assert.deepEqual(await P.acceptInvite('kid_a', token), { class: 'Green' });
  await assert.rejects(P.acceptInvite('kid_a', token), /isn't working/, 'single use');
  assert.deepEqual((await P.me('kid_a')).groups, ['Green']);
  list = (await P.invites(staff, 'Green')).invites;
  assert.equal(list[0].status, 'joined');
  // joined students show in readiness by the name the teacher typed
  const a = await released(P, now);
  await P.saveTest(staff, 'Green', { at: now() + DAY, covers: [a.id] });
  const q = await P.next('kid_a', { tz: 0 }); await P.answer('kid_a', { qid: q.qid, choice: 0 });
  const r = await P.readiness(staff, 'Green');
  assert.ok(r.tests[0].students.some(x => x.student === 'Ana R.'));
  // resending a pending invite kills the old link; expiry shows
  const b = await P.invite(staff, 'Green', { email: 'ben@example.org' }, 'https://bg.test');
  const old = new URL(b.link).searchParams.get('invite');
  const again = await P.resendInvite(staff, 'Green', b.id, 'https://bg.test');
  await assert.rejects(P.openInvite(old));
  tick(8 * DAY);
  assert.equal((await P.invites(staff, 'Green')).invites.find(x => x.id === b.id).status, 'expired');
  await assert.rejects(P.openInvite(new URL(again.link).searchParams.get('invite')));
  // removing a joined student takes away access and deletes their stored email and name
  await P.removeInvite(staff, 'Green', inv.id);
  await assert.rejects(P.me('kid_a'));
  await P.removeInvite(staff, 'Green', b.id);
  const left = JSON.stringify([...s.m.values()]);
  assert.ok(!/ana@example|Ana R\.|ben@example/.test(left));
  assert.equal((await P.invites(staff, 'Green')).invites.length, 0);
});

test('export and import bring a plan back as drafts', async () => {
  const { P, now } = await setup();
  await released(P, now);
  await P.saveTest(staff, 'Green', { at: now() + 3 * DAY, title: 'Quiz' });
  const data = await P.exportPlan(staff, 'Green');
  assert.equal(data.assignments.length, 1);
  const r = await P.importPlan('blue_staff', 'Blue', data);
  assert.equal(r.added, 1);
  const plan = await P.plan('blue_staff', 'Blue');
  assert.equal(plan.assignments[0].status, 'draft');
  assert.equal(plan.assignments[0].approved, false);
  await assert.rejects(P.importPlan(staff, 'Green', { kind: 'other' }), /not a Blitz Grade plan/);
});

test('game pack only for released play, and never sends answers', async () => {
  const { P, now } = await setup();
  const a = await P.saveAssignment(staff, 'Green', { title: 'Later', items, approved: true, studyAt: now() - 1000, playAt: now() + DAY });
  await assert.rejects(P.pack(student, a.id), /not open/);
  await assert.rejects(P.drill(student, { assignment: a.id, play: 'run' }), /not open/);
  const b = await released(P, now);
  const pk = await P.pack(student, b.id);
  assert.equal(pk.questions, 4);
  assert.equal(pk.title, 'Fractions week');
  assert.equal(pk.items, undefined);
  await assert.rejects(P.pack('blue_staff', b.id), /Access unavailable/);
  await assert.rejects(P.pack('demo_student_01_blue', b.id), /Access unavailable/, 'a student in another class cannot open it');
});

test('football plays use class questions, graded on the server, and move readiness', async () => {
  const { P, now } = await setup();
  const a = await released(P, now);
  await P.saveTest(staff, 'Green', { title: 'Quiz', at: now() + 3 * DAY, covers: [a.id] });
  const before = (await P.readiness(staff, 'Green')).tests[0].students[0].pct;
  assert.equal(before, 0);
  await assert.rejects(P.drill(student, { assignment: a.id, play: 'dance' }), /Pick a play/);
  for (let i = 0; i < 16; i++) {
    const d = await P.drill(student, { assignment: a.id, play: ['run', 'pass', 'bomb', 'def'][i % 4] });
    assert.equal(d.q.kind, 'mc'); assert.equal(d.q.ans, undefined, 'no answer before grading');
    assert.equal(d.label, 'Fractions week');
    const pending = await P.drill(student, { assignment: a.id, play: 'run' }); // a new play replaces the old question
    await assert.rejects(P.drill(student, { key: d.key, value: 0 }), /changed/);
    const g = await P.drill(student, { key: pending.key, value: 0 });
    assert.equal(typeof g.solution.ans, 'number');
    assert.ok(g.solution.why);
  }
  const r = await P.readiness(staff, 'Green');
  assert.equal(r.topics.reduce((n, t) => n + t.answers, 0), 16, 'every graded play reaches the teacher\'s readiness');
  // A timeout is not a miss
  const d = await P.drill(student, { assignment: a.id, play: 'run' });
  const g = await P.drill(student, { key: d.key, value: null });
  assert.equal(g.ok, false);
});

test('a game question source records right answers toward mastery', async () => {
  const { P, now } = await setup();
  const a = await released(P, now);
  const src = await P.gameSource(student, a.id);
  for (let i = 0; i < 40; i++) { const q = src.make('easy'); assert.ok(q.src && q.src.mk.startsWith(a.id + ':')); await src.record(q, true); }
  const w = await P.week(student, 0);
  assert.equal(w.assignments[0].ready.lv, 5, 'every question right 3x in a row through game play = Legend');
  const r = await P.readiness(staff, 'Green');
  assert.equal(r.subjects[0].students[0].lv, 5);
  assert.equal(JSON.stringify(src.make('hard')).includes('"src"'), false, 'the source tag never goes out with the question');
});

test('invite email goes through Nylas v3 send when configured', async () => {
  const { nylasMail } = require('../src/classroom');
  const env = { ...process.env }, realFetch = global.fetch; let call = null;
  try {
    delete process.env.NYLAS_API_KEY; delete process.env.NYLAS_GRANT_ID;
    assert.equal(await nylasMail({ to: 'a@b.org', subject: 's', text: 't' }), false, 'not configured: teacher copies the link');
    Object.assign(process.env, { NYLAS_API_KEY: 'key', NYLAS_GRANT_ID: 'grant 1', MAIL_FROM: 'noreply@school.org', MAIL_FROM_NAME: 'Blitz Grade' });
    global.fetch = async (url, o) => { call = { url, o }; return { ok: true }; };
    assert.equal(await nylasMail({ to: 'a@b.org', subject: 'Hi', text: 'Link' }), true);
    assert.equal(call.url, 'https://api.us.nylas.com/v3/grants/grant%201/messages/send');
    assert.equal(call.o.headers.Authorization, 'Bearer key');
    assert.deepEqual(JSON.parse(call.o.body), { to: [{ email: 'a@b.org' }], subject: 'Hi', body: 'Link', is_plaintext: true, from: [{ email: 'noreply@school.org', name: 'Blitz Grade' }] });
    global.fetch = async () => ({ ok: false });
    await assert.rejects(nylasMail({ to: 'a@b.org', subject: 'Hi', text: 'Link' }), /did not accept/);
  } finally { global.fetch = realFetch; for (const k of Object.keys(process.env)) if (!(k in env)) delete process.env[k]; Object.assign(process.env, env); }
});
