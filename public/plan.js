/* Blitz Grade class plan: test readiness levels and smart practice weights.
   Works in the browser and in Node, so the server and the pages agree on the numbers.

   Every question a student practices has a "box" from 0 to 4. A right answer moves it up one box,
   a miss sends it back to box 0. A question in box 3 or higher is "mastered": right three times in a row.
   Readiness for a test is how far the student has moved every question the test covers toward mastered.
   The top level means every one of those questions is mastered: ready for a 100. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.PLAN = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  const MASTER = 3, TOP = 4, DAY = 864e5;
  const LEVELS = [
    { lv: 1, n: 'Rookie', at: 0, d: 'Just getting started' },
    { lv: 2, n: 'Starter', at: 25, d: 'Knows some of it' },
    { lv: 3, n: 'Captain', at: 50, d: 'Knows about half' },
    { lv: 4, n: 'All-Star', at: 80, d: 'Almost ready' },
    { lv: 5, n: 'Legend', at: 100, d: 'Ready for a 100' },
  ];

  // One answer: returns the new record for that question
  function step(m, right, now) {
    m = Object.assign({ b: 0, r: 0, w: 0, t: 0 }, m || {});
    if (right) { m.r++; m.b = Math.min(TOP, m.b + 1); } else { m.w++; m.b = 0; }
    m.t = now || Date.now();
    return m;
  }

  // keys: the questions a test covers; mast: { key: record }
  function readiness(keys, mast) {
    const n = keys.length;
    if (!n) return { pct: 0, mastered: 0, total: 0, ...levelFor(0) };
    let pts = 0, mastered = 0;
    for (const k of keys) { const b = (mast[k] && mast[k].b) || 0; pts += Math.min(b, MASTER); if (b >= MASTER) mastered++; }
    // Only a full set of mastered questions reaches 100, so the top level always means every question
    const pct = mastered === n ? 100 : Math.min(99, Math.floor((100 * pts) / (MASTER * n)));
    return { pct, mastered, total: n, ...levelFor(pct) };
  }
  function levelFor(pct) {
    let L = LEVELS[0];
    for (const x of LEVELS) if (pct >= x.at) L = x;
    const next = LEVELS[L.lv] || null;
    return { lv: L.lv, title: L.n, about: L.d, next: next ? { lv: next.lv, title: next.n, at: next.at } : null };
  }

  /* Smart practice: how likely a question is to come up next.
     Unseen and missed questions come up most, mastered ones least. Questions with a history of misses get extra weight.
     As a test that covers the question gets closer (two weeks out to test day), questions not yet mastered
     come up up to four times as often. */
  const BOX = [8, 5, 3, 1.2, 0.5];
  function weight(m, daysToTest) {
    if (!m) return 6;
    let w = BOX[Math.min(TOP, m.b)] * (1 + (2 * m.w) / (m.r + m.w + 1));
    if (daysToTest != null && daysToTest >= 0 && m.b < MASTER) w *= 1 + 3 * Math.max(0, 1 - daysToTest / 14);
    return w;
  }
  // list: [{ key, days }] with days = days until the nearest test that covers it (or null). avoid: recent keys.
  function pick(list, mast, avoid, rand) {
    rand = rand || Math.random;
    const pool = list.filter(x => !(avoid || []).includes(x.key));
    const use = pool.length ? pool : list;
    if (!use.length) return null;
    const ws = use.map(x => weight(mast[x.key], x.days));
    let r = rand() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < use.length; i++) { r -= ws[i]; if (r <= 0) return use[i]; }
    return use[use.length - 1];
  }

  // Whole calendar days from now until a time (0 = today, 1 = tomorrow ...).
  // tzOffsetMin is the student's local offset from UTC in minutes (Chicago in winter: -360).
  function daysUntil(at, now, tzOffsetMin) {
    const off = (tzOffsetMin || 0) * 6e4;
    const day = t => Math.floor((t + off) / DAY);
    return day(at) - day(now);
  }
  // The reminder a student sees for a test, or null
  function reminder(days) {
    if (days < 0) return null;
    if (days === 0) return { level: 'today', text: 'Test today. You got this!' };
    if (days === 1) return { level: 'soon', text: 'Test tomorrow. One more practice tonight.' };
    if (days <= 3) return { level: 'soon', text: `Test in ${days} days. Practice what you miss most.` };
    if (days <= 7) return { level: 'week', text: `Test in ${days} days.` };
    return null;
  }

  /* Preset requests a student can send a teacher with one tap. There is no free text anywhere, so nothing
     a student sends can carry personal details or turn into a chat. "about" says what the student picks first:
     an assignment they can see (a), an upcoming test (t), or nothing. "need" makes the pick required. */
  const NUDGES = [
    { id: 'guide', text: "Can you post next week's study guide?", short: 'Post next week\'s study guide' },
    { id: 'help', text: "I'm stuck on this. Can we go over it in class?", short: 'Go over it in class', about: 'a', need: true },
    { id: 'more', text: 'Can we get more practice questions?', short: 'More practice questions', about: 'a' },
    { id: 'review', text: 'Can we have a review day before the test?', short: 'Review day before the test', about: 't' },
    { id: 'when', text: 'When is the next test?', short: 'When is the next test?' },
    { id: 'thanks', text: 'Thanks! The practice helped.', short: 'Thanks, practice helped' },
  ];

  return { LEVELS, MASTER, TOP, NUDGES, step, readiness, levelFor, weight, pick, daysUntil, reminder };
});
