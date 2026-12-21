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
      assert.ok(m.structs.every(s=>s.hp===s.max));
      for(let i=0;i<9;i++)sim.step(m,50);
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

function drill(a,b){
  const m=sim.createMatch({sides:{a:{kind:'human'},b:{kind:'human'}}});
  m.phase='live';
  for(const [side,type] of [['a',a],['b',b]]){
    m.p[side].energy=10;
    m.p[side].window={used:0,until:10000};
    assert.ok(sim.deploy(m,side,type,'center').ok);
  }
  return m;
}
test('two ranks and three files approach and engage different opponents',()=>{
  const m=drill('beetle','beetle');
  const friends=m.units.filter(u=>u.side==='a');
  assert.equal(friends.length,6);
  for(const row of [-2.8,0,2.8]){
    const file=friends.filter(u=>u.row===row);
    assert.equal(file.length,2);
    assert.ok(file[0].x>file[1].x+3);
  }
  for(let i=0;i<130;i++)sim.step(m,50);
  assert.ok(new Set(m.events.filter(e=>e.k==='hit'&&e.dir===1).map(e=>e.to)).size>=3);
});
test('a cancelled wind-up does no damage but a released arrow finishes its flight',()=>{
  for(const released of [false,true]){
    const m=drill('archer','elder');
    const [archer,,,target]=m.units;
    m.units=[archer,target];
    archer.x=41;target.x=53;archer.cd=0;
    sim.step(m,50);
    assert.ok(m.events.some(e=>e.k==='wind'));
    if(released)for(let n=0;n<4;n++)sim.step(m,50);
    assert.equal(m.events.some(e=>e.k==='shot'),released);
    assert.equal(target.hp,target.max);
    archer.hp=0;
    for(let n=0;n<5;n++) sim.step(m,50);
    assert.equal(target.hp<target.max,released);
  }
});
test('siege units can run through a friendly firing line',()=>{
  const m=drill('archer','elder');
  assert.ok(sim.deploy(m,'a','rex','center').ok);
  const rex=m.units.at(-1);
  m.units[3].x=55;
  for(let n=0;n<120;n++)sim.step(m,50);
  assert.ok(rex.x>m.units[0].x);
});

test('both reserves get past the opposing front and turn to strike',()=>{
  const m=drill('beetle','beetle');
  const teams=['a','b'].map(side=>m.units.filter(u=>u.side===side));
  const crossed=new Set();
  for(let i=0;i<136;i++){
    sim.step(m,50);
    for(const [index,squad] of teams.entries()){
      const enemy=teams[1-index][0],dir=index===0?1:-1;
      for(const u of squad.slice(3)){
        assert.ok(Math.abs(u.row)<=4.65);
        if(enemy.hp>0 && (u.x-enemy.x)*dir>1)crossed.add(u.id);
      }
    }
  }
  for(const [index,squad] of teams.entries()){
    const reserves=squad.slice(3);
    assert.ok(reserves.every(u=>crossed.has(u.id)));
    assert.ok(m.events.some(e=>e.k==='vault' && e.id===squad[3].id));
    assert.ok(m.events.some(e=>e.k==='hit' && e.dir===(index===0?-1:1) &&
      reserves.some(u=>u.id===e.from)));
  }
});

test('each landscape has separate routes, stable spire sites and distinct terrain',async()=>{
  const {point}=await import('../public/lane/terrain.js');
  const layouts=new Set();
  for(const world of Object.keys(R.WORLDS)){
    layouts.add(R.LANES.flatMap(l=>[20,40,60,80].map(x=>Math.round(point(world,l,x).y))).join(','));
    for(const lane of R.LANES){
      const floats=(world==='bloomhaven' && lane==='center')||(world==='glassjungle' && lane==='bottom');
      assert.equal(point(world,lane,50,0).y!==point(world,lane,50,950).y,floats);
      for(const x of [18,82])assert.equal(point(world,lane,x,0).y,point(world,lane,x,950).y);
    }
    for(let t=0;t<24000;t+=250)for(let x=18;x<=82;x+=2){
      const [top,mid,bot]=R.LANES.map(l=>point(world,l,x,t).y);
      assert.ok(mid-top>70 && bot-mid>70);
    }
  }
  assert.equal(layouts.size,Object.keys(R.WORLDS).length);
});
