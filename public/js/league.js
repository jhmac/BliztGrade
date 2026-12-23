/* Friends league: joining, the league page, live head-to-head games, watching, challenges, avatars, practice */
const LKEY='mb-leagues';
const EMOTES=['Nice play!',"Let's go!",'GG','Ouch!','So close!','You got this!'];
let MY=ls(LKEY,[]),LG=null,LME=null,sock=null,HG=null,PRAC=null,lgTimer=0,SCR='',PICK=null,JOINCODE='',OPEN_RECAP=null,AVE=null;
const DAYS=new Set([0,1,2,3,4,5,6]);
const saveMy=()=>{try{localStorage.setItem(LKEY,JSON.stringify(MY))}catch(e){}};
const fmt=ms=>new Date(ms).toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const cd=ms=>{ms=Math.max(0,ms);const m=Math.round(ms/6e4),h=Math.floor(m/60),d=Math.floor(h/24);return d>=2?`${d} days`:h>=1?`${h} h ${m%60} min`:`${m} min`};
const pl=id=>LG&&LG.players.find(p=>p.id===id);
const pname=id=>{const p=pl(id);return p?esc(p.name):'?'};
const pav=(id,cls='av')=>{const p=pl(id);return p?avImg(p.team,p.av,cls):''};
const other=s=>s==='a'?'b':'a';
const LBL2={kr:'kickoff return',run:'run',pass:'pass',bomb:'deep bomb',fg:'field goal',kick:'extra point',two:'2-point try'};
function stopLeague(){clearInterval(lgTimer);lgTimer=0}
// Don't redraw the league page while someone is typing in it
const editing=()=>{const a=document.activeElement;return!!(a&&P.contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))||!!P.querySelector('.editing')};

/* ---------- live connection ---------- */
function sk(){if(sock)return sock;if(typeof io!=='function')return null;sock=io();
 sock.on('connect',()=>{if(LG&&LME)sock.emit('watch-league',{code:LG.code,token:LME.token});if(HG&&HG.gid&&['lobby','h2h','watch'].includes(SCR))joinGame(HG.gid,true)});
 sock.on('league-changed',()=>{if(SCR==='hub'&&!editing())refreshHub()});
 sock.on('online',ids=>{if(!LG)return;for(const p of LG.players)p.online=ids.includes(p.id);if(SCR==='hub'&&!editing())refreshHub()});
 sock.on('live',m=>{if(!LG)return;const g=LG.games.find(x=>x.id===m.gid);if(g){g.live=Object.assign(g.live||{},m);const el=$('#live-'+m.gid);if(el)el.textContent=`${m.score.a}–${m.score.b}`}});
 sock.on('challenge',m=>{if(!LG)return;if(m.to===LG.me){sfx.whistle('double');toast(`<b>${pname(m.from)}</b> challenged you! Check the league page.`,5000)}if(SCR==='hub')refreshHub()});
 sock.on('challenge-accepted',async m=>{if(!LG||(m.a!==LG.me&&m.b!==LG.me))return;await refreshLG();if(SCR==='hub'||SCR==='done')lgGame(m.gid);else toast('Challenge accepted. Return to your league to play.')});
 sock.on('kicked',()=>{if(!HG)return;HG=null;SCR='done';P.innerHTML='<h2>Opened somewhere else</h2><p class="sub">This game is now open on another screen.</p><button class="btn dk" data-a="lg-back">Back to league</button>'});
 sock.on('presence',p=>{if(!HG)return;HG.pres=p;if(SCR==='lobby')drawLobby();if(SCR==='h2h'&&HG.side){const o=other(HG.side);if(!p[o]&&!p.paused)say(`${pname(HG.g[o]).toUpperCase()} LOST CONNECTION…`)}const w=$('#wcount');if(w)w.textContent=p.watchers?`${p.watchers} watching`:''});
 sock.on('state',st=>{if(!HG)return;const was=HG.st&&HG.st.phase;HG.st=st;if(st.remaining!=null)HG.until=Date.now()+st.remaining;if(was==='half'&&st.phase==='call')HG.kickNext=true;if(st.phase==='toss'){SCR=HG.spec?'watch':'h2h';if(was!=='toss')h2Toss();return}if(st.phase==='half'){SCR=HG.spec?'watch':'h2h';if(was!=='half')h2HalfScene();return}if(HG.spec){SCR='watch';watchPhase()}else{SCR='h2h';h2Phase()}});
 sock.on('half',m=>{if(HG)h2Half(m)});
 sock.on('question',m=>{if(HG&&!HG.spec)h2Q(m)});
 sock.on('spec-q',m=>{if(HG&&HG.spec)watchQ(m)});
 sock.on('answered',m=>{if(!HG||m.side===HG.side)return;const h=$('#h2s');if(h)h.insertAdjacentHTML('beforeend',` <b>${pname(HG.g[m.side])} locked in!</b>`)});
 sock.on('blitz',on=>{if(HG&&HG.st){HG.st.blitz=on;if(HG.st.phase==='call')HG.spec?watchPhase():h2Phase()}});
 sock.on('result',r=>{if(HG)h2Result(r)});
 sock.on('study-xp',xp=>{if(HG)HG.xp=xp});
 sock.on('final',f=>{if(HG)h2Final(f)});
 sock.on('forfeit',f=>{if(HG&&['lobby','h2h'].includes(SCR))lobbyDone(f.status,f.w,f.why)});
 sock.on('paused',()=>{if(!HG)return;HG.paused=true;if(HG.cur)HG.cur.done=1;crowdOff();showPause()});
 sock.on('resumed',()=>{if(!HG)return;HG.paused=false;const z=$('#pz');if(z)z.remove();say('BACK IN ACTION!')});
 sock.on('emote',m=>{if(!HG&&SCR!=='hub')return;const p=pl(m.from);if(p&&EMOTES[m.i])toast(`${avImg(p.team,p.av,'av xs')} <b>${esc(p.name)}:</b> ${EMOTES[m.i]}`)});
 return sock}
const emoteBar=()=>`<div class="emotes" aria-label="Quick chat">${EMOTES.map((e,i)=>`<button class="emo" data-a="emote" data-v="${i}">${e}</button>`).join('')}</div>`;
function showPause(){if($('#pz'))return;const g=HG.g,p=HG.pres||{},gone=['a','b'].filter(s=>!p[s]).map(s=>pname(g[s])).join(' and ')||'Someone';
 P.insertAdjacentHTML('afterbegin',`<div class="card pz" id="pz"><b>Paused.</b> ${gone} lost connection. The game waits up to 5 minutes, then the player who stayed wins.</div>`);say('PAUSED')}

/* ---------- start screen ---------- */
function homeScreen(){if(typeof gated==='function'&&gated())return gateScreen();scrollTo(0,0);G=null;HG=null;SCR='';stopLeague();hud();$('#hA').style.background=$('#hB').style.background='';attract();
 P.innerHTML=`<h2>Choose your mode</h2><div class="modes">
 <button class="mode" data-a="lg-home"><b>Friends league</b><span>Play your friends live on a schedule. You both answer the same question: right and faster wins the play. Watch other games, send challenges, practice against the computer.</span></button>
 <button class="mode" data-a="solo"><b>Solo season</b><span>Pick an SEC or Big Ten team. Climb the Top 25 and win the playoff, all against the computer.</span></button><a class="mode" href="/lane/" style="text-decoration:none;color:inherit"><b>New: Kingdom Riot</b><span>A castle battle game. Right answers power your units across two bridges. Practice against the bot.</span></a><a class="mode" href="/court/" style="text-decoration:none;color:inherit"><b>New: Chalk Court</b><span>3-on-3 street basketball in thick, splattering paint. Pick three of 24 players. Fast right answers make the big plays.</span></a></div>
 <div id="prog">${progressCard()}</div>
 <div class="lab">Question level (solo and practice)</div>${diffRow('diff')}
 <div class="row"><button class="btn go" data-a="pk-new">+ Add study material</button><button class="btn dk" data-a="lib">My study material</button><button class="btn dk" data-a="account">Account</button><button class="btn dk" data-a="pb">Playbook</button><button class="btn dk" data-a="mute">${muted?'Sound off':'Sound on'}</button>${annBtn()}</div>`;fillProgress()}

async function lgHome(){scrollTo(0,0);stopLeague();SCR='';HG=null;
 P.innerHTML=`<h2>Friends league</h2><p class="sub">One person creates the league and shares the code. Everyone picks a nickname and a team. Other players never see your email or real name.</p>
 <div id="mine"></div>
 <div class="card"><h3 class="h3">Join a league</h3><div class="row"><input id="jcode" class="inp" maxlength="6" placeholder="Code" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase;width:8em"><button class="btn go" data-a="lg-join">Join</button></div><p class="note" id="jerr" aria-live="polite"></p></div>
 <div class="card"><h3 class="h3">Start a new league</h3><p class="note">You become the commissioner. Once everyone has joined, you pick the game days and the app makes the schedule.</p><button class="btn go" data-a="lg-new">Create a league</button></div>
 <div id="authbar"></div><div class="row"><button class="btn dk" data-a="title">Back</button></div>`;
 AUTH.ready.then(async()=>{const b=$('#authbar');if(!b||AUTH.mode!=='clerk')return;if(signedIn()){b.innerHTML=`<p class="note">Signed in as <b>${esc(userEmail())}</b> · <button class="lnk" data-a="account">Account</button> · <button class="lnk" data-a="au-out">Sign out</button></p>`;if(await restoreMine()&&SCR==='')lgHome()}else b.innerHTML=`<p class="note"><button class="lnk" data-a="au-in">Sign in</button> to see your leagues on this device.</p>`});
 if(!MY.length)return;
 const v=await Promise.all(MY.map(m=>fetch(`/api/league/${m.code}`,{headers:{'X-Player-Token':m.token}}).then(r=>r.ok?r.json():null).catch(()=>null)));const el=$('#mine');if(!el)return;
 el.innerHTML=`<div class="lab">Your leagues</div><div class="teams" style="margin-bottom:14px">${MY.map((m,i)=>{const x=v[i];if(!x)return'';const me=x.players.find(p=>p.id===m.playerId);const live=x.games.some(g=>g.status==='live');return`<button class="tb" data-a="lg-open" data-v="${m.code}">${me?avImg(me.team,me.av):''}<span>${esc(x.name)}<small>Code ${m.code} · ${x.players.length} players${live?' · LIVE':''}</small></span></button>`}).join('')}</div>`}

function teamForm(title,taken,submit,extra){PICK=null;
 const grp=c=>`<div class="lab">${CONF[c]}</div><div class="teams">${TEAMS.filter(x=>x.c===c).map(x=>`<button class="tb" data-a="pickteam" data-v="${x.id}" aria-pressed="false" ${taken.includes(x.id)?'disabled':''}>${hm(x)}<span>${esc(x.n)}${taken.includes(x.id)?'<small>Taken</small>':''}</span></button>`).join('')}</div>`;
 P.innerHTML=`<h2>${title}</h2>${extra||''}<label class="lab" for="nick">Your nickname</label><input id="nick" class="inp" maxlength="16" autocomplete="off" placeholder="Not your real name">
 <p class="note">Pick your team. You can build your own player look after you join.</p>${grp('SEC')}${grp('B1G')}<div class="row" style="margin-top:16px"><button class="btn go" data-a="${submit}">Done</button><button class="btn dk" data-a="lg-home">Cancel</button></div><p class="note" id="ferr" aria-live="polite"></p>`}
// Creating a league needs a signed-in commissioner (an adult with an email)
async function lgNew(){SCR='lgnew';P.innerHTML='<p class="lab">One moment…</p>';await AUTH.ready;if(SCR!=='lgnew')return;
 if(AUTH.mode==='off')return P.innerHTML=`<h2>Almost ready</h2><p class="sub">Commissioner sign-in isn't switched on for this site yet, so new leagues can't be created. You can still join a league with a code.</p><button class="btn dk" data-a="lg-home">Back</button>`;
 if(AUTH.mode==='clerk'&&!signedIn())return P.innerHTML=`<h2>Commissioner sign-in</h2><p class="sub">Sign in to set up a league. You send your players the league code or link, they sign in, and they join with a nickname.</p>
 ${AUTH.clerk?`<div class="row"><button class="btn go" data-a="au-up">Create an account</button><button class="btn dk" data-a="au-in">I already have an account</button></div>`:`<p class="note bad3">Sign-in couldn't load. Check your connection and try again.</p>`}<div class="row"><button class="btn dk" data-a="lg-home">Back</button></div>`;
 lgForm()}
function onAuthChange(){syncAcct();const now=signedIn();if(now===AUTH.was)return;AUTH.was=now;
 if(!now&&AUTH.mode==='clerk'){goneHome();return gateScreen()}
 if(SCR==='gate'){restoreMine();const c=PENDING_JOIN;PENDING_JOIN='';return c?lgJoin(c):homeScreen()}if(SCR==='account')return accountScreen();if(SCR==='lgnew')lgNew();else if(SCR===''&&$('#authbar'))lgHome();if(signedIn())restoreMine()}
function lgForm(){teamForm('Create a league',[],'lg-create',`${signedIn()?`<p class="note">Signed in as <b>${esc(userEmail())}</b>. You'll be the commissioner.</p>`:''}<label class="lab" for="lname">League name</label><input id="lname" class="inp" maxlength="30" placeholder="Finals Week League">
 <div class="frm"><label>Game length<select id="ldrv" class="inp"><option value="2">Short: 2 drives each</option><option value="4">Long: 4 drives each</option></select></label>
 <label>Seconds per question<select id="lclk" class="inp"><option>15</option><option selected>20</option><option>25</option><option>30</option></select></label>
 <label>Playoff teams<select id="lpo" class="inp"><option value="2">Top 2</option><option value="4" selected>Top 4</option><option value="8">Top 8</option></select></label></div>
 <p class="note">Playoff games get a shorter clock: quarterfinals 3 seconds less, semifinals 5, the championship 8.</p>`)}
async function lgCreate(){const nick=$('#nick').value.trim();if(!nick||!PICK){$('#ferr').textContent='Type a nickname and pick a team.';return}
 try{const r=await api('/api/league',{name:$('#lname').value,player:nick,team:PICK,av:SOLO_AV,settings:{drives:+$('#ldrv').value,clock:+$('#lclk').value,playoff:+$('#lpo').value}});
  MY.push({code:r.code,token:r.token,playerId:r.playerId,admin:r.admin});saveMy();lgOpen(r.code)}catch(e){$('#ferr').textContent=e.message}}
async function lgJoin(code){code=String(code||'').trim().toUpperCase();if(!code)return;if(MY.some(m=>m.code===code))return lgOpen(code);
 let v;try{v=await api(`/api/league/${code}`)}catch(e){if($('#jerr'))$('#jerr').textContent=e.message;else P.innerHTML=`<h2>Hmm</h2><p class="sub">${esc(e.message)}</p><button class="btn dk" data-a="lg-home">Back</button>`;return}
 if(v.locked){P.innerHTML=`<h2>${esc(v.name)}</h2><p class="sub">This league already has its schedule, so it can't take new players. You can ask the commissioner to reset the schedule.</p><button class="btn dk" data-a="lg-home">Back</button>`;return}
 JOINCODE=code;teamForm(`Join ${esc(v.name)}`,v.players.map(p=>p.team),'lg-joinsend',`<p class="sub">${v.players.length} player${v.players.length>1?'s':''} so far: ${v.players.map(p=>esc(p.name)).join(', ')}.</p>`)}
async function lgJoinSend(){const nick=$('#nick').value.trim();if(!nick||!PICK){$('#ferr').textContent='Type a nickname and pick a team.';return}
 try{const r=await api(`/api/league/${JOINCODE}/join`,{player:nick,team:PICK,av:SOLO_AV});MY.push({code:r.code,token:r.token,playerId:r.playerId});saveMy();history.replaceState(null,'','/');lgOpen(r.code)}catch(e){$('#ferr').textContent=e.message}}
// Opening a "play on another device" link
async function claim(s){const[code,pid,token,admin]=String(s).split('.');history.replaceState(null,'','/');
 try{const v=await fetch(`/api/league/${code}`,{headers:{'X-Player-Token':token}}).then(r=>r.json());if(v.me!==pid)throw 0;
  MY=MY.filter(m=>m.code!==code);MY.push({code,token,playerId:pid,admin:admin||undefined});saveMy();lgOpen(code)}
 catch(e){homeScreen();toast('That link did not work. Ask for a new one.')}}

/* ---------- the league page ---------- */
async function lgOpen(code){const m=MY.find(x=>x.code===code);if(!m)return lgHome();LME=m;stopLeague();HG=null;G=null;
 try{LG=await api(`/api/league/${code}`)}catch(e){P.innerHTML=`<h2>League not found</h2><p class="sub">${esc(e.message)}</p><button class="btn dk" data-a="lg-home">Back</button>`;return}
 if(!LG.me){P.innerHTML=`<h2>${esc(LG.name)}</h2><p class="sub">This device isn't signed in to this league anymore.</p><button class="btn dk" data-a="lg-forget" data-v="${code}">Remove it</button>`;return}
 ensurePacks((LG.packs||[]).map(p=>p.id)).then(()=>{for(const p of LG.packs||[])if(!MYPACKS.some(x=>x.id===p.id)){MYPACKS.push({id:p.id,subject:p.subject,title:p.title,count:p.count});savePacks()}if(SCR==='hub'&&!editing())renderHub()});
 const s=sk();s&&s.emit('watch-league',{code,token:m.token});
 SCR='hub';scrollTo(0,0);hud();$('#hA').style.background=$('#hB').style.background='';attract();renderHub();
 lgTimer=setInterval(()=>{if(SCR==='hub'&&!editing())refreshHub()},30000)}
async function refreshLG(){if(!LME)return;try{LG=await api(`/api/league/${LME.code}`)}catch(e){}}
async function refreshHub(){await refreshLG();if(SCR==='hub'&&!editing())renderHub()}
const stTxt=g=>g.status==='final'?`${g.sa}–${g.sb}`:g.status==='forfeit'?`${pname(g.w)} wins (forfeit)`:g.status==='double'?'No-show both':g.status==='live'?`<b class="live">LIVE</b> <span id="live-${g.id}">${g.live?g.live.score.a+'–'+g.live.score.b:''}</span>`:fmt(g.at);
const isDone=g=>['final','forfeit','double'].includes(g.status);
function leaders(){const m={};
 for(const g of LG.games){if(!g.recap||g.kind==='exh')continue;for(const s of['a','b']){const x=g.recap[s],o=m[g[s]]||(m[g[s]]={id:g[s],r:0,t:0,c:0,ms:0,td:0,best:0});o.r+=x.r;o.t+=x.t;o.c+=x.c;o.ms+=x.ms;o.td+=x.td;o.best=Math.max(o.best,x.best)}}
 const arr=Object.values(m),top=(f,ok,v)=>{const a=arr.filter(ok).sort((x,y)=>f(y)-f(x))[0];return a?[a.id,v(a)]:null};
 return[['Most accurate',top(o=>o.r/o.t,o=>o.t>=8,o=>Math.round(o.r/o.t*100)+'%')],['Fastest right answers',top(o=>-o.ms/o.c,o=>o.c>=5,o=>(o.ms/o.c/1000).toFixed(1)+' s avg')],['Most touchdowns',top(o=>o.td,o=>o.td>0,o=>o.td+' TD')],['Longest streak',top(o=>o.best,o=>o.best>1,o=>o.best+' in a row')]].filter(x=>x[1])}
function potw(){const fin=LG.games.filter(g=>g.status==='final'&&g.recap&&g.kind!=='exh');if(!fin.length)return'';
 const last=fin.reduce((a,b)=>b.at>a.at?b:a).round,cand=fin.filter(g=>g.round===last).map(g=>{const s=g.w===g.a?'a':'b',x=g.recap[s];return{g,s,id:g.w,acc:x.t?x.r/x.t:0,ms:x.c?x.ms/x.c:99e3}}).sort((x,y)=>y.acc-x.acc||x.ms-y.ms)[0];
 if(!cand)return'';const g=cand.g,op=g[other(cand.s)],sc=cand.s==='a'?`${g.sa}–${g.sb}`:`${g.sb}–${g.sa}`;
 return`<div class="card potw">${pav(cand.id,'av lg')}<div><div class="lab" style="margin:0">Player of the week · ${esc(last)}</div><b>${pname(cand.id)}</b><p class="note" style="margin:4px 0 0">Beat ${pname(op)} ${sc} with ${Math.round(cand.acc*100)}% right.</p></div></div>`}
function recapHTML(g){const R0=g.recap;if(!R0)return'<p class="note">No box score for this game.</p>';
 const row=s=>{const x=R0[s];return`<div class="rx">${pav(g[s])}<b>${pname(g[s])}</b><span>${x.t?Math.round(x.r/x.t*100):0}% right (${x.r}/${x.t})</span><span>${x.c?(x.ms/x.c/1000).toFixed(1)+' s avg':'–'}</span><span>${x.td} TD · best streak ${x.best}</span></div>`};
 return`<div class="recap">${row('a')}${row('b')}${R0.big?`<p class="note">Biggest play: ${pname(R0.big.who)}'s ${esc(R0.big.text)}. ${R0.plays} plays.</p>`:''}</div>`}
function bracketHTML(){const po=LG.games.filter(g=>g.stage!=null);if(!po.length)return'';const stages=[...new Set(po.map(g=>g.stage))].sort();
 return`<div class="lab">Playoffs</div><div class="br">${stages.map(st=>`<div><div class="rh">${esc(po.find(g=>g.stage===st).round)}</div>${po.filter(g=>g.stage===st).sort((a,b)=>a.slot-b.slot).map(g=>`<div class="mg${g.a===LG.me||g.b===LG.me?' me':''}">${[['a','sa','seedA'],['b','sb','seedB']].map(([k,s,sd])=>`<div class="${g.w===g[k]?'wn':''}"><span><small class="note">${g[sd]||''}</small> ${pname(g[k])}</span><span>${g.status==='final'?g[s]:''}</span></div>`).join('')}<small class="note">${g.status==='scheduled'?fmt(g.at):g.status==='live'?'LIVE':g.status==='forfeit'?'forfeit':''}</small></div>`).join('')}</div>`).join('')}</div>`}
function renderHub(){const me=pl(LG.me),now=Date.now(),n=LG.players.length,full=n%2?n:n-1,A=LG.isAdmin;if(!me)return;
 const mineG=g=>g.a===LG.me||g.b===LG.me;
 const myG=LG.games.filter(g=>mineG(g)&&g.kind!=='exh'&&(g.status==='scheduled'||g.status==='live')).sort((x,y)=>x.at-y.at)[0];
 const exh=LG.games.filter(g=>g.kind==='exh'&&g.status!=='final'&&g.status!=='forfeit');
 let top='';
 // challenges
 for(const g of exh.filter(mineG)){const op=g.a===LG.me?g.b:g.a;
  if(g.challenge==='pending'&&g.b===LG.me)top+=`<div class="card chal">${pav(op)}<div><b>${pname(op)} invited you · ${studyLabel(g)}</b><p class="note">Your answers earn XP. Standings stay the same.</p><div class="row"><button class="btn go" data-a="lg-chyes" data-v="${g.id}">Accept</button><button class="btn dk" data-a="lg-chno" data-v="${g.id}">No thanks</button></div></div></div>`;
  else if(g.challenge==='pending')top+=`<div class="card chal"><div>Waiting for <b>${pname(op)}</b> to accept · ${studyLabel(g)}…<div class="row"><button class="btn dk sm" data-a="lg-chcancel" data-v="${g.id}">Cancel</button></div></div></div>`;
  else top+=`<div class="card chal"><div><b>Exhibition vs ${pname(op)}</b>${g.status==='live'?' is LIVE':''}<div class="row"><button class="btn go" data-a="lg-game" data-v="${g.id}">Go to the game</button></div></div></div>`}
 if(LG.champion)top+=`<div class="card champ">${pav(LG.champion,'av lg')}<b>${pname(LG.champion)} (${esc(TM[pl(LG.champion).team].n)}) are league champions!</b></div>`;
 if(!LG.locked){const t=new Date(now+864e5),ds=`${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`;
  top+=`<div class="card"><h3 class="h3">Players (${n})</h3><div class="chips2">${LG.players.map(p=>`<span>${avImg(p.team,p.av,'av xs')}${esc(p.name)}${A&&p.id!==LG.players[0].id?`<button class="lnk" data-a="lg-kick" data-v="${p.id}" aria-label="Remove ${esc(p.name)}">×</button>`:''}</span>`).join('')}</div>
  ${A?`<h3 class="h3" style="margin-top:16px">Make the schedule</h3><p class="note">Wait until everyone has joined: new players can't join after this. Each round everyone plays one game${n%2?' (one player sits out each round)':''}. Then the top ${Math.min(LG.settings.playoff,n>=8?8:n>=4?4:2)} play the playoffs.</p>
  <div class="frm"><label>First game day<input type="date" id="sd" class="inp" value="${ds}"></label><label>Kickoff time<input type="time" id="stm" class="inp" value="19:00"></label><label>Rounds (max ${full})<input type="number" id="srd" class="inp" min="1" max="${full}" value="${Math.min(full,7)}"></label></div>
  <div class="lab">Game days</div><div class="row">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>`<button class="tog" data-a="lg-day" data-v="${i}" aria-pressed="${DAYS.has(i)}">${d}</button>`).join('')}</div>
  <label class="note"><input id="skillPair" type="checkbox" checked onchange="this.closest('.card').classList.add('editing')"> Match by subject mastery</label><p class="note">Ask everyone to warm up first. Later opponents may change between weeks. Rematches are possible. Uncheck for round robin.</p>
  <button class="btn go" data-a="lg-sched" ${n<2?'disabled':''}>Make the schedule</button><p class="note" id="serr" aria-live="polite"></p>`:'<p class="note">Waiting for the commissioner to make the schedule. Share the invite link so friends can join.</p>'}</div>`}
 else if(myG){const op=myG.a===LG.me?myG.b:myG.a,open=now>=myG.at-30*6e4;
  top+=`<div class="card nextg"><div class="lab" style="margin-top:0">${esc(myG.round)} · ${fmt(myG.at)}${myG.status==='live'?' · LIVE NOW':''}</div><div class="vs">${pav(LG.me,'av lg')}<b>${esc(me.name)}</b><span class="ps" style="font-size:12px">VS</span>${pav(op,'av lg')}<b>${pname(op)}</b></div>
  <p class="note">${open?'The field is open: head to the game.':`Kickoff in ${cd(myG.at-now)}. The field opens 30 minutes early.`} Anyone not there 10 minutes after kickoff forfeits.</p>
  <div class="row">${open?`<button class="btn go" data-a="lg-game" data-v="${myG.id}">Go to the game</button>`:''}<button class="btn ${open?'dk':'go'}" data-a="lg-prac" data-v="${pl(op).team}">Practice vs ${esc(TM[pl(op).team].n)} (computer)</button></div></div>`}
 else top+=`<div class="card"><b>No game on your schedule right now.</b><p class="note">Keep sharp against the computer, or challenge a friend who's online.</p><button class="btn go" data-a="lg-prac" data-v="">Practice game</button></div>`;
 // live now
 const live=LG.games.filter(g=>g.status==='live'&&!mineG(g));
 const liveH=live.length?`<div class="lab">Live now</div>${live.map(g=>`<div class="gm live2"><span>${pav(g.a,'av xs')}${pname(g.a)} vs ${pav(g.b,'av xs')}${pname(g.b)}</span><span id="live-${g.id}">${g.live?g.live.score.a+'–'+g.live.score.b:''}</span><button class="btn go sm" data-a="lg-watch" data-v="${g.id}">Watch</button></div>`).join('')}`:'';
 // my player + who's online
 const busy=id=>exh.some(g=>g.a===id||g.b===id)||LG.games.some(g=>g.status==='live'&&(g.a===id||g.b===id));
 const on=LG.players.filter(p=>p.online&&p.id!==LG.me);
 const meCard=`<div class="card mep">${avImg(me.team,me.av,'av lg')}<div><b>${esc(me.name)}</b> <span class="note">#${(me.av||{}).num??7} · ${esc(TM[me.team].n)}</span><div class="row" style="margin:6px 0 0"><button class="btn dk sm" data-a="av-league">Edit my player</button></div></div></div>`;
 const onH=studyBoard(on,busy);
 // standings
 const cut=LG.bracket||2;
 const stand=LG.locked?`<div class="lab">Standings</div><div class="st"><div class="sr hd"><span>#</span><span></span><span>Player</span><span>W–L</span><span>Pct</span><span>Strk</span></div>${LG.standings.map((r,i)=>{const p=pl(r.id);return`${i===cut&&i<LG.standings.length?'<div class="cut">Playoff line</div>':''}<div class="sr6${r.id===LG.me?' me':''}"><span>${i+1}</span>${avImg(p.team,p.av,'av xs')}<span>${esc(p.name)} <small class="note">${esc(p.team)}</small></span><span>${r.w}–${r.l}</span><span>${r.gp?r.pct.toFixed(3).replace(/^0/,''):'–'}</span><span>${r.streak||'–'}</span></div>`}).join('')}</div>`:'';
 const ld=leaders();
 const lead=ld.length?`<div class="lab">League leaders</div><div class="leaders">${ld.map(([t,[id,v]])=>`<div class="card ldr">${pav(id)}<div><small class="note">${t}</small><b>${pname(id)}</b><span>${v}</span></div></div>`).join('')}</div>`:'';
 const rounds=[...new Set(LG.games.filter(g=>g.kind!=='exh'&&g.stage==null).map(g=>g.round))];
 const gRow=g=>`<div class="gm${mineG(g)?' mine':''}${OPEN_RECAP===g.id?' editing0':''}" id="gm-${g.id}">${isDone(g)&&g.recap?`<button class="lnk gml" data-a="lg-recap" data-v="${g.id}">${pname(g.a)} vs ${pname(g.b)}</button>`:`<span>${pname(g.a)} vs ${pname(g.b)}</span>`}<span>${stTxt(g)}</span>${A&&g.status==='scheduled'?`<button class="lnk" data-a="lg-move" data-v="${g.id}">Move</button>`:''}${g.status==='live'&&!mineG(g)?`<button class="lnk" data-a="lg-watch" data-v="${g.id}">Watch</button>`:''}</div>${OPEN_RECAP===g.id?recapHTML(g):''}`;
 const sched=LG.locked?`<div class="lab">Schedule <small class="note">(tap a finished game for its box score)</small></div>${rounds.map(r=>`<div class="rnd"><div class="rh">${esc(r)}</div>${LG.games.filter(g=>g.round===r&&g.stage==null&&g.kind!=='exh').map(gRow).join('')}</div>`).join('')}`:'';
 const lsubs=LG.settings.subjects||['math'];
 const study=`<div class="card"><h3 class="h3">Study material <button class="lnk" data-a="lib-lg">See all questions</button></h3><p class="note">League games ask questions from the subjects turned on here.${LG.settings.subjMode==='pick'?' Each player picks one of them before the game: one subject for each half.':' Each play picks one at random.'}${A?' Tap one to turn it on or off.':' The commissioner turns them on or off.'}</p><div class="row">${[...STARTER.LIST.map(id=>[id,subjName(id)+' (built in)']),...(LG.packs||[]).map(p=>['pack:'+p.id,`${p.subject} · ${p.title} (${p.count})`])].map(([id,nm])=>`<button class="tog" data-a="lg-subj" data-v="${id}" aria-pressed="${lsubs.includes(id)}" ${A?'':'disabled'}>${esc(nm)}</button>`).join('')}</div><button class="btn go sm" data-a="pk-lg">+ Add this week's work</button></div>`;
 const cats=Object.entries(me.cats||{}).map(([k,[a,t]])=>({k,a,t,p:a/t})).filter(x=>x.t).sort((x,y)=>x.p-y.p);
 const scout=cats.length?`<div class="lab">Your scouting report (games + practice)</div><div class="bars">${cats.map(x=>`<div class="bar"><span>${esc(CAT[x.k]||'Study pack')}</span><span class="tr"><i style="width:${Math.max(4,x.p*100)}%;background:${x.p>=.7?'var(--good)':x.p>=.4?'var(--hi)':'var(--bad)'}"></i></span><span>${x.a}/${x.t}</span></div>`).join('')}</div>`:'';
 const played=LG.games.some(g=>g.kind!=='exh'&&(isDone(g)||g.status==='live'));
 const tools=A?`<details class="card"><summary class="h3">Commissioner tools</summary>
  <div class="frm"><label>League name<input id="st-name" class="inp" maxlength="30" value="${esc(LG.name)}"></label>
  <label>Question level<select id="st-diff" class="inp">${Object.values(PROG.DIFF).map(d=>`<option value="${d.id}"${(LG.settings.diff||'varsity')===d.id?' selected':''}>${esc(d.n)}</option>`).join('')}</select></label>
  <label>Seconds per question<select id="st-clock" class="inp">${[15,20,25,30].map(x=>`<option${LG.settings.clock===x?' selected':''}>${x}</option>`).join('')}</select></label>
  <label>Game length<select id="st-drives" class="inp"><option value="2"${LG.settings.drives===2?' selected':''}>2 drives each</option><option value="4"${LG.settings.drives===4?' selected':''}>4 drives each</option></select></label>
  <label>Subjects in games<select id="st-sm" class="inp"><option value="random"${LG.settings.subjMode!=='pick'?' selected':''}>Random each play</option><option value="pick"${LG.settings.subjMode==='pick'?' selected':''}>Players pick, one per half</option></select></label>
  <label>Playoff teams<select id="st-po" class="inp" ${LG.games.some(g=>g.stage!=null)?'disabled':''}>${[2,4,8].map(x=>`<option value="${x}"${LG.settings.playoff===x?' selected':''}>Top ${x}</option>`).join('')}</select></label></div>
  <div class="row"><button class="btn go sm" data-a="lg-settings">Save settings</button>${LG.locked&&!played?'<button class="btn dk sm" data-a="lg-reset">Reset schedule</button>':''}</div>
  ${(LG.packs||[]).length?`<div class="lab">Remove study material</div><div class="row">${LG.packs.map(p=>`<button class="tog" data-a="lg-packdel" data-v="${p.id}">✕ ${esc(p.subject)} · ${esc(p.title)}</button>`).join('')}</div>`:''}
  <p class="note" id="terr" aria-live="polite"></p></details>`:'';
 P.innerHTML=`<h2>${esc(LG.name)}</h2><div class="invite">Invite code <b class="ps">${LG.code}</b><button class="btn dk sm" data-a="lg-copy">Copy invite link</button><span class="note" id="cpn" aria-live="polite"></span></div>
 ${trainingCard()}${top}${onH}${liveH}${meCard}${potw()}${stand}${bracketHTML()}${lead}${sched}${study}${scout}${tools}
 <div class="row" style="margin-top:16px"><button class="btn dk" data-a="lg-ics">Add my games to calendar</button><button class="btn dk" data-a="lg-md">Copy results</button><button class="btn dk" data-a="lg-device">Play on another device</button></div>
 <div class="row"><button class="btn dk" data-a="pb">Playbook</button><button class="btn dk" data-a="lg-home">All leagues</button><button class="btn dk" data-a="lg-forget" data-v="${LG.code}">Remove from this device</button></div><div id="devbox"></div>`}
async function lgSched(){const[y,mo,d]=$('#sd').value.split('-').map(Number),[h,mi]=$('#stm').value.split(':').map(Number),R0=+$('#srd').value;
 if(!y||!DAYS.size||!(R0>=1)){$('#serr').textContent='Pick a date, a time and at least one game day.';return}
 const slots=[];for(let i=0;slots.length<R0+3&&i<500;i++){const t=new Date(y,mo-1,d+i,h||0,mi||0);if(DAYS.has(t.getDay()))slots.push(t.getTime())}
 try{await api(`/api/league/${LG.code}/schedule`,{slots,rounds:R0,balanced:$('#skillPair').checked});$('#skillPair').closest('.card').classList.remove('editing');$('#sd').blur();refreshHub()}catch(e){$('#serr').textContent=e.message}}
function lgMove(gid){const g=LG.games.find(x=>x.id===gid),el=$('#gm-'+gid);if(!g||!el)return;const t=new Date(g.at),v=`${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`;
 el.classList.add('editing');el.innerHTML=`<span>${pname(g.a)} vs ${pname(g.b)}</span><input type="datetime-local" class="inp" id="mv-${gid}" value="${v}"><button class="lnk" data-a="lg-movesave" data-v="${gid}">Save</button><button class="lnk" data-a="lg-movenow" data-v="${gid}">Play now</button><button class="lnk" data-a="lg-movex">Cancel</button>`}
async function lgMoveSave(gid,now){const at=now?Date.now()+60e3:new Date($('#mv-'+gid).value).getTime();if(!at)return;try{await api(`/api/league/${LG.code}/game/${gid}/time`,{at});const e=$('#gm-'+gid);e&&e.classList.remove('editing');document.activeElement&&document.activeElement.blur();refreshHub()}catch(e){toast(esc(e.message))}}
function lgMd(){const L=[`# ${LG.name}`,'',`Invite code: ${LG.code}`,''];
 if(LG.champion)L.push(`**Champion: ${pl(LG.champion).name} (${TM[pl(LG.champion).team].n})**`,'');
 L.push('## Standings','','| # | Player | Team | W | L | Pct | Streak |','|---|---|---|---|---|---|---|');LG.standings.forEach((r,i)=>{const p=pl(r.id);L.push(`| ${i+1} | ${p.name} | ${TM[p.team].n} | ${r.w} | ${r.l} | ${r.gp?r.pct.toFixed(3):'-'} | ${r.streak||'-'} |`)});
 const ld=leaders();if(ld.length){L.push('','## League leaders','');for(const[t,[id,v]]of ld)L.push(`- ${t}: ${pl(id).name} (${v})`)}
 L.push('','## Games','','| Round | Game | Result |','|---|---|---|');for(const g of LG.games.filter(g=>g.kind!=='exh'))L.push(`| ${g.round} | ${pl(g.a).name} vs ${pl(g.b).name} | ${g.status==='final'?`${g.sa}–${g.sb}`:g.status==='forfeit'?`${pl(g.w).name} by forfeit`:g.status==='double'?'both no-show':fmt(g.at)} |`);
 return L.join('\n')}
function lgIcs(){const mine=LG.games.filter(g=>(g.a===LG.me||g.b===LG.me)&&g.status==='scheduled'&&g.kind!=='exh');if(!mine.length){toast('No upcoming games to add yet.');return}
 const d=t=>{const x=new Date(t);return`${x.getUTCFullYear()}${pad(x.getUTCMonth()+1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00Z`},e=s=>String(s).replace(/[\\,;]/g,'\\$&');
 const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Blitz Grade//EN',...mine.flatMap(g=>{const op=pl(g.a===LG.me?g.b:g.a);return['BEGIN:VEVENT',`UID:${g.id}@blitzgrade`,`DTSTAMP:${d(Date.now())}`,`DTSTART:${d(g.at)}`,'DURATION:PT30M',`SUMMARY:${e(`Blitz Grade: ${g.round} vs ${op.name}`)}`,`DESCRIPTION:${e('Open '+location.origin+' to play. The field opens 30 minutes early.')}`,'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:Blitz Grade game soon','END:VALARM','END:VEVENT']}),'END:VCALENDAR'];
 download('blitz-grade-games.ics',L.join('\r\n'),'text/calendar');toast('Calendar file saved. Open it to add your games.')}
function lgDevice(){const link=`${location.origin}/?claim=${LG.code}.${LME.playerId}.${LME.token}${LME.admin?'.'+LME.admin:''}`;
 $('#devbox').innerHTML=`<div class="card"><b>Play on another device</b><p class="note">Open this link on the other iPad or computer. Anyone with it can play as you${LME.admin?' and run the league':''}, so only send it to yourself.</p><input class="inp" readonly value="${esc(link)}" style="width:100%" onfocus="this.select()"><div class="row" style="margin-top:8px"><button class="btn go sm" data-a="lg-devcopy">Copy link</button></div></div>`;$('#devbox').scrollIntoView({block:'nearest'})}

/* ---------- my player (avatar) ---------- */
function avEditor(ctx){const me=ctx==='league'?pl(LG.me):null;AVE={ctx,av:Object.assign({},AVDEF,me?me.av:SOLO_AV),team:me?me.team:(opt.team||(SEA&&SEA.team)||'MSST'),name:me?me.name:null,demo:0};stopLeague();SCR='avatar';scrollTo(0,0);drawAv()}
function drawAv(){const a=AVE.av,sw=(k,v,bg,label)=>`<button class="swc" data-a="av-set" data-v="${k}:${v}" aria-pressed="${a[k]===v}" style="background:${bg}" aria-label="${label}"></button>`,cap=s=>s[0].toUpperCase()+s.slice(1);
 P.innerHTML=`<h2>My player</h2><div class="avwrap"><canvas id="avc" width="100" height="150" aria-label="Your player"></canvas><div><div class="avnum">#${a.num}</div><p class="note">${esc(TM[AVE.team].n)}</p></div></div>
 ${AVE.name!=null?`<label class="lab" for="avname">Nickname</label><input id="avname" class="inp" maxlength="16" value="${esc(AVE.name)}" autocomplete="off">`:''}
 <div class="lab">Skin tone</div><div class="row">${AVOPT.skin.map(i=>sw('skin',i,SK[i],'Skin tone '+(i+1))).join('')}</div>
 <label class="lab" for="avn">Jersey number</label><input id="avn" class="inp" type="number" inputmode="numeric" min="0" max="99" value="${a.num}" style="width:6em">
 <div class="lab">Visor</div><div class="row">${AVOPT.visor.map(v=>`<button class="tog" data-a="av-set" data-v="visor:${v}" aria-pressed="${a.visor===v}">${cap(v)}</button>`).join('')}</div>
 <div class="lab">Cleats</div><div class="row">${AVOPT.cleat.map(c=>sw('cleat',c,c,'Cleat color')).join('')}</div>
 <div class="lab">Sleeves</div><div class="row">${AVOPT.sleeve.map(c=>sw('sleeve',c,c==='skin'?SK[a.skin]:c,c==='skin'?'No sleeves':'Sleeve color')).join('')}</div>
 <div class="lab">Touchdown celebration</div><div class="row">${AVOPT.celebrate.map(v=>`<button class="tog" data-a="av-set" data-v="celebrate:${v}" aria-pressed="${a.celebrate===v}">${cap(v)}</button>`).join('')}<button class="btn dk sm" data-a="av-demo">Preview</button></div>
 <div class="row" style="margin-top:16px"><button class="btn go" data-a="av-save">Save</button><button class="btn dk" data-a="av-cancel">Cancel</button></div><p class="note" id="averr" aria-live="polite"></p>`;
 $('#avn').addEventListener('input',e=>{AVE.av.num=Math.max(0,Math.min(99,parseInt(e.target.value,10)||0));$('.avnum').textContent='#'+AVE.av.num});
 const nm=$('#avname');if(nm)nm.addEventListener('input',e=>{AVE.name=e.target.value});
 requestAnimationFrame(avLoop)}
function avLoop(){if(SCR!=='avatar'||!AVE||!$('#avc'))return;const c=$('#avc'),g=c.getContext('2d'),a=AVE.av,t=performance.now(),dt=(t-AVE.demo)/1000;g.imageSmoothingEnabled=false;g.clearRect(0,0,100,150);
 let y=8,flip=false,x=5,f=Math.floor(t/260)%2;
 if(AVE.demo&&dt<1.8){if(a.celebrate==='jump')y=8-Math.abs(Math.sin(dt*9))*10;else if(a.celebrate==='spin')flip=Math.sin(dt*25)<0;else{x=5+Math.sin(dt*30)*2;f=Math.floor(t/90)%2}}
 const s=sprite(home(TM[AVE.team]),SK[a.skin],f,a,a.num);g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(50,146,34,4,0,0,7);g.fill();
 if(flip){g.save();g.translate(100,0);g.scale(-1,1);g.drawImage(s,x+4,y+10,81,126);g.restore()}else g.drawImage(s,x+4,y+10,81,126);
 requestAnimationFrame(avLoop)}
async function avSave(b){const a=Object.assign({},AVE.av);
 if(AVE.ctx==='league'){b.disabled=true;try{await api(`/api/league/${LG.code}/me`,{name:(AVE.name||'').trim(),av:a});AVE=null;await refreshLG();lgOpen(LME.code)}catch(e){b.disabled=false;$('#averr').textContent=e.message}}
 else{SOLO_AV=a;try{localStorage.setItem('mb-av',JSON.stringify(a))}catch(e){}AVE=null;title()}}

/* ---------- head-to-head ---------- */
function lgGame(gid,watch){const g=LG.games.find(x=>x.id===gid);if(!g)return;stopLeague();atk++;attracting=false;scrollTo(0,0);
 HG={gid,g,side:null,spec:!!watch,pres:{a:false,b:false,ready:{a:false,b:false}},st:null};pbpClear();GD.night=['qf','semi','final'].includes(g.kind);SCR=watch?'watch':'lobby';
 const A=TM[pl(g.a).team],B=TM[pl(g.b).team];scene=makeScene({off:home(A),def:away(B),d:1,x0:wx(25),type:'pass',L:A,R:B,los:wx(25),fd:wx(35),avOff:pl(g.a).av,avDef:pl(g.b).av});
 h2Hud();P.innerHTML='<p class="lab">Connecting…</p>';joinGame(gid)}
function joinGame(gid,re){const s=sk();if(!s){P.innerHTML='<h2>Offline</h2><p class="sub">Live games need the server connection.</p>';return}
 s.emit('join-game',{code:LG.code,gameId:gid,token:LME.token},res=>{if(!HG||HG.gid!==gid)return;
  if(res.error==='early'){P.innerHTML=`<h2>Too early</h2><p class="sub">The field opens 30 minutes before kickoff (${fmt(res.at)}).</p><button class="btn dk" data-a="lg-back">Back to league</button>`;return}
  if(res.error==='done')return lobbyDone(res.status,res.w);
  if(res.error==='notlive'){P.innerHTML='<h2>Not live right now</h2><p class="sub">That game isn\'t being played at the moment.</p><button class="btn dk" data-a="lg-back">Back to league</button>';return}
  if(res.error){P.innerHTML=`<h2>Can't join</h2><p class="sub">${esc(res.error)}</p><button class="btn dk" data-a="lg-back">Back to league</button>`;return}
  if(res.state?.remaining!=null)HG.until=Date.now()+res.state.remaining;
  if(res.spec){HG.spec=true;HG.st=res.state;SCR='watch';if(res.last)h2Result(res.last);else if(res.q){watchPhase();watchQ(res.q)}else watchPhase();return}
  HG.side=res.side;
  if(res.state){HG.st=res.state;SCR='h2h';if(res.question)h2Q(res.question);else if(res.last)h2Result(res.last);else h2Phase();if(res.state.paused)showPause()}else if(!re||SCR==='lobby'){SCR='lobby';drawLobby()}})}
function leaveGame(){if(sock&&HG)sock.emit('leave-game');crowdOff();HG=null}
function drawLobby(){if(!HG||!HG.side)return;const g=HG.g,p=HG.pres,me=HG.side,op=other(me),exh=g.kind==='exh',dot=s=>p[s]?(p.ready[s]?'<b class="ok2">Ready</b>':'<b class="hi2">Here</b>'):'<span class="note">Not here yet</span>';
 P.innerHTML=`<h2>${exh?studyLabel(g):esc(g.round)}</h2><p class="sub">${exh?'Start together. Earn XP for correct answers. Football ties go to the most correct answers.':`Kickoff ${fmt(g.at)}. Start any time once you're both ready. If someone isn't here 10 minutes after kickoff, they forfeit.`}</p>
 <div class="card"><div class="lob">${['a','b'].map(s=>`<div>${pav(g[s],'av lg')}<b>${pname(g[s])}${s===me?' (you)':''}</b>${dot(s)}</div>`).join('')}</div></div>
 <div class="row"><button class="btn go" data-a="h2ready" ${p.ready[me]?'disabled':''}>${p.ready[me]?`Waiting for ${pname(g[op])}…`:"I'm ready"}</button><button class="btn dk" data-a="lg-back">Back to league</button></div>
 ${subjPick(g,p,me)}${emoteBar()}<p class="note">How it works: you both get the same question. A right answer wins the play. If you're both right, whoever is faster wins, and the bigger the time gap, the bigger the play.</p>`}
const subjList=()=>(LG.settings.subjects||['math']).filter(x=>QB.SUBJECTS[x]).map(id=>[id,subjName(id)]);
function subjPick(g,p,me){if(g.subject||LG.settings.subjMode!=='pick')return'';const pk=p.pick||{},half=me==='a'?'1st':'2nd',op=other(me);
 return`<div class="card"><h3 class="h3">Pick your subject for the ${half} half</h3><p class="note">${pname(g.a)} picks the 1st half, ${pname(g.b)} picks the 2nd. ${pk[op]?`${pname(g[op])} picked <b>${esc(subjName(pk[op]))}</b>.`:`${pname(g[op])} hasn't picked yet.`} If nobody picks, it's random.</p>
 <div class="row">${subjList().map(([id,n])=>`<button class="tog" data-a="h2pick" data-v="${id}" aria-pressed="${pk[me]===id}">${esc(n)}</button>`).join('')}</div></div>`}
function lobbyDone(status,w,why){SCR='done';const me=pl(LG.me),won=w===LG.me,g=HG&&HG.g,op=g?pl(g.a===LG.me?g.b:g.a):null;HG=null;crowdOff();
 const t=why==='expired'?['Challenge expired','Nobody started it within 15 minutes.']:why==='cancelled'?['Challenge cancelled','The challenge was called off.']:[status==='final'?'Game over':status==='double'?'Nobody showed up':won?'You win by forfeit':'Forfeit',status==='forfeit'?(won?'Your opponent didn\'t make it, so the win is yours. Want to play the computer for practice?':'This game was forfeited.'):status==='double'?'Neither player made it, so it counts as a loss for both.':'This game is finished.'];
 P.innerHTML=`<h2>${t[0]}</h2><p class="sub">${t[1]}</p><div class="row"><button class="btn go" data-a="lg-prac" data-v="${op?op.team:''}">Practice vs the computer</button><button class="btn dk" data-a="lg-back">Back to league</button></div>`;refreshLG()}
function h2Hud(){if(!HG)return;const g=HG.g,A=TM[pl(g.a).team],B=TM[pl(g.b).team],s=HG.st;
 $('#hA').textContent=A.id;$('#hB').textContent=B.id;$('#hA').style.background=A.p;$('#hB').style.background=B.p;$('#hS1').textContent=s?s.score.a:0;$('#hS2').textContent=s?s.score.b:0;
 $('#hQ').textContent=HG.until?studyClock(HG.until):s?(s.ot?'OT':`DRIVE ${s.drive[s.off]}/${s.drives}`):'PREGAME';$('#hD').textContent=s?(s.phase==='toss'?'COIN TOSS':s.phase==='half'?'HALFTIME':s.play==='kr'&&s.phase==='q'?'OPENING KICKOFF':s.phase==='pat'?'EXTRA PT':`${pname(g[s.off]).toUpperCase()} · ${ord(s.down)} & ${s.fd>=100?'GOAL':s.fd-s.y} · ${spot(s.y)}`):'LOBBY'}
function h2Scene(type){const s=HG.st,g=HG.g,A=TM[pl(g.a).team],B=TM[pl(g.b).team],offA=s.off==='a',pat=s.phase==='pat'||['kick','two'].includes(s.play),abs=offA?s.y:100-s.y,fd=offA?s.fd:100-s.fd,x0=wx(pat?(offA?97:3):abs);
 const sc=makeScene({home:'L',off:offA?home(A):away(B),def:offA?away(B):home(A),d:offA?1:-1,x0,type,L:A,R:B,los:x0,fd:!pat&&type!=='kick'?wx(fd):null,avOff:pl(g[s.off]).av,avDef:pl(g[other(s.off)]).av});sc.night=GD.night;
 if(pat||type==='kick')crowdFor(sc,{down:0,kick:true});else{sc.dd={down:s.down,togo:s.fd-s.y,goal:s.fd>=100};crowdFor(sc,{down:s.down,homeOnD:s.off==='b',shakeMe:!HG.spec&&HG.side==='b'&&s.off==='b',say:false})}
 return sc}
function h2KickScene(){const s=HG.st,g=HG.g,A=TM[pl(g.a).team],B=TM[pl(g.b).team],recA=s.off==='a';return kickScene({rec:recA?home(A):away(B),kick:recA?away(B):home(A),L:A,R:B,recDir:recA?1:-1,home:'L'})}
/* coin toss, halftime, and kickoffs after scores */
async function h2Toss(){const s=HG.st,g=HG.g,t=s.toss||{won:'a',call:'heads',choice:'receive'},A=TM[pl(g.a).team],B=TM[pl(g.b).team],g0=HG;h2Hud();
 scene=tossScene(A,B,'L');const res=t.won==='b'?t.call:t.call==='heads'?'tails':'heads',vn=pname(g.b),wn=pname(g[t.won]);
 say('COIN TOSS AT MIDFIELD');announce(`Welcome to ${school(A.id)} football${GD.night?', under the lights':''}. ${vn} is the visitor and calls ${t.call}.`);
 P.innerHTML=`<h2>Coin toss</h2><p class="sub">${GD.night?'A night game under the lights! ':''}${esc(vn)} is the visitor and calls <b>${t.call}</b>…</p>${emoteBar()}`;
 await wait(900);if(HG!==g0)return;await flipCoin(scene,res);if(HG!==g0||!HG.st||HG.st.phase!=='toss')return;
 const txt=t.choice==='receive'?`${wn} wins the toss and will receive.`:`${wn} wins the toss and defers. ${pname(g.a)} will receive.`;
 ban(`${res.toUpperCase()}!`,'#ffe14d');announce(`It is ${res}. ${txt}`);
 P.innerHTML=`<h2>It's ${res}!</h2><p class="sub">${esc(txt)}</p><p class="sub"><b>Opening kickoff next:</b> you both get a warm-up question. Returner against the coverage team: right and fast wins the return.</p>${emoteBar()}`}
function h2HalfScene(){const g=HG.g,A=TM[pl(g.a).team],B=TM[pl(g.b).team];h2Hud();scene=makeScene({home:'L',off:home(A),def:away(B),d:1,x0:wx(50),type:'pass',L:A,R:B,los:null,fd:null});scene.night=GD.night;bandOn(scene,[A.p,A.s,'#f4f4f4']);
 sfx.whistle('long');const sc=scene;setTimeout(()=>{if(scene===sc)fightSong(A.id)},2600);setTimeout(()=>{if(scene===sc)fightSong(B.id)},14000);P.innerHTML='<h2>Halftime</h2><p class="sub">The band takes the field…</p>'}
function h2Half(m){if(!HG)return;const g=HG.g,nm=x=>pname(g[x]);if(!scene||!scene.band)h2HalfScene();
 announce(`That's halftime. ${nm('a')} ${m.score.a}, ${nm('b')} ${m.score.b}.`);
 const row=x=>`<div><b>${m[x].r}/${m[x].t}</b>${esc(nm(x))}: right${m[x].pen?` · ${m[x].pen} flag${m[x].pen>1?'s':''}`:''}</div>`;
 P.innerHTML=`<h2>Halftime</h2><div class="big">${m.score.a}–${m.score.b}</div><div class="stats">${row('a')}${row('b')}</div><p class="sub">The band is on the field. Second half starts when you're both ready (or in 25 seconds).${halfTxt(HG.st)}</p>${HG.spec?'':'<button class="btn go" data-a="h2next" id="nx">Ready for the 2nd half</button>'}${emoteBar()}`}
const halfTxt=s=>s.half?` <b>${['1st half','2nd half','Overtime'][s.half.half]}: ${esc(s.half.name)}</b>${s.half.by?` (${pname(HG.g[s.half.by])}'s pick)`:''}.`:'';
const h2play=(v,n,y,s)=>`<button class="play" data-a="h2call" data-v="${v}"><b>${n}</b><span class="y">${y}</span><small>${s}</small></button>`;
function h2Phase(){const s=HG.st;if(!s)return;if(HG.kickNext&&s.phase==='call'){HG.kickNext=false;const g0=HG,st=s,sc=h2KickScene();scene=sc;h2Hud();P.innerHTML='<p class="lab">Kickoff…</p>';crowdOn(.7);kickoffAnim(sc,{spot:25,touchback:true}).then(()=>{crowdOff();if(HG===g0&&HG.st===st)h2Phase()});return}h2Hud();HG.cur=null;const mine=s.off===HG.side,nm=pname(HG.g[s.off]);say(mine?'YOUR BALL. CALL A PLAY.':`${nm.toUpperCase()} HAS THE BALL. DEFENSE!`);
 if(s.phase==='call'){scene=h2Scene('pass');if(s.down>=3)announce(`${s.down===3?'Third':'Fourth'} down, ${s.fd>=100?'goal to go':sayNum(s.fd-s.y)+' to go'}.`);
  P.innerHTML=(mine?`<h2>Your ball: ${ord(s.down)} &amp; ${s.fd>=100?'goal':s.fd-s.y}</h2><p class="sub">On the ${spot(s.y).toLowerCase()}. ${s.blitz?'<b>They called a BLITZ!</b> ':''}Pick a play: harder plays can gain more.${halfTxt(s)}</p>
  <div class="plays">${playCards(s.down,s.fd-s.y,s.y,s.runRun,s.bombRun,h2play)}${s.down===4&&s.y>=60?h2play('fg','Field goal','3 pts','Medium question.'):''}${s.down===4?h2play('punt','Punt','Safe','No question.'):''}</div>`
  :`<h2>Defense</h2><p class="sub">${nm} is calling a play…${halfTxt(s)}</p><div class="row"><button class="btn ${s.blitz?'go':'dk'}" data-a="h2blitz">${s.blitz?'Blitz is ON':'Call a blitz'}</button></div><p class="note">Blitz: win the play and your stop is 50% bigger. Lose it and they gain 50% more.</p>`)+emoteBar()}
 else if(s.phase==='pat'){scene=h2Scene('kick');
  P.innerHTML=(mine?`<h2>Extra point</h2><div class="plays"><button class="play" data-a="h2pat" data-v="kick"><b>Kick it</b><span class="y">+1</span><small>Easy question.</small></button><button class="play" data-a="h2pat" data-v="two"><b>Go for two</b><span class="y">+2</span><small>Hard question.</small></button></div>`:`<h2>Extra point</h2><p class="sub">${nm} is deciding: kick or go for two…</p>`)+emoteBar()}
 if(s.paused)showPause()}
const qUI=(q,pre)=>{let ui='';
 if(q.kind==='mc')ui=`<div class="choices${q.txt?' one':''}">${q.choices.map((h,i)=>`<button class="ch${q.txt?' txt':''}" data-a="${pre}ch" data-i="${i}" disabled><span class="k">${i+1}</span><span>${h}</span></button>`).join('')}</div>`;
 if(q.kind==='cmp')ui=`<div class="choices" style="grid-template-columns:repeat(3,minmax(0,1fr))">${['<','=','>'].map(x=>`<button class="ch sym" data-a="${pre}cmp" data-v="${x}" disabled><span>${esc(x)}</span></button>`).join('')}</div>`;
 if(q.kind==='ord')ui=`<div class="lab">Your order</div><div class="slots" id="slots"></div><div class="chips" id="chips"></div><button class="btn go" data-a="${pre}check" id="chk" disabled>Lock it in</button>`;
 const show=q.kind==='cmp'?`<div class="cmp">${q.a.h}<span class="blank">?</span>${q.b.h}</div>`:q.kind==='ord'||!q.show?'':`<div>${q.show}</div>`;
 return`<p class="qp">${q.prompt}</p>${show?`<div class="show">${show}</div>`:''}${ui}`};
function h2Q(m){const s=HG.st;s.play=m.play;s.blitz=m.blitz;s.phase='q';HG.paused=false;h2Hud();const q=m.q,mine=s.off===HG.side,hut=m.hut||700;
 HG.cur={qid:m.qid,q,lim:m.lim*1000,t0:performance.now()+hut,done:0,open:false};HG.sel=[];
 scene=m.play==='kr'?h2KickScene():h2Scene(['fg','kick'].includes(m.play)?'kick':m.play==='two'?'pass':m.play);scene.lt0=HG.cur.t0;scene.ld=HG.cur.lim;
 P.innerHTML=`<span class="tag">${mine?'Your '+(m.call?esc(m.call):LBL2[m.play]):'Defense vs the '+(m.call?esc(m.call):LBL2[m.play])}${m.blitz?' · BLITZ':''} · ${esc(CAT[q.cat]||'Study')}</span><div class="clock"><i id="ck"></i>${m.cut?`<b class="cut" style="left:${(1-m.cut)*100}%"></b>`:''}</div>${m.cut&&mine?'<p class="note">Deep ball: answer before the bar reaches the white line, or it\'s broken up.</p>':''}${qUI(q,'h2')}<p class="note" id="h2s">Get ready… both of you get this question. Right and fast wins.</p><div id="fbx"></div>`;
 if(q.kind==='ord')h2Ord();
 mountPlayCard(mine?m.play:'def',HG.cur);
 // Choices unlock when the clock starts, so nobody gets a head start
 setTimeout(()=>{const c=HG&&HG.cur;if(!c||c.qid!==m.qid||c.done)return;c.open=true;P.querySelectorAll('[data-a=h2ch],[data-a=h2cmp]').forEach(b=>b.disabled=false);if(c.q.kind==='ord')h2Ord();const h=$('#h2s');if(h)h.textContent='Go!';scene.mode='live';sfx.hut();crowdOn()},hut)}
function h2Ord(){const c=HG.cur,q=c.q,n=q.items.length,lock=!c.open||c.done;
 $('#slots').innerHTML=HG.sel.length?HG.sel.map((i,k)=>`${k?'<span class="lt">&lt;</span>':''}<button class="chip" data-a="h2slot" data-i="${k}" ${lock?'disabled':''}>${q.items[i].h}</button>`).join(''):'<span class="note">Tap the smallest first…</span>';
 $('#chips').innerHTML=q.items.map((it,i)=>`<button class="chip" data-a="h2chip" data-i="${i}" ${HG.sel.includes(i)||lock?'disabled':''}>${it.h}</button>`).join('');$('#chk').disabled=HG.sel.length!==n||lock}
function h2Answer(ans,el){const c=HG&&HG.cur;if(!c||c.done||!c.open)return;c.done=1;const ms=Math.min(c.lim,Math.max(0,performance.now()-c.t0));c.ms=ms;c.ans=ans;c.none=ans==null;
 sk().emit('answer',{qid:c.qid,ans,ms});P.querySelectorAll('[data-a=h2ch],[data-a=h2cmp],[data-a=h2chip],[data-a=h2slot]').forEach(b=>b.disabled=true);if(el)el.classList.add('pk');if(c.q.kind==='ord'&&$('#chk'))$('#chk').disabled=true;
 const h=$('#h2s');if(h)h.innerHTML=ans==null?'Time ran out.':`Locked in at <b>${(ms/1000).toFixed(1)} s</b>. Waiting for ${pname(HG.g[other(HG.side)])}…`}
const OFFGOOD={gain:1,td:1,fg:1,pat:1,kr:1,krtd:1};
async function h2Result(r){const s=HG.st;if(!s)return;const g0=HG,c=HG.cur&&HG.cur.qid===r.qid?HG.cur:null,q=r.q,sc=scene,spec=HG.spec;HG.cur=null;sc.mode='out';
 if(c){P.querySelectorAll('[data-a=h2ch]').forEach(b=>{b.disabled=true;if(+b.dataset.i===r.ans)b.classList.add('ok');else if(b.classList.contains('pk'))b.classList.add('no')});
  P.querySelectorAll('[data-a=h2cmp]').forEach(b=>{b.disabled=true;if(b.dataset.v===r.ans)b.classList.add('ok');else if(b.classList.contains('pk'))b.classList.add('no')})}
 // Watchers (and a player who reconnected) see the question now, with its answer
 const reveal=q&&!c?`<div class="card"><span class="tag">${esc(CAT[q.cat]||'Study')}</span><p class="qp">${q.prompt}</p>${q.kind==='cmp'?`<div class="show"><div class="cmp">${q.a.h} <span class="sg">${esc(q.ans)}</span> ${q.b.h}</div></div>`:q.kind==='ord'?`<div class="show">${q.ans.map(i=>q.items[i].h).join(' &lt; ')}</div>`:`${q.show?`<div class="show">${q.show}</div>`:''}<p class="out">Answer: <b>${q.choices[q.ans]}</b></p>`}</div>`:'';
 if($('#fbx'))$('#fbx').innerHTML='<p class="lab">Play is live…</p>';else P.innerHTML=reveal+'<p class="lab">Play is live…</p>';
 const k=r.kind,gn=r.gain,meOff=spec?true:r.off===HG.side,pen=r.pen,pre=!!pen&&['falseStart','delay','offside','offset'].includes(pen.key),offGood=k==='pen'?!!pen&&pen.on==='def':!!OFFGOOD[k],good=spec?offGood:offGood===meOff;
 if(!AUD.crowdSrc)crowdOn();
 if(k==='kr'||k==='krtd'||k==='touchback')await kickoffAnim(sc,{spot:k==='krtd'?100:(pen?r.y-pen.yds:r.y),td:k==='krtd',touchback:k==='touchback',team:pl(HG.g[r.off]).team});
 else if(k==='pen'){if(pre)await preSnapAnim(sc,pen.key);else if(pen.key==='holdO')await stuffAnim(sc);else await incAnim(sc)}
 else if(k==='td')await (r.play==='run'?runAnim:catchAnim)(sc,Math.max(1,gn),true);
 else if(k==='gain')await (r.play==='run'?runAnim:catchAnim)(sc,gn,false);
 else if(k==='stuff')await stuffAnim(sc);else if(k==='sack')await sackAnim(sc);else if(k==='int')await intAnim(sc);
 else if(k==='inc')await incAnim(sc);else if(k==='punt')await puntAnim(sc);
 else if(k==='fg'||k==='fgmiss'||k==='blocked')await kickAnim(sc,k==='fg');
 else if(k==='pat'||k==='patmiss'){if(r.play==='two'){if(k==='pat')await catchAnim(sc,4,true);else await sackAnim(sc)}else await kickAnim(sc,k==='pat')}
 crowdOff();sfx.whistle();if(HG!==g0)return;
 const bothRight=!!(r.a&&r.b&&r.a.ok&&r.b.ok);const HL={inc:r.broken?'Right, but too slow: broken up':bothRight?'Pass defended: they were faster':'Incomplete',stuff:bothRight?'Stopped: they were faster':'Stuffed!',kr:`Return to the ${r.y}`,krtd:'Return touchdown!',touchback:'Touchback',pen:pen?(pen.offsetting?'Offsetting flags':'Flag: '+pen.n):'',gain:`+${gn} yards`,td:'TOUCHDOWN!',sack:'Sacked!',int:'Intercepted!',fg:"Field goal is good!",fgmiss:'No good!',blocked:'Blocked!',pat:r.play==='two'?'2 points!':'Extra point good',patmiss:'No good',punt:'Punt',none:'No gain'};
 ban((HL[k]||'').toUpperCase(),good?'#ffe14d':'#ff6060',sc);if(k==='td'||(k==='int'&&!meOff)){if(k==='td')sfx.td(pl(HG.g[r.off]).team);boom(['#ffe14d','#fff',TM[pl(LG.me).team].p])}
 if(pen)flagSequence(sc,pen,pre?sc.x0:sc.ball.x,((pl(HG.g[pen.by])||{}).av||{}).num);
 else if(!['kr','krtd','touchback'].includes(k)){announce(callPlayText({kind:k,gain:gn,team:pl(HG.g[r.off]).team,first:r.first,play:r.play}));
  const sig={td:'td',fg:'td',pat:'td',inc:'inc',fgmiss:'inc',patmiss:'inc',blocked:'inc'}[k]||(k==='int'||r.first?'first':null);if(sig)refSignal(sc,sig,2400,k==='int'?-sc.d:sc.d)}
 if(['pat','patmiss','fg'].includes(k))HG.kickNext=true;if(k==='fg')setTimeout(()=>fightSong(pl(HG.g[r.off]).team),600);
 s.score=r.score;h2Hud();const nm=x=>pname(HG.g[x]);
 const row=(sd,A)=>`<div class="rc${sd===HG.side?' me':''}">${pav(HG.g[sd],'av xs')}<b>${nm(sd)}</b><span class="${A.ok?'ok2':'bad3'}">${A.ok?'Right':'Wrong'}</span><span>${A.none?'no answer':(A.ms/1000).toFixed(1)+' s'}</span></div>`;
 let why='';if(r.a&&r.b){const A=r[r.off],D=r[other(r.off)],on=nm(r.off),dn=nm(other(r.off));
  why=A.ok&&D.ok?`Both right. ${A.ms<=D.ms?on:dn} was ${r.gap} s faster: ${r.gap<1?'a small':r.gap<=3?'a solid':'a big'} play.`:A.ok?`${on} got it, ${dn} missed: big play for the offense.`:D.ok?`${dn} got it, ${on} missed: big play for the defense.`:'Nobody got it right.'}
 const pt=pen?` <b>Flag: ${esc(pen.n)}${pen.by&&!pen.offsetting?` on ${esc(nm(pen.by))}`:''}.</b> ${esc(pen.why||'')} ${esc(pen.call||'')}`:'';
 const extra=(r.broken?` The answer was right, but a deep ball has to be answered before the white line on the clock (${r.broken} s). Otherwise the safety gets there first.`:'')+(r.pa?` (${r.pa})`:'')+(r.callNote?` (${esc(r.callNote)})`:'')+(r.first?' First down!':r.turnover==='downs'?' Turnover on downs.':r.turnover==='stall'?' The drive stalls.':'');
 const html=`<div class="fb${good?'':' bad'}"><h3>${HL[k]||''}</h3>${r.a?`<div class="race">${row('a',r.a)}${row('b',r.b)}</div>`:''}<p class="out">${why}${extra}${pt}${r.blitz?' (Blitz was on.)':''}</p>${q&&!spec?`<div class="clip"><b>Coach's clipboard</b>${r.why}</div>`:''}${spec?`<p class="note" id="wcount"></p><button class="btn dk" data-a="lg-back">Stop watching</button>`:'<button class="btn go" data-a="h2next" id="nx">Next play</button>'}</div>${emoteBar()}`;
 if($('#fbx'))$('#fbx').innerHTML=html;else P.innerHTML=reveal+html;{const nx=$('#nx');if(nx&&innerWidth>=1000)nx.scrollIntoView({block:'nearest'})}
 const mine=!spec&&r[HG.side];if(q&&mine&&!mine.ok){const pk=c&&c.ans!=null?(q.kind==='mc'?q.choices[c.ans]:q.kind==='cmp'?esc(c.ans):c.ans.map(i=>q.items[i].h).join(' &lt; ')):null;openWork(q,pk,!c||c.none)}}
async function incAnim(sc){const d=sc.d,w=sc.wr[0],px=sc.x0+d*96,py=MID-34;tw(w,px-d*6,py,550);throwBall(sc,px+d*14,py+6,600,28);await wait(620);w.down=1;await wait(500)}
function h2Final(f){$('#wk').hidden=true;const xp=HG.xp,draw=f.status==='final'&&!f.w,g=HG.g,spec=HG.spec,win=f.w===LG.me,R0=f.recap;if(!spec&&f.xp)leagueXp(f.xp[g.a===LG.me?'a':'b']);SCR='done';HG=null;crowdOff();
 if(!spec&&!draw){if(win){boom(['#ffe14d','#fff',TM[pl(LG.me).team].p]);sfx.td(pl(LG.me).team)}else{sfx.whistle('long');sfx.bad()}}say(draw?'TIE GAME':spec?`FINAL: ${pname(f.w).toUpperCase()} WINS.`:win?'YOU WIN!':`${pname(f.w).toUpperCase()} WINS.`);
 const mySide=g.a===LG.me?'a':'b',sa=f.sa,sb=f.sb;
 P.innerHTML=`<h2>${draw?'Tie game':spec?'Final':f.status==='forfeit'?(win?'You win by forfeit':'Forfeit'):win?'Victory!':'Tough loss'}</h2>${f.status==='final'?`<div class="big">${spec||mySide==='a'?sa:sb}–${spec||mySide==='a'?sb:sa}</div>`:''}
 ${xp!=null?`<p class="lab">+${xp} XP · ${studyLabel(g)}</p>`:''}
 ${R0?recapHTML(Object.assign({},g,{recap:R0})):''}
 <div class="row"><button class="btn go" data-a="lg-back">Back to league</button>${spec?'':'<button class="btn dk" data-a="train">Coach report & drills</button><button class="btn dk" data-a="lg-prac"  data-v="">Practice vs computer</button>'}</div>`;refreshLG()}

/* ---------- watching a live game ---------- */
function watchPhase(){const s=HG.st;if(!s)return;h2Hud();const nm=pname(HG.g[s.off]);scene=h2Scene(s.phase==='pat'?'kick':'pass');say(`WATCHING: ${pname(HG.g.a).toUpperCase()} VS ${pname(HG.g.b).toUpperCase()}`);
 P.innerHTML=`<h2>Watching live</h2><div class="vs">${pav(HG.g.a,'av lg')}<b>${pname(HG.g.a)}</b><span class="ps" style="font-size:12px">VS</span>${pav(HG.g.b,'av lg')}<b>${pname(HG.g.b)}</b></div>
 <p class="sub">${s.phase==='pat'?`${nm} is going for the extra point.`:`${nm} has the ball: ${ord(s.down)} &amp; ${s.fd>=100?'goal':s.fd-s.y} on the ${spot(s.y).toLowerCase()}.`}${s.blitz?' The defense is blitzing!':''}</p>
 <p class="note">You'll see each question right after the play, so nobody can help with answers.</p><p class="note" id="wcount"></p>${emoteBar()}<div class="row"><button class="btn dk" data-a="lg-back">Stop watching</button></div>`;
 if(s.paused)showPause()}
function watchQ(m){const s=HG.st;if(s){s.play=m.play;s.phase='q'}const sc=scene=m.play==='kr'?h2KickScene():h2Scene(['fg','kick'].includes(m.play)?'kick':m.play==='two'?'pass':m.play);sc.lt0=performance.now()+700;sc.ld=m.lim*1000;setTimeout(()=>{if(scene===sc){sc.mode='live';crowdOn()}},700);
 P.innerHTML=`<span class="tag">${esc(m.cat||'Question')} · ${LBL2[m.play]||''}${m.blitz?' · BLITZ':''}</span><h2>Question in play…</h2><p class="sub" id="h2s">${pname(HG.g.a)} and ${pname(HG.g.b)} are answering.</p><div id="fbx"></div>${emoteBar()}<div class="row"><button class="btn dk" data-a="lg-back">Stop watching</button></div>`}

/* ---------- practice vs the computer (uses the solo game engine, nothing counts) ---------- */
const myAv=()=>PRAC&&PRAC.av?PRAC.av:SOLO_AV;
function startPractice(team,minutes=studyMinutes,subject=studyChoice()?.subject){const me=pl(LG.me);if(!team||team===me.team)team=pick(TEAMS.filter(x=>x.id!==me.team)).id;
 PRAC={minutes,xp:0,saved:SEA,savedG,opp:team,clock:LG.settings.clock||20,av:me.av};stopLeague();leaveGame();SCR='prac';
 SEA={subjects:subject?[subject]:[...(LG.settings.subjects||['math'])],team:me.team,games:1,len:2,clock:'normal',week:0,sched:[team],res:[],rec:Object.fromEntries(TEAMS.map(x=>[x.id,{w:0,l:0,pf:0,pa:0}])),phase:'practice',po:null,stats:{},pw:Object.fromEntries(TEAMS.map(x=>[x.id,0]))};
 savedG=null;startGame(team,'practice')}
function endPractice(){const g=G,me=TM[SEA.team],op=TM[g.opp],win=g.me>g.them,P0=PRAC;G.phase='over';
 crowdOff();$('#wk').hidden=true;$('#hQ').textContent='FINAL';SEA=P0.saved;savedG=P0.savedG;PRAC=null;
 api(`/api/league/${LME.code}/practice`,{cats:g.stats}).catch(()=>{});
 if(win){boom([me.p,me.s,'#ffe14d','#fff']);sfx.td(me.id)}else{sfx.whistle('long');sfx.bad()}say(`PRACTICE: ${me.id} ${g.me}, ${op.id} ${g.them}`);
 const rows=Object.entries(g.stats).map(([k,[r,t]])=>({k,r,t,p:r/t})).sort((a,b)=>a.p-b.p),acc=g.total?Math.round(g.right/g.total*100):0;
 P.innerHTML=`<h2>Practice ${win?'win':'done'}</h2><div class="big">${g.me}–${g.them}</div><p class="sub">+${P0.xp} XP · ${P0.minutes} min practice · Standings unchanged.</p>
 <div class="stats"><div><b>${acc}%</b>Accuracy (${g.right}/${g.total})</div><div><b>${g.best}</b>Best streak</div></div>
 <div class="bars">${rows.map(x=>`<div class="bar"><span>${esc(CAT[x.k]||'Study pack')}</span><span class="tr"><i style="width:${Math.max(4,x.p*100)}%;background:${x.p>=.7?'var(--good)':x.p>=.4?'var(--hi)':'var(--bad)'}"></i></span><span>${x.r}/${x.t}</span></div>`).join('')}</div>
 <div class="row"><button class="btn go" data-a="lg-prac" data-v="${op.id}">Practice again</button><button class="btn dk" data-a="lg-back">Back to league</button></div>`;G=null}

/* ---------- buttons ---------- */
Object.assign(ACT,{
 'lg-home':lgHome,'lg-new':lgNew,'au-in':openSignIn,'au-up':openSignUp,'au-out':async()=>{await signOut();lgHome()},'lg-create':lgCreate,'lg-join':()=>lgJoin($('#jcode').value),'lg-joinsend':lgJoinSend,
 pickteam:(v,b)=>{PICK=v;P.querySelectorAll('[data-a=pickteam]').forEach(x=>x.setAttribute('aria-pressed',x===b))},
 'lg-open':v=>lgOpen(v),'lg-back':()=>{leaveGame();if(G&&PRAC){SEA=PRAC.saved;savedG=PRAC.savedG;PRAC=null;G=null}lgOpen(LME.code)},
 'lg-day':(v,b)=>{DAYS.has(+v)?DAYS.delete(+v):DAYS.add(+v);b.setAttribute('aria-pressed',DAYS.has(+v))},
 'lg-sched':lgSched,'lg-move':v=>lgMove(v),'lg-movesave':v=>lgMoveSave(v),'lg-movenow':v=>lgMoveSave(v,1),'lg-movex':()=>{document.activeElement&&document.activeElement.blur();renderHub()},
 'lg-copy':()=>{const u=`${location.origin}/?join=${LG.code}`;navigator.clipboard.writeText(u).then(()=>{$('#cpn').textContent='Copied! Send it to your friends.'},()=>{$('#cpn').textContent=u})},
 'lg-md':()=>navigator.clipboard.writeText(lgMd()).then(()=>toast('Results copied.'),()=>download('league-results.md',lgMd(),'text/markdown')),
 'lg-ics':lgIcs,'lg-device':lgDevice,'lg-devcopy':()=>{const i=$('#devbox input');navigator.clipboard.writeText(i.value).then(()=>toast('Link copied.'),()=>i.select())},
 'lg-forget':(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to remove';return}MY=MY.filter(m=>m.code!==v);saveMy();lgHome()},
 'lg-game':v=>lgGame(v),'lg-watch':v=>lgGame(v,true),'lg-prac':v=>startPractice(v),
 'lg-recap':v=>{OPEN_RECAP=OPEN_RECAP===v?null:v;renderHub()},
 'lg-chal':async v=>{if(!validMinutes())return;try{await api(`/api/league/${LG.code}/challenge`,{to:v,minutes:studyMinutes,subject:studyChoice().subject});toast(`Challenge sent to ${pname(v)}!`);refreshHub()}catch(e){toast(esc(e.message))}},
 'lg-chyes':async v=>{try{await api(`/api/league/${LG.code}/challenge/${v}/accept`,{})}catch(e){toast(esc(e.message));refreshHub()}},
 'lg-chno':async v=>{try{await api(`/api/league/${LG.code}/challenge/${v}/decline`,{})}catch(e){}refreshHub()},
 'lg-chcancel':async v=>{try{await api(`/api/league/${LG.code}/challenge/${v}/cancel`,{})}catch(e){}refreshHub()},
 'lg-subj':v=>{let l=[...(LG.settings.subjects||['math'])];const i=l.indexOf(v);i>=0?l.splice(i,1):l.push(v);if(!l.length)return;api(`/api/league/${LG.code}/settings`,{settings:{subjects:l}}).then(refreshHub,e=>toast(esc(e.message)))},
 'lg-settings':async()=>{try{await api(`/api/league/${LG.code}/settings`,{settings:{name:$('#st-name').value,clock:+$('#st-clock').value,diff:$('#st-diff').value,drives:+$('#st-drives').value,playoff:+$('#st-po').value,subjMode:$('#st-sm').value}});document.activeElement&&document.activeElement.blur();toast('Settings saved.');refreshHub()}catch(e){$('#terr').textContent=e.message}},
 'lg-reset':async(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again: clears all games';return}try{await api(`/api/league/${LG.code}/schedule/reset`,{});refreshHub()}catch(e){$('#terr').textContent=e.message}},
 'lg-kick':async(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='remove?';return}try{await api(`/api/league/${LG.code}/players/${v}/remove`,{});refreshHub()}catch(e){toast(esc(e.message))}},
 'lg-packdel':async(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to remove';return}try{await api(`/api/league/${LG.code}/packs/remove`,{id:v});refreshHub()}catch(e){toast(esc(e.message))}},
 'av-league':()=>avEditor('league'),'av-solo':()=>avEditor('solo'),
 'av-set':v=>{const i=v.indexOf(':'),k=v.slice(0,i),x=v.slice(i+1);AVE.av[k]=k==='skin'?+x:x;drawAv()},
 'av-demo':()=>{AVE.demo=performance.now()},'av-save':(v,b)=>avSave(b),'av-cancel':()=>{const c=AVE&&AVE.ctx;AVE=null;c==='league'?lgOpen(LME.code):title()},
 h2pick:v=>{sk().emit('pick-subject',v)},
 h2ready:(v,b)=>{sk().emit('ready');b.disabled=true},
 h2call:v=>{sk().emit('call',v);P.innerHTML='<p class="lab">Snap…</p>'},
 h2blitz:()=>sk().emit('blitz',!(HG.st&&HG.st.blitz)),
 h2pat:v=>{sk().emit('pat',v);P.innerHTML='<p class="lab">Lining up…</p>'},
 h2ch:(v,b)=>h2Answer(+b.dataset.i,b),h2cmp:(v,b)=>h2Answer(v,b),
 h2chip:(v,b)=>{if(!HG.cur||!HG.cur.open)return;HG.sel.push(+b.dataset.i);h2Ord()},h2slot:(v,b)=>{if(HG.cur&&!HG.cur.done){HG.sel.splice(+b.dataset.i,1);h2Ord()}},
 h2check:()=>h2Answer([...HG.sel],null),
 h2next:(v,b)=>{sk().emit('next');b.disabled=true;b.textContent=`Waiting for ${pname(HG.g[other(HG.side)])}…`},
 emote:(v,b)=>{const s=sk();if(s)s.emit('emote',+v);b.disabled=true;setTimeout(()=>{b.disabled=false},1500)},
});
