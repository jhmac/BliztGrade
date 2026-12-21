const test = require('node:test');
const assert = require('node:assert/strict');
const { pilot } = require('../src/school');
const { planner } = require('../src/classroom');
const WEEKLY = require('../src/weekly');

const DAY = 864e5;
const store = () => { const m = new Map(); return { get: async k => structuredClone(m.get(k)), set: async (k, v) => m.set(k, structuredClone(v)) }; };
const staff = 'demo_staff', student = 'demo_student_01';
const items = [
  { type: 'mc', q: 'What is 1/2 as a decimal?', a: '0.5', wrong: ['0.2', '1.2', '0.12'], topic: 'Decimals' },
  { type: 'term', t: 'Numerator', d: 'The top number of a fraction', topic: 'Vocabulary' },
];

// Clock starts Saturday Jan 9 2027, 3 PM in Chicago
async function setup(start = Date.parse('2027-01-09T21:00:00Z'), sendMail) {
  const config = structuredClone(require('../docs/school.example.json'));
  config.expires = new Date(start + 365 * DAY).toISOString();
  const blue = structuredClone(config.classes[0]);
  blue.name = 'Blue'; blue.teacher = 'blue_staff'; blue.students.forEach(s => { s.uid += '_blue'; });
  config.classes.push(blue);
  const s = store(); let clock = start;
  const school = pilot(config, s);
  await school(staff, { action: 'invite', group: 'Green', seat: 'Desk 01' });
  await school(student, { action: 'accept' });
  const mail = [];
  const P = planner(config, s, { now: () => clock, aiKey: false, sendMail: sendMail || (async m => { mail.push(m); return true; }), teacherEmail: async uid => uid + '@school.example' });
  return { P, mail, tick: ms => { clock += ms; }, now: () => clock };
}

test('students send only preset requests, about things they can see', async () => {
  const { P, now } = await setup();
  const a = await P.saveAssignment(staff, 'Green', { title: 'Fractions week', subject: 'Math', items, approved: true, studyAt: now() - DAY });
  const hidden = await P.saveAssignment(staff, 'Green', { title: 'Next unit', items, approved: true, studyAt: now() + 3 * DAY });
  await assert.rejects(P.nudge(student, { kind: 'free', text: 'hi' }), /Pick one of the messages/);
  await assert.rejects(P.nudge(student, { kind: 'help' }), /Pick what/);
  await assert.rejects(P.nudge(student, { kind: 'help', about: hidden.id }), /Pick something/);
  await assert.rejects(P.nudge(staff, { kind: 'guide' }), /Access unavailable/);
  await assert.rejects(P.nudge('demo_student_02', { kind: 'guide' }), /Access unavailable/);
  const r = await P.nudge(student, { kind: 'help', about: a.id, text: 'my phone number is 555' });
  assert.equal(r.text, "I'm stuck on this. Can we go over it in class?");
  await P.nudge(student, { kind: 'guide' });
  await assert.rejects(P.nudge(student, { kind: 'guide' }), /already sent/);
  const w = await P.week(student, 0);
  assert.equal(w.nudges.options.length, 6);
  assert.equal(w.nudges.sent.length, 2);
  assert.equal(w.nudges.sent.find(n => n.kind === 'help').title, 'Fractions week');
  assert.ok(!JSON.stringify(await P.nudges(staff, 'Green')).includes('555'), 'free text is never stored');
});

test('teachers see grouped requests from their own class, and mark them seen and done', async () => {
  const { P, now, tick } = await setup();
  const a = await P.saveAssignment(staff, 'Green', { title: 'Fractions week', items, approved: true, studyAt: now() - DAY });
  await P.nudge(student, { kind: 'more', about: a.id });
  await P.nudge(student, { kind: 'guide' });
  await assert.rejects(P.nudges('blue_staff', 'Green'), /Access unavailable/);
  let n = await P.nudges(staff, 'Green');
  assert.equal(n.open.length, 2);
  assert.equal(n.unread, 2);
  const more = n.open.find(g => g.kind === 'more');
  assert.deepEqual(more.students, ['Desk 01']);
  assert.equal(more.about.title, 'Fractions week');
  await P.markNudges(staff, 'Green', {});
  n = await P.nudges(staff, 'Green');
  assert.equal(n.unread, 0);
  assert.ok((await P.week(student, 0)).nudges.sent.every(x => x.status === 'seen'));
  await P.markNudges(staff, 'Green', { status: 'done', key: more.key });
  n = await P.nudges(staff, 'Green');
  assert.equal(n.open.length, 1);
  assert.equal(n.done[0].count, 1);
  // Six a day at most
  tick(DAY + 1);
  for (const k of ['guide', 'when', 'thanks', 'review']) await assert.doesNotReject(P.nudge(student, { kind: k }));
  await P.nudge(student, { kind: 'more' });
  await P.nudge(student, { kind: 'more', about: a.id });
  await assert.rejects(P.nudge(student, { kind: 'help', about: a.id }), /a lot of messages/);
});

test('the weekly email covers the coming week, tests, materials to look at and requests', async () => {
  const { P, now } = await setup();
  const mon = Date.parse('2027-01-11T13:00:00Z'); // Monday 7 AM Chicago
  const a = await P.saveAssignment(staff, 'Green', { title: 'Fractions week', items, approved: true, studyAt: mon, dueAt: mon + 3 * DAY });
  const loose = await P.saveAssignment(staff, 'Green', { title: 'Decimals intro', items, approved: true, studyAt: now() - DAY });
  await P.saveAssignment(staff, 'Green', { title: 'Unchecked draft', items });
  await P.saveTest(staff, 'Green', { title: 'Unit 3 test', at: mon + 4 * DAY + 3600e3, covers: [a.id] });
  await P.saveTest(staff, 'Green', { title: 'Quiz', at: mon + 9 * DAY });
  await P.nudge(student, { kind: 'more', about: loose.id });
  const d = await P.digest(staff, 'https://blitz.example');
  assert.match(d.subject, /Jan 11 – Jan 17 · 1 test/);
  const g = d.classes[0];
  assert.deepEqual(g.events.map(e => e.kind), ['Study + practice open', 'Due', 'Test']);
  assert.deepEqual(g.tests.map(x => x.title), ['Unit 3 test', 'Quiz']);
  assert.deepEqual(g.unchecked, ['Unchecked draft']);
  assert.deepEqual(g.noTest, ['Decimals intro']);
  assert.deepEqual(g.emptyTests, ['Quiz']);
  assert.equal(g.requests[0].count, 1);
  assert.match(d.html, /https:\/\/blitz\.example\/teach/);
  assert.match(d.html, /Mon, Jan 11, 7:00 AM/);
  assert.match(d.html, /No study materials linked to this test yet/);
});

test('the weekly email goes out once, at the teacher\'s day and hour', async () => {
  const { P, mail, tick } = await setup(); // Saturday 3 PM Chicago
  assert.deepEqual(await P.weeklyTick(), []);
  tick(DAY); // Sunday 3 PM
  assert.deepEqual(await P.weeklyTick(), []);
  tick(3600e3 + 60e3); // Sunday 4:01 PM
  assert.deepEqual((await P.weeklyTick()).sort(), ['blue_staff', 'demo_staff']);
  assert.deepEqual(await P.weeklyTick(), []);
  assert.equal(mail.length, 2);
  assert.equal(mail.find(m => m.to.startsWith('demo_staff')).to, 'demo_staff@school.example');
  assert.ok(mail[0].html.includes('Your week ahead'));
  // Turned off, or moved to Monday
  await P.saveEmailSettings('blue_staff', { on: false });
  await P.saveEmailSettings(staff, { day: 1, hour: 7 });
  await assert.rejects(P.saveEmailSettings(staff, { day: 3 }), /Pick Friday/);
  await assert.rejects(P.saveEmailSettings(staff, { tz: 'Mars/Base' }), /time zone/);
  await assert.rejects(P.saveEmailSettings(student, { on: false }), /Access unavailable/);
  tick(15 * 3600e3); // Monday Jan 11, 7:01 AM: that week's email already went out on Sunday
  assert.deepEqual(await P.weeklyTick(), []);
  tick(7 * DAY - 3600e3); // Monday Jan 18, 6:01 AM
  assert.deepEqual(await P.weeklyTick(), []);
  tick(3600e3);
  assert.deepEqual(await P.weeklyTick(), ['demo_staff']);
});

test('a failed weekly email tries again an hour later', async () => {
  let fails = 1; const sent = [];
  const { P, tick } = await setup(Date.parse('2027-01-10T22:05:00Z'), async m => { if (fails-- > 0) throw new Error('down'); sent.push(m); return true; });
  await P.saveEmailSettings('blue_staff', { on: false });
  assert.deepEqual(await P.weeklyTick(), []);
  assert.equal((await P.emailSettings(staff)).lastError, 'down');
  tick(30 * 60e3); assert.deepEqual(await P.weeklyTick(), []);
  tick(31 * 60e3); assert.deepEqual(await P.weeklyTick(), ['demo_staff']);
  assert.equal(sent.length, 1);
});

test('the email week starts on the right Monday', () => {
  const tz = 'America/Chicago', iso = t => new Date(t).toISOString();
  assert.equal(iso(WEEKLY.weekStart(Date.parse('2027-01-08T20:00:00Z'), tz)), '2027-01-11T06:00:00.000Z'); // Friday -> next Monday
  assert.equal(iso(WEEKLY.weekStart(Date.parse('2027-01-10T22:00:00Z'), tz)), '2027-01-11T06:00:00.000Z'); // Sunday
  assert.equal(iso(WEEKLY.weekStart(Date.parse('2027-01-11T13:00:00Z'), tz)), '2027-01-11T06:00:00.000Z'); // Monday morning -> this week
  assert.equal(iso(WEEKLY.weekStart(Date.parse('2027-03-13T20:00:00Z'), tz)), '2027-03-15T05:00:00.000Z'); // across daylight saving
});
