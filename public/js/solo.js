/* Solo season: team pick, Top 25, games against the computer, playoffs, results */
/* ---------- title / team select ---------- */
function title(){if(SEA&&SEA.subjects)opt.subjects=[...SEA.subjects];scrollTo(0,0);G=null;hud();$('#hA').style.background=$('#hB').style.background='';attract();
 const t=opt.team&&TM[opt.team];
 P.innerHTML=`${SEA?`<div class="card"><div class="vs">${hm(TM[SEA.team])}<div><b>${esc(TM[SEA.team].n)}</b><div class="note">Season in progress · ${SEA.rec[SEA.team].w}–${SEA.rec[SEA.team].l}${savedG?' · game paused':''}</div></div></div><div class="row" style="margin-top:12px"><button class="btn go" data-a="hub">Continue season</button></div></div>`:''}
 <h2>${SEA?'Or start a new season':'Pick your team'}</h2>
 <div class="tabs">${Object.keys(CONF).map(c=>`<button class="tog" data-a="conf" data-v="${c}" aria-pressed="${opt.conf===c}">${CONF[c]}</button>`).join('')}</div>
 <div class="teams">${TEAMS.filter(x=>x.c===opt.conf).map(x=>`<button class="tb" data-a="team" data-v="${x.id}" aria-pressed="${opt.team===x.id}">${hm(x)}<span>${esc(x.n)}<small>OVR ${x.r}</small></span></button>`).join('')}</div>
 <p class="note">Ratings are made up for the game.</p>
 <div class="lab">Subjects <button class="lnk" data-a="lib">See uploaded material</button></div><div class="row">${[...STARTER.LIST.map(id=>[id,subjName(id)]),...MYPACKS.map(p=>['pack:'+p.id,`${p.subject} · ${p.title}`])].map(([id,n])=>`<button class="tog" data-a="subj" data-v="${id}" aria-pressed="${opt.subjects.includes(id)}">${esc(n)}</button>`).join('')}<button class="btn dk sm" data-a="pk-new">+ Add study material</button></div>
 <div class="lab">Regular season</div><div class="row">${[4,6,8].map(n=>`<button class="tog" data-a="games" data-v="${n}" aria-pressed="${opt.games===n}">${n} games</button>`).join('')}</div>
 <div class="lab">Game length</div><div class="row"><button class="tog" data-a="len" data-v="2" aria-pressed="${opt.len===2}">2 quarters</button><button class="tog" data-a="len" data-v="4" aria-pressed="${opt.len===4}">4 quarters</button></div>
 <div class="lab">Play clock</div><div class="row"><button class="tog" data-a="clock" data-v="normal" aria-pressed="${opt.clock==='normal'}">Normal</button><button class="tog" data-a="clock" data-v="rookie" aria-pressed="${opt.clock==='rookie'}">Rookie +12s</button></div>
 <div class="lab">Question level</div>${diffRow('sdiff')}
 <div class="row" style="margin-top:18px"><button class="btn dk" data-a="av-solo">${avImg(opt.team||'MSST',SOLO_AV,'av xs')} My player</button><button class="btn go" data-a="start" ${t?'':'disabled'}>${t?`Start season: ${esc(t.n)}`:'Pick a team first'}</button><button class="btn dk" data-a="title">Back</button><button class="btn dk" data-a="pb">Playbook</button>${SEA||HIST.length?'<button class="btn dk" data-a="results">Results</button>':''}<button class="btn dk" data-a="mute">${muted?'Sound off':'Sound on'}</button>${annBtn()}</div>
 <p class="note">Teams are ranked in a Top 25 poll that moves every week. The higher a team is ranked, the less time you get per question: #1 gives you only 9 seconds. Win to climb the poll. Top 4 in each conference make the playoff. Win your conference, then beat the other conference's champ for the national title.</p>`}

/* ---------- season ---------- */
function newSeason(){const id=opt.team,t=TM[id];SEA={team:id,games:opt.games,len:opt.len,clock:opt.clock,week:0,sched:shuffle(TEAMS.filter(x=>x.c===t.c&&x.id!==id)).slice(0,opt.games).map(x=>x.id),res:[],rec:Object.fromEntries(TEAMS.map(x=>[x.id,{w:0,l:0,pf:0,pa:0}])),phase:'season',po:null,stats:{},champ:null,subjects:[...opt.subjects],pw:Object.fromEntries(TEAMS.map(x=>[x.id,x.r+Math.random()*4-2]))};SEA.prev=ranks();document.documentElement.style.setProperty('--team',t.p);saveSea();hub()}
function simScore(a,b){const go=(x,y)=>{let s=0;for(let i=0;i<10;i++){const r=Math.random(),td=.13+(x.r-70)*.012-(y.r-70)*.005;if(r<td)s+=7;else if(r<td+.09)s+=3}return s};let sa=go(a,b),sb=go(b,a);if(sa===sb){(a.r+Math.random()*10>b.r+Math.random()*10)?sa+=3:sb+=3}return[sa,sb]}
/* poll: top 25 that moves with results */
function ensurePoll(){if(SEA&&!SEA.pw){SEA.pw=Object.fromEntries(TEAMS.map(x=>[x.id,x.r+(SEA.rec[x.id].w-SEA.rec[x.id].l)*5]));SEA.prev=ranks()}}
function ranks(){const o={};TEAMS.map(t=>t.id).sort((a,b)=>SEA.pw[b]-SEA.pw[a]).forEach((id,i)=>{o[id]=i+1});return o}
const rank=id=>{if(PRAC)return null;const r=ranks()[id];return r<=25?r:null},rk=id=>{const r=rank(id);return r?`#${r} `:''};
function poll(a,b,sa,sb){const w=sa>sb?a:b,l=w===a?b:a,rw=rank(w)||30,rl=rank(l)||30,m=Math.min(Math.abs(sa-sb),21);SEA.pw[w]+=3+(30-rl)*.3+m*.1;SEA.pw[l]-=Math.max(1.5,5-(30-rw)*.15)+m*.08}
const clockFor=id=>{if(PRAC)return PRAC.clock;const r=rank(id);return (r?Math.round(9+(r-1)/24*9):20)+(SEA.clock==='rookie'?12:0)};
function record(a,b,sa,sb){poll(a,b,sa,sb);if(SEA.phase!=='season')return;const A=SEA.rec[a],B=SEA.rec[b];A.pf+=sa;A.pa+=sb;B.pf+=sb;B.pa+=sa;if(sa>sb){A.w++;B.l++}else{B.w++;A.l++}}
function simWeek(skip){for(const c of Object.keys(CONF)){const ids=shuffle(TEAMS.filter(x=>x.c===c&&!skip.includes(x.id)).map(x=>x.id));for(let i=0;i+1<ids.length;i+=2){const[sa,sb]=simScore(TM[ids[i]],TM[ids[i+1]]);record(ids[i],ids[i+1],sa,sb)}}}
function table(c){return TEAMS.filter(x=>x.c===c).map(x=>({t:x,...SEA.rec[x.id]})).sort((a,b)=>b.w-a.w||a.l-b.l||(b.pf-b.pa)-(a.pf-a.pa)||b.t.r-a.t.r)}
const top25=()=>{const r=ranks(),pv=SEA.prev||r,ids=TEAMS.map(t=>t.id).filter(id=>r[id]<=25).sort((a,b)=>r[a]-r[b]);
 return`<div class="lab">Top 25 poll</div><div class="t25">${ids.map(id=>{const t=TM[id],mv=(pv[id]||35)-r[id],c=clockFor(id);return`<div class="sr${id===SEA.team?' me':''}"><span>${r[id]}</span><i style="background:${t.p}"></i><span>${esc(t.n)} <small class="mv ${mv>0?'up':mv<0?'dn':''}">${mv>0?'▲'+mv:mv<0?'▼'+(-mv):''}</small></span><span>${SEA.rec[id].w}–${SEA.rec[id].l} · ${c}s</span></div>`}).join('')}</div><p class="note">The last number is the play clock you get against that team.</p>`};
const standHTML=()=>`<div class="stand">${Object.keys(CONF).map(c=>`<div class="st"><h3>${CONF[c]}</h3>${table(c).map((r,i)=>`${i===4?'<div class="cut">Playoff line</div>':''}<div class="sr${r.t.id===SEA.team?' me':''}"><span>${i+1}</span><i style="background:${r.t.p}"></i><span>${rk(r.t.id)?`<small class="rkn">${rk(r.t.id)}</small>`:''}${esc(r.t.n)}</span><span>${r.w}–${r.l}</span></div>`).join('')}</div>`).join('')}</div>`;
function hub(view){scrollTo(0,0);G=null;hud();$('#hA').style.background=$('#hB').style.background='';attract();if(SEA.phase!=='season')return poHub(view);
 ensurePoll();const me=TM[SEA.team],op=TM[SEA.sched[SEA.week]],crank=table(me.c).findIndex(r=>r.t.id===me.id)+1;
 say(SEA.week?`${esc(me.n.toUpperCase())}: ${SEA.rec[me.id].w}-${SEA.rec[me.id].l}, #${crank} IN THE ${CONF[me.c].toUpperCase()}.`:`${esc(me.n.toUpperCase())} SEASON KICKS OFF.`);
 P.innerHTML=`<h2>Week ${SEA.week+1} of ${SEA.games}</h2>
 ${savedG?`<div class="card"><b>Game in progress</b><p class="note">${esc(me.n)} ${savedG.me}, ${esc(TM[savedG.opp].n)} ${savedG.them} · quarter ${savedG.q}</p><div class="row"><button class="btn go" data-a="resume">Resume game</button></div></div>`:''}<div class="card"${savedG?' hidden':''}><div class="vs">${hm(me)}<b>${rk(me.id)}${esc(me.n)}</b><span class="ps" style="font-size:12px">VS</span>${hm(op)}<b>${rk(op.id)}${esc(op.n)}</b></div><p class="note">${rank(op.id)?`They are ranked <b>#${rank(op.id)}</b>`:'They are unranked'}, ${SEA.rec[op.id].w}–${SEA.rec[op.id].l} this season. ${SEA.week?`You are #${crank} in the ${CONF[me.c]}`:'Season opener'}${rank(me.id)?` and #${rank(me.id)} in the country`:''}.</p><p class="clk">Play clock this game: <b>${clockFor(op.id)} seconds</b> per question${rank(op.id)?'. Ranked teams rush faster.':'.'}</p><div class="row"><button class="btn go" data-a="play">Play game</button><button class="btn dk" data-a="pb">Playbook</button></div></div>
 ${SEA.res.length?`<div class="lab">Results</div><div class="res">${SEA.res.map(r=>`<span class="${r.me>r.them?'w':'l'}">${r.me>r.them?'W':'L'} ${r.me}-${r.them} ${r.o}</span>`).join('')}</div>`:''}
 ${top25()}
 <div class="lab">Standings</div>${standHTML()}
 <div class="row" style="margin-top:18px"><button class="btn dk" data-a="results">Results</button><button class="btn dk" data-a="title">Main menu</button></div>`}
const RND=['Conference semifinals','Conference championships','National title'];
function setupPO(){const sd={};for(const c of Object.keys(CONF))sd[c]=table(c).slice(0,4).map(r=>r.t.id);
 SEA.phase='playoff';SEA.po={seeds:sd,r:0,rounds:[Object.keys(CONF).flatMap(c=>[{a:sd[c][0],b:sd[c][3],c},{a:sd[c][1],b:sd[c][2],c}])]}}
function advancePO(){const po=SEA.po,cur=po.rounds[po.r];if(cur.some(g=>!g.w))return;
 if(po.r===0){po.rounds.push(Object.keys(CONF).map(c=>{const g=cur.filter(x=>x.c===c);return{a:g[0].w,b:g[1].w,c}}))}
 else if(po.r===1){po.rounds.push([{a:cur[0].w,b:cur[1].w,c:'NAT'}])}
 else{SEA.champ=cur[0].w;SEA.phase='done';return}po.r++}
function simRound(){const cur=SEA.po.rounds[SEA.po.r];for(const g of cur)if(!g.w){const[sa,sb]=simScore(TM[g.a],TM[g.b]);Object.assign(g,{sa,sb,w:sa>sb?g.a:g.b});poll(g.a,g.b,sa,sb)}advancePO();saveSea()}
function poHub(){ensurePoll();const po=SEA.po,me=SEA.team,mt=TM[me];
 if(SEA.phase==='done'&&!SEA.logged){const lost=po.rounds.findIndex(r=>r.some(g=>(g.a===me||g.b===me)&&g.w&&g.w!==me)),inP=Object.values(po.seeds).some(x=>x.includes(me));
  HIST.push({team:me,rec:`${SEA.rec[me].w}–${SEA.rec[me].l}`,finish:SEA.champ===me?'Won the national title':!inP?'Missed the playoff':`Lost in the ${RND[lost].toLowerCase()}`,champ:SEA.champ,d:today()});SEA.logged=1;persist()}
 if(SEA.phase==='done'){const ch=TM[SEA.champ],won=SEA.champ===me;if(won){boom([mt.p,mt.s,'#ffe14d','#fff']);sfx.td(mt.id)}say(won?`${esc(mt.n.toUpperCase())} ARE NATIONAL CHAMPIONS!`:`${esc(ch.n.toUpperCase())} WIN THE NATIONAL TITLE.`)}
 const inPO=Object.values(po.seeds).some(s=>s.includes(me)),cur=SEA.phase==='done'?null:po.rounds[po.r],mine=cur&&cur.find(g=>!g.w&&(g.a===me||g.b===me)),alive=inPO&&(SEA.phase==='done'?SEA.champ===me:!po.rounds.some(r=>r.some(g=>g.w&&(g.a===me||g.b===me)&&g.w!==me)));
 const mg=g=>`<div class="mg${g.a===me||g.b===me?' me':''}">${[['a','sa'],['b','sb']].map(([k,s])=>`<div class="${g.w===g[k]?'wn':''}"><span>${rk(g[k])}${esc(TM[g[k]].n)}</span><span>${g.w?g[s]:''}</span></div>`).join('')}</div>`;
 P.innerHTML=`<h2>${SEA.phase==='done'?(SEA.champ===me?'National champions!':'Season over'):RND[po.r]}</h2>
 <p class="sub">${SEA.phase==='done'?`${esc(TM[SEA.champ].n)} won it all.${SEA.champ===me?' Total domination.':' Run it back next season.'}`:!inPO?`${esc(mt.n)} missed the top 4. Watch the playoff play out.`:alive?'Win and advance. Lose and your season is over.':'You were knocked out. Sim the rest to see who wins it all.'}</p>
 ${mine&&savedG?`<div class="card"><b>Game in progress</b><p class="note">${savedG.me}–${savedG.them} vs ${esc(TM[savedG.opp].n)}</p><div class="row"><button class="btn go" data-a="resume">Resume game</button></div></div>`:mine?`<div class="card"><div class="vs">${hm(mt)}<b>${esc(mt.n)}</b><span class="ps" style="font-size:12px">VS</span>${hm(TM[mine.a===me?mine.b:mine.a])}<b>${rk(mine.a===me?mine.b:mine.a)}${esc(TM[mine.a===me?mine.b:mine.a].n)}</b></div><p class="clk">Play clock this game: <b>${clockFor(mine.a===me?mine.b:mine.a)} seconds</b> per question.</p><div class="row" style="margin-top:12px"><button class="btn go" data-a="poplay">Play ${RND[po.r].toLowerCase()} game</button><button class="btn dk" data-a="pb">Playbook</button></div></div>`:SEA.phase!=='done'?`<div class="row"><button class="btn go" data-a="sim">Sim ${RND[po.r].toLowerCase()}</button></div>`:''}
 ${po.rounds.map((r,i)=>`<div class="lab">${RND[i]}</div><div class="br">${r.map(mg).join('')}</div>`).join('')}
 <div class="lab">Final regular season standings</div>${standHTML()}
 <div class="row" style="margin-top:18px">${SEA.phase==='done'?'<button class="btn go" data-a="newsea">New season</button>':''}<button class="btn dk" data-a="results">Results</button><button class="btn dk" data-a="title">Main menu</button></div>`}

/* ---------- game ---------- */
function resume(){G=savedG;savedG=null;atk++;attracting=false;scrollTo(0,0);sfx.whistle();GD.night=!!G.night;const pd=G.pending;if(G.phase==='toss'||G.phase==='kr')return toss();
 if(pd){G.pending=null;return pd.t==='end'?endGame():newDrive(pd.y,'GAME RESUMED.')}
 if(G.phase==='pat')return pat();if(G.phase==='def')return G.dq>=3?tally():show('Defense',`Game resumed. ${G.stops} of ${G.dq} stops so far.`,'Next snap',defSnap);callPlay()}
function startGame(opp,kind){savedG=null;pbpClear();const clk=clockFor(opp);scrollTo(0,0);atk++;attracting=false;G={opp,kind,clk,q:1,len:SEA.len,len0:SEA.len,me:0,them:0,streak:0,best:0,right:0,total:0,stats:{},phase:'toss'};
 if(kind==='practice'){G.until=Date.now()+PRAC.minutes*60000;G.len=G.len0=Infinity;PRAC.xp=0}
 // Home and away, day or night. The title game is at a neutral site.
 const rk=rank(opp),mr=rank(SEA.team);G.home=kind==='season'?SEA.week%2===0:kind==='practice'?true:SEA.po&&SEA.po.r===2?null:(mr||99)<=(rk||99);
 G.night=kind!=='practice'&&(kind!=='season'||(!!rk&&rk<=10)||SEA.week===SEA.games-1);GD.night=G.night;sfx.whistle();toss()}
const homeSide=()=>G.home===false?'R':G.home===null?'':'L';
function dress(sc,side,type){sc.night=GD.night;
 if(side==='off'){if(type==='kick')crowdFor(sc,{down:0,kick:true});else if(G.phase==='off'){sc.dd={down:G.down,togo:G.fd-G.ball,goal:G.fd>=100};crowdFor(sc,{down:G.down,homeOnD:false,shakeMe:G.home===false,say:false})}}
 else{const big=G.dq===2;sc.crowdLv=big?1:.6;sc.chant=big&&G.home===true}
 return sc}
/* ---- coin toss and the opening kickoff ---- */
function toss(){const me=TM[SEA.team],op=TM[G.opp];G.phase='toss';hud();persist();scene=tossScene(me,op,homeSide());
 const site=G.home===null?'a neutral site':`${school(G.home===false?G.opp:SEA.team)}`;
 say(G.night?'UNDER THE LIGHTS TONIGHT!':'IT\'S GAME DAY!');announce(`Welcome to ${G.home===null?'the national championship':school(G.home===false?G.opp:SEA.team)+' football'}${G.night?', under the lights':''}. ${school(SEA.team)} versus ${school(G.opp)}.`);
 P.innerHTML=`<h2>Coin toss</h2><p class="sub">${G.night?'A night game under the lights. ':''}The captains meet at midfield at ${esc(site)}. ${G.home===false?'You are the visitors, so you call it.':'The visitors let you call it.'}</p>
 <div class="plays"><button class="play" data-a="toss" data-v="heads"><b>Heads</b></button><button class="play" data-a="toss" data-v="tails"><b>Tails</b></button></div>`}
async function doToss(call){const g0=G,res=Math.random()<.5?'heads':'tails',won=res===call;P.innerHTML='<p class="lab">The coin is in the air…</p>';announce(`${call} is the call.`);
 await flipCoin(scene,res);if(G!==g0)return;
 const t=won?`It's ${res}. You win the toss and take the ball.`:`It's ${res}. ${esc(TM[G.opp].n)} win the toss and defer to the second half. You receive.`;
 ban(won?'YOU WIN THE TOSS':'THEY DEFER',won?'#ffe14d':'#fff');announce(won?`It is ${res}. ${school(SEA.team)} wins the toss and will receive.`:`It is ${res}. ${school(G.opp)} wins the toss and defers. ${school(SEA.team)} will receive.`);
 P.innerHTML=`<h2>${won?'You won the toss!':'They deferred'}</h2><p class="sub">${t}</p><p class="sub"><b>Opening kickoff:</b> answer the warm-up question to set up your return. Right and fast breaks a big one. A rushed wrong answer draws a block-in-the-back flag.</p><div class="row"><button class="btn go" data-a="kr" id="nx">Kickoff!</button></div>`;$('#nx').focus({preventScroll:true})}
function openingKick(){G.phase='kr';hud();persist();const me=TM[SEA.team],op=TM[G.opp];const hs=homeSide();
 scene=kickScene({rec:hs==='R'?away(me):home(me),kick:hs==='R'?home(op):away(op),L:me,R:op,recDir:1,home:hs});say('KICKOFF! RETURN TEAM, GET READY.');ask('kr')}
// After a score: a quick kickoff with no question, usually a touchback
async function autoKick(recUser){const me=TM[SEA.team],op=TM[G.opp],hs=homeSide(),g0=G;
 const sc=kickScene({rec:recUser?(hs==='R'?away(me):home(me)):(hs==='R'?home(op):away(op)),kick:recUser?(hs==='R'?home(op):away(op)):(hs==='R'?away(me):home(me)),L:me,R:op,recDir:recUser?1:-1,home:hs});
 scene=sc;P.innerHTML='<p class="lab">Kickoff…</p>';crowdOn(.7);const tb=Math.random()<.6,spotY=tb?25:R(18,30);
 await kickoffAnim(sc,{spot:spotY,touchback:tb,team:recUser?SEA.team:G.opp});crowdOff();sfx.whistle();return G===g0}
const usScene=type=>dress(makeScene({home:homeSide(),avOff:myAv(),off:home(TM[SEA.team]),def:away(TM[G.opp]),d:1,x0:wx(type==='kick'&&G.phase==='pat'?97:G.ball),type,L:TM[SEA.team],R:TM[G.opp],los:wx(G.phase==='pat'?97:G.ball),fd:G.phase==='off'?wx(G.fd):null}),'off',type);
const themScene=type=>dress(makeScene({home:homeSide(),avDef:myAv(),off:away(TM[G.opp]),def:home(TM[SEA.team]),d:-1,x0:wx(G.rb),type,L:TM[SEA.team],R:TM[G.opp],los:wx(G.rb),fd:null}),'def');
function newDrive(y,msg){G.pending=null;G.phase='off';G.ball=y;G.down=1;G.bombRun=0;G.runRun=0;G.pa=0;G.fd=Math.min(y+10,100);say(msg);callPlay()}
// The handful of plays that fit this down and distance (public/plays.js), as buttons. Shared with league games.
function playCards(down,toGo,y,runRun,bombRun,btn){const Q={run:'Easy question. Miss = stuffed.',pass:'Medium question. Miss = sacked.',bomb:"Hard question. Answer before the white line on the clock or it's broken up. Miss = picked off!"};
 const ex=b=>b==='pass'&&runRun>=1?' <b>Play-action: +4 yds after a run!</b>':b==='bomb'?(bombRun>=1?` <b>Defense is playing deep: ${3*bombRun} s less.</b>`:runRun>=2?' <b>Defense crept up: +8 yds and more time.</b>':''):'';
 return PLAYS.suggest(down,toGo,y).map((id,i)=>{const p=PLAYS.get(id);return btn(id,esc(p.n),p.yds==='TD'?'TD':p.yds+' yds',`${i===0?"<b>Coach's pick.</b> ":''}${esc(p.tip)} ${Q[p.base]}${ex(p.base)}`)}).join('')}
const play=(v,n,y,s)=>`<button class="play" data-a="call" data-v="${v}"><b>${n}</b><span class="y">${y}</span><small>${s}</small></button>`;
function callPlay(){hud();persist();scene=usScene('pass');const four=G.down===4,fg=four&&G.ball>=60;if(G.down>=3)announce(`${G.down===3?'Third':'Fourth'} down, ${G.fd>=100?'goal to go':sayNum(G.fd-G.ball)+' to go'}.`);
 P.innerHTML=`<h2>${ord(G.down)} &amp; ${G.fd>=100?'goal':G.fd-G.ball}</h2><p class="sub">Ball on the ${spot(G.ball).toLowerCase()}. ${four?'Last down: go for it, kick, or punt.':'Call your play.'} Play clock: <b>${G.clk||20} seconds</b>${rank(G.opp)?` against #${rank(G.opp)} ${esc(TM[G.opp].n)}`:''}.${G.streak>=3?' You are ON FIRE: yards × 1.5!':''}</p>
 <div class="plays">${playCards(G.down,G.fd-G.ball,G.ball,G.runRun,G.bombRun,play)}
 ${fg?`<button class="play alt" data-a="call" data-v="fg"><b>Field goal</b><span class="y">3 pts</span><small>${100-G.ball+17}-yard try. Medium question.</small></button>`:''}${four?`<button class="play alt" data-a="call" data-v="punt"><b>Punt</b><small>No question. Give it away and play defense.</small></button>`:''}</div>`}
const LBL={kr:'Kickoff return',run:'Run play',pass:'Pass play',bomb:'Deep bomb',fg:'Field goal',kick:'Extra point',two:'2-point try',def:'Defense'};
let last='';
async function ask(mode){if(innerWidth<1000)scrollTo(0,0);const tier={kr:'easy',run:'easy',pass:'med',bomb:'hard',fg:'med',kick:'easy',two:'hard',def:'any'}[mode];
 let q,key;
 if(G.kind==='practice'){
   if(Date.now()>=G.until)return endPractice();
   const game=G;game.loading=true;
   P.innerHTML='<p class="lab">Calling the play…</p>';
   try{
     const result=await drillApi({subject:SEA.subjects[0],mode:'scrimmage',play:mode});
     if(game!==G)return;
     q=result.q;key=result.key;
   }catch(e){
     if(game!==G)return;
     if(CLASS){game.loading=false;return show('Play interrupted','Could not get the next question. Check your connection.','Try again',()=>ask(mode))}
     toast('Practice offline. This play won’t earn XP.');
   }
   game.loading=false;
   if(Date.now()>=game.until)return endPractice();
 }
 q=q||QB.make(pick(subs()),PROG.tierFor(tier,MYDIFF),last);last=q.cat;
 const ck=Math.max(6000,PROG.clockFor(G.clk||20,MYDIFF)*1000-(mode==='bomb'?3000*Math.max(0,(G.bombRun||1)-1):0)),lim=ck+(q.kind==='ord'?ck:0),t0=performance.now()+700;
 G.cur={mode,q,key,t0,lim,done:0};G.sel=[];scene.lt0=t0;scene.ld=lim;setTimeout(()=>{if(G&&G.cur&&G.cur.q===q&&!G.cur.done){scene.mode='live';sfx.hut();crowdOn()}},650);
 let ui='';
 if(q.kind==='mc')ui=`<div class="choices${q.txt?' one':''}">${q.choices.map((h,i)=>`<button class="ch${q.txt?' txt':''}" data-a="ch" data-i="${i}"><span class="k">${i+1}</span><span>${h}</span></button>`).join('')}</div>`;
 if(q.kind==='cmp')ui=`<div class="choices" style="grid-template-columns:repeat(3,minmax(0,1fr))">${['<','=','>'].map(s=>`<button class="ch sym" data-a="cmp" data-v="${s}"><span>${esc(s)}</span></button>`).join('')}</div>`;
 if(q.kind==='ord')ui=`<div class="lab">Your order</div><div class="slots" id="slots"></div><div class="chips" id="chips"></div><button class="btn go" data-a="check" id="chk" disabled>Snap it</button>`;
 const show=q.kind==='cmp'?`<div class="cmp">${q.a.h}<span class="blank">?</span>${q.b.h}</div>`:q.kind==='ord'||!q.show?'':`<div>${q.show}</div>`;
 P.innerHTML=`<span class="tag">${LBL[mode]} · ${esc(CAT[q.cat]||'Study')}</span><div class="clock"><i id="ck"></i>${mode==='bomb'?`<b class="cut" style="left:${(1-(G.pa>=2?RULES.DEEP_PA:RULES.DEEP))*100}%" title="Deep ball: answer before the bar reaches this line"></b>`:''}</div>${mode==='bomb'?`<p class="note">Deep ball: answer before the bar reaches the white line, or it's broken up.</p>`:''}<p class="qp">${q.prompt}</p>${show?`<div class="show">${show}</div>`:''}${ui}<div id="fbx"></div>`;
 if(q.kind==='ord')drawOrd(); mountPlayCard(mode,G.cur)}
function drawOrd(){const q=G.cur.q,n=q.items.length;
 $('#slots').innerHTML=G.sel.length?G.sel.map((i,k)=>`${k?'<span class="lt">&lt;</span>':''}<button class="chip" data-a="slot" data-i="${k}">${q.items[i].h}</button>`).join(''):'<span class="note">Tap the smallest first…</span>';
 $('#chips').innerHTML=q.items.map((it,i)=>`<button class="chip" data-a="chip" data-i="${i}" ${G.sel.includes(i)||G.cur.done?'disabled':''}>${it.h}</button>`).join('');$('#chk').disabled=G.sel.length!==n||!!G.cur.done}
async function finish(ok,el,timeout){const c=G&&G.cur;if(!c||c.done)return;c.done=1;const g0=G,q=c.q,ms=performance.now()-c.t0;scene.mode='out';
 if(c.key){
   const value=timeout?null:q.kind==='ord'?[...G.sel]:q.kind==='mc'?+el.dataset.i:el.dataset.v;
   G.grading=true;
   P.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
     const result=await drillApi({key:c.key,value});
     if(G!==g0)return;
     Object.assign(q,result.solution);ok=result.ok;PRAC.xp+=result.earned;
     if(!CLASS)LG.training=result.report; c.earned=result.earned;
   }catch(e){
     if(G!==g0)return;
     G.grading=false; crowdOff();
     return show('Play interrupted','Could not confirm this answer. Try a fresh question.','Try again',()=>ask(c.mode));
   }
   G.grading=false;
 }
 P.querySelectorAll('[data-a=ch],[data-a=cmp]').forEach(b=>{b.disabled=true;if((q.kind==='mc'&&+b.dataset.i===q.ans)||(q.kind==='cmp'&&b.dataset.v===q.ans))b.classList.add('ok')});if(el&&!ok)el.classList.add('no');if(q.kind==='ord')drawOrd();
 for(const s of [G.stats,SEA.stats]){const st=s[q.cat]||(s[q.cat]=[0,0]);st[1]++;if(ok)st[0]++}
 G.total++;if(ok){G.right++;G.streak++;G.best=Math.max(G.best,G.streak);sfx.good()}else{G.streak=0;sfx.bad()}
 const picked=q.kind==='mc'&&el?q.choices[+el.dataset.i]:q.kind==='cmp'&&el?esc(el.dataset.v):q.kind==='ord'&&!timeout?G.sel.map(i=>q.items[i].h).join(' &lt; '):null;
 const f=clamp(ms/c.lim,0,1),r=resolve(ok,ok&&ms<(q.kind==='ord'?15000:6000),f,!!timeout);$('#fbx').innerHTML='<p class="lab">Play is live…</p>';
 await r.anim();crowdOff();sfx.whistle();if(G!==g0)return;hud();if(!ok)openWork(q,picked,timeout);
 $('#fbx').innerHTML=`<div class="fb${ok&&!r.flag?'':' bad'}"><h3>${timeout&&!r.flag?'Too slow!':r.h}</h3><p class="out">${r.t}</p><div class="clip"><b>Coach's clipboard ${c.key&&!CLASS?'· +'+c.earned+' XP':''}</b>${q.why}</div><button class="btn go" data-a="next" id="nx">${r.btn||'Next play'}</button></div>`;
 G.next=r.next;if(r.flag)G.pens=(G.pens||0)+1;$('#nx').focus({preventScroll:true});if(innerWidth>=1000)$('#nx').scrollIntoView({block:'nearest'})}
function resolve(ok,fast,f=.5,none=false){const m=G.cur.mode,sc=scene,me=TM[SEA.team],cols=[me.p,me.s,'#ffe14d','#fff'],num=myAv().num;
 const td_=async()=>{ban('TOUCHDOWN!','#ffe14d');sfx.td(SEA.team);boom(cols);refSignal(sc,'td',2600);announce(`Touchdown, ${school(SEA.team)}!`);await wait(1200)};
 const flagRes=(e,t,extra)=>Object.assign({h:`Flag: ${e.n}`,t:`${e.why} ${t||RULES.call(e)}`,flag:e},extra);
 // Opening kickoff return
 if(m==='kr'){let spotY,td=false,flag=null;
  if(none)spotY=R(8,12);else if(!ok)spotY=R(12,20);else if(f<RULES.QUICK){spotY=R(35,48);td=f<.15&&Math.random()<.12}else spotY=R(25,34);
  if(!ok&&!none&&f<RULES.RUSH){spotY=R(24,30);flag={key:'ibb',n:RULES.PEN.ibb.n,sig:'push',why:RULES.PEN.ibb.why,yds:-10,call:`${RULES.PEN.ibb.n}. Ten yards from the end of the return.`}}
  const end=flag?spotY-10:spotY;if(td)G.me+=6;
  const anim=async()=>{await kickoffAnim(sc,{spot:spotY,td,team:SEA.team});if(td)boom(cols);if(flag)await flagSequence(sc,flag,wx(spotY),num)};
  if(td){say(`KICKOFF RETURN TOUCHDOWN, ${esc(me.n.toUpperCase())}!`);return{h:'Return touchdown!',t:'You took the opening kick all the way back! Now the extra point.',btn:'Extra point',next:pat,anim}}
  if(flag)return flagRes(flag,`Ten yards back from the end of the return: you start at the ${end}.`,{next:()=>newDrive(end,`${esc(me.id)} BALL AT THE ${end}.`),btn:'First play',anim});
  const h=none?'Pinned deep':!ok?'Short return':spotY>=35?'Big return!':'Solid return';
  return{h,t:none?'Nobody called for the ball and it bounced around. You start deep in your own end.':!ok?`Tackled at the ${end}.`:`Returned to the ${end}${spotY>=35?': great field position!':'.'}`,next:()=>newDrive(end,`${esc(me.id)} BALL AT THE ${end}.`),btn:'First play',anim}}
 if(m==='run'||m==='pass'||m==='bomb'){const J=RULES.soloOff(m,ok,f,none);
  // A guess or a timeout: the play never happens
  if(J.pre){const e=RULES.enforce(J.pre,G.ball,G.fd,G.down);G.ball=e.y;G.fd=e.fd;G.down=e.down;say(`FLAG! ${e.n.toUpperCase()}.`);
   return flagRes(e,'',{next:callPlay,anim:async()=>{await preSnapAnim(sc,J.pre);await flagSequence(sc,e,sc.x0,num)}})}
  // The deep ball needs time to develop: a right answer still has to come in the first half of the clock
  const cut=G.pa>=2?RULES.DEEP_PA:RULES.DEEP;
  if(ok&&m==='bomb'&&f>cut){G.down++;say('BROKEN UP! THE SAFETY GOT THERE IN TIME.');const anim=async()=>{await incAnim(sc);ban('BROKEN UP','#ff6060');announce('Pass broken up. Incomplete.');refSignal(sc,'inc',2200);await wait(900)};
   const lim=G.cur.lim/1000,t=`Your answer was right, but it took ${(f*lim).toFixed(1)} s. A deep ball needs an answer before the white line on the clock (${(cut*lim).toFixed(1)} s), or the safety gets there first. Call a run or a pass when a question looks tough.`;
   if(G.down>4)return{h:'Right, but too slow: broken up',t:t+' Turnover on downs.',next:defense,btn:'Play defense',anim};return{h:'Right, but too slow: broken up',t:`${t} ${ord(G.down)} down next.`,next:callPlay,anim}}
  if(ok){let g=R(...{run:[4,7],pass:[10,18],bomb:[30,45]}[m]);const notes=[];{const a=PLAYS.adjust(G.call,g,{y:G.ball,toGo:G.fd-G.ball});g=a.gain;if(a.note)notes.push(a.note)}if(fast&&!J.bonus){g+=3;notes.push('+3 speed burst')}if(m==='pass'&&G.pa>=1){g+=4;notes.push('play-action +4')}if(m==='bomb'&&G.pa>=2){g+=8;notes.push('defense crept up +8')}if(G.streak>=4){g=Math.round(g*1.5);notes.push('on fire × 1.5')}
   const from=G.ball;G.ball=Math.min(100,G.ball+g);g=G.ball-from;const td=G.ball>=100,ex=notes.length?` (${notes.join(', ')})`:'';
   const fn=m==='run'?runAnim:catchAnim;
   if(td){G.me+=6;say(`TOUCHDOWN ${esc(me.n.toUpperCase())}! ${g} YARDS!`);return{h:'Touchdown!',t:`${g}-yard score${ex}. Now the extra point.`,btn:'Extra point',next:pat,anim:async()=>{await fn(sc,g,true);await td_()}}}
   // So fast the defense fouled trying to catch up: 15 more yards and a first down
   let bonus=null;if(J.bonus){bonus=RULES.enforce(J.bonus,G.ball,G.fd,G.down);G.ball=bonus.y;G.fd=bonus.fd;G.down=1}
   const first=!!bonus||G.ball>=G.fd;say(`${m==='run'?'HE FINDS A HOLE':'CAUGHT'} FOR ${g} YARDS!${bonus?' AND A FLAG ON THEM!':''}`);
   if(!bonus){if(first){G.down=1;G.fd=Math.min(G.ball+10,100)}else G.down++}
   const anim=async()=>{await fn(sc,g,false);ban(first&&!bonus?'FIRST DOWN!':`+${g} YDS`,first?'#ffe14d':'#fff');announce(callPlayText({kind:'gain',gain:g,play:m,first:first&&!bonus}));if(first&&!bonus)refSignal(sc,'first',2200);await wait(900);if(bonus)await flagSequence(sc,bonus,sc.ball.x,null)};
   if(bonus)return{h:`+${g} yards, and a flag on them!`,t:`Gain of ${g}${ex}. Then ${bonus.n.toLowerCase()}: ${bonus.why} ${RULES.call(bonus)}`,next:callPlay,anim};
   if(first)return{h:'First down!',t:`Gain of ${g}${ex}. Move the chains.`,next:callPlay,anim};
   if(G.down>4)return{h:`+${g} yards`,t:`Gain of ${g}${ex}, but short. Turnover on downs.`,next:defense,btn:'Play defense',anim};
   return{h:`+${g} yards`,t:`Gain of ${g}${ex}. ${ord(G.down)} down next.`,next:callPlay,anim}}
  // A wrong answer can draw a flag instead of a sack or a stuff
  if(J.swap){const e=RULES.enforce(J.swap,G.ball,G.fd,G.down);G.ball=e.y;G.fd=e.fd;G.down=e.down;say(`FLAG! ${e.n.toUpperCase()}.`);
   const anim=async()=>{await (J.swap==='holdO'?stuffAnim:incAnim)(sc);await flagSequence(sc,e,sc.x0,num)};
   return flagRes(e,'',G.down>4?{next:defense,btn:'Play defense',anim}:{next:callPlay,anim})}
  if(m==='bomb'){say('INTERCEPTED! THE SAFETY JUMPED THE ROUTE.');return{h:'Intercepted!',t:'The deep ball got picked off. Defense, you are up.',next:defense,btn:'Play defense',anim:async()=>{await intAnim(sc);ban('INTERCEPTED!','#ff6060');announce('Intercepted!');refSignal(sc,'first',2400,-sc.d);await wait(900)}}}
  const run=m==='run',loss=run?2:5;G.ball=Math.max(1,G.ball-loss);G.down++;say(run?'STUFFED AT THE LINE!':'SACKED! THE PASS RUSH GOT HOME.');
  const anim=async()=>{await (run?stuffAnim:sackAnim)(sc);ban(run?'STUFFED!':'SACKED!','#ff6060');announce(run?'Stopped at the line.':`Sacked! Loss of ${sayNum(loss)}.`);await wait(900)};
  if(G.down>4)return{h:run?'Stuffed!':'Sacked!',t:`Loss of ${loss}. Turnover on downs.`,next:defense,btn:'Play defense',anim};
  return{h:run?'Stuffed!':'Sacked!',t:`Loss of ${loss} yards. ${ord(G.down)} down next.`,next:callPlay,anim}}
 if(m==='fg'||m==='kick'||m==='two'){const J=RULES.soloOff(m,ok,f,none);
  if(J.pre){const e=RULES.enforce(J.pre,m==='fg'?G.ball:97,101,4);if(m==='fg')G.ball=e.y;e.call=`${e.n}. ${cap1(sayNum(Math.abs(e.yds)))} yard penalty. Kick it again.`;say(`FLAG! ${e.n.toUpperCase()}.`);
   return flagRes(e,`Back ${Math.abs(e.yds)} yards. Try it again.`,{btn:'Try again',next:()=>{scene=usScene(m==='two'?'pass':'kick');ask(m)},anim:async()=>{await preSnapAnim(sc,J.pre);await flagSequence(sc,e,sc.x0,num)}})}
  const pts={fg:3,kick:1,two:2}[m];if(ok)G.me+=pts;say(ok?`IT'S GOOD! +${pts}`:'NO GOOD!');
  const anim=m==='two'?async()=>{if(ok){await catchAnim(sc,4,true);ban('2 POINTS!','#ffe14d');sfx.td(SEA.team)}else{await sackAnim(sc);ban('NO GOOD','#ff6060')}refSignal(sc,ok?'td':'inc',2200);announce(callPlayText({kind:ok?'pat':'patmiss',play:'two'}));await wait(900)}:async()=>{await kickAnim(sc,ok);ban(ok?"IT'S GOOD!":'NO GOOD!',ok?'#ffe14d':'#ff6060');refSignal(sc,ok?'td':'inc',2200);announce(callPlayText({kind:m==='fg'?(ok?'fg':'fgmiss'):(ok?'pat':'patmiss')}));if(ok){cheer(m==='fg'?.8:.5);if(m==='fg')setTimeout(()=>fightSong(SEA.team),600)}await wait(900)};
  return{h:ok?`+${pts} point${pts>1?'s':''}`:'No good',t:ok?'Points on the board.':'Nothing this time.',next:ok?kickThenDefense:defense,btn:'Play defense',anim}}
 if(m==='def'){const runP=sc.type==='run',J=RULES.soloDef(ok,f,none,runP),their=100-G.rb;G.dq++;
  // A guess, a timeout, or some misses draw a flag on your defense: their yards, and the snap counts against you
  if(J.pre||(!ok&&J.swap)){const key=J.pre||J.swap,e=RULES.enforce(key,their,101,1);G.rb=100-e.y;say(`FLAG ON YOUR DEFENSE: ${e.n.toUpperCase()}.`);
   const anim=async()=>{if(J.pre)await preSnapAnim(sc,key);else if(runP)await runAnim(sc,4,false);else await incAnim(sc);await flagSequence(sc,e,sc.x0,num)};
   return flagRes(e,`${cap1(sayNum(Math.abs(e.yds)))} yards for them, and the snap counts against you. Defense: ${G.stops} of ${G.dq} stops.`,{next:G.dq<3?defSnap:tally,btn:G.dq<3?'Next snap':'See result',anim})}
  if(ok){G.stops++;const pickOff=G.stops===3&&G.dq===3;let hold=null;if(J.bonus){hold=RULES.enforce('holdO',their,101,1);G.rb=100-hold.y}
   say(pickOff?'PICKED OFF! YOUR DEFENSE TAKES IT AWAY!':runP?'STUFFED! WHAT A STOP!':'SACK! YOUR D GOT HOME!');
   return{h:pickOff?'Interception!':hold?'Stop, and a flag on them!':'Stop!',t:`Defense: ${G.stops} of ${G.dq} stops.${hold?` Your rush was so quick their lineman held: ${RULES.call(hold)} That pushes them back, out of field goal range if they stall.`:''}`,next:G.dq<3?defSnap:tally,btn:G.dq<3?'Next snap':'See result',
    anim:async()=>{await (pickOff?intAnim:runP?stuffAnim:sackAnim)(sc);ban(pickOff?'INTERCEPTED!':runP?'STUFFED!':'SACK!','#ffe14d');announce(pickOff?'Intercepted!':runP?'Stopped at the line!':'Sacked!');if(pickOff){sfx.td(SEA.team);boom(cols);refSignal(sc,'first',2400,-sc.d)}await wait(900);if(hold)await flagSequence(sc,hold,sc.x0,null)}}}
  let g=Math.min(R(15,25),G.rb-1);const td=G.dq===3&&G.stops===0;if(td)g=G.rb;G.rb-=g;say(td?'TOUCHDOWN, '+esc(TM[G.opp].n.toUpperCase())+'.':`THEY PICK UP ${g} YARDS.`);
  return{h:td?'They scored':'Big gain for them',t:`Defense: ${G.stops} of ${G.dq} stops.`,next:G.dq<3?defSnap:tally,btn:G.dq<3?'Next snap':'See result',anim:async()=>{await (runP?runAnim:catchAnim)(sc,g,td);ban(td?'TOUCHDOWN':`+${g} YDS`,'#ff6060');announce(td?`Touchdown, ${school(G.opp)}.`:`They pick up ${sayNum(g)}.`);if(td)refSignal(sc,'td',2200);await wait(900)}}}}
const cap1=s=>s[0].toUpperCase()+s.slice(1);
async function kickThenDefense(){if(await autoKick(false))defense()}
function pat(){G.phase='pat';hud();persist();scene=usScene('kick');P.innerHTML=`<h2>Extra point</h2><p class="sub">Play it safe or go big?</p><div class="plays">
 <button class="play" data-a="call" data-v="kick"><b>Kick it</b><span class="y">+1</span><small>Easy question.</small></button><button class="play" data-a="call" data-v="two"><b>Go for two</b><span class="y">+2</span><small>Hard question.</small></button></div>`}
function defense(){G.phase='def';G.dq=0;G.stops=0;G.rb=75;hud();persist();scene=themScene('pass');say(`${esc(TM[G.opp].n.toUpperCase())} BALL. DEFENSE, DIG IN!`);
 P.innerHTML=`<h2>Defense</h2><p class="sub">${esc(TM[G.opp].n)} have the ball. Answer right and your rushers get there. Three snaps:</p><div class="stats">
 <div><b>3/3</b>Interception, great field position</div><div><b>2/3</b>Stop, they punt</div><div><b>1/3</b>They kick a field goal</div><div><b>0/3</b>They score a touchdown</div></div><button class="btn go" data-a="def">Line up</button>`}
function defSnap(){hud();persist();scene=themScene(pick(['pass','pass','run']));ask('def')}
async function tally(){const s=G.stops,g0=G;let t,start=25;G.themBefore=G.them;
 if(s===3){t='Your defense picked it off. You start at their 40.';start=60}
 else if(s===2){t='Three and out. They punt it away.';scene=themScene('pass');say('THEY HAVE TO PUNT.');P.innerHTML='<p class="lab">Punt…</p>';await puntAnim(scene);sfx.whistle()}
 else if(s===1&&G.rb>=40){t='Too far for a field goal. They punt it away.';scene=themScene('pass');say('OUT OF RANGE. THEY PUNT.');P.innerHTML='<p class="lab">Punt…</p>';await puntAnim(scene);sfx.whistle()}
 else if(s===1){G.them+=3;t='They settle for a field goal.';announce(`${school(G.opp)} field goal is good.`);scene=themScene('kick');say('THEY KICK A FIELD GOAL.');P.innerHTML='<p class="lab">Kick…</p>';await kickAnim(scene,true);ban("IT'S GOOD",'#ff6060');sfx.whistle();await wait(700)}
 else{G.them+=7;t='They scored a touchdown (and the extra point).';announce(`Touchdown, ${school(G.opp)}.`)}
 const scored=G.them>g0.themBefore;
 if(G!==g0)return;G.q++;hud();
 if(G.q>G.len){if(G.me===G.them){G.len++;G.pending={t:'drive',y:start};return show('Tied up!',`${t} Overtime: one more possession each.`,'Start overtime',()=>newDrive(start,'OVERTIME!'))}G.pending={t:'end'};return show('Final whistle',t,'See final',endGame)}
 const half=G.len0===4&&G.q===3;G.pending={t:'drive',y:start};const go=async()=>{if(scored&&!(await autoKick(true)))return;newDrive(start,`${esc(TM[SEA.team].id)} BALL ON THE ${spot(start)}.`)};
 if(half)return halftime(t,start);show(`End of Q${G.q-1}`,t,'Next drive',go)}
function halftime(t,start){const me=TM[SEA.team],op=TM[G.opp];scene=makeScene({off:home(me),def:away(op),d:1,x0:wx(50),type:'pass',L:me,R:op,los:null,fd:null,home:homeSide()});scene.night=GD.night;bandOn(scene,[me.p,me.s,'#f4f4f4']);
 sfx.whistle('long');announce(`That's halftime. ${school(SEA.team)} ${G.me}, ${school(G.opp)} ${G.them}.`);const sc=scene;setTimeout(()=>{if(scene===sc)fightSong(SEA.team)},2600);setTimeout(()=>{if(scene===sc)fightSong(G.opp)},14000);
 const acc=G.total?Math.round(G.right/G.total*100):0,rows=Object.entries(G.stats).filter(([k,v])=>v[1]>=2).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]),w=rows[0];
 G.next=async()=>{if(await autoKick(true))newDrive(start,'SECOND HALF!')};hud();persist();
 P.innerHTML=`<h2>Halftime</h2><p class="sub">${t} The band takes the field.</p><div class="stats"><div><b>${G.me}–${G.them}</b>Score</div><div><b>${acc}%</b>First-half accuracy</div><div><b>${G.pens||0}</b>Flags on you</div></div>
 <p class="sub"><b>Halftime adjustment:</b> ${w&&w[1][0]/w[1][1]<1?`review <b>${esc(CAT[w[0]]||'your study pack')}</b> (${w[1][0]} of ${w[1][1]} right so far).`:'no weak spots. Keep it rolling!'}${(G.pens||0)>=2?' And slow down: rushed guesses are drawing flags.':''}</p>
 <div class="row"><button class="btn go" data-a="next" id="nx">Second half</button><button class="btn dk" data-a="pb">Playbook</button></div>`;$('#nx').focus({preventScroll:true})}
function show(h,t,btn,next){G.next=next;hud();persist();P.innerHTML=`<h2>${h}</h2><p class="sub">${t}</p><div class="row"><button class="btn go" data-a="next" id="nx">${btn}</button><button class="btn dk" data-a="pb">Playbook</button></div>`;$('#nx').focus({preventScroll:true})}
function endGame(){reportGame(G.right||0,G.total||0,G.me>G.them);if(G.kind==='practice')return endPractice();const g=G,me=TM[SEA.team],op=TM[g.opp],win=g.me>g.them;G.phase='over';hud();savedG=null;
 (SEA.log=SEA.log||[]).push({k:g.kind==='season'?`Week ${SEA.week+1}`:RND[SEA.po.r],o:op.id,me:g.me,them:g.them,right:g.right,total:g.total,d:today()});
 SEA.prev=ranks();if(g.kind==='season'){record(me.id,op.id,g.me,g.them);SEA.res.push({o:op.id,me:g.me,them:g.them});simWeek([me.id,op.id]);SEA.week++;if(SEA.week>=SEA.games)setupPO()}
 else{const m=SEA.po.rounds[SEA.po.r].find(x=>!x.w&&(x.a===me.id||x.b===me.id));const a=m.a===me.id;Object.assign(m,{sa:a?g.me:g.them,sb:a?g.them:g.me,w:win?me.id:op.id});poll(me.id,op.id,g.me,g.them);simRound()}
 saveSea();if(win){boom([me.p,me.s,'#ffe14d','#fff']);sfx.td(me.id)}else{sfx.whistle('long');sfx.bad()}announce(win?`That's the ball game! ${school(me.id)} wins, ${g.me} to ${g.them}.`:`That's the ball game. ${school(op.id)} wins, ${g.them} to ${g.me}.`,900);
 say(win?`FINAL: ${esc(me.n.toUpperCase())} WIN ${g.me}-${g.them}!`:`FINAL: ${esc(op.n.toUpperCase())} WIN ${g.them}-${g.me}.`);
 const acc=g.total?Math.round(g.right/g.total*100):0,rows=Object.entries(SEA.stats).map(([k,[r,t]])=>({k,r,t,p:r/t})).sort((a,b)=>a.p-b.p),weak=rows.filter(x=>x.t>=3&&x.p<.7).slice(0,2);
 P.innerHTML=`<h2>${win?'Victory!':'Tough loss'}</h2><div class="big">${g.me}–${g.them}</div>
 <div class="stats"><div><b>${acc}%</b>Accuracy (${g.right} of ${g.total})</div><div><b>${g.best}</b>Best streak</div><div><b>${SEA.rec[me.id].w}–${SEA.rec[me.id].l}</b>Season record</div></div>
 <h2 style="font-size:14px">Season scouting report</h2><p class="sub">${weak.length?`Study up on: <b>${weak.map(w=>CAT[w.k]).join(' and ')}</b>.`:'No weak spots yet. Test-ready!'}</p>
 <div class="bars">${rows.map(x=>`<div class="bar"><span>${CAT[x.k]||'Study pack'}</span><span class="tr"><i style="width:${Math.max(4,x.p*100)}%;background:${x.p>=.7?'var(--good)':x.p>=.4?'var(--hi)':'var(--bad)'}"></i></span><span>${x.r}/${x.t}</span></div>`).join('')}</div>
 <div class="row"><button class="btn go" data-a="hub">Continue</button><button class="btn dk" data-a="results">Results</button><button class="btn dk" data-a="pb">Playbook</button></div>`}

/* ---------- results (markdown) ---------- */
function md(){const L=['# Blitz Grade results',''];
 if(SEA){const me=TM[SEA.team],r=SEA.rec[me.id];L.push(`## Current season: ${me.n} (${CONF[me.c]})`,'',`- Record: ${r.w}–${r.l}`,`- Points: ${r.pf} scored, ${r.pa} allowed`,`- Where: ${SEA.phase==='season'?`week ${SEA.week+1} of ${SEA.games}`:SEA.phase==='playoff'?RND[SEA.po.r]:SEA.champ===me.id?'national champions':'season complete'}`,'');
  if(SEA.log&&SEA.log.length){L.push('| Game | Opponent | Score | Result | Questions right | Date |','|---|---|---|---|---|---|');for(const x of SEA.log)L.push(`| ${x.k} | ${TM[x.o].n} | ${x.me}–${x.them} | ${x.me>x.them?'W':'L'} | ${x.right}/${x.total} (${x.total?Math.round(x.right/x.total*100):0}%) | ${x.d} |`);L.push('')}
  const rows=Object.entries(SEA.stats).sort((x,y)=>x[1][0]/x[1][1]-y[1][0]/y[1][1]);if(rows.length){L.push('### Topic accuracy (weakest first)','','| Topic | Right | Tried | % |','|---|---|---|---|');for(const[k,[a,t]] of rows)L.push(`| ${CAT[k]||'Study pack'} | ${a} | ${t} | ${Math.round(a/t*100)}% |`);L.push('')}}
 if(HIST.length){L.push('## Past seasons','');for(const h of HIST)L.push(`- ${h.d}: ${TM[h.team].n}, ${h.rec}. ${h.finish}. Champion: ${TM[h.champ].n}.`);L.push('')}
 if(L.length<3)L.push('No games played yet.');return L.join('\n')}
function results(){scrollTo(0,0);P.innerHTML=`<h2>Results</h2><p class="sub">Saved automatically on this device after every game and every play, so refreshing the page won't wipe anything. You can also keep a copy as a Markdown (.md) file.</p>
 <div class="row"><button class="btn go" data-a="mdsave">Save .md file</button><button class="btn dk" data-a="mdcopy">Copy text</button><button class="btn dk" data-a="back">Back</button></div><p class="note" id="mdn" aria-live="polite"></p><pre class="md" id="mdpre"></pre>`;$('#mdpre').textContent=md()}


Object.assign(ACT,{
 conf:v=>{opt.conf=v;title()},team:v=>{opt.team=v;title()},games:v=>{opt.games=+v;title()},len:v=>{opt.len=+v;title()},clock:v=>{opt.clock=v;title()},
 subj:v=>{const i=opt.subjects.indexOf(v);i>=0?opt.subjects.splice(i,1):opt.subjects.push(v);if(!opt.subjects.length)opt.subjects=['math'];if(SEA){SEA.subjects=[...opt.subjects];persist()}title()},
 start:newSeason,hub:()=>hub(),solo:()=>title(),title:()=>homeScreen(),
 newsea:()=>{opt.team=SEA.team;opt.conf=TM[SEA.team].c;SEA=null;savedG=null;persist();title()},
 play:()=>startGame(SEA.sched[SEA.week],'season'),
 poplay:()=>{const m=SEA.po.rounds[SEA.po.r].find(x=>!x.w&&(x.a===SEA.team||x.b===SEA.team));startGame(m.a===SEA.team?m.b:m.a,'playoff')},
 sim:()=>{simRound();poHub()},resume:()=>resume(),results:()=>results(),back:()=>SEA?hub():homeScreen(),
 mdsave:()=>{download('blitz-grade-results.md',md(),'text/markdown');$('#mdn').textContent='Saved blitz-grade-results.md to your downloads.'},
 mdcopy:()=>navigator.clipboard.writeText(md()).then(()=>{$('#mdn').textContent='Copied. Paste it anywhere.'},()=>{$('#mdn').textContent='Copy was blocked. Select the text below instead.'}),
 call:v=>{if(G&&PLAYS.get(v)){G.call=v;v=PLAYS.baseOf(v)}else if(G&&['run','pass','bomb'].includes(v))G.call=null;if(G&&['run','pass','bomb'].includes(v)){G.pa=v==='run'?0:G.runRun||0;G.runRun=v==='run'?(G.runRun||0)+1:0;G.bombRun=v==='bomb'?(G.bombRun||0)+1:0}if(v==='punt'){const sc=scene;say(`${esc(TM[SEA.team].id)} PUNT IT AWAY.`);P.innerHTML='<p class="lab">Punt…</p>';crowdOn();puntAnim(sc).then(()=>{crowdOff();sfx.whistle();if(G)defense()});return}scene=usScene(v==='fg'||v==='kick'?'kick':v==='two'?'pass':v);ask(v)},
 def:()=>defSnap(),toss:v=>doToss(v),kr:()=>openingKick(),
 ch:(v,b)=>finish(+b.dataset.i===G.cur.q.ans,b),cmp:(v,b)=>finish(v===G.cur.q.ans,b),
 chip:(v,b)=>{G.sel.push(+b.dataset.i);drawOrd()},slot:(v,b)=>{if(!G.cur.done){G.sel.splice(+b.dataset.i,1);drawOrd()}},
 check:()=>finish(!G.cur.key&&G.sel.every((x,k)=>x===G.cur.q.ans[k])),
 next:()=>{if(G?.until&&Date.now()>=G.until)return endPractice();if(G&&G.next){const n=G.next;G.next=null;n()}},
});
