// Lane battle camera: the tilt, staying on the painted ground, and what it chooses to follow
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../public/lane/rules.js');

let C;
before(async () => { C = await import('../public/lane/camera.js'); });

const scene = (o = {}) => ({ live: true, reduce: false, choosing: false, lanes: R.LANES, countdown: 0, countdownFrom: 3000, elapsed: 20000, castleY: 353, routeY: lane => ({ top: 160, center: 290, bottom: 430 })[lane], units: [], ...o });
const unit = (lane, side, x, fighting = false) => ({ lane, side, x, y: { top: 160, center: 290, bottom: 430 }[lane], fighting });
// Runs the camera for ms and returns the last view. each(view) sees every frame.
const film = (cam, sc, from, ms, each = () => {}, dt = 1000 / 60) => { let v; for (let t = 0; t < ms; t += dt) { v = C.moveCamera(cam, typeof sc === 'function' ? sc(t) : sc, from + t, dt); each(v, t); } return v; };

test('a screen point and its place on the tilted ground convert both ways', () => {
  const v = film(C.createCamera(), scene({ units: [unit('center', 'a', 600)] }), 0, 3000);
  assert.ok(v.tilt > 0);
  for (const [x, y] of [[0, 80], [640, 290], [1280, 519], [200, 400]]) {
    const w = C.unproject(v, x, y), p = C.project(v, w.x, w.y);
    assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-6);
  }
  assert.ok(C.rowAt(v, 500).s > C.rowAt(v, 100).s * 1.3, 'near ground is clearly bigger, so it slides past faster');
});

test('the whole-map view is flat and matches the painting exactly', () => {
  const cam = C.createCamera(); cam.on = false;
  const v = film(cam, scene({ units: [unit('top', 'a', 900)] }), 0, 500);
  assert.deepEqual(C.project(v, 123, 456), { x: 123, y: 456, s: 1 });
});

test('the camera never shows past the painted ground', () => {
  for (const x of [120, 400, 900, 1160]) for (const lane of R.LANES) for (const choosing of [false, true]) for (const reduce of [false, true]) {
    const cam = C.createCamera();
    film(cam, scene({ choosing, reduce, units: [unit(lane, 'a', x, true)] }), 0, 2500, v => {
      assert.ok(C.unproject(v, 0, 0).x >= -C.MARGIN - 1e-6 && C.unproject(v, 1280, 0).x <= 1280 + C.MARGIN + 1e-6);
      assert.ok(C.unproject(v, 0, C.FOOT).y <= 556 + 1e-6);
    }, 50);
  }
});

test('it follows a marching squad, keeping it in the open part of the screen', () => {
  const cam = C.createCamera(), walk = t => scene({ units: [unit('center', 'a', 250 + t * 0.08)] });
  let first, last;
  film(cam, walk, 0, 9000, (v, t) => {
    if (t < 1500) return;
    first = first || v; last = v;
    const p = C.project(v, 250 + t * 0.08, 290);
    assert.ok(p.x > 150 && p.x < 1130 && p.y > 90 && p.y < 500, `squad at ${p.x | 0},${p.y | 0}`);
  });
  assert.ok(last.x - first.x > 300, 'the field really scrolls');
});

test('it glides: no jumps even when the fight moves to the far side', () => {
  const cam = C.createCamera();
  let v0 = film(cam, scene({ units: [unit('top', 'a', 300, true)] }), 0, 3000);
  film(cam, scene({ units: [unit('bottom', 'a', 1000, true)] }), 3000, 3000, v => {
    assert.ok(Math.hypot(v.x - v0.x, v.y - v0.y) < 20 && Math.abs(v.z - v0.z) < 0.05);
    v0 = v;
  });
});

test('the glide is the same on slow and fast screens', () => {
  const at = dt => { const cam = C.createCamera(); film(cam, scene({ units: [unit('top', 'a', 300)] }), 0, 2000, undefined, dt); return film(cam, scene({ units: [unit('top', 'a', 800)] }), 2000, 800, undefined, dt); };
  assert.ok(Math.abs(at(10).x - at(40).x) < 25);
});

const clash = (lane, x) => [unit(lane, 'a', x - 12, true), unit(lane, 'b', x + 12, true)];

test('every battle stays in the picture, wherever they break out', () => {
  for (const spots of [[['top', 300], ['bottom', 980]], [['top', 1000], ['center', 640], ['bottom', 290]], [['center', 420], ['center', 860]], [['bottom', 310]], [['top', 970]]]) {
    const cam = C.createCamera(), sc = scene({ units: spots.flatMap(([l, x]) => clash(l, x)) });
    const v = film(cam, sc, 0, 6000);
    for (const [l, x] of spots) { const p = C.project(v, x, sc.routeY(l)); assert.ok(p.x > 60 && p.x < 1220 && p.y > 84 && p.y < 508, `${l} ${x} at ${p.x | 0},${p.y | 0}`); }
    assert.deepEqual(C.outOfView(v, C.groupsOf(sc)), []);
  }
});

test('it pushes in when armies meet, lists the battle it left behind, then pulls back out', () => {
  const cam = C.createCamera(), far = clash('bottom', 300), before = scene({ units: far });
  film(cam, before, 0, 12000);
  const both = scene({ units: [...far, ...clash('top', 950)] });
  const close = film(cam, both, 12000, 1200);
  assert.ok(close.z > 1.6);
  const missed = C.outOfView(close, C.groupsOf(both));
  assert.deepEqual(missed.map(g => [g.lane, g.danger]), [['bottom', true]], 'your tower is in danger there');
  const wide = film(cam, both, 13200, 3500);
  assert.equal(C.outOfView(wide, C.groupsOf(both)).length, 0);
});

test('tapping a picture takes the camera to that battle for a few seconds', () => {
  const cam = C.createCamera(), sc = scene({ units: [...clash('bottom', 300), ...clash('top', 950)] });
  film(cam, sc, 0, 5000);
  C.visit(cam, 'bottom', 300, 5000);
  const v = film(cam, sc, 5000, 2500), p = C.project(v, 300, 430);
  assert.ok(v.z > 1.6 && p.x > 100 && p.x < 1100);
  assert.ok(film(cam, sc, 7500, 5000).z < 1.4, 'and then it frames everything again');
});

test('picking a route is never interrupted by a push-in', () => {
  const cam = C.createCamera(), sc = scene({ choosing: true, units: clash('top', 950) });
  film(cam, sc, 0, 3000);
  C.lookAt(cam, 1000, 200, 2, 3000, 1100);
  assert.ok(film(cam, sc, 3000, 800).z < 1.15);
});

test('choosing a route steps back until all three routes are in view', () => {
  const v = film(C.createCamera(), scene({ choosing: true, units: [unit('center', 'a', 640)] }), 0, 3000);
  for (const y of [108, 470]) { const p = C.project(v, 640, y); assert.ok(p.y > 68 && p.y < 512, `row ${y} at ${p.y | 0}`); }
});

test('the countdown flies from the rival castle to yours', () => {
  const cam = C.createCamera(), fly = t => scene({ countdown: 3000 - t, elapsed: t });
  const start = film(cam, fly, 0, 20), end = film(cam, t => fly(t + 20), 20, 2980);
  assert.ok(start.x > 850 && end.x < 520);
});

test('reduced motion: the whole field, held perfectly still', () => {
  const cam = C.createCamera(), views = new Set();
  C.kick(cam, 1); C.lookAt(cam, 1100, 300, 2.1, 0, 5000); C.finale(cam, 1100, 300, 1000);
  film(cam, t => scene({ reduce: true, choosing: t > 1000, units: clash('center', 500 + t * 0.02) }), 0, 4000, v => views.add(JSON.stringify(v)));
  assert.equal(views.size, 1);
});

test('every painted world has its light and water map, and both files exist', () => {
  const fs = require('node:fs'), base = require('node:path').join(__dirname, '../public/lane/art/');
  const { worlds } = JSON.parse(fs.readFileSync(base + 'manifest.json', 'utf8'));
  assert.deepEqual(Object.keys(worlds).sort(), Object.keys(R.WORLDS).sort());
  for (const w of Object.values(worlds)) for (const f of [w.background, w.map]) assert.ok(fs.existsSync(base + f), f);
});
