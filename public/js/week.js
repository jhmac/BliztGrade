/* Student dashboard for school mode: "This week" card, test reminders and readiness levels, study material,
   and smart practice that brings back what the student misses most. Teachers get a link to the planner. */
const weekBox=document.querySelector('#week');
const wesc=v=>{const s=document.createElement('span');s.textContent=String(v??'');return s.innerHTML};
const W={data:null,q:null,fb:null,streak:0,open:null,only:null,seq:0};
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
function meter(r){
  if(!r||!r.total)return'';
  return`<div class="lvl"><span class="badge l${r.lv}">Lv ${r.lv}</span><div><b>${wesc(r.title)}</b> · ${r.pct}% ready${r.next?` · ${r.next.title} at ${r.next.at}%`:' · ready for a 100!'}
    <span class="meter"><i style="width:${Math.max(3,r.pct)}%"></i></span><small>${r.mastered} of ${r.total} questions mastered</small></div></div>`;
}

async function weekRefresh(){
  const id=++W.seq;
  if(!weekBox)return;
  if(!(AUTH.clerk&&AUTH.clerk.user)&&AUTH.mode==='clerk'){weekBox.innerHTML='';return}
  try{
    const me=await wapi('/api/class/me');if(id!==W.seq)return;
    if(me.role==='teacher'){weekBox.innerHTML=`<div class="card coach"><h2>Class planner</h2><p>Upload study guides, schedule when study and play open, and set test dates.</p><a class="btn go" href="/teach">Open the planner</a></div>`;return}
    W.data=await wapi('/api/class/s/week?tz='+tz());if(id!==W.seq)return;
    drawWeek();
  }catch(e){if(id===W.seq)weekBox.innerHTML=''} // not joined yet: the invitation screen below explains
}
function drawWeek(){
  const d=W.data;if(W.q||W.fb)return drawPractice();
  const now=d.now,wk=d.week?`Week ${d.week}`:`Week of ${new Date(now-((new Date(now).getDay()+6)%7)*864e5).toLocaleDateString([],{month:'long',day:'numeric'})}`;
  const alerts=d.tests.filter(t=>t.reminder&&t.reminder.level!=='week');
  const canPlay=d.assignments.some(a=>a.playOpen);
  let h=`<section class="card week"><p class="lab">${wesc(d.group)} · ${wesc(wk)}</p><h1>This week</h1>`;
  h+=alerts.map(t=>`<div class="alert ${t.reminder.level}"><b>📝 ${wesc(t.title)}</b> · ${wesc(t.reminder.text)}</div>`).join('');
  if(d.focus.length)h+=`<p class="focus">🎯 Focus on: <b>${d.focus.map(wesc).join(', ')}</b></p>`;
  if(canPlay)h+=`<button class="btn go full" data-w="practice">▶ Practice now</button><p class="note">Practice brings back what you miss most, more and more as the test gets closer. Get every question right three times in a row to reach Level 5: ready for a 100.</p>`;
  if(d.tests.length)h+=`<h2>Coming up</h2>`+d.tests.map(t=>`<div class="tcard"><div class="row0"><b>📝 ${wesc(t.title)}</b><span class="days">${t.days===0?'Today':t.days===1?'Tomorrow':t.days+' days'}</span></div>
    <small>${wesc(when(t.at))}${t.covers.length?' · Covers '+t.covers.map(wesc).join(', '):''}</small>${t.notes?`<p>${wesc(t.notes)}</p>`:''}${meter(t.ready)}</div>`).join('');
  h+=`<h2>What to study</h2>`+(d.assignments.map(a=>`<div class="acard"><div class="row0"><b>${wesc(a.title)}</b>${a.subject?`<small>${wesc(a.subject)}</small>`:''}${a.dueAt?`<span class="days">Due ${wesc(day(a.dueAt))}</span>`:''}</div>
    ${a.playOpen?meter(a.ready):`<small>🎮 Practice opens ${wesc(when(a.playAt))}</small>`}
    <div class="row0"><button class="btn dk sm" data-w="study" data-v="${a.id}" aria-expanded="${W.open===a.id}">${W.open===a.id?'Hide study guide':'Study guide'}</button>${a.playOpen?`<button class="btn go sm" data-w="practice" data-v="${a.id}">Practice this</button>`:''}</div>
    ${W.open===a.id?`<div class="guide">${a.notes?`<p class="pre">${wesc(a.notes)}</p>`:''}${a.terms.length?`<dl>${a.terms.map(x=>`<dt>${wesc(x.t)}</dt><dd>${wesc(x.d)}</dd>`).join('')}</dl>`:''}${!a.notes&&!a.terms.length?'<p class="note">Your teacher added practice questions for this one. Tap Practice this.</p>':''}</div>`:''}
  </div>`).join('')||'<p class="note">Nothing assigned right now. Your teacher\'s next assignment will show up here.</p>');
  weekBox.innerHTML=h+'</section>';
}
function drawPractice(){
  const q=W.q,f=W.fb;
  let h=`<section class="card week"><div class="row0"><p class="lab">Practice${W.only?' · '+wesc((W.data.assignments.find(a=>a.id===W.only)||{}).title||''):''}</p><span class="days">🔥 ${W.streak} in a row</span></div>`;
  if(q){
    h+=`<p class="note">${wesc(q.assignment)}${q.topic?' · '+wesc(q.topic):''}</p><h2>${wesc(q.prompt)}</h2>${q.show?`<p class="qshow">${wesc(q.show)}</p>`:''}
    ${q.choices.map((c,i)=>`<button class="mode" data-w="pick" data-v="${i}" ${f?'disabled':''}><b>${String.fromCharCode(65+i)} · ${wesc(c)}</b></button>`).join('')}`;
  }
  if(f){
    h+=`<div class="fb ${f.correct?'ok':'no'}"><h3>${f.correct?(f.mastered?'Correct! Mastered ⭐':'Correct!'):'Not quite'}</h3>${f.correct?'':`<p>The answer is <b>${wesc(f.answer)}</b>.</p>`}${f.why?`<p>${wesc(f.why)}</p>`:''}${!f.correct&&f.steps.length?`<ol>${f.steps.map(s=>`<li>${wesc(s)}</li>`).join('')}</ol>`:''}${f.correct?'':'<p class="note">This one will come back soon.</p>'}</div>`;
  }
  h+=`<div class="row0">${f?'<button class="btn go" data-w="next">Next question</button>':''}<button class="btn dk" data-w="done">Done for now</button></div></section>`;
  weekBox.innerHTML=h;
  const b=weekBox.querySelector(f?'[data-w=next]':'[data-w=pick]');if(b)b.focus({preventScroll:true});
}
async function nextQ(){
  W.fb=null;
  try{W.q=await wapi('/api/class/s/next',{tz:tz(),assignment:W.only||undefined});drawPractice()}
  catch(e){W.q=null;weekBox.insertAdjacentHTML('afterbegin',`<p class="err">${wesc(e.message)}</p>`)}
}
weekBox&&weekBox.addEventListener('click',async e=>{
  const b=e.target.closest('[data-w]');if(!b||b.disabled)return;const a=b.dataset.w,v=b.dataset.v;
  if(a==='study'){W.open=W.open===v?null:v;drawWeek()}
  if(a==='practice'){W.only=v||null;W.streak=0;nextQ()}
  if(a==='next')nextQ();
  if(a==='pick'){weekBox.querySelectorAll('[data-w=pick]').forEach(x=>x.disabled=true);
    try{W.fb=await wapi('/api/class/s/answer',{qid:W.q.qid,choice:+v});W.streak=W.fb.correct?W.streak+1:0;drawPractice()}
    catch(err){nextQ()}}
  if(a==='done'){W.q=null;W.fb=null;W.only=null;W.data=await wapi('/api/class/s/week?tz='+tz()).catch(()=>W.data);drawWeek()}
});
