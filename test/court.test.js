// Chalk Court: every file it needs is there, the home screen links to it, and the roster is sound
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pub = f => path.join(__dirname, '../public', f);
const read = f => fs.readFileSync(pub(f), 'utf8');

test('Chalk Court: every file the page and its modules ask for exists, and home links to it', () => {
  const html = read('court/index.html'), files = [...html.matchAll(/"(\/[^"]+\.(?:js|css|woff2))"/g)].map(m => m[1]);
  assert.ok(files.length >= 7);
  for (const [, f] of read('court/court.css').matchAll(/url\((?!data)([^)]+)\)/g)) assert.ok(fs.existsSync(pub('court/' + f)), f);
  for (const f of files) assert.ok(fs.existsSync(pub(f)), f);
  for (const m of ['game', 'stage']) for (const [, f] of read(`court/${m}.js`).matchAll(/from '\.\/([^']+)'/g)) assert.ok(fs.existsSync(pub('court/' + f)), f);
  assert.match(read('js/league.js'), /href="\/court\/"/);
});

test('Chalk Court: every button and panel the code uses is on the page', () => {
  const html = read('court/index.html');
  for (const [, id] of read('court/game.js').matchAll(/\$\('#([A-Za-z0-9]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

const roster = async () => { const f = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'court-')), 'roster.mjs'); fs.copyFileSync(pub('court/roster.js'), f); return import(pathToFileURL(f)); };

test('Chalk Court: 24 characters, each with a story, a real perk, fair stats and a full set of paintings', async () => {
  const { CAST, PERKS, RIVALS, REACH } = await roster(), looks = new Set(); assert.equal(Object.keys(CAST).length, 24);
  // the moves the game asks for, and how many paintings each one takes
  const MOVES = { drib: 8, ready: 6, guard: 6, slide: 6, runR: 8, runL: 8, dribR: 8, cross: 7, pass: 4, shoot: 12, dunkA: 18, dunkB: 14, hang: 4, jump: 8, lunge: 5, stum: 9, cheer: 10 };
  for (const [id, k] of Object.entries(CAST)) {
    assert.ok(k.n && k.aka && k.bio, id); assert.ok(PERKS[k.perk], id + ' perk'); for (const s of ['spd', 'sht', 'dnk', 'def']) assert.ok(k[s] >= 1 && k[s] <= 5, id + ' ' + s); looks.add(k.kit[0] + k.num);
    assert.ok(fs.existsSync(pub(`court/people/${id}.webp`)), id + ' card'); const m = JSON.parse(read(`court/people/${id}.json`)); m.pages.forEach((h, i) => assert.ok(h <= 2048 && fs.existsSync(pub(`court/people/${id}-${i}.webp`)), `${id} page ${i}`));
    for (const [mv, n] of Object.entries(MOVES)) { assert.equal(m.m[mv].length, n, `${id} ${mv}`); for (const [pg, x, y, w, h] of m.m[mv]) assert.ok(pg < m.pages.length && x + w <= 2048 && y + h <= m.pages[pg], `${id} ${mv} fits its page`); }
    const a = m.m.dunkA.at(-1), b = m.m.dunkB.at(-1); assert.deepEqual(REACH[id], [a[7], a[8], b[7], b[8]], id + ' reaches the rim'); assert.equal(m.m.shoot[6].length, 9, id + ' lets go of the ball');
  }
  assert.equal(looks.size, 24, 'no two people share a jersey and number');
});

test('Chalk Court: five courts, each painted, with its own hoop, crew and colors', async () => {
  const { CAST, RIVALS } = await roster(), stage = read('court/stage.js'); assert.equal(RIVALS.length, 5); assert.ok(read('court/game.js').match(/const RV = \[(.*)\];/)[1].match(/spd:/g).length === 5, 'one difficulty per court');
  for (const r of RIVALS) { assert.equal(r.ids.length, 3); for (const id of r.ids) assert.ok(CAST[id], id); for (const f of [`${r.id}.webp`, `court-${r.id}.webp`, `hoop-${r.id}.webp`]) assert.ok(fs.existsSync(pub('court/art/' + f)), f); assert.equal(JSON.parse(read(`court/art/hoop-${r.id}.json`)).length, 10, r.id + ' net'); assert.ok(new RegExp(`${r.id}: \\{ splash:`).test(stage), r.id + ' splash'); }
  assert.ok(RIVALS[0].home && RIVALS[0].ids.every(id => CAST[id].from == null)); RIVALS.slice(1).forEach((r, i) => r.ids.forEach(id => assert.equal(CAST[id].from, i + 1)));
});

test('Chalk Court: answers run the plays, with no movement controls left over', async () => {
  const html = read('court/index.html'), js = read('court/game.js');
  for (const id of ['stick', 'btns', 'b1', 'b2', 'b3', 'pad']) assert.ok(!html.includes(`id="${id}"`), id);
  assert.ok(!/pointermove|ArrowLeft|KeyJ/.test(js));
  for (const play of js.match(/play[A-Z][a-z]+(?=\()/g)) assert.ok(js.includes(`function* ${play}(`), play);
  const f = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'court-')), 'roster.mjs'); fs.copyFileSync(pub('court/roster.js'), f);
  const { PERKS } = await import(pathToFileURL(f)); for (const k of Object.keys(PERKS)) assert.ok(new RegExp(`perk\\(\\w+, '${k}'\\)`).test(js), k + ' perk does something');
});
