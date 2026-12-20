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
