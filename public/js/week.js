/* Student study page in school mode: the email invitation, "This week", test reminders and readiness levels,
   study guides, and smart practice that brings back what the student misses most. Teachers get a link to their portal. */
const weekBox=document.querySelector('#week');
const wesc=v=>{const s=document.createElement('span');s.textContent=String(v??'');return s.innerHTML};
const W={ask:null,data:null,q:null,fb:null,pick:null,streak:0,open:null,only:null,seq:0,invite:new URLSearchParams(location.search).get('invite')};
const tz=()=>-new Date().getTimezoneOffset();
async function wapi(path,body){
  const h=await authHeader();
  const r=await fetch(path,{method:body?'POST':'GET',headers:{...h,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(Error(j.error||'Try again.'),{status:r.status});
  return j;
}
const day=t=>new Date(t).toLocaleDateString([],{weekday:'long',month:'short',day:'numeric'});
const when=t=>day(t)+' at '+new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const signedInNow=()=>AUTH.mode!=='clerk'||!!(AUTH.clerk&&AUTH.clerk.user);
function level(r){
  if(!r||!r.total)return'';
  const band=r.pct>=80?'hi':r.pct>=50?'mid':'lo';
  return`<div class="lvl"><span class="lv lv${r.lv}">Lv ${r.lv}</span><div><div class="row" style="gap:6px"><b>${wesc(r.title)}</b><span class="note">${r.pct}% ready${r.next?` · ${wesc(r.next.title)} at ${r.next.at}%`:' · ready for a 100!'}</span></div>
    <div class="bar ${band}" style="margin:6px 0 3px"><i style="width:${Math.max(2,r.pct)}%"></i></div><small>${r.mastered} of ${r.total} questions mastered</small></div></div>`;
}

/* ---------- the invitation link ---------- */
async function inviteFlow(){
  const token=W.invite;
  try{
    const info=await wapi('/api/class/invite/open',{token});
    if(!signedInNow()){
      weekBox.innerHTML=`<div class="card"><div class="bd" style="display:grid;gap:12px"><h1 style="font-size:22px">You're invited to ${wesc(info.class)}</h1>
      <p class="note">${wesc(info.school)} uses Blitz Grade to study for tests. Sign in with <b>${wesc(info.email)}</b> to join.</p>
      <p class="note">Under 13? Ask a parent to sign in for you with their email.</p>
      <div class="row"><button class="btn primary" data-w="signin">Sign in to join</button></div></div></div>`;return}
    const r=await wapi('/api/class/invite/accept',{token});
    W.invite=null;history.replaceState(null,'',location.pathname);
    weekBox.innerHTML=`<div class="alert" style="background:var(--okBg);border-color:#bfe5cb;color:var(--ok)">You joined ${wesc(r.class)}. Welcome!</div>`;
    setTimeout(weekRefresh,900);
  }catch(e){
    weekBox.innerHTML=`<div class="card"><div class="bd" style="display:grid;gap:10px"><h1 style="font-size:20px">That invite didn't work</h1><p class="note">${wesc(e.message)}</p>
    ${e.status===403?'<div class="row"><button class="btn" data-w="signout">Sign out and use another account</button></div>':''}</div></div>`;
  }
}

/* ---------- this week ---------- */
async function weekRefresh(){
  const id=++W.seq;
  if(!weekBox)return;
  if(W.invite)return inviteFlow();
  if(!signedInNow()){weekBox.innerHTML='';return}
  try{
    const me=await wapi('/api/class/me');if(id!==W.seq)return;
    if(me.role==='teacher'){weekBox.innerHTML=`<div class="card cta"><div><h2 style="font-size:17px">Blitz Grade for Teachers</h2><p>Upload study guides, schedule them, set test dates, invite students and see who is ready.</p></div><a class="btn primary" href="/teach">Open teacher portal</a></div>`;return}
    document.body.dataset.member='1';
    const board=document.querySelector('#board');if(board&&!board.querySelector('h1'))board.innerHTML='';
    W.data=await wapi('/api/class/s/week?tz='+tz());if(id!==W.seq)return;
    drawWeek();
  }catch(e){if(id===W.seq)weekBox.innerHTML=''} // not joined: the roster invitation below explains
}
function drawWeek(){
  const d=W.data;if(W.q)return drawPractice();
  const now=d.now,wk=d.week?`Week ${d.week}`:`Week of ${new Date(now-((new Date(now).getDay()+6)%7)*864e5).toLocaleDateString([],{month:'long',day:'numeric'})}`;
  const alerts=d.tests.filter(t=>t.reminder&&t.reminder.level!=='week');
  const canPlay=d.assignments.some(a=>a.playOpen),many=d.groups.length>1;
  let h=`<div class="greet"><p>${wesc(d.groups.join(' · '))} · ${wesc(wk)}</p><h1>This week</h1></div>`;
  h+=alerts.map(t=>`<div class="alert ${t.reminder.level}">📝 <span><b>${wesc(t.title)}</b> · ${wesc(t.reminder.text)}</span></div>`).join('');
  if(canPlay)h+=`<div class="card cta"><p>${d.focus.length?`Focus on <b>${d.focus.map(wesc).join(', ')}</b>. `:''}Practice brings back what you miss most. Get every question right three times in a row to reach Level 5: ready for a 100. The games count too: open one under What to study.</p><button class="btn primary" data-w="practice">Start practice</button></div>`;
  if(d.tests.length)h+=`<div class="card"><div class="hd"><h2>Coming up</h2></div>${d.tests.map(t=>`<div class="item"><div class="top"><b>📝 ${wesc(t.title)}</b><span class="pill ${t.days<=1?'red':t.days<=3?'amber':'gray'}">${t.days===0?'Today':t.days===1?'Tomorrow':`In ${t.days} days`}</span></div>
    <span class="note">${wesc(when(t.at))}${many?' · '+wesc(t.group):''}${t.covers.length?' · Covers '+t.covers.map(wesc).join(', '):''}</span>${t.notes?`<span>${wesc(t.notes)}</span>`:''}${level(t.ready)}</div>`).join('')}</div>`;
  h+=`<div class="card"><div class="hd"><h2>What to study</h2></div>${d.assignments.map(a=>`<div class="item"><div class="top"><b>${wesc(a.title)}</b>${a.subject?`<span class="pill gray">${wesc(a.subject)}</span>`:''}${a.dueAt?`<span class="pill amber">Due ${wesc(day(a.dueAt))}</span>`:''}</div>
    ${a.playOpen?level(a.ready):`<span class="note">Practice opens ${wesc(when(a.playAt))}</span>`}
    <div class="row"><button class="btn sm" data-w="study" data-v="${a.id}" aria-expanded="${W.open===a.id}">${W.open===a.id?'Hide study guide':'Study guide'}</button>${a.playOpen?`<button class="btn sm primary" data-w="practice" data-v="${a.id}">Practice this</button><a class="btn sm" href="/football?class=${encodeURIComponent(a.id)}">🏈 Play football</a><a class="btn sm" href="/lane/?class=${encodeURIComponent(a.id)}">🏰 Play Castle Riot</a>`:''}</div>
    ${W.open===a.id?`<div class="guide">${a.notes?`<p>${wesc(a.notes)}</p>`:''}${a.terms.length?`<dl>${a.terms.map(x=>`<dt>${wesc(x.t)}</dt><dd>${wesc(x.d)}</dd>`).join('')}</dl>`:''}${!a.notes&&!a.terms.length?'<p class="note">Your teacher added practice questions for this one. Tap Practice this.</p>':''}</div>`:''}
  </div>`).join('')||'<div class="empty">Nothing assigned right now. Your teacher\'s next study guide will show up here.</div>'}</div>`;
  h+=askCard(d);
  weekBox.innerHTML=`<div style="display:grid;gap:16px">${h}</div>`;
}
/* ---------- ask your teacher: preset messages only, no typing ---------- */
function askCard(d){
  const N=d.nudges;if(!N)return'';
  const A=W.ask,many=d.groups.length>1,group=A&&A.group||d.groups[0];
  const kind=A&&N.options.find(n=>n.id===A.kind);
  const choices=kind&&kind.about==='a'?d.assignments.filter(a=>a.group===group).map(a=>[a.id,a.title]):kind&&kind.about==='t'?d.tests.filter(t=>t.group===group).map(t=>[t.id,t.title]):[];
  const sentToday=N.sent.filter(n=>d.now-n.at<864e5);
  let h=`<div class="card"><div class="hd"><h2>Ask your teacher</h2></div><div class="bd" style="display:grid;gap:12px">
    <p class="note">Tap a message to send it to your teacher.</p>
    ${many?`<label class="field" style="max-width:260px">Class<select data-w="agroup">${d.groups.map(g=>`<option ${g===group?'selected':''}>${wesc(g)}</option>`).join('')}</select></label>`:''}
    <div class="asks">${N.options.map(n=>`<button class="ask" data-w="ask" data-v="${n.id}" aria-pressed="${!!A&&A.kind===n.id}">${wesc(n.text)}</button>`).join('')}</div>`;
  if(kind){
    h+=`<div class="askgo">${kind.about&&choices.length?`<label class="field">${kind.about==='a'?'Which one?':'Which test?'}${kind.need?'':' <small>Optional</small>'}<select data-w="aabout">${kind.need?'':'<option value="">Not about one thing</option>'}${choices.map(([id,t])=>`<option value="${id}" ${A.about===id?'selected':''}>${wesc(t)}</option>`).join('')}</select></label>`
      :kind.need?'<p class="note">Nothing to pick yet. This one opens once your teacher shares study materials.</p>':''}
      <div class="row"><button class="btn primary" data-w="asend" ${kind.need&&!choices.length?'disabled':''}>Send to teacher</button><button class="btn ghost" data-w="acancel">Cancel</button><span class="err" aria-live="polite">${wesc(A.err||'')}</span></div></div>`;
  }
  if(N.sent.length)h+=`<div><p class="note" style="margin-bottom:6px">Sent this week</p>${N.sent.slice(0,5).map(n=>{const o=N.options.find(x=>x.id===n.kind)||{text:''};
    return`<div class="sent"><span>${wesc(o.text)}${n.title?` <small class="note">${wesc(n.title)}</small>`:''}</span>${n.status==='new'?'<span class="pill gray">Sent</span>':n.status==='seen'?'<span class="pill blue">Seen</span>':'<span class="pill green">Done</span>'}</div>`}).join('')}</div>`;
  return h+'</div></div>';
}
async function sendAsk(){
  const d=W.data,A=W.ask,group=A.group||d.groups[0],sel=weekBox.querySelector('[data-w=aabout]');
  const about=sel?sel.value:'';
  try{await wapi('/api/class/s/nudge',{group,kind:A.kind,about:about||undefined});W.ask=null;
    W.data=await wapi('/api/class/s/week?tz='+tz()).catch(()=>W.data);drawWeek();
    weekBox.querySelector('.asks')?.insertAdjacentHTML('beforebegin','<div class="alert" style="background:var(--okBg);border-color:#bfe5cb;color:var(--ok)">Sent! Your teacher will see it.</div>')}
  catch(e){A.err=e.message;drawWeek()}
}
function drawPractice(){
  const q=W.q,f=W.fb,title=W.only?((W.data.assignments.find(a=>a.id===W.only)||{}).title||''):'Smart practice';
  let h=`<div class="card q"><div class="meta"><b>${wesc(title)}</b><span>${wesc(q.topic||q.assignment)}</span><span class="streak">${W.streak?`🔥 ${W.streak} in a row`:''}</span></div>
    <h2>${wesc(q.prompt)}</h2>${q.show?`<p class="show">${wesc(q.show)}</p>`:''}
    <div class="choices">${q.choices.map((c,i)=>{const cls=f?(c===f.answer?' right':i===W.pick?' wrong':''):'';return`<button class="choice${cls}" data-w="pick" data-v="${i}" ${f?'disabled':''}><span class="k">${String.fromCharCode(65+i)}</span>${wesc(c)}</button>`}).join('')}</div>`;
  if(f)h+=`<div class="fb ${f.correct?'ok':'no'}"><h3>${f.correct?(f.mastered?'Correct! Mastered ⭐':'Correct!'):'Not quite'}</h3>${f.correct?'':`<p>The answer is <b>${wesc(f.answer)}</b>.</p>`}${f.why?`<p>${wesc(f.why)}</p>`:''}${!f.correct&&f.steps.length?`<ol>${f.steps.map(s=>`<li>${wesc(s)}</li>`).join('')}</ol>`:''}${f.correct?'':'<p class="note">This one will come back soon.</p>'}</div>`;
  h+=`<div class="row" style="margin-top:16px">${f?'<button class="btn primary" data-w="next">Next question</button>':''}<button class="btn" data-w="done">Done for now</button></div></div>`;
  weekBox.innerHTML=h;
  const b=weekBox.querySelector(f?'[data-w=next]':'[data-w=pick]');if(b)b.focus({preventScroll:true});
}
async function nextQ(){
  W.fb=null;W.pick=null;
  try{W.q=await wapi('/api/class/s/next',{tz:tz(),assignment:W.only||undefined});drawPractice()}
  catch(e){W.q=null;drawWeek();weekBox.insertAdjacentHTML('afterbegin',`<p class="err">${wesc(e.message)}</p>`)}
}
weekBox&&weekBox.addEventListener('click',async e=>{
  const b=e.target.closest('[data-w]');if(!b||b.disabled)return;const a=b.dataset.w,v=b.dataset.v;
  if(a==='signin')return openSignIn();
  if(a==='signout'){await signOut();return}
  if(a==='ask'){W.ask={kind:v,group:W.ask&&W.ask.group,about:null,err:''};drawWeek()}
  if(a==='acancel'){W.ask=null;drawWeek()}
  if(a==='asend')sendAsk();
  if(a==='study'){W.open=W.open===v?null:v;drawWeek()}
  if(a==='practice'){W.only=v||null;W.streak=0;nextQ()}
  if(a==='next')nextQ();
  if(a==='pick'){W.pick=+v;weekBox.querySelectorAll('[data-w=pick]').forEach(x=>x.disabled=true);
    try{W.fb=await wapi('/api/class/s/answer',{qid:W.q.qid,choice:+v});W.streak=W.fb.correct?W.streak+1:0;drawPractice()}
    catch(err){nextQ()}}
  if(a==='done'){W.q=null;W.fb=null;W.only=null;W.data=await wapi('/api/class/s/week?tz='+tz()).catch(()=>W.data);drawWeek()}
});
weekBox&&weekBox.addEventListener('change',e=>{
  const b=e.target.closest('[data-w]');if(!b)return;
  if(b.dataset.w==='agroup'){W.ask={...(W.ask||{}),group:b.value,about:null};drawWeek()}
  if(b.dataset.w==='aabout'&&W.ask)W.ask.about=b.value;
});
