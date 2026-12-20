// Player progress (XP, level, study streak), one record per signed-in account: key "prog:<user id>"
const PROG = require('../public/progress.js');

module.exports = function progress(ctx) {
  const { store } = ctx;
  const queue = new Map(); // one write at a time per account, so two games ending together both count
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: process.env.DAY_TZ || 'America/Chicago' });
  // A device may send its own date (kids play in their own time zone), but only within a day of the server's
  const dayFrom = d => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(Date.parse(d) - Date.parse(today())) <= 864e5 ? d : today());

  async function get(uid) { return (await store.get('prog:' + uid)) || null; }
  function award(uid, { right = 0, total = 0, won = false, diff, day } = {}) {
    const run = (queue.get(uid) || Promise.resolve()).then(async () => {
      const xp = PROG.xpFor({ right, won, diff });
      const r = PROG.addGame(await get(uid), { xp, day: dayFrom(day), right, total, won });
      await store.set('prog:' + uid, r.p);
      return r;
    });
    queue.set(uid, run.catch(() => {}));
    return run;
  }
  const view = p => {
    const lv = PROG.levelOf(p ? p.xp : 0);
    return Object.assign(lv, { games: p ? p.games : 0, wins: p ? p.wins : 0, streak: PROG.liveStreak(p, today()), best: p ? p.best : 0 });
  };
  return { get, award, view, today };
};
