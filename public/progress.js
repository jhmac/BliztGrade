/* Blitz Grade progress: question levels (difficulty) and player levels (XP).
   Works in the browser and in Node, so the server and the game agree on the numbers. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.PROG = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  /* ---------- question level ----------
     Each play asks a question from a tier: run = easy, pass = medium, deep ball = hard.
     Rookie moves every play one tier easier and adds 5 seconds; All-American moves every play one tier
     harder and takes 3 seconds off. Harder levels earn more XP. */
  const DIFF = {
    rookie: { id: 'rookie', n: 'Rookie', shift: -1, secs: 5, xp: 1, d: 'Easier questions and 5 more seconds' },
    varsity: { id: 'varsity', n: 'Varsity', shift: 0, secs: 0, xp: 1.25, d: 'The standard game' },
    allam: { id: 'allam', n: 'All-American', shift: 1, secs: -3, xp: 1.5, d: 'Harder questions and 3 fewer seconds' },
  };
  const ORDER = ['easy', 'med', 'hard'];
  const diffOf = id => DIFF[id] || DIFF.varsity;
  // 'any' (defense) and anything unknown pass through unchanged
  function tierFor(tier, diff) {
    const i = ORDER.indexOf(tier); if (i < 0) return tier;
    return ORDER[Math.max(0, Math.min(2, i + diffOf(diff).shift))];
  }
  const clockFor = (secs, diff) => Math.max(6, secs + diffOf(diff).secs);

  /* ---------- player levels ----------
     XP for a finished game: 10 per right answer (times the question level's bonus), 25 for finishing, 25 more for a win. */
  function xpFor({ right = 0, won = false, diff } = {}) {
    return Math.round(Math.max(0, right) * 10 * diffOf(diff).xp) + 25 + (won ? 25 : 0);
  }
  const TITLES = ['Walk-On', 'Practice Squad', 'Scout Team', 'Second String', 'Starter', 'Team Captain', 'All-Conference', 'All-American', 'Heisman Finalist', 'Hall of Famer'];
  // Level n starts at 150 * n * (n - 1) / 2 XP: 0, 150, 450, 900, 1500… Each level takes 150 XP more than the last.
  const startOf = lv => (150 * lv * (lv - 1)) / 2;
  function levelOf(xp) {
    xp = Math.max(0, Math.floor(+xp || 0));
    let lv = 1; while (startOf(lv + 1) <= xp) lv++;
    const from = startOf(lv), to = startOf(lv + 1);
    return { lv, title: TITLES[Math.min(lv - 1, TITLES.length - 1)], next: TITLES[Math.min(lv, TITLES.length - 1)], xp, into: xp - from, need: to - from, left: to - xp };
  }

  /* ---------- study streak: days in a row with at least one finished game ---------- */
  const dayNum = day => Math.round(Date.parse(day + 'T12:00:00Z') / 864e5);
  function addGame(p, { xp, day, right = 0, total = 0, won = false }) {
    p = Object.assign({ xp: 0, games: 0, wins: 0, right: 0, total: 0, streak: 0, best: 0, last: null }, p || {});
    const before = levelOf(p.xp).lv;
    p.xp += xp; p.games++; p.right += right; p.total += total; if (won) p.wins++;
    if (day && p.last !== day) {
      p.streak = p.last && dayNum(day) - dayNum(p.last) === 1 ? p.streak + 1 : 1;
      p.best = Math.max(p.best, p.streak); p.last = day;
    }
    return { p, gained: xp, levelUp: levelOf(p.xp).lv > before };
  }
  // A streak only counts while it's still alive: played today or yesterday
  const liveStreak = (p, today) => (p && p.last && dayNum(today) - dayNum(p.last) <= 1 ? p.streak : 0);

  return { DIFF, diffOf, tierFor, clockFor, xpFor, levelOf, startOf, addGame, liveStreak, TITLES };
});
