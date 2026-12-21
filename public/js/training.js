/* Private league training. The server owns the question, grade and progress. */
function trainingCard(){
  const best=LG.training?.slice().sort((a,b)=>b.rank-a.rank)[0];
  if(!best)return '';
  return `<div class="card camp"><div><b>${best.rank<0?'Get ready for kickoff':esc(best.name)+' · '+best.title}</b>
  <div class="note">${LG.balanced?'Skill matching on · Future opponents may change.':'Practice before or between games. Your record stays the same.'}</div></div>
  <button class="btn go" data-a="train">Training Center</button></div>`;
}
(()=>{
  const modes={timed:['Timed quiz',Infinity],warm:['Warm-up',5],focus:['Target practice',8],retry:['Missed questions',10],
    prep:['League prep',10],camp:['Study camp',20],free:['Free practice',Infinity]};
  let run,subject,version=0;
  const back='<button class="btn dk sm" data-a="lg-back">Back to league</button>';
  const info=()=>LG.training.find(x=>x.subject===subject);
  function show(html){
    P.innerHTML=html;
    P.scrollIntoView({block:'nearest'});
  }
  async function open(){
    const id=++version;
    stopLeague(); SCR='training'; run=null;
    show('<p class="lab">Opening your playbook…</p>'+back);
    try{
      const fresh=await api('/api/league/'+LME.code);
      if(SCR!=='training'||id!==version)return;
      setLeague(fresh);
      subject=studyChoice()?.subject;
      menu();
    }catch(e){if(SCR==='training')show(esc(e.message)+back)}
  }
  function menu(){
    run=null;
    const t=info();
    if(!t)return show('No active study material. '+back);
    const weak=t.topics.find(x=>x.right<x.total);
    show(`<div class="row">${back}</div><h2>Training Center</h2>
    <div class="row">${LG.training.map((x,i)=>`<button class="tog" data-a="trSubject" data-v="${i}" aria-pressed="${x===t}">${esc(x.name)}</button>`).join('')}</div>
    <section class="card coach">
    <b>Level ${ME_PROG.lv} · ${ME_PROG.xp} XP</b><div class="lab">Coach report · Only you</div>
    <div class="camp"><strong>${t.title}</strong><b>${t.count?t.score+'% mastery':'Ready to place'}</b></div>
    <progress max="100" value="${t.score}"></progress>
    <p>${t.next?`Next up · ${t.next} — ${t.target}% or better with ${t.need} scored questions`:'Top division reached!'}</p>
    <p class="note">${t.count} scored · Last 30 answers weighted by difficulty. Recent repeats and retries don’t count. Earned badges stay yours.</p>
    ${weak?`<b>Work on ${esc(weak.name)} next.</b>`:t.count?'Keep mixing topics to stay sharp.':'Start with a five-question warm-up.'}
    ${t.topics.map(x=>`<div class="bar"><span>${esc(x.name)}</span><progress max="${x.total}" value="${x.right}"></progress><span>${x.right}/${x.total}</span></div>`).join('')}
    </section>${timePicker()}<div class="row"><button class="btn go" data-a="studyDrill">Timed quiz</button><button class="btn dk" data-a="studyCPU">Play computer</button></div><div class="lab">Untimed drills</div>
    <div class="drills">${Object.entries(modes).filter(([id])=>id!=='timed').map(([id,[label,n]])=>`<button class="mode" data-a="trStart" data-v="${id}" ${id==='retry'&&!t.misses?'disabled':''}><b>${label}</b><span>${id==='retry'?t.misses+' to review':id==='free'?'Stop anytime':n+' questions'}${id==='focus'&&weak?' · '+esc(weak.name):''}</span></button>`).join('')}
</div>`);
  }
  function start(mode){
    run={mode,xp:0,until:mode==='timed'?Date.now()+studyMinutes*60000:null,total:mode==='retry'?info().misses:modes[mode][1],n:0,right:0,busy:false};
    next();
  }
  const active=r=>run===r&&SCR==='training';
  const exit='<button class="btn dk sm" data-a="trMenu">Training Center</button>';
  const send=body=>api('/api/league/'+LG.code+'/drill',body);
  function fail(r,e){if(active(r))show(`<p>${esc(e.message)}</p>${exit} ${back}`)}
  async function next(){
    const r=run;
    if(!r||r.busy)return;
    if(r.until&&Date.now()>=r.until)return finish();
    if(r.n>=r.total||r.mode==='retry'&&!info().misses)return finish();
    r.busy=true;
    try{
      const {q,key,label}=await send({subject,mode:r.mode});
      if(!active(r))return;
      Object.assign(r,{q,key,sel:[],busy:false});
      show(`<div class="camp"><span class="tag">${modes[r.mode][0]} · ${r.n+1}${isFinite(r.total)?' / '+r.total:''}</span>
      <b id="studyCountdown"></b><button class="btn dk sm" data-a="trFinish">End drill</button></div>
      <div class="lab">${esc(label)}</div>${qUI(q,'tr')}<div id="trFeedback" aria-live="polite"></div>`);
      P.querySelectorAll('.ch').forEach(b=>b.disabled=false);
      if(q.kind==='ord')order();
    }catch(e){fail(r,e)}
  }
  function order(){
    const {q,sel}=run;
    $('#slots').innerHTML=sel.map((i,k)=>`<button class="chip" data-a="trUndo" data-v="${k}">${q.items[i].h}</button>`).join(' → ')||'Choose in order';
    $('#chips').innerHTML=q.items.map((it,i)=>`<button class="chip" data-a="trAdd" data-v="${i}" ${sel.includes(i)?'disabled':''}>${it.h}</button>`).join('');
    $('#chk').disabled=sel.length!==q.items.length;
  }
  async function grade(value){
    const r=run;
    if(!r||r.busy||!r.key)return;
    r.busy=true;
    P.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{
      const result=await send({key:r.key,value});
      if(!active(r))return;
      const {ok,correct,why}=result,old=info().rank,q=r.q;
      LG.training=result.report;
      if(result.progress)ME_PROG=result.progress;
      r.xp+=result.earned;r.n++; r.right+=Number(ok); r.key=null;r.busy=false;
      const promoted=info().rank>old;
      if(promoted)boom(['#ffe14d','#fff','#3ddc84']);
      tone(ok?720:230,.14);
      const solution=q.kind==='ord'?correct.map(i=>q.items[i].h).join(' → '):q.kind==='cmp'?esc(correct):q.choices[correct];
      P.querySelectorAll('.ch').forEach(b=>{
        const v=q.kind==='cmp'?b.dataset.v:+b.dataset.i;
        if(v===correct||v===value){b.style.opacity=1;b.style.borderColor=v===correct?'var(--good)':'var(--bad)'}
      });
      const done=(r.until&&Date.now()>=r.until)||r.n>=r.total||r.mode==='retry'&&!info().misses;
      $('#trFeedback').innerHTML=`<div class="card coach"><b>${ok?'Correct!':'Review the answer'} · ${solution}</b><p>${why||''}</p><b>+${result.earned} XP · Level ${ME_PROG.lv}</b>
      ${promoted?`<strong>Welcome to ${info().title}!</strong>`:''}
      <div class="row"><button class="btn go" data-a="trNext">${done?'See results':'Next question'}</button>${done?'':'<button class="btn dk sm" data-a="trFinish">End drill</button>'}</div></div>`;
      $('#trFeedback').scrollIntoView({block:'nearest'});
    }catch(e){fail(r,e)}
  }
  function finish(){
    const r=run;run=null;
    show(`<h2>Practice report</h2><div class="big">${r.right} / ${r.n}</div>
    <b>+${r.xp} XP · Level ${ME_PROG.lv}</b><p>${esc(info().name)} · ${info().title} · ${info().misses} to review</p>
    <div class="row">${info().misses?'<button class="btn go" data-a="trStart" data-v="retry">Review misses</button>':''}${exit}${back}</div>`);
  }
  setInterval(()=>{
    if(!run?.until||!active(run))return;
    const timer=$('#studyCountdown');
    if(timer)timer.textContent=Date.now()>=run.until?'Last question':studyClock(run.until);
    if(Date.now()>=run.until&&!run.busy&&!run.key)finish();
  },300);
  Object.assign(ACT,{studyDrill:()=>{
    if(!validMinutes())return;
    stopLeague();SCR='training';subject=studyChoice().subject;start('timed');
  },train:open,trMenu:open,trStart:start,trFinish:finish,trNext:next,
    trSubject:v=>{studySubject=subject=LG.training[+v].subject;menu()},
    trch:(_,b)=>grade(+b.dataset.i),trcmp:grade,trcheck:()=>grade(run.sel),
    trAdd:v=>{run.sel.push(+v);order()},trUndo:v=>{run.sel.splice(+v,1);order()}});
})();
