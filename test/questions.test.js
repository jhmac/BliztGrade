const test = require('node:test');
const assert = require('node:assert');
const QB = require('../public/questions.js');

test('every built-in subject makes answerable questions at every tier', () => {
  for (const [id, S] of Object.entries(QB.SUBJECTS)) {
    for (const tier of ['easy', 'med', 'hard', 'any']) {
      for (let i = 0; i < 40; i++) {
        const q = QB.make(id, tier);
        assert.ok(['mc', 'cmp', 'ord'].includes(q.kind), `${id} ${tier} kind ${q.kind}`);
        if (q.kind === 'mc') {
          assert.ok(q.choices.length >= 2, `${id} has choices`);
          assert.strictEqual(new Set(q.choices).size, q.choices.length, `${id} choices are unique: ${q.choices}`);
          assert.ok(q.ans >= 0 && q.ans < q.choices.length);
          assert.ok(QB.check(q, q.ans));
        }
        if (q.kind === 'ord') assert.ok(QB.check(q, q.ans));
        if (q.kind === 'cmp') assert.ok(QB.check(q, q.ans));
        const pub = QB.pub(q);
        assert.strictEqual(pub.ans, undefined, 'the answer is never sent before the play');
        assert.strictEqual(pub.why, undefined);
      }
    }
  }
});

test('pasted "term - definition" lines become a playable pack', () => {
  const items = QB.parseText('Product - the result of multiplying\nSum: the total when adding\nQuotient — the answer to a division problem\n\n12');
  assert.strictEqual(items.length, 3);
  const id = QB.addPack({ id: 'abc', subject: 'Math', title: 'Vocab', items });
  assert.strictEqual(id, 'pack:abc');
  const q = QB.make(id, 'easy');
  assert.strictEqual(q.kind, 'mc');
  assert.ok(QB.check(q, q.ans));
});

test('a pack with too little in it is refused', () => {
  assert.strictEqual(QB.addPack({ id: 'x1', items: [{ type: 'term', t: 'One', d: 'only one term' }] }), null);
});
