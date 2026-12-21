// The shared answer engine: one place that decides whether an answer was right and how fast it came.
// Games plug in here and only decide what the result looks like on screen (yards, energy, damage...).
// Football still uses its own copy of this rule; it can move over once its behavior is proven identical.
const QB = require('../public/questions.js');

// Server-checked timing: trust the device's own timer (fair on slow Wi-Fi),
// but never more than the network can explain, and never past the time limit.
function answerMs({ clientMs, serverMs, limMs, lagMs }) {
  return Math.round(Math.max(0, Math.min(limMs, Math.max(+clientMs || 0, serverMs - lagMs))));
}

// grade -> { ok, ms, timeout, fast }
//   ok: right answer. timeout: no answer in time. fast: right and inside the fast window.
function grade({ q, ans, clientMs, serverMs, limMs, lagMs = 1500, fastFraction = 1 / 3 }) {
  const timeout = ans == null;
  const ms = timeout ? limMs : answerMs({ clientMs, serverMs, limMs, lagMs });
  const ok = !timeout && QB.check(q, ans);
  return { ok, ms, timeout, fast: ok && ms <= limMs * fastFraction };
}

// The right answer and the teaching bits, for after a miss (never sent before the answer)
function reveal(q) {
  let correct = '';
  if (q.kind === 'mc') correct = q.choices[q.ans];
  else if (q.kind === 'cmp') correct = `${q.a.h} ${{ '<': '&lt;', '>': '&gt;', '=': '=' }[q.ans]} ${q.b.h}`;
  else if (q.kind === 'ord') correct = q.ans.map(i => q.items[i].h).join(' → ');
  return { correct, why: q.why || '', steps: (q.w && q.w.steps) || [] };
}

// A running record of one player's answers: streaks and recent accuracy (for adaptive difficulty)
function tracker() {
  return { right: 0, wrong: 0, timeouts: 0, fast: 0, streak: 0, best: 0, recent: [], totalMs: 0 };
}
function record(t, r, keep = 5) {
  if (r.ok) { t.right++; t.streak++; t.best = Math.max(t.best, t.streak); t.totalMs += r.ms; if (r.fast) t.fast++; }
  else { t.streak = 0; if (r.timeout) t.timeouts++; else t.wrong++; }
  t.recent.push(r.ok ? 1 : 0); if (t.recent.length > keep) t.recent.shift();
  return t;
}
// Easy, med or hard from recent accuracy
function tierFor(t, up = 0.8, down = 0.5, current = 'med') {
  if (t.recent.length < 3) return current;
  const acc = t.recent.reduce((a, b) => a + b, 0) / t.recent.length;
  if (acc >= up) return current === 'easy' ? 'med' : 'hard';
  if (acc <= down) return current === 'hard' ? 'med' : 'easy';
  return current;
}

module.exports = { grade, answerMs, reveal, tracker, record, tierFor };
