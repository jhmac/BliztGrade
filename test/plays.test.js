const test = require('node:test');
const assert = require('node:assert');
const PLAYS = require('../public/plays.js');

test('every situation gets four different plays from the playbook', () => {
  for (let down = 1; down <= 4; down++) for (let toGo = 1; toGo <= 25; toGo++) for (let y = 1; y <= 99; y++) {
    if (y + toGo > 100) continue;
    const s = PLAYS.suggest(down, toGo, y);
    assert.strictEqual(s.length, 4, `${down} & ${toGo} at ${y}: ${s}`);
    assert.strictEqual(new Set(s).size, 4);
    for (const id of s) assert.ok(PLAYS.get(id), id);
    if (y < 80) assert.ok(!s.includes('fade'), 'fade is a red-zone play');
    if (y >= 80) assert.ok(!s.includes('go') && !s.includes('pa'), 'no 40-yard bombs inside the 20');
  }
});

test('short yardage leads with the sneak, long yardage with a long pass', () => {
  assert.strictEqual(PLAYS.suggest(3, 1, 40)[0], 'sneak');
  assert.ok(['cross', 'curl', 'out'].includes(PLAYS.suggest(3, 15, 40)[0]));
});

test('situational bonuses', () => {
  assert.strictEqual(PLAYS.adjust('sneak', 2, { toGo: 2 }).gain >= 2, true);
  assert.strictEqual(PLAYS.adjust('sneak', 4, { toGo: 3, y: 40 }).gain, 3, 'a right answer on a sneak gets exactly the first down when the base gain is short');
  assert.ok(PLAYS.adjust('screen', 10, { blitz: true }).gain > PLAYS.adjust('screen', 10, { blitz: false }).gain);
  assert.ok(PLAYS.adjust('draw', 6, { toGo: 10 }).gain > PLAYS.adjust('draw', 6, { toGo: 3 }).gain);
  assert.strictEqual(PLAYS.adjust('fade', 30, { y: 88 }).gain >= 12, true, 'a won fade in the red zone reaches the end zone');
  assert.strictEqual(PLAYS.adjust(null, 7).gain, 7, 'old saved games without a named play are unchanged');
  assert.strictEqual(PLAYS.adjust('cross', -4).gain, -4, 'losses are not scaled');
  assert.strictEqual(PLAYS.baseOf('slant'), 'pass');
  assert.strictEqual(PLAYS.baseOf('run'), 'run');
});
