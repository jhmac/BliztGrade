// The weekly email to teachers: the coming week's schedule, upcoming tests and how ready the class is,
// study materials that still need something from the teacher, and open student requests.
// Pure functions: classroom.js gathers the data, decides when to send, and sends it through Nylas.
const DAY = 864e5;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/* ---------- time zones ---------- */
const zoneOk = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && tz.length < 64; } catch { return false; } };
// Local calendar parts of an instant in a time zone
function parts(t, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
  const o = {}; for (const p of f.formatToParts(new Date(t))) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday) };
}
// The instant of local midnight on a local date (y, m, d) in a time zone
function midnight(y, m, d, tz) {
  const want = Date.UTC(y, m - 1, d);
  let t = want;
  for (let i = 0; i < 3; i++) { const p = parts(t, tz); t += want - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min); }
  return t;
}
// The week the email is about: Monday 00:00 of the week three days from now, so Friday to Sunday emails cover
// next week and a Monday email covers the week it starts.
function weekStart(now, tz) {
  const p = parts(now + 3 * DAY, tz), back = (p.wd + 6) % 7;
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d - back));
  return midnight(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), tz);
}
const fmt = (t, tz, o) => new Date(t).toLocaleString('en-US', { timeZone: tz, ...o });
const fDay = (t, tz) => fmt(t, tz, { weekday: 'short', month: 'short', day: 'numeric' });
const fTime = (t, tz) => fmt(t, tz, { hour: 'numeric', minute: '2-digit' });

/* ---------- what goes in it ---------- */
// One class: plan = { assignments, tests }, ready = readiness() output, nudges = open request groups
function classDigest({ name, plan, ready, nudges }, start, tz, now) {
  const end = start + 7 * DAY, inWeek = t => t && t >= start && t < end;
  const A = new Map(plan.assignments.map(a => [a.id, a]));
  const events = [];
  for (const a of plan.assignments) {
    if (!a.studyAt) continue;
    if (inWeek(a.studyAt)) events.push({ at: a.studyAt, kind: a.playAt === a.studyAt ? 'Study + practice open' : 'Study opens', title: a.title });
    if (a.playAt !== a.studyAt && inWeek(a.playAt)) events.push({ at: a.playAt, kind: 'Practice opens', title: a.title });
    if (inWeek(a.dueAt)) events.push({ at: a.dueAt, kind: 'Due', title: a.title });
  }
  for (const x of plan.tests) if (inWeek(x.at)) events.push({ at: x.at, kind: 'Test', title: x.title });
  events.sort((a, b) => a.at - b.at);

  // Tests from now through the week after next, with readiness and what could go wrong
  const R = new Map(((ready && ready.tests) || []).map(x => [x.id, x]));
  const tests = plan.tests.filter(x => x.at >= now && x.at < end + 7 * DAY).sort((a, b) => a.at - b.at).map(x => {
    const r = R.get(x.id), covers = x.covers.map(id => A.get(id)).filter(Boolean);
    const late = covers.filter(a => !a.studyAt || (a.playAt || a.studyAt) > x.at);
    const scored = r && covers.length ? r : null; // nothing linked: no readiness to report
    const low = scored ? scored.students.filter(s => s.pct < 50).sort((a, b) => a.pct - b.pct) : [];
    return { title: x.title, at: x.at, covers: covers.map(a => a.title), late: late.map(a => a.title),
      students: scored ? scored.students.length : 0, avg: scored ? scored.avg : 0, legend: scored ? scored.ready : 0, low: low.map(s => s.student) };
  });

  // Study materials that still need something from the teacher
  const covered = new Set(plan.tests.flatMap(x => x.covers));
  const unchecked = plan.assignments.filter(a => !a.approved && a.items.length).map(a => a.title);
  const unscheduled = plan.assignments.filter(a => a.approved && !a.studyAt).map(a => a.title);
  const noTest = plan.assignments.filter(a => a.studyAt && a.studyAt < end && !covered.has(a.id) && !(a.dueAt && a.dueAt < now - 14 * DAY)).map(a => a.title);
  const emptyTests = tests.filter(x => !x.covers.length).map(x => x.title);
  const requests = (nudges || []).map(n => ({ text: n.text, about: n.about ? n.about.title : '', count: n.count }));
  return { name, events, tests, unchecked, unscheduled, noTest, emptyTests, requests,
    empty: !events.length && !tests.length && !unchecked.length && !unscheduled.length && !noTest.length && !requests.length };
}

/* ---------- how it looks ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const C = { ink: '#141a2e', mute: '#6b7488', line: '#e3e8ef', brand: '#0f766e', bg: '#f6f8fb', warn: '#b45309', bad: '#c2410c', ok: '#15803d' };
const td = 'padding:8px 0;border-top:1px solid ' + C.line + ';vertical-align:top;font-size:14px;';
const h3 = t => `<h3 style="margin:20px 0 6px;font-size:13px;font-weight:600;color:${C.mute};text-transform:uppercase;letter-spacing:.05em">${esc(t)}</h3>`;
const list = items => `<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
const band = p => (p >= 80 ? C.ok : p >= 50 ? C.warn : C.bad);

function classHtml(c, tz) {
  let h = `<tr><td style="padding:22px 28px;border-top:1px solid ${C.line}"><h2 style="margin:0;font-size:17px;color:${C.ink}">${esc(c.name)}</h2>`;
  if (c.empty) return h + `<p style="margin:8px 0 0;color:${C.mute};font-size:14px">Nothing is scheduled for this class that week. Upload a study guide to get your students started.</p></td></tr>`;
  h += h3('Coming week');
  h += c.events.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${c.events.map(e =>
    `<tr><td style="${td}width:150px;color:${C.mute}">${esc(fDay(e.at, tz))}, ${esc(fTime(e.at, tz))}</td><td style="${td}width:150px;font-weight:600;color:${e.kind === 'Test' ? C.bad : e.kind === 'Due' ? C.warn : C.brand}">${esc(e.kind)}</td><td style="${td}">${esc(e.title)}</td></tr>`).join('')}</table>`
    : `<p style="margin:0;color:${C.mute};font-size:14px">Nothing opens, is due, or is tested that week.</p>`;
  if (c.tests.length) {
    h += h3('Upcoming tests');
    h += c.tests.map(x => `<div style="border:1px solid ${C.line};border-radius:8px;padding:12px 14px;margin:0 0 8px">
      <div style="font-size:15px;font-weight:600">${esc(x.title)} <span style="font-weight:400;color:${C.mute}">· ${esc(fDay(x.at, tz))}, ${esc(fTime(x.at, tz))}</span></div>
      <div style="font-size:14px;margin-top:4px">${!x.covers.length ? '' : x.students ? `Class readiness <b style="color:${band(x.avg)}">${x.avg}%</b> · ${x.legend} of ${x.students} at Level 5` : 'No students practicing yet'}</div>
      ${x.covers.length ? `<div style="font-size:13px;color:${C.mute};margin-top:4px">Covers ${x.covers.map(esc).join(', ')}</div>` : `<div style="font-size:13px;color:${C.bad};margin-top:4px">No study materials linked to this test yet.</div>`}
      ${x.late.length ? `<div style="font-size:13px;color:${C.warn};margin-top:4px">Practice won't be open before the test for: ${x.late.map(esc).join(', ')}</div>` : ''}
      ${x.low.length ? `<div style="font-size:13px;margin-top:4px">Below 50%: ${x.low.slice(0, 8).map(esc).join(', ')}${x.low.length > 8 ? ` and ${x.low.length - 8} more` : ''}</div>` : ''}</div>`).join('');
  }
  const todo = [
    ...c.unchecked.map(t => `<b>${esc(t)}</b>: questions need your check`),
    ...c.unscheduled.map(t => `<b>${esc(t)}</b>: checked but not scheduled`),
    ...c.noTest.map(t => `<b>${esc(t)}</b>: not linked to a test yet`),
  ];
  if (todo.length) h += h3('Study materials to look at') + list(todo.slice(0, 12)) + (todo.length > 12 ? `<p style="margin:4px 0 0;font-size:13px;color:${C.mute}">and ${todo.length - 12} more</p>` : '');
  if (c.requests.length) h += h3('Student requests') + list(c.requests.slice(0, 8).map(r => `${esc(r.text)}${r.about ? ` <span style="color:${C.mute}">(${esc(r.about)})</span>` : ''} · <b>${r.count} student${r.count === 1 ? '' : 's'}</b>`));
  return h + '</td></tr>';
}
function compose({ school, classes, start, tz, url, now }) {
  const digests = classes.map(c => classDigest(c, start, tz, now));
  const range = `${fmt(start, tz, { month: 'short', day: 'numeric' })} – ${fmt(start + 6 * DAY, tz, { month: 'short', day: 'numeric' })}`;
  const nTests = digests.reduce((n, c) => n + c.events.filter(e => e.kind === 'Test').length, 0);
  const nTodo = digests.reduce((n, c) => n + c.unchecked.length + c.unscheduled.length, 0);
  const nReq = digests.reduce((n, c) => n + c.requests.reduce((k, r) => k + r.count, 0), 0);
  const subject = `Your week ahead, ${range}` + (nTests ? ` · ${nTests} test${nTests === 1 ? '' : 's'}` : '');
  const wk = start <= now ? 'this week' : 'next week';
  const summary = [nTests ? `${nTests} test${nTests === 1 ? '' : 's'} ${wk}` : `No tests ${wk}`, nTodo ? `${nTodo} study material${nTodo === 1 ? '' : 's'} waiting on you` : '', nReq ? `${nReq} student request${nReq === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
  const html = `<!doctype html><html><body style="margin:0;background:${C.bg};font-family:Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden">${esc(summary)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fff;border:1px solid ${C.line};border-radius:10px">
<tr><td style="padding:24px 28px 18px"><div style="font-size:13px;color:${C.mute}">Blitz Grade for Teachers · ${esc(school)}</div>
<h1 style="margin:6px 0 4px;font-size:22px">Your week ahead</h1><div style="font-size:14px;color:${C.mute}">${esc(range)} · ${esc(summary)}</div>
<a href="${esc(url)}" style="display:inline-block;margin-top:14px;background:${C.brand};color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:9px 16px;border-radius:8px">Open your classes</a></td></tr>
${digests.map(c => classHtml(c, tz)).join('')}
<tr><td style="padding:16px 28px;border-top:1px solid ${C.line};font-size:12px;color:${C.mute}">Times are in ${esc(tz.replace(/_/g, ' ').replace('/', ' / '))} time. You get this email because you teach on Blitz Grade. Change the day or turn it off in Blitz Grade for Teachers, under Weekly email.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, summary, classes: digests };
}

module.exports = { compose, classDigest, weekStart, parts, midnight, zoneOk, DAYS };
