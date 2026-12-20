const test = require('node:test');
const assert = require('node:assert/strict');
const QB = require('../public/questions');
const training = require('../src/training');
const fixture = (n=4)=>({
  code:'TEST',settings:{subjects:['math'],playoff:2}, games:[],
  players:Array.from({length:n},(_,i)=>({id:String(i+1),name:'Player '+i}))
});
function rate(p,n,correct,subject='math'){
  for(let i=0;i<n;i++)training.record(p,{subject,cat:'bench',prompt:String(i)},i<correct,'med');
}
test('private progress, separate subjects, protected promotion and bounded history',()=>{
  const l=fixture(), p=l.players[0];
  const pack=QB.addPack({id:'biology',subject:'Biology',items:[{type:'tf',s:'Birds have feathers',a:true}]});
  l.settings.subjects.push(pack);
  rate(p,5,5);
  assert.deepEqual(training.report(l,p).map(t=>t.title),['Silver','Placement']);
  rate(p,30,30);
  rate(p,30,0);
  const t=training.report(l,p)[0];
  assert.deepEqual([t.title,t.count,t.score,t.misses],['Legend',30,0,10]);
  const lg=require('../src/league')({QB,online:()=>new Set(),game:{}});
  assert.deepEqual(lg.view(l,null,false).training,[]);
  assert.equal(lg.view(l,l.players[1],false).training[0].count,0);
  assert.equal(lg.view(l,p,false).players[0].learning,undefined);
});
test('one grade per question, retry clears the miss without raising the score',()=>{
  const l=fixture(),p=l.players[0];
  const {key,q}=training.issue(l,p,'math','warm');
  assert.equal(q.ans,undefined);
  assert.equal(training.answer(l,p,key,null).ok,false);
  assert.equal(training.answer(l,p,key,null),null);
  const retry=training.issue(l,p,'math','retry');
  const res=training.answer(l,p,retry.key,p.learning.math.misses[0].q.ans);
  assert.deepEqual([res.ok,res.report[0].misses,res.report[0].count],[true,0,1]);
  assert.equal(training.issue(l,p,'pack:unknown','warm'),null);
});
test('closest first, no double booking, rotating byes through 16 players',()=>{
  const l=fixture();
  [0,5,1,4].forEach((n,i)=>rate(l.players[i],5,n));
  assert.deepEqual(training.pair(l,0,[]).map(x=>x.sort().join('')).sort(),['13','24']);
  for(let n=2;n<=16;n++){
    const l=fixture(n),byes=new Set();
    for(let w=0;w<n;w++){
      const ids=training.pair(l,w,[]).flat();
      assert.equal(new Set(ids).size,2*Math.floor(n/2));
      if(n%2)byes.add(l.players.find(p=>!ids.includes(p.id)).id);
    }
    assert.equal(byes.size,n%2?n:0);
  }
});
test('re-pair once at week boundary and respect open rooms',()=>{
  for(const open of [false,true]){
    const l=fixture(), lg=require('../src/league')({QB,store:{set:async()=>{}},game:{room:()=>open}});
    lg.makeSchedule(l,[1,2,3].map(x=>Date.now()+x*86400000),2,true);
    const previous=l.games.slice(2).map(g=>[g.a,g.b].sort().join('')).sort();
    const preferred=['12','13','14'].find(x=>!previous.includes(x));
    l.players.forEach(p=>rate(p,5,preferred.includes(p.id)?5:0));
    l.games.slice(0,2).forEach(g=>g.status='final');
    assert.equal(lg.maybePlayoffs(l),true);
    assert.equal(lg.maybePlayoffs(l),false);
    const after=l.games.slice(2).map(g=>[g.a,g.b].sort().join('')).sort();
    assert.equal(after.includes(preferred),!open);
  }
});
test('practice levels and playing up reward distinct correct answers only',()=>{
  const l=fixture(), p=l.players[0];
  rate(p,10,10);
  assert.equal(training.level(p,'math'),2);
  const q={subject:'math',cat:'bench',prompt:'bonus'};
  assert.equal(training.record(p,q,true,'easy',false,true),15);
  assert.equal(training.record(p,q,true,'easy',false,true),0);
  assert.equal(training.record(p,{...q,prompt:'miss'},false,'hard',false,true),0);
  assert.equal(training.record(p,q,true,'hard',true,true),0);
  assert.equal(training.report(l,p)[0].xp,115);
  assert.equal(training.level(p,'pack:other'),1);
});
test('only members see online levels, challenge is optional, validated and outside standings',()=>{
  const l=fixture(),p=l.players[0];
  rate(p,10,10);
  const lg=require('../src/league')({QB,online:()=>new Set(['1','2']),game:{isLive:()=>false,liveInfo:()=>null},store:{set:async()=>{}}});
  const pub=lg.view(l,null,false),member=lg.view(l,l.players[1],false);
  assert.equal(pub.players[0].levels,undefined);
  assert.deepEqual(member.players[0].levels,{math:2});
  assert.equal(member.players[2].levels,undefined);
  assert.equal(member.players[0].learning,undefined);
  for(const m of [0,61,1.5,'15'])assert.equal(lg.challenge(l,'1','2',m)[0],null);
  assert.equal(lg.challenge(l,'1','3',7)[0],null);
  assert.equal(lg.challenge(l,'1','2',7,'other')[0],null);
  const [g]=lg.challenge(l,'1','2',7,'math');
  assert.equal(g.challenge,'pending');
  assert.equal(g.minutes,7);
  assert.equal(g.subject,'math');
  assert.deepEqual(lg.standings(l),member.standings);
});
test('scrimmage uses server grading and does not give away the solution',()=>{
  const l=fixture(), p=l.players[0];
  const {key,q}=training.issue(l,p,'math','scrimmage','kr');
  assert.equal(q.ans,undefined);
  const result=training.answer(l,p,key,null);
  assert.equal(result.earned,0);
  assert.equal(result.ok,false);
  assert.ok(Number.isInteger(result.solution.ans));
  assert.equal(result.report[0].misses,1);
});
test('time expires between plays and finalizes without another play',t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:10000});
  const L=fixture(2),g={kind:'exh',id:'one',minutes:1,subject:'math',status:'scheduled',a:'1',b:'2'};
  L.settings.clock=30;
  const events=[];
  const ctx={io:{on(){},to(){return {emit:event=>events.push(event)}}},
    emitLeague(){},leagues:{save(){},maybePlayoffs(){},addCats(){}}};
  const game=require('../src/game')(ctx);
  const room={L,g,pick:{},sock:{a:'a',b:'b'},spec:new Set()};
  game.start(room);
  t.mock.timers.tick(6500);
  assert.equal(room.st.phase,'q');
  t.mock.timers.tick(34200);
  assert.equal(room.st.phase,'result');
  t.mock.timers.tick(15000);
  assert.equal(room.st.phase,'call');
  t.mock.timers.tick(4300);
  assert.equal(g.status,'final');
  assert.equal(events.filter(e=>e==='question').length,1);
});
test('the last live question can finish after the deadline',t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:10000});
  const L=fixture(2),g={kind:'exh',id:'two',minutes:1,subject:'math',status:'scheduled',a:'1',b:'2'};
  // Stretch the first question past the deadline to isolate this boundary.
  L.settings.clock=60;
  const ctx={io:{on(){},to(){return {emit(){}}}},
    emitLeague(){},leagues:{save(){},maybePlayoffs(){},addCats(){}}};
  const game=require('../src/game')(ctx);
  const room={L,g,pick:{},sock:{a:'a',b:'b'},spec:new Set()};
  game.start(room);
  t.mock.timers.tick(6500);
  t.mock.timers.tick(53500);
  assert.equal(room.st.phase,'q');
  t.mock.timers.tick(10700);
  assert.equal(room.st.phase,'result');
  t.mock.timers.tick(3500);
  assert.equal(g.status,'final');
  assert.equal(g.recap.plays,1);
});
