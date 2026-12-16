/* Blitz Grade penalty rules, shared by the browser (solo) and the server (league games).
   How fast someone answered is f = answer time / clock: 0 is instant, 1 is the clock running out.
   - Wrong and very fast (a guess) = jumping early: false start on offense, offside on defense.
   - No answer = delay of game on offense, too many men on the field on defense.
   - Some wrong answers draw a flag instead of a sack or a stuff.
   - Right and very fast can draw a flag on the other team, on top of the play. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.RULES = m; })(this, function () {
  const RUSH = 0.2;   // wrong in under 20% of the clock = a guess
  const QUICK = 0.25; // right in under 25% of the clock = can draw a flag on the other team
  const DEEP = 0.6, DEEP_PA = 0.75; // a deep bomb has to be answered within this share of the clock (more after two runs)
  // yds: penalty yards. enf: 'replay' = same down again, 'first' = automatic first down, 'loss' = loss of down
  const PEN = {
    falseStart: { n: 'False start', on: 'off', yds: 5, enf: 'replay', sig: 'roll', why: 'Answered wrong in a rush. Jumping before the snap costs 5 yards. Read the whole question first!' },
    delay: { n: 'Delay of game', on: 'off', yds: 5, enf: 'replay', sig: 'fold', why: 'The play clock ran out before an answer.' },
    holdO: { n: 'Holding, offense', on: 'off', yds: 10, enf: 'replay', sig: 'hold', why: 'The miss let a rusher beat his blocker, so the blocker grabbed him.' },
    grounding: { n: 'Intentional grounding', on: 'off', yds: 10, enf: 'loss', sig: 'ground', why: 'With the rush coming, the QB threw the ball at the ground. Loss of down.' },
    opi: { n: 'Pass interference, offense', on: 'off', yds: 15, enf: 'replay', sig: 'push', why: 'The receiver pushed off on the deep ball.' },
    ibb: { n: 'Illegal block in the back', on: 'off', yds: 10, enf: 'replay', sig: 'push', why: 'A rushed, wrong answer on the return: a blocker hit someone from behind.' },
    offside: { n: 'Offside, defense', on: 'def', yds: 5, enf: 'replay', sig: 'hips', why: 'The defense guessed too fast and jumped across the line early.' },
    twelve: { n: 'Too many men on the field', on: 'def', yds: 5, enf: 'replay', sig: 'head', why: 'The defense never got set: the clock ran out.' },
    holdD: { n: 'Holding, defense', on: 'def', yds: 10, enf: 'first', sig: 'hold', why: 'A defender got beat and grabbed the jersey. 10 yards and an automatic first down.' },
    dpi: { n: 'Pass interference, defense', on: 'def', yds: 15, enf: 'first', sig: 'push', why: 'The defender got beat and grabbed the receiver before the ball arrived.' },
    roughing: { n: 'Roughing the passer', on: 'def', yds: 15, enf: 'first', sig: 'chop', why: 'A fast, right answer got the ball out so quick that the rusher hit the QB late.' },
    facemask: { n: 'Facemask', on: 'def', yds: 15, enf: 'first', sig: 'mask', why: 'The runner was so quick the tackler could only grab his facemask.' },
    roughness: { n: 'Unnecessary roughness', on: 'def', yds: 15, enf: 'first', sig: 'chop', why: 'A beaten defender took a late shot. 15 yards and a first down.' },
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
  const ORD = ['', 'first', 'second', 'third', 'fourth'];

  // Walk off a penalty. y = the offense's yard line (0 = own goal line, 100 = scoring).
  // Half the distance to the goal applies, like real football, so a flag never scores.
  function enforce(key, y, fd, down) {
    const p = PEN[key], sign = p.on === 'off' ? -1 : 1, room = sign > 0 ? 100 - y : y;
    let d = p.yds, half = false;
    if (d > room / 2) { d = Math.max(1, Math.floor(room / 2)); half = true; }
    const ny = Math.max(1, Math.min(99, y + sign * d));
    let first = false, nd = down, nfd = fd;
    if (p.enf === 'first' || ny >= fd) { first = true; nd = 1; nfd = Math.min(100, ny + 10); }
    else if (p.enf === 'loss') nd = down + 1;
    return { key, n: p.n, on: p.on, sig: p.sig, why: p.why, yds: sign * d, half, y: ny, fd: nfd, down: nd, first };
  }
  // What the referee says, for the announcer and the play summary
  function call(e, num) {
    const p = PEN[e.key], abs = Math.abs(e.yds);
    const yd = e.half ? 'Half the distance to the goal.' : `${NUM[abs] || abs} yard penalty.`;
    const after = e.down > 4 ? 'Turnover on downs.' : e.first ? (p.on === 'def' ? 'Automatic first down.' : 'First down.') : p.enf === 'loss' ? `Loss of down. ${cap(ORD[e.down])} down.` : `Repeat ${ORD[e.down]} down.`;
    return `${p.n}${num != null ? `, number ${num}` : ''}. ${yd} ${after}`;
  }
  const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

  // Solo game, user on offense. Returns { pre } (the play never happens), { swap } (a flag instead of the bad result),
  // { bonus } (a flag on the defense added to a good play), or {}.
  function soloOff(play, ok, f, none) {
    if (none) return { pre: 'delay' };
    if (play === 'kick' || play === 'two') return {};
    if (!ok && f < RUSH) return { pre: 'falseStart' };
    if (play === 'fg') return {};
    if (!ok && play !== 'bomb' && Math.random() < 0.3) return { swap: play === 'run' ? 'holdO' : 'grounding' };
    if (!ok && play === 'bomb' && Math.random() < 0.25) return { swap: 'opi' };
    if (ok && f < QUICK && Math.random() < 0.4) return { bonus: play === 'run' ? 'facemask' : 'roughing' };
    return {};
  }
  // Solo game, user on defense: { pre } replays the snap, { swap } = their flag yards instead of a big gain,
  // { bonus } = a stop plus a holding call on them
  function soloDef(ok, f, none, run) {
    if (none) return { pre: 'twelve' };
    if (!ok && f < RUSH) return { pre: 'offside' };
    if (!ok && Math.random() < 0.3) return { swap: run ? 'holdD' : pick(['dpi', 'roughness']) };
    if (ok && f < QUICK && Math.random() < 0.35) return { bonus: 'holdO' };
    return {};
  }
  return { PEN, RUSH, QUICK, DEEP, DEEP_PA, enforce, call, soloOff, soloDef, ORD, NUM, pick };
});
