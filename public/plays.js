/* Blitz Grade playbook: named plays the offense picks from, with a few suggested for each down and distance.
   Every play runs on one of the three base plays the game engine knows (run = easy question, pass = medium,
   bomb = hard), so the study side is unchanged. A play only changes how many yards a right answer gains,
   and some plays get a bonus in the situation they're built for. Works in the browser and in Node. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.PLAYS = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  // k scales the base play's gain. yds is what the button shows (before speed bonuses and penalties).
  const BOOK = {
    sneak:  { n: 'QB Sneak',         base: 'run',  k: 0.4, yds: '1–3',   tip: 'Short yardage. A right answer always gets the first down.' },
    dive:   { n: 'Inside Run',       base: 'run',  k: 1.0, yds: '4–7',   tip: 'Steady yards up the middle.' },
    sweep:  { n: 'Outside Sweep',    base: 'run',  k: 1.3, yds: '5–9',   tip: 'More yards around the edge.' },
    draw:   { n: 'Draw',             base: 'run',  k: 1.2, yds: '5–8',   tip: 'Looks like a pass. +3 yards on a long down.' },
    slant:  { n: 'Quick Slant',      base: 'pass', k: 0.55, yds: '6–10', tip: 'Short, safe pass. Good for a few yards.' },
    screen: { n: 'Screen Pass',      base: 'pass', k: 0.7, yds: '7–13',  tip: 'Beats a blitz: +5 yards if they blitz.' },
    out:    { n: 'Out Route',        base: 'pass', k: 0.85, yds: '9–15', tip: 'Sideline throw past the sticks.' },
    curl:   { n: 'Curl',             base: 'pass', k: 1.0, yds: '10–18', tip: 'The receiver turns back to the ball.' },
    cross:  { n: 'Deep Cross',       base: 'pass', k: 1.3, yds: '13–23', tip: 'Big gain across the middle.' },
    fade:   { n: 'Fade to the Corner', base: 'bomb', k: 1.0, yds: 'TD',  tip: 'Red zone only. A fast right answer scores.' },
    go:     { n: 'Go Route',         base: 'bomb', k: 1.0, yds: '30–45', tip: 'Straight down the field.' },
    pa:     { n: 'Play-Action Bomb', base: 'bomb', k: 1.15, yds: '35–52', tip: 'Fake the run, throw deep.' },
  };
  for (const id in BOOK) BOOK[id].id = id;
  const get = id => BOOK[id] || null;
  const baseOf = id => (BOOK[id] ? BOOK[id].base : ['run', 'pass', 'bomb'].includes(id) ? id : null);

  // Four plays that make sense for this down and distance. The first is the coach's pick.
  // y = ball spot (0 own goal line, 100 their goal line), toGo = yards to the first-down line.
  function suggest(down, toGo, y) {
    const red = y >= 80, goal = 100 - y;
    let list;
    if (toGo <= 2) list = goal <= 3 ? ['sneak', 'dive', 'slant', 'fade'] : ['sneak', 'dive', 'slant', 'pa'];
    else if (toGo <= 6) list = down >= 3 ? ['slant', 'out', 'sweep', 'go'] : ['dive', 'sweep', 'slant', 'pa'];
    else if (toGo <= 12) list = down >= 3 ? ['out', 'curl', 'draw', 'go'] : ['curl', 'dive', 'out', 'go'];
    else list = ['cross', 'screen', 'draw', 'go'];
    if (red) list = list.map(p => (BOOK[p].base === 'bomb' ? 'fade' : p));
    return [...new Set(list)];
  }

  // Yards for a right answer that won the play. gain = the base play's gain; ctx = { y, toGo, blitz, downLong }
  function adjust(id, gain, ctx = {}) {
    const P = BOOK[id]; if (!P || gain <= 0) return { gain, note: null };
    let g = Math.max(1, Math.round(gain * P.k)), note = null;
    if (id === 'sneak' && ctx.toGo != null && g < ctx.toGo) { g = ctx.toGo; note = 'sneak moves the chains'; }
    if (id === 'draw' && ctx.toGo >= 7) { g += 3; note = 'draw on a long down +3'; }
    if (id === 'screen' && ctx.blitz) { g += 5; note = 'screen beats the blitz +5'; }
    if (id === 'fade' && ctx.y != null && ctx.y >= 80) { g = Math.max(g, 100 - ctx.y); note = 'fade to the corner'; }
    return { gain: g, note };
  }
  return { BOOK, get, baseOf, suggest, adjust };
});
