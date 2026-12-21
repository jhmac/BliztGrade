const {test} = require('node:test');
const assert = require('node:assert/strict');
const sim = require('../src/lane-sim.js');
const R = require('../public/lane/rules.js');

for (const world of Object.keys(R.WORLDS)) {
  test(world + ' has independent defenses and symmetric speed zones', () => {
    for (const lane of R.LANES) for (const side of ['a','b']) {
      const m = sim.createMatch({world, sides:{a:{kind:'human'},b:{kind:'human'}}});
      m.phase = 'live';
      const player = m.p[side];
      player.energy = R.ENERGY_MAX;
      assert.equal(sim.deploy(m,side,'archer',lane).ok,false);
      player.window = {used:0,until:5000};
      assert.ok(sim.deploy(m,side,'archer',lane).ok);
      const unit = m.units[0];
      const direction = side === 'a' ? 1 : -1;
      unit.x = 50;
      sim.step(m,100);
      const speed = R.UNITS.archer.speed * (R.WORLDS[world].fast.includes(lane) ? 1.25 : 1);
      assert.ok(Math.abs(unit.x - (50+direction*speed*.1))<.00001);
      const state = sim.snapshot(m,side);
      assert.equal(R.LANES[state.u[0][3]],lane);
      assert.equal(state.s.length,8);
      assert.equal(m.structs.filter(s=>s.side===side).reduce((sum,s)=>sum+s.hp,0),R.TOTAL_HP);
      unit.x = side==='a'?71:29;
      unit.cd=0;
      sim.step(m,100);
      const hit=m.structs.filter(s=>s.hp<s.max);
      assert.equal(hit.length,1);
      assert.equal(hit[0].lane,lane);
      assert.notEqual(hit[0].side,side);
    }
  });
}
test('unknown worlds and invalid deployments',()=>{
  const m=sim.createMatch({world:'bogus'});
  assert.equal(m.world,R.WORLD);
  m.phase='live';
  m.p.a.window={used:0,until:2000};
  assert.equal(sim.deploy(m,'a','archer','river').ok,false);
  assert.equal(m.units.length,0);
});
