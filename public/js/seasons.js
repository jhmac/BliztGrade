/* The league page's game tabs, and the weekly season page for every game except football.
   The server lists the games (src/seasons.js), so a new game shows up here without changes. */
let HUB_GAME=ls('bg-hub-game','football');
const hubGame=()=>(LG.seasons||[]).find(g=>g.id===HUB_GAME)||null; // null = football
function gameTabs(){
  if(!LG.seasons?.length)return'';
  const on=hubGame()?.id||'football';
  return `<div class="row" role="group" aria-label="Game">${[{id:'football',name:'Football'},...LG.seasons].map(g=>`<button class="tog" data-a="seasonTab" data-v="${g.id}" aria-pressed="${g.id===on}">${esc(g.name)}</button>`).join('')}</div>`;
}
function seasonPage(g){
  const S=g.season;
  if(!S)return seasonStart(g,`${g.name} league`);
  const champ=S.champion&&pl(S.champion)?`<div class="card champ">${pav(S.champion,'av lg')}<b>${pname(S.champion)} won the ${esc(g.name)} season!</b></div>`:'';
  if(S.ended)return champ+seasonTable(g,S)+seasonStart(g,'Next season');
  return seasonMatch(g,S)+seasonWeek(g,S)+seasonTable(g,S)+(LG.isAdmin?`<div class="row"><button class="btn dk sm" data-a="seasonStop" data-v="${g.id}">End this season early</button></div>`:'');
}
const seasonRules=g=>`Each week you're matched with a league member by what you've each mastered. Play whenever you like: your best ${g.best} battles add up, and the higher total wins the week.`;
function seasonStart(g,title){
  const n=LG.players.length;
  return `<div class="card"><h3 class="h3">${esc(title)}</h3><p class="note">${seasonRules(g)}</p>
  ${LG.isAdmin?`<div class="frm"><label>Season length<select id="seasonWeeks" class="inp">${Array.from({length:g.maxWeeks},(_,i)=>`<option value="${i+1}"${i===3?' selected':''}>${i+1} week${i?'s':''}</option>`).join('')}</select></label></div>
  <button class="btn go" data-a="seasonStart" data-v="${g.id}" ${n<2?'disabled':''}>Start the season</button>${n<2?'<p class="note">You need at least 2 players.</p>':''}`:'<p class="note">Waiting for the commissioner to start the season.</p>'}</div>`;
}
function seasonMatch(g,S){
  const pair=S.pairs.find(p=>p.a.id===LG.me||p.b.id===LG.me),t=studyChoice();
  const head=`<div class="lab" style="margin-top:0">Week ${S.week} of ${S.weeks} · Ends in ${cd(S.endsAt-Date.now())}</div>`;
  const side=x=>`${pav(x.id,'av lg')}<b>${x.id===LG.me?'You':pname(x.id)}<br><span class="hi2">${x.points} ${esc(g.unit)}</span> <small class="note">${x.n} played</small></b>`;
  const vs=pair?`<div class="vs">${side(pair.a.id===LG.me?pair.a:pair.b)}<span class="ps" style="font-size:12px">VS</span>${side(pair.a.id===LG.me?pair.b:pair.a)}</div>`:'<b>No matchup for you this week.</b><p class="note">You can still play to raise your mastery and season total.</p>';
  return `<div class="card nextg">${head}${vs}<p class="note">${seasonRules(g)}</p>
  ${t?`<div class="lab">Study</div><div class="row">${LG.training.map((x,i)=>`<button class="tog" data-a="studyTopic" data-v="${i}" aria-pressed="${x===t}">${esc(x.name)}</button>`).join('')}</div>
  <p class="note">Your division in ${esc(t.name)}: <b>${esc(t.title)}</b> (only you see this)</p>
  <div class="row"><a class="btn go" style="text-decoration:none" href="${g.url}?league=${LG.code}&subject=${encodeURIComponent(t.subject)}">Play a league battle</a></div>`:''}</div>`;
}
function seasonWeek(g,S){
  if(!S.pairs.length)return'';
  return `<div class="lab">This week</div>${S.pairs.map(({a,b})=>`<div class="gm${a.id===LG.me||b.id===LG.me?' mine':''}"><span>${pname(a.id)} vs ${pname(b.id)}</span><span>${a.points}–${b.points}</span></div>`).join('')}`;
}
function seasonTable(g,S){
  return `<div class="lab">${esc(g.name)} standings <small class="note">(finished weeks)</small></div><div class="st"><div class="sr hd"><span>#</span><span></span><span>Player</span><span>W–L</span><span>Ties</span><span title="${esc(g.unit)}">Pts</span></div>${S.standings.map((r,i)=>{const p=pl(r.id);return`<div class="sr6${r.id===LG.me?' me':''}"><span>${i+1}</span>${avImg(p.team,p.av,'av xs')}<span>${esc(p.name)}</span><span>${r.w}–${r.l}</span><span>${r.t}</span><span>${r.points}</span></div>`}).join('')}</div>`;
}
async function seasonSend(game,action,body={}){
  try{await api(`/api/league/${LG.code}/season/${game}/${action}`,body);await refreshLG();renderHub()}catch(e){toast(esc(e.message))}
}
Object.assign(ACT,{
  seasonTab:v=>{HUB_GAME=v;try{localStorage.setItem('bg-hub-game',JSON.stringify(v))}catch(e){}renderHub()},
  seasonStart:v=>seasonSend(v,'start',{weeks:+$('#seasonWeeks').value}),
  // Ending a season can't be undone, so it takes two taps
  seasonStop:(v,b)=>{if(b.dataset.sure)return seasonSend(v,'stop');b.dataset.sure=1;b.textContent='Tap again to end it (this week won\'t count)'}
});
