const QB = require('../public/questions');
const { tok } = require('./util');
const { createHash } = require('crypto');
const levels = ['Rookie','Bronze','Silver','Gold','Platinum','Diamond','Champion','Legend'];
const thresholds = [0,40,55,70,80,90,95,99];
const minimum = [5,5,5,10,15,20,25,30];
const pending = new WeakMap();
// Visible level represents accumulated practice, independent of private mastery.
const xpOf = (p,subject) => p.learning?.[subject]?.xp || 0;
const level = (p,subject) => 1 + Math.floor(xpOf(p,subject)/100);
function profile(p, subject) {
  const d = p.learning?.[subject] || {};
  const topics = Object.entries(d.topics || {}).map(([id, bits]) => ({
    id, name: QB.CAT[id] || 'Review', right: bits.filter(Boolean).length, total: bits.length
  })).sort((a,b) => a.right/a.total - b.right/b.total);
  const rank = d.rank ?? -1;
  return { subject, xp:xpOf(p,subject), level:level(p,subject), name: QB.SUBJECTS[subject].name, topics, misses: d.misses?.length || 0,
    score: d.score ?? 0, count: d.history?.length || 0, rank, title: levels[rank] || 'Placement',
    next: levels[rank+1], target: thresholds[rank+1], need: minimum[rank+1] };
}
function report(L,p) {
  return L.settings.subjects.filter(s => Object.hasOwn(QB.SUBJECTS,s)).map(s => profile(p,s));
}
// Ignore answer speed, game outcome and repeat attempts at the same prompt.
// Keep a bounded window and protect earned badges when practicing harder material.
function record(p,q,ok,tier,review=false,bonus=false) {
  const book = p.learning ||= {};
  const d = book[q.subject] ||= { history:[], topics:{}, misses:[], rank:-1, score:0 };
  const id = createHash('sha256').update(JSON.stringify([q.cat,q.prompt,q.show,q.a?.h,q.b?.h,
    q.items?.map(i=>i.h).sort()])).digest('hex').slice(0,20);
  d.misses = d.misses.filter(m => m.id !== id);
  if (!ok) d.misses = [...d.misses,{id,q}].slice(-10);
  if (review) return 0;
  const repeat = d.recent?.includes(id);
  d.recent = [...(d.recent || []),id].slice(-Math.min(10,Math.max(1,(QB.SUBJECTS[q.subject]?.count || 11)-1)));
  if (repeat) return 0;
  const earned = ok ? (bonus ? 15 : 10) : 0;
  d.xp = (d.xp || 0) + earned;
  d.topics[q.cat] = [...(d.topics[q.cat] || []),!!ok].slice(-12);
  d.history = [...d.history,{id,ok:!!ok,weight:tier==='hard'?1.2:tier==='easy'?0.8:1}].slice(-30);
  const sum = xs => xs.reduce((a,x)=>a+x.weight,0);
  d.score = Math.round(100*sum(d.history.filter(x=>x.ok))/sum(d.history));
  while (d.history.length >= minimum[d.rank+1] && d.score >= thresholds[d.rank+1]) d.rank++;
  return earned;
}
function issue(L,p,subject,mode,play) {
  const info = report(L,p).find(i=>i.subject===subject);
  if (!info) return null;
  const bank = QB.SUBJECTS[subject], weak = info.topics.find(t=>t.right<t.total);
  const scrimmage = mode==='scrimmage';
  const plays = {kr:'easy',run:'easy',pass:'med',bomb:'hard',fg:'med',kick:'easy',two:'hard',def:'any'};
  if (scrimmage && !Object.hasOwn(plays,play)) return null;
  const tier = scrimmage ? plays[play] : mode==='prep' ? 'hard' : info.count>=30 ? 'any' : ['easy','med','hard','med','easy'][info.count%5];
  const review = mode==='retry';
  let q;
  if (review) q = p.learning?.[subject]?.misses[0]?.q;
  else if (mode==='focus' && weak && bank.gen[weak.id]) q = {...bank.gen[weak.id](tier),subject};
  else q = QB.make(subject,tier,p.learning?.[subject]?.last);
  if (!q) return null;
  const key = tok(12);
  pending.set(p,{key,q,review,tier,scrimmage});
  return {key,q:QB.pub(q),label:QB.CAT[q.cat]};
}
function answer(L,p,key,value) {
  const item = pending.get(p);
  if (!item || item.key!==key || !L.settings.subjects.includes(item.q.subject)) return null;
  pending.delete(p);
  const {q,tier,review} = item, ok = QB.check(q,value);
  const earned = record(p,q,ok,tier,review);
  p.learning[q.subject].last = q.cat;
  return {ok,earned,solution:item.scrimmage?q:undefined,why:q.why,correct:q.ans,report:report(L,p)};
}

// Minimum total subject distance across the whole round (league cap is 16).
// A rotating bye keeps odd rosters fair. Prefer fresh opponents at similar levels.
function pair(L,week,prior) {
  const ids = L.players.map(p=>p.id);
  if (ids.length%2) ids.splice(week%ids.length,1);
  const ratings = ids.map(id=>report(L,L.players.find(p=>p.id===id)));
  const estimate = t=>50+(t.score-50)*Math.min(1,t.count/5);
  function distance(a,b) {
    const gap = Math.abs(estimate(a)-estimate(b));
    let total=0, weight=0;
    for (const t of a.topics) {
      const u=b.topics.find(x=>x.id===t.id);
      if (!u) continue;
      const samples=Math.min(t.total,u.total);
      total+=samples*100*Math.abs(t.right/t.total-u.right/u.total);
      weight+=samples;
    }
    return weight>=5 ? gap*.8+total/weight*.2 : gap;
  }
  const costs = ids.map((a,i)=>ids.map((b,j)=>{
    const delta = ratings[i].reduce((v,x,k)=>v+distance(x,ratings[j][k]),0);
    const repeats = prior.filter(g=>g.a===a && g.b===b || g.b===a && g.a===b).length;
    return delta/Math.max(1,ratings[i].length)+repeats*18;
  }));
  const memo = new Map([[0,{cost:0,pairs:[]}]]);
  function solve(mask) {
    if (memo.has(mask)) return memo.get(mask);
    const i = 31-Math.clz32(mask);
    let best = {cost:Infinity};
    for (let j=0;j<i;j++) if (mask & (1<<j)) {
      const rest = solve(mask ^ (1<<i) ^ (1<<j)), cost = rest.cost+costs[i][j];
      if (cost<best.cost) best = {cost,pairs:[[ids[i],ids[j]],...rest.pairs]};
    }
    memo.set(mask,best);
    return best;
  }
  return solve((1<<ids.length)-1).pairs.map(([a,b])=>week%2?[b,a]:[a,b]);
}
module.exports = {level,report,issue,answer,record,pair};
