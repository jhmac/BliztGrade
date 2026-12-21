/* Class games (school mode): football practice against the computer with the class's own questions.
   The class page opens /football?class=<assignment id>. Each play's question comes from the server and is graded there,
   so every answer moves the student's readiness level for that assignment. No leagues, no other players, no chat. */
let CLASS=null;
// The football engine asks for one question per play through here (see ask() and finish() in solo.js)
const drillApi=body=>CLASS?api('/api/class/s/drill',Object.assign({},body,{assignment:CLASS.id,tz:-new Date().getTimezoneOffset()})):api('/api/league/'+LG.code+'/drill',body);
const classBack='<a class="btn dk" href="/" style="text-decoration:none">Back to my class</a>';
async function classGame(id){
  SCR='class';G=null;CLASS={id,minutes:(CLASS&&CLASS.minutes)||15,team:(CLASS&&CLASS.team)||lsClassTeam()};
  hud();attract();P.innerHTML='<p class="lab">Loading your class…</p>';
  await AUTH.ready;
  if(gated())return classGate();
  try{const info=await api('/api/class/s/pack/'+encodeURIComponent(id));Object.assign(CLASS,info,{id})}
  catch(e){return P.innerHTML=`<h2>This game isn't open</h2><p class="sub">${esc(e.message)}</p><div class="row">${classBack}</div>`}
  classMenu();
}
function lsClassTeam(){try{const t=JSON.parse(localStorage.getItem('bg-class-team'));if(TM[t])return t}catch(e){}return pick(TEAMS).id}
function classGate(){SCR='gate';
  P.innerHTML=`<h2>Football study game</h2><p class="sub">Sign in with the account your teacher invited to play with your class's questions.</p>
  ${AUTH.clerk?'<div class="row"><button class="btn go" data-a="au-in">Sign in</button></div>':'<p class="note bad3">Sign-in could not load. Check your connection and refresh.</p>'}<div class="row">${classBack}</div>`}
function classMenu(){SCR='class';const c=CLASS;
  P.innerHTML=`<h2>${esc(c.title)}</h2><p class="sub">${esc(c.group)} · ${esc(c.subject)} · ${c.questions} question${c.questions===1?'':'s'}. Every play is one of your class's questions, against the computer. Each answer counts toward your readiness level.</p>
  <div class="lab">How long do you have?</div><div class="row">${[5,10,15,20,30].map(m=>`<button class="tog" data-a="cg-min" data-v="${m}" aria-pressed="${c.minutes===m}">${m} min</button>`).join('')}</div>
  <div class="lab">Your team</div><div class="row"><select class="inp" id="cgTeam" aria-label="Your team">${TEAMS.map(t=>`<option value="${t.id}"${t.id===c.team?' selected':''}>${esc(t.n)}</option>`).join('')}</select></div>
  <div class="row" style="margin-top:14px"><button class="btn go" data-a="cg-go">Kick off</button><button class="btn dk" data-a="pb">How to play</button>${classBack}</div>`}
function classStart(){const c=CLASS,sel=$('#cgTeam');if(sel&&TM[sel.value])c.team=sel.value;try{localStorage.setItem('bg-class-team',JSON.stringify(c.team))}catch(e){}
  const opp=pick(TEAMS.filter(x=>x.id!==c.team)).id;
  PRAC={minutes:c.minutes,xp:0,saved:null,savedG:null,opp,clock:20,av:SOLO_AV};SCR='prac';
  SEA={subjects:['class:'+c.id],team:c.team,games:1,len:2,clock:'normal',week:0,sched:[opp],res:[],rec:Object.fromEntries(TEAMS.map(x=>[x.id,{w:0,l:0,pf:0,pa:0}])),phase:'practice',po:null,stats:{},pw:Object.fromEntries(TEAMS.map(x=>[x.id,0]))};
  savedG=null;startGame(opp,'practice')}
// Called by endPractice() when the study clock runs out
function endClassGame(){const g=G,me=TM[SEA.team],op=TM[g.opp],win=g.me>g.them;G.phase='over';
  crowdOff();$('#wk').hidden=true;$('#hQ').textContent='FINAL';PRAC=null;
  if(win){boom([me.p,me.s,'#ffe14d','#fff']);sfx.td(me.id)}else{sfx.whistle('long');sfx.bad()}say(`FINAL: ${me.id} ${g.me}, ${op.id} ${g.them}`);
  const acc=g.total?Math.round(g.right/g.total*100):0;
  P.innerHTML=`<h2>${win?'You win!':g.me===g.them?'Tie game':'Good game'}</h2><div class="big">${g.me}–${g.them}</div>
  <p class="sub">${esc(CLASS.title)} · ${CLASS.minutes} min. Your answers counted toward your readiness level. Check it on your class page.</p>
  <div class="stats"><div><b>${acc}%</b>Right (${g.right}/${g.total})</div><div><b>${g.best}</b>Best streak</div></div>
  <div class="row"><button class="btn go" data-a="cg-go">Play again</button><button class="btn dk" data-a="cg-menu">Change time or team</button>${classBack}</div>`;G=null}
Object.assign(ACT,{'cg-min':v=>{CLASS.minutes=+v;classMenu()},'cg-go':()=>classStart(),'cg-menu':()=>classMenu()});
