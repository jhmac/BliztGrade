/* Blitz Grade for Teachers: overview, week calendar, study materials, tests, readiness and students.
   One page; the menu switches views by the address hash (#calendar, #students …). */
const $=s=>document.querySelector(s),view=$('#view'),panel=$('#panel'),pform=$('#pform');
const esc=v=>{const s=document.createElement('span');s.textContent=String(v??'');return s.innerHTML};
const DAY=864e5,WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PAGES={overview:'Overview',calendar:'Calendar',materials:'Study materials',tests:'Tests',readiness:'Readiness',students:'Students',requests:'Student requests',email:'Weekly email'};
const S={me:null,cls:null,plan:null,ready:null,inv:null,req:null,mail:null,preview:null,week:monday(Date.now()),account:undefined,filter:{mat:'all',inv:'all',ready:'test',test:null}};

/* ---------- dates ---------- */
function monday(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
const addDays=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return d.getTime()};
const sameDay=(a,b)=>!!a&&!!b&&new Date(a).toDateString()===new Date(b).toDateString();
const atHour=(day,h)=>{const d=new Date(day);d.setHours(h,0,0,0);return d.getTime()};
const fDay=t=>new Date(t).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const fTime=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const fWhen=t=>t?`${fDay(t)}, ${fTime(t)}`:'—';
const ago=t=>{if(!t)return'—';const m=Math.round((Date.now()-t)/6e4);return m<1?'just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:fDay(t)};
const toInput=t=>{if(!t)return'';const d=new Date(t),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
const fromInput=v=>v?new Date(v).getTime():null;
const daysTo=t=>PLAN.daysUntil(t,Date.now(),-new Date().getTimezoneOffset());

/* ---------- server ---------- */
async function api(path,body){
  const h=await authHeader();
  if(!h.Authorization&&AUTH.mode==='clerk')throw Error('Sign in with your school account.');
  const r=await fetch(path,{method:body===undefined?'GET':'POST',headers:{...h,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(j.error||'Something went wrong. Try again.');
  return j;
}
const cp=p=>'/api/class/t/'+encodeURIComponent(S.cls)+p;
const A=id=>S.plan.assignments.find(a=>a.id===id);
const T=id=>S.plan.tests.find(t=>t.id===id);
function toast(msg){const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;document.body.append(t);setTimeout(()=>t.remove(),3200)}

/* ---------- start ---------- */
function onAuthChange(){
  const next=AUTH.clerk?.user?.id||null;
  if(S.account===next)return;
  S.account=next;$('#exit').hidden=!next;
  if(!next&&AUTH.mode==='clerk'){
    setTop('Sign in','Use the school account on your school\'s approved roster.');
    view.innerHTML=`<div class="card"><div class="bd row"><p class="note" style="margin-right:auto">Blitz Grade for Teachers is for verified teachers.</p>${AUTH.clerk?'<button class="btn primary" data-a="signin">Sign in</button>':'<span class="note">Sign-in is unavailable right now.</span>'}</div></div>`;return}
  start();
}
async function start(){
  try{
    S.me=await api('/api/class/me');
    if(S.me.role!=='teacher'){location.href='/';return}
    $('#school').textContent=`${S.me.school} · Grade ${S.me.grade} · ${S.me.term}`;
    $('#cls').innerHTML=S.me.classes.map(c=>`<option>${esc(c)}</option>`).join('');
    S.cls=S.cls&&S.me.classes.includes(S.cls)?S.cls:S.me.classes[0];$('#cls').value=S.cls;
    await refresh();
  }catch(e){setTop('Something went wrong','');view.innerHTML=`<div class="card"><div class="bd row"><p class="err" style="margin-right:auto">${esc(e.message)}</p><button class="btn" data-a="retry">Try again</button></div></div>`}
}
async function refresh(){
  [S.plan,S.ready,S.inv,S.req]=await Promise.all([api(cp('/plan')),api(cp('/readiness')),api(cp('/invites')),api(cp('/nudges'))]);
  const n=S.inv.invites.filter(i=>i.status==='sent'||i.status==='expired').length,b=$('#pend');b.hidden=!n;b.textContent=n;
  b.title=`${n} invite${n===1?'':'s'} not opened or expired`;
  reqBadge();
  render();
}
const page=()=>{const h=location.hash.slice(1);return PAGES[h]?h:'overview'};
function setTop(title,sub,actions=''){$('#title').textContent=title;$('#subtitle').textContent=sub||'';$('#subtitle').hidden=!sub;$('#actions').innerHTML=actions}
function render(){
  if(!S.plan)return;
  const p=page();document.title=`${PAGES[p]} · Blitz Grade for Teachers`;
  document.querySelectorAll('#nav a').forEach(a=>{if(a.getAttribute('href')==='#'+p)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  ({overview,calendar,materials,tests,readiness,students,requests,email})[p]();
  $('#side').classList.remove('open');
}
addEventListener('hashchange',render);

/* ---------- shared pieces ---------- */
const STATUS={draft:['Draft','gray'],scheduled:['Scheduled','blue'],study:['Study open','violet'],play:['Practice open','green']};
const pill=(t,c)=>`<span class="pill ${c}">${esc(t)}</span>`;
const band=p=>p>=80?'hi':p>=50?'mid':'lo';
const meter=p=>`<div class="meter"><div class="bar ${band(p)}"><i style="width:${Math.max(2,p)}%"></i></div><b>${p}%</b></div>`;
const lv=(n,title)=>`<span class="lv lv${n}" title="${esc(title||'')}">L${n}</span>`;
const empty=(msg,btn='')=>`<div class="empty">${msg}${btn?`<div class="row" style="justify-content:center;margin-top:12px">${btn}</div>`:''}</div>`;

/* ---------- overview ---------- */
function overview(){
  setTop('Overview',`${S.cls} · ${fDay(Date.now())}`,'<button class="btn primary" data-a="new">Upload study guide</button>');
  const R=S.ready,inv=S.inv.invites,next=R.tests.find(t=>t.at>Date.now())||null;
  const joined=R.students,pending=inv.filter(i=>i.status==='sent'||i.status==='opened').length,unopened=inv.filter(i=>i.status==='sent').length;
  const wk=monday(Date.now()),end=addDays(wk,7),inWeek=t=>t&&t>=wk&&t<end;
  const thisWeek=S.plan.assignments.filter(a=>inWeek(a.studyAt)),drafts=S.plan.assignments.filter(a=>a.status==='draft').length;
  const agenda=[];
  for(const a of S.plan.assignments){if(inWeek(a.studyAt))agenda.push([a.studyAt,'Study opens',a.title,'violet']);if(a.playAt!==a.studyAt&&inWeek(a.playAt))agenda.push([a.playAt,'Practice opens',a.title,'green']);if(inWeek(a.dueAt))agenda.push([a.dueAt,'Due',a.title,'amber'])}
  for(const t of S.plan.tests)if(inWeek(t.at))agenda.push([t.at,'Test',t.title,'red']);
  agenda.sort((a,b)=>a[0]-b[0]);
  const d=next?daysTo(next.at):0;
  view.innerHTML=`
  ${!joined&&!inv.length?`<div class="card hero"><div><h2>Welcome to your class</h2><p>Invite your students by email, then upload this week's study guide.</p></div><a class="btn" href="#students">Invite students</a></div>`:''}
  <div class="kpis">
    <div class="card kpi"><span>Students joined</span><b>${joined}</b><small>${pending} invite${pending===1?'':'s'} waiting${unopened?` · ${unopened} not opened`:''}</small></div>
    <div class="card kpi"><span>Next test</span><b>${next?esc(next.title):'None set'}</b><small>${next?`${esc(fDay(next.at))} · ${d===0?'today':d===1?'tomorrow':`in ${d} days`}`:'<a href="#tests">Set a test date</a>'}</small></div>
    <div class="card kpi"><span>Class readiness</span><b>${next&&next.students.length?next.avg+'%':'—'}</b><small>${next&&next.students.length?`${next.ready} of ${next.students.length} at Level 5`:'Shows once students practice'}</small></div>
    <div class="card kpi"><span>This week</span><b>${thisWeek.length} assignment${thisWeek.length===1?'':'s'}</b><small>${drafts} draft${drafts===1?'':'s'} to schedule</small></div>
  </div>
  <div class="grid g2">
    <div class="card"><div class="hd"><h2>Needs help${next?` · ${esc(next.title)}`:''}</h2><a class="btn sm ghost" href="#readiness" data-a="rtab" data-v="test">View all</a></div>
      ${next&&next.students.length?`<table class="tbl"><tbody>${next.students.slice().sort((a,b)=>a.pct-b.pct).slice(0,6).map(s=>`<tr><td class="t">${esc(s.student)}</td><td>${lv(s.lv,s.title)}</td><td style="width:45%">${meter(s.pct)}</td></tr>`).join('')}</tbody></table>`:empty('Readiness for the next test shows here once students start practicing.')}</div>
    <div class="card"><div class="hd"><h2>Weakest topics</h2><a class="btn sm ghost" href="#readiness" data-a="rtab" data-v="topics">View all</a></div>
      ${R.topics.length?`<table class="tbl"><tbody>${R.topics.slice(0,6).map(t=>`<tr><td><span class="t">${esc(t.topic)}</span><br><small>${t.from?esc(t.from)+' · ':''}${t.answers} answers</small></td><td style="width:45%">${meter(t.accuracy)}</td></tr>`).join('')}</tbody></table>`:empty('No practice answers yet.')}</div>
  </div>
  ${S.req.open.length?`<div class="card"><div class="hd"><h2>Student requests</h2>${S.req.unread?pill(`${S.req.unread} new`,'blue'):''}<a class="btn sm ghost" href="#requests">View all</a></div>
    <table class="tbl"><tbody>${S.req.open.slice(0,4).map(g=>`<tr><td><span class="t">${esc(g.text)}</span>${g.about?`<br><small>${esc(g.about.title)}</small>`:''}</td><td class="num" style="width:140px">${g.count} student${g.count===1?'':'s'}</td></tr>`).join('')}</tbody></table></div>`:''}
  <div class="card"><div class="hd"><h2>This week</h2><a class="btn sm ghost" href="#calendar">Open calendar</a></div>
    ${agenda.length?`<table class="tbl"><tbody>${agenda.map(x=>`<tr><td style="width:190px">${esc(fWhen(x[0]))}</td><td style="width:150px">${pill(x[1],x[3])}</td><td class="t">${esc(x[2])}</td></tr>`).join('')}</tbody></table>`:empty('Nothing scheduled this week.','<button class="btn" data-a="new">Upload study guide</button>')}</div>`;
}

/* ---------- calendar ---------- */
function calendar(){
  const days=[...Array(7)].map((_,i)=>addDays(S.week,i));
  const label=`${new Date(S.week).toLocaleDateString([],{month:'short',day:'numeric'})} – ${new Date(days[6]).toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'})}`;
  setTop('Calendar',label,`<span class="row" style="gap:4px"><button class="btn icon-btn" data-a="wk" data-v="-1" aria-label="Previous week">‹</button><button class="btn" data-a="wk" data-v="0">Today</button><button class="btn icon-btn" data-a="wk" data-v="1" aria-label="Next week">›</button></span><button class="btn" data-a="test">New test</button><button class="btn primary" data-a="new">Upload study guide</button>`);
  const drafts=S.plan.assignments.filter(a=>a.status==='draft').sort((a,b)=>b.updated-a.updated);
  const ev=(k,id,title,sub,act='edit')=>`<button class="ev ${k}" data-a="${act}" data-v="${id}" ${k==='study'?`draggable="true" data-drag="${id}"`:''}><b>${esc(title)}</b><span>${esc(sub)}</span></button>`;
  view.innerHTML=`<div class="cal-wrap">
    <div class="card tray"><div class="hd"><h2>Drafts</h2><span class="pill gray">${drafts.length}</span></div><div class="bd">
      <p class="note">Check the questions, then drag a draft onto a day.</p>
      ${drafts.map(a=>`<div class="draft" draggable="true" data-drag="${a.id}"><b>${esc(a.title)}</b><span class="row">${a.approved?pill('Checked','green'):pill('Needs check','amber')}<small class="note">${a.items.length} questions</small></span><button class="btn sm" data-a="edit" data-v="${a.id}">${a.approved?'Schedule':'Check questions'}</button></div>`).join('')||'<p class="note">No drafts.</p>'}
    </div></div>
    <div class="card"><div class="week">${days.map((d,i)=>{
      const items=[];
      for(const a of S.plan.assignments){
        if(sameDay(a.studyAt,d))items.push([a.studyAt,ev('study',a.id,a.title,fTime(a.studyAt)+(a.playAt===a.studyAt?' · study + practice':' · study opens'))]);
        if(a.playAt&&a.playAt!==a.studyAt&&sameDay(a.playAt,d))items.push([a.playAt,ev('play',a.id,a.title,fTime(a.playAt)+' · practice opens')]);
        if(sameDay(a.dueAt,d))items.push([a.dueAt,ev('due',a.id,a.title,fTime(a.dueAt)+' · due')]);
      }
      for(const t of S.plan.tests)if(sameDay(t.at,d))items.push([t.at,ev('test',t.id,t.title,fTime(t.at)+' · test','test')]);
      items.sort((x,y)=>x[0]-y[0]);
      return`<div class="day${sameDay(d,Date.now())?' today':''}" data-drop="${d}"><div class="dh">${WD[i]} <span class="n">${new Date(d).getDate()}</span><button class="add" data-a="newday" data-v="${d}" aria-label="Add study material on ${esc(fDay(d))}">+</button></div>${items.map(x=>x[1]).join('')}</div>`}).join('')}</div>
    <div class="legend"><span><i style="background:var(--brand2)"></i>Study opens</span><span><i style="background:var(--blue)"></i>Practice opens</span><span><i style="background:#f97316"></i>Due</span><span><i style="background:var(--violet)"></i>Test</span><span>Students see nothing before its date.</span></div></div>
  </div>`;
}
view.addEventListener('dragstart',e=>{const el=e.target.closest('[data-drag]');if(!el)return;e.dataTransfer.setData('text/plain',el.dataset.drag);e.dataTransfer.effectAllowed='move'});
view.addEventListener('dragover',e=>{const d=e.target.closest('.day');if(d){e.preventDefault();d.classList.add('over')}});
view.addEventListener('dragleave',e=>{const d=e.target.closest('.day');if(d&&!d.contains(e.relatedTarget))d.classList.remove('over')});
view.addEventListener('drop',async e=>{
  const d=e.target.closest('.day');if(!d)return;e.preventDefault();d.classList.remove('over');
  const a=A(e.dataTransfer.getData('text/plain'));if(!a)return;
  const day=+d.dataset.drop,st=a.studyAt?new Date(a.studyAt):null;
  const at=st?(()=>{const x=new Date(day);x.setHours(st.getHours(),st.getMinutes(),0,0);return x.getTime()})():atHour(day,7);
  if(!a.approved)return editAssignment(a.id,{studyAt:at});
  try{await api(cp('/assignment/'+a.id+'/move'),{studyAt:at});toast(`Moved to ${fDay(at)}`);await refresh()}catch(err){toast(err.message)}
});

/* ---------- study materials ---------- */
function materials(){
  setTop('Study materials','Study guides you uploaded, the questions made from them, and when students get them.','<button class="btn" data-a="more">Reuse a plan</button><button class="btn primary" data-a="new">Upload study guide</button>');
  const f=S.filter.mat,all=S.plan.assignments.slice().sort((a,b)=>(b.studyAt||b.updated)-(a.studyAt||a.updated));
  const isOpen=a=>a.status==='study'||a.status==='play';
  const list=all.filter(a=>f==='all'||(f==='open'?isOpen(a):a.status===f));
  const n=k=>all.filter(a=>k==='open'?isOpen(a):a.status===k).length;
  view.innerHTML=`<div class="card"><div class="hd"><div class="chips">${[['all','All',all.length],['draft','Drafts',n('draft')],['scheduled','Scheduled',n('scheduled')],['open','Open now',n('open')]].map(([k,l,c])=>`<button data-a="matf" data-v="${k}" aria-pressed="${f===k}">${l} · ${c}</button>`).join('')}</div></div>
  ${list.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Title</th><th>Status</th><th class="num">Questions</th><th>Study opens</th><th>Practice opens</th><th>Due</th><th></th></tr></thead><tbody>
  ${list.map(a=>`<tr><td><span class="t">${esc(a.title)}</span><br><small>${esc(a.subject||'No subject')}</small></td><td>${pill(...STATUS[a.status])}${a.approved?'':' '+pill('Needs check','amber')}</td><td class="num">${a.items.length}</td><td>${esc(fWhen(a.studyAt))}</td><td>${esc(a.studyAt?fWhen(a.playAt):'—')}</td><td>${esc(fWhen(a.dueAt))}</td><td class="num"><button class="btn sm" data-a="edit" data-v="${a.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`
  :empty('Nothing here yet.','<button class="btn primary" data-a="new">Upload study guide</button>')}</div>`;
}

/* ---------- tests ---------- */
function tests(){
  setTop('Tests','Students see a countdown and reminders, and practice what the test covers more as it gets closer.','<button class="btn primary" data-a="test">New test</button>');
  const R=new Map(S.ready.tests.map(t=>[t.id,t])),list=S.plan.tests.slice().sort((a,b)=>a.at-b.at),now=Date.now();
  const up=list.filter(t=>t.at>now-DAY),past=list.filter(t=>t.at<=now-DAY).reverse();
  const rows=ts=>ts.map(t=>{const r=R.get(t.id),d=daysTo(t.at);return`<tr><td class="t">${esc(t.title)}</td><td>${esc(fWhen(t.at))}<br><small>${d>1?`in ${d} days`:d===1?'tomorrow':d===0?'today':'done'}</small></td><td>${t.covers.map(id=>A(id)).filter(Boolean).map(a=>esc(a.title)).join(', ')||'<small>Nothing linked yet</small>'}</td><td style="min-width:170px">${r&&r.students.length?meter(r.avg):'<small>No practice yet</small>'}</td><td class="num">${r&&r.students.length?`${r.ready} of ${r.students.length}`:'—'}</td><td class="num"><button class="btn sm" data-a="test" data-v="${t.id}">Edit</button></td></tr>`}).join('');
  const head='<thead><tr><th>Test</th><th>Date</th><th>Covers</th><th>Class readiness</th><th class="num">At Level 5</th><th></th></tr></thead>';
  view.innerHTML=`<div class="card"><div class="hd"><h2>Upcoming</h2></div>${up.length?`<div class="scroll"><table class="tbl">${head}<tbody>${rows(up)}</tbody></table></div>`:empty('No upcoming tests.','<button class="btn primary" data-a="test">New test</button>')}</div>
  ${past.length?`<div class="card"><div class="hd"><h2>Past</h2></div><div class="scroll"><table class="tbl">${head}<tbody>${rows(past)}</tbody></table></div></div>`:''}`;
}

/* ---------- readiness ---------- */
function readiness(){
  const R=S.ready,tab=S.filter.ready;
  setTop('Readiness','Level 5 means a student answered every question right three times in a row: ready for a 100.');
  const seg=`<div class="seg" role="group" aria-label="Readiness view">${[['test','By test'],['subject','By subject'],['topics','Weakest topics']].map(([k,l])=>`<button data-a="rtab" data-v="${k}" aria-pressed="${tab===k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(!R.students)body=empty('No students have joined yet.','<a class="btn primary" href="#students">Invite students</a>');
  else if(tab==='test'){
    const t=R.tests.find(x=>x.id===S.filter.test)||R.tests.find(x=>x.at>Date.now())||R.tests[0];
    if(!t)body=empty('Set a test date to see who is ready for it.','<button class="btn primary" data-a="test">New test</button>');
    else{S.filter.test=t.id;
      body=`<div class="bd row"><select id="rTest" style="width:auto">${R.tests.map(x=>`<option value="${x.id}" ${x.id===t.id?'selected':''}>${esc(x.title)} · ${esc(fDay(x.at))}</option>`).join('')}</select><span class="note">${t.questions} practice questions · class average <b>${t.avg}%</b> · ${t.ready} of ${t.students.length} at Level 5</span></div>
      <div class="scroll"><table class="tbl"><thead><tr><th>Student</th><th>Level</th><th>Readiness</th><th class="num">Mastered</th></tr></thead><tbody>${t.students.slice().sort((a,b)=>a.pct-b.pct).map(s=>`<tr><td class="t">${esc(s.student)}</td><td>${lv(s.lv,s.title)} <small>${esc(s.title)}</small></td><td style="width:40%">${meter(s.pct)}</td><td class="num">${s.mastered} of ${s.total}</td></tr>`).join('')}</tbody></table></div>`}
  }else if(tab==='subject'){
    if(!R.subjects.length)body=empty('Subjects show here once practice opens on an assignment.');
    else{const names=R.subjects[0].students.map(s=>s.student);
      const cell=p=>`<td class="cell" style="background:${p>=80?'#e7f6ec':p>=50?'#fdf6d8':'#fdece4'}">${p}%</td>`;
      body=`<div class="scroll"><table class="tbl heat"><thead><tr><th>Student</th>${R.subjects.map(s=>`<th class="num" style="text-align:center">${esc(s.subject)}</th>`).join('')}</tr></thead><tbody>
      <tr><td class="t">Class average</td>${R.subjects.map(s=>cell(s.avg)).join('')}</tr>
      ${names.map((n,i)=>`<tr><td>${esc(n)}</td>${R.subjects.map(s=>cell(s.students[i].pct)).join('')}</tr>`).join('')}</tbody></table></div>`}
  }else body=R.topics.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Topic</th><th>Study material</th><th class="num">Answers</th><th class="num">Students</th><th>Answered right</th></tr></thead><tbody>${R.topics.map(t=>`<tr><td class="t">${esc(t.topic)}</td><td>${esc(t.from||'—')}</td><td class="num">${t.answers}</td><td class="num">${t.students}</td><td style="width:30%">${meter(t.accuracy)}</td></tr>`).join('')}</tbody></table></div>`:empty('No practice answers yet.');
  view.innerHTML=`<div class="card"><div class="hd">${seg}</div>${body}</div>`;
}

/* ---------- students ---------- */
const INV={sent:['Not opened','amber'],opened:['Opened','blue'],joined:['Joined','green'],expired:['Expired','red']};
function students(){
  setTop('Students','Invite students with the email they sign in with. Each link works once, only for that email, for 7 days.');
  const I=S.inv,f=S.filter.inv,list=I.invites.filter(i=>f==='all'||i.status===f);
  const n=k=>I.invites.filter(i=>i.status===k).length;
  view.innerHTML=`
  ${I.emailReady?'':'<div class="banner"><span><b>Email sending isn\'t switched on yet.</b> After you invite someone, copy their link and send it to them yourself.</span></div>'}
  <div class="card"><div class="hd"><h2>Invite students</h2></div><div class="bd">
    <div class="row" style="align-items:flex-end"><label class="field" style="flex:2;min-width:220px">Email<input id="iEmail" type="text" inputmode="email" placeholder="student@school.org" autocomplete="off"></label>
    <label class="field" style="flex:1;min-width:160px">Name<input id="iName" placeholder="Optional, shows in your reports"></label>
    <button class="btn primary" data-a="invite">Invite</button></div>
    <p class="note" style="margin-top:8px">For students under 13, use the parent's email the student signs in with. To invite several at once, paste emails separated by commas or new lines.</p>
    <p class="err" id="iErr" aria-live="polite"></p><div id="iLink"></div></div></div>
  <div class="card"><div class="hd"><div class="chips">${[['all','All',I.invites.length],['sent','Not opened',n('sent')],['opened','Opened',n('opened')],['joined','Joined',n('joined')],['expired','Expired',n('expired')]].map(([k,l,c])=>`<button data-a="invf" data-v="${k}" aria-pressed="${f===k}">${l} · ${c}</button>`).join('')}</div></div>
  ${list.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Student</th><th>Status</th><th>Invited</th><th>Opened</th><th>Joined</th><th></th></tr></thead><tbody>
  ${list.map(i=>`<tr><td><span class="t">${esc(i.name||i.email)}</span>${i.name?`<br><small>${esc(i.email)}</small>`:''}</td><td>${pill(...INV[i.status])}${(i.status==='sent'||i.status==='opened')&&!i.emailed?'<br><small>link not emailed</small>':''}</td><td>${esc(ago(i.sentAt))}${i.sends>1?`<br><small>sent ${i.sends} times</small>`:''}</td><td>${i.openedAt?esc(ago(i.openedAt)):'<small>Never</small>'}</td><td>${i.joinedAt?esc(ago(i.joinedAt)):'—'}</td>
  <td class="num"><span class="row" style="justify-content:flex-end;gap:6px">${i.status!=='joined'?`<button class="btn sm" data-a="resend" data-v="${i.id}">Resend</button>`:''}<button class="btn sm ghost danger" data-a="iremove" data-v="${i.id}">${i.status==='joined'?'Remove':'Cancel'}</button></span></td></tr>`).join('')}</tbody></table></div>`
  :empty(f==='all'?'No invites yet. Type a student\'s email above.':'Nobody here.')}</div>
  ${I.seats.length?`<div class="card"><div class="hd"><h2>Roster seats</h2><a class="btn sm ghost" href="/">Manage seat invitations</a></div><table class="tbl"><tbody>${I.seats.map(s=>`<tr><td class="t">${esc(s.seat)}</td><td>${pill(s.status==='active'?'Joined':s.status==='invited'?'Invited':s.status==='removed'?'Removed':'Not invited',s.status==='active'?'green':s.status==='invited'?'blue':'gray')}</td></tr>`).join('')}</tbody></table></div>`:''}`;
}
function showLink(link,email){
  const box=$('#iLink');if(!box)return;
  box.innerHTML=`<div class="linkbox"><span class="note" style="white-space:nowrap">Link for ${esc(email)}</span><input readonly value="${esc(link)}"><button class="btn sm" data-a="copy" data-v="${esc(link)}">Copy</button></div>`;
}
async function sendInvites(){
  const raw=$('#iEmail').value,name=$('#iName').value.trim(),emails=[...new Set(raw.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean))];
  $('#iErr').textContent='';
  if(!emails.length){$('#iErr').textContent='Type an email address';return}
  let ok=0,last=null;const bad=[];
  for(const email of emails){try{last=await api(cp('/invites'),{email,name:emails.length===1?name:''});ok++}catch(e){bad.push(`${email}: ${e.message}`)}}
  S.inv=await api(cp('/invites'));students();
  if(bad.length)$('#iErr').textContent=bad.join(' · ');
  if(ok)toast(last.emailed?`Invite${ok>1?'s':''} sent`:`Invite${ok>1?'s':''} ready. Copy the link to send it.`);
  if(ok===1&&!last.emailed)showLink(last.link,last.email);
}

/* ---------- student requests ---------- */
function reqBadge(){const n=S.req?S.req.unread:0,b=$('#nreq');b.hidden=!n;b.textContent=n;b.title=`${n} new request${n===1?'':'s'}`}
function requests(){
  setTop('Student requests','Students tap one of a few preset messages. They can\'t type their own, so there is no chat to watch.');
  const R=S.req;
  view.innerHTML=`<div class="card"><div class="hd"><h2>Open</h2><span class="pill gray">${R.open.length}</span></div>
  ${R.open.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Request</th><th>From</th><th>Latest</th><th></th></tr></thead><tbody>
  ${R.open.map(g=>`<tr><td><span class="t">${esc(g.text)}</span> ${g.unread?pill('New','blue'):''}${g.about?`<br><small>${g.about.type==='t'?'Test: ':''}${esc(g.about.title)}</small>`:''}</td>
   <td><b>${g.count} student${g.count===1?'':'s'}</b><br><small>${esc(g.students.slice(0,6).join(', '))}${g.students.length>6?` and ${g.students.length-6} more`:''}</small></td>
   <td>${esc(ago(g.latest))}</td><td class="num"><button class="btn sm" data-a="rdone" data-v="${esc(g.key)}">Mark done</button></td></tr>`).join('')}</tbody></table></div>`
  :empty('No open requests. When students ask for something, it shows here and in your weekly email.')}</div>
  ${R.done.length?`<div class="card"><div class="hd"><h2>Done in the last two weeks</h2></div><table class="tbl"><tbody>${R.done.map(d=>`<tr><td><span class="t">${esc(d.text)}</span>${d.about?`<br><small>${esc(d.about)}</small>`:''}</td><td class="num">${d.count} student${d.count===1?'':'s'}</td><td style="width:140px">${esc(ago(d.doneAt))}</td></tr>`).join('')}</tbody></table></div>`:''}
  <div class="card"><div class="hd"><h2>What students can send</h2></div><div class="bd"><ul class="presets">${R.presets.map(n=>`<li>${esc(n.text)}${n.about?` <small class="note">${n.about==='a'?'about one of their study materials':'about an upcoming test'}</small>`:''}</li>`).join('')}</ul>
  <p class="note">A student can send each message once a day, and six messages a day in all. They see "Seen" once you open this page.</p></div></div>`;
  if(R.unread)api(cp('/nudges/mark'),{}).then(()=>{R.unread=0;R.open.forEach(g=>g.unread=0);reqBadge()}).catch(()=>{});
}

/* ---------- weekly email ---------- */
const MAILDAY={5:'Friday',6:'Saturday',0:'Sunday',1:'Monday'};
const hourName=h=>new Date(2000,0,1,h).toLocaleTimeString([],{hour:'numeric'});
const myZone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone}catch{return''}};
async function email(){
  setTop('Weekly email','Every week you get one email with the coming week\'s schedule, upcoming tests, study materials to look at, and student requests.');
  if(!S.mail){view.innerHTML='<div class="empty">Loading…</div>';try{[S.mail,S.preview]=await Promise.all([api('/api/class/teacher/email'),api('/api/class/teacher/email/preview')])}catch(e){view.innerHTML=`<div class="card"><div class="bd"><p class="err">${esc(e.message)}</p></div></div>`;return}
    if(!S.mail.saved&&myZone()&&myZone()!==S.mail.tz){try{S.mail=await api('/api/class/teacher/email',{tz:myZone()});S.preview=await api('/api/class/teacher/email/preview')}catch{}}
    if(page()!=='email')return}
  const M=S.mail,zone=myZone();
  view.innerHTML=`
  ${M.emailReady?'':'<div class="banner"><span><b>Email sending isn\'t switched on yet.</b> The weekly email starts once the school\'s email account is connected. You can still see the preview below.</span></div>'}
  <div class="card"><div class="hd"><h2>When it comes</h2>${M.on?pill('On','green'):pill('Off','gray')}</div><div class="bd" style="display:grid;gap:14px">
    <label class="chk"><input type="checkbox" id="mOn" ${M.on?'checked':''}> Send me the weekly email</label>
    <div class="row"><label class="field" style="min-width:160px">Day<select id="mDay">${M.days.map(d=>`<option value="${d}" ${d===M.day?'selected':''}>${MAILDAY[d]}</option>`).join('')}</select></label>
    <label class="field" style="min-width:140px">Time<select id="mHour">${[...Array(17)].map((_,i)=>i+5).map(h=>`<option value="${h}" ${h===M.hour?'selected':''}>${hourName(h)}</option>`).join('')}</select></label>
    <div class="field" style="min-width:200px">Time zone<span class="row" style="gap:8px;min-height:34px"><span>${esc(M.tz.replace(/_/g,' '))}</span>${zone&&zone!==M.tz?`<button class="btn sm" data-a="mzone">Use ${esc(zone.replace(/_/g,' '))}</button>`:''}</span></div></div>
    <p class="note">Friday to Sunday emails cover the next week. A Monday email covers the week it starts.${M.lastSent?` Last sent ${esc(fWhen(M.lastSent))}.`:''}</p>
    ${M.lastError?`<p class="err">The last email didn't go out: ${esc(M.lastError)}. It tries again every hour that day.</p>`:''}
    <div class="row"><button class="btn primary" data-a="msave">Save</button><button class="btn" data-a="mtest" ${M.emailReady?'':'disabled'}>Send me a test email now</button><span class="err" id="mErr" aria-live="polite"></span></div>
  </div></div>
  <div class="card"><div class="hd"><h2>Preview</h2><span class="note">${esc(S.preview.subject)}</span><button class="btn sm ghost" data-a="mprev">Refresh</button></div>
    <iframe class="mailprev" title="Weekly email preview" sandbox="" referrerpolicy="no-referrer"></iframe></div>`;
  view.querySelector('.mailprev').srcdoc=S.preview.html;
}
async function saveMail(extra={}){
  const body={on:$('#mOn').checked,day:+$('#mDay').value,hour:+$('#mHour').value,...extra};
  try{S.mail=await api('/api/class/teacher/email',body);S.preview=await api('/api/class/teacher/email/preview');toast(S.mail.on?`Weekly email: ${MAILDAY[S.mail.day]}s at ${hourName(S.mail.hour)}`:'Weekly email turned off');email()}
  catch(e){$('#mErr').textContent=e.message}
}

/* ---------- study material editor (slide-over) ---------- */
let ED=null;
function openPanel(html,small){pform.innerHTML=html;panel.className='panel'+(small?' small':'');if(!panel.open)panel.showModal()}
function editAssignment(id,preset={}){
  const a=id?structuredClone(A(id)):{title:'',subject:'',notes:'',items:[],approved:false,studyAt:null,playAt:null,dueAt:null};
  ED={...a,...preset,orig:id||null,building:false};drawEditor();
}
const KIND={mc:'Multiple choice',tf:'True or false',term:'Term',order:'Put in order'};
function itemRow(it,i){
  const f=(k,v,ph)=>`<input data-i="${i}" data-f="${k}" value="${esc(v)}" placeholder="${ph}">`;
  let body='';
  if(it.type==='mc')body=`${f('q',it.q,'Question')}<div class="f4">${f('a',it.a,'Right answer')}${[0,1,2].map(k=>`<input data-i="${i}" data-f="wrong.${k}" value="${esc((it.wrong||[])[k]||'')}" placeholder="Wrong answer">`).join('')}</div>`;
  else if(it.type==='tf')body=`<div class="f2">${f('s',it.s,'Statement')}<select data-i="${i}" data-f="a"><option value="true" ${it.a?'selected':''}>True</option><option value="false" ${it.a?'':'selected'}>False</option></select></div>`;
  else if(it.type==='term')body=`<div class="f2">${f('t',it.t,'Term')}${f('d',it.d,'Meaning')}</div>`;
  else body=`${f('prompt',it.prompt,'What to put in order')}<textarea data-i="${i}" data-f="items" rows="3" placeholder="One step per line, in the right order">${esc((it.items||[]).join('\n'))}</textarea>`;
  return`<div class="qi"><div class="qt">${i+1} · ${KIND[it.type]}<button type="button" class="btn sm ghost danger" data-a="qdel" data-v="${i}">Remove</button></div>${body}${f('topic',it.topic||'','Topic, for your readiness reports')}</div>`;
}
function drawEditor(){
  const e=ED,classes=S.me.classes,cur=e.orig&&A(e.orig);
  openPanel(`<div class="ph"><h2 id="pT">${e.orig?esc(e.title||'Study material'):'Upload study guide'}</h2>${cur?pill(...STATUS[cur.status]):''}<button class="btn icon-btn ghost" value="x" aria-label="Close">✕</button></div>
  <div class="pb">
   <div class="f2"><label class="field">Title<input id="eTitle" value="${esc(e.title)}" placeholder="Week 3: Fractions"></label><label class="field">Subject<input id="eSubj" value="${esc(e.subject)}" placeholder="Math"></label></div>
   <label class="field">Notes for students <small>Shows on their page when study opens.</small><textarea id="eNotes" rows="3" placeholder="What to read and what the test covers">${esc(e.notes)}</textarea></label>
   <div class="section"><h3><span class="step">1</span>Make questions from the study guide</h3>
    <div class="drop"><input type="file" id="eFiles" multiple accept="image/*,application/pdf" style="border:0;box-shadow:none;padding:0">
     <textarea id="eText" rows="2" placeholder="Or paste text. One &quot;term - meaning&quot; per line works too."></textarea>
     <div class="row"><button class="btn primary" type="button" data-a="build" ${e.building?'disabled':''}>${e.building?'Reading… up to a minute':'Make questions'}</button><span class="note">Only the questions are kept, never the files.</span></div></div></div>
   <div class="section"><h3><span class="step">2</span>Check the questions <span class="pill gray">${e.items.length}</span></h3>
    <div class="qs">${e.items.map(itemRow).join('')||'<p class="note">No questions yet. Make them from the study guide, or add your own.</p>'}</div>
    <div class="row"><button class="btn sm" type="button" data-a="qadd" data-v="mc">+ Multiple choice</button><button class="btn sm" type="button" data-a="qadd" data-v="tf">+ True or false</button><button class="btn sm" type="button" data-a="qadd" data-v="term">+ Term</button></div>
    <label class="chk"><input type="checkbox" id="eOk" ${e.approved?'checked':''} ${e.items.length?'':'disabled'}> I checked these questions. They're ready for my students.</label></div>
   <div class="section"><h3><span class="step">3</span>Schedule</h3>
    <div class="f2"><label class="field">Study opens<input type="datetime-local" id="eStudy" value="${toInput(e.studyAt)}"></label>
     <label class="field">Practice opens <small>Blank = same time</small><input type="datetime-local" id="ePlay" value="${toInput(e.playAt&&e.playAt!==e.studyAt?e.playAt:null)}"></label>
     <label class="field">Due <small>Optional</small><input type="datetime-local" id="eDue" value="${toInput(e.dueAt)}"></label></div>
    <p class="note">Leave "Study opens" blank to keep it as a draft.</p></div>
   ${e.orig?`<div class="section"><h3>Copy</h3><div class="row"><select id="cTo" style="width:auto">${classes.map(c=>`<option ${c===S.cls?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <select id="cWk" style="width:auto"><option value="">as a draft</option>${[0,1,2,3,4].map(w=>`<option value="${w}">${w?`${w} week${w>1?'s':''} later`:'same dates'}</option>`).join('')}</select><button class="btn" type="button" data-a="copyA">Copy</button></div></div>`:''}
  </div>
  <div class="pf">${e.orig?'<button class="btn ghost danger" type="button" data-a="adel">Delete</button>':''}<p class="err grow" id="eErr" aria-live="polite"></p><button class="btn" value="x">Cancel</button><button class="btn primary" type="button" data-a="asave">Save</button></div>`);
}
function readEditor(){
  if(!$('#eTitle'))return;
  ED.title=$('#eTitle').value;ED.subject=$('#eSubj').value;ED.notes=$('#eNotes').value;ED.approved=$('#eOk').checked;
  ED.studyAt=fromInput($('#eStudy').value);ED.playAt=fromInput($('#ePlay').value);ED.dueAt=fromInput($('#eDue').value);
}
pform.addEventListener('input',e=>{
  const el=e.target;if(!ED||el.dataset.i==null)return;
  const it=ED.items[+el.dataset.i],[k,n]=el.dataset.f.split('.');
  if(k==='wrong'){it.wrong=it.wrong||[];it.wrong[+n]=el.value}
  else if(k==='a'&&it.type==='tf')it.a=el.value==='true';
  else if(k==='items')it.items=el.value.split('\n');
  else it[k]=el.value;
  $('#eOk').checked=false; // any change needs a fresh check
});
const readFiles=list=>Promise.all([...list].slice(0,20).map(f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok({type:f.type,data:String(r.result).split(',')[1]});r.onerror=no;r.readAsDataURL(f)})));
async function build(){
  readEditor();const text=$('#eText').value,fs=await readFiles($('#eFiles').files);
  ED.building=true;drawEditor();let err=null;
  try{const d=await api(cp('/build'),{text,files:fs,title:ED.title,subject:ED.subject});ED.items=[...ED.items,...d.items];if(!ED.title)ED.title=d.title||'';if(!ED.subject)ED.subject=d.subject||'';ED.approved=false}
  catch(e){err=e.message}
  ED.building=false;drawEditor();if(err)$('#eErr').textContent=err;
}
async function saveAssignment(){
  readEditor();
  const body={title:ED.title,subject:ED.subject,notes:ED.notes,items:ED.items.map(it=>it.type==='order'?{...it,items:(it.items||[]).filter(x=>x.trim())}:it),approved:ED.approved,studyAt:ED.studyAt,playAt:ED.playAt,dueAt:ED.dueAt};
  if(ED.orig)body.id=ED.orig;
  try{const a=await api(cp('/assignment'),body);ED=null;panel.close();if(a.studyAt)S.week=monday(a.studyAt);toast(a.studyAt?`Scheduled for ${fDay(a.studyAt)}`:'Saved as a draft');await refresh()}
  catch(e){$('#eErr').textContent=e.message}
}

/* ---------- test editor ---------- */
function editTest(id,day){
  const t=id?T(id):{title:'',at:atHour(day||addDays(Date.now(),7),8),covers:[],notes:''};
  const list=S.plan.assignments.slice().sort((a,b)=>(b.studyAt||b.updated)-(a.studyAt||a.updated));
  openPanel(`<div class="ph"><h2 id="pT">${id?'Edit test':'New test'}</h2><button class="btn icon-btn ghost" value="x" aria-label="Close">✕</button></div>
   <div class="pb"><label class="field">Name<input id="tTitle" value="${esc(t.title)}" placeholder="Unit 3 test"></label>
   <label class="field">Date and time<input type="datetime-local" id="tAt" value="${toInput(t.at)}"></label>
   <label class="field">Note for students<textarea id="tNotes" rows="2" placeholder="Bring a calculator. Covers chapters 3 and 4.">${esc(t.notes)}</textarea></label>
   <div class="section"><h3>What it covers</h3><p class="note">Students practice these more as the test gets closer, and see reminders 3 days before, the day before and the day of.</p>
   <div class="covers">${list.map(a=>`<label class="chk"><input type="checkbox" value="${a.id}" ${t.covers.includes(a.id)?'checked':''}> ${esc(a.title)} <small class="note">${a.studyAt?esc(fDay(a.studyAt)):'draft'}</small></label>`).join('')||'<p class="note">Upload study materials first.</p>'}</div></div></div>
   <div class="pf">${id?`<button class="btn ghost danger" type="button" data-a="tdel" data-v="${id}">Delete</button>`:''}<p class="err grow" id="eErr" aria-live="polite"></p><button class="btn" value="x">Cancel</button><button class="btn primary" type="button" data-a="tsave" data-v="${id||''}">Save test</button></div>`,true);
}
async function saveTest(id){
  const body={title:$('#tTitle').value,at:fromInput($('#tAt').value),notes:$('#tNotes').value,covers:[...pform.querySelectorAll('.covers input:checked')].map(x=>x.value)};
  if(id)body.id=id;
  try{const t=await api(cp('/test'),body);panel.close();S.week=monday(t.at);toast('Test saved');await refresh()}catch(e){$('#eErr').textContent=e.message}
}
function reuse(){
  openPanel(`<div class="ph"><h2 id="pT">Reuse a plan</h2><button class="btn icon-btn ghost" value="x" aria-label="Close">✕</button></div>
  <div class="pb"><p>Save this class's study materials and tests as a file, to bring back next year or into another class. Everything you bring in arrives as drafts, so you can check the questions and set new dates.</p>
  <div class="row"><button class="btn primary" type="button" data-a="export">Download plan file</button></div>
  <label class="field">Bring in a plan file<input type="file" id="imp" accept="application/json,.json"></label><p class="err" id="eErr" aria-live="polite"></p></div>`,true);
}
const sure=(b,label)=>{if(b.dataset.sure)return true;b.dataset.sure=1;const old=b.textContent;b.textContent=label;setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=old}},4000);return false};

/* ---------- actions ---------- */
const ACTS={
  signin:()=>openSignIn(),retry:start,
  wk:v=>{S.week=+v?addDays(S.week,7*+v):monday(Date.now());calendar()},
  new:()=>editAssignment(null),newday:v=>editAssignment(null,{studyAt:atHour(+v,7)}),edit:v=>editAssignment(v),
  build,asave:saveAssignment,
  qadd:v=>{readEditor();ED.items.push(v==='mc'?{type:'mc',q:'',a:'',wrong:['','','']}:v==='tf'?{type:'tf',s:'',a:true}:{type:'term',t:'',d:''});ED.approved=false;drawEditor();const q=pform.querySelectorAll('.qi');q[q.length-1]?.scrollIntoView({block:'center'})},
  qdel:v=>{readEditor();ED.items.splice(+v,1);ED.approved=false;drawEditor()},
  adel:async(v,b)=>{if(!sure(b,'Click again to delete'))return;await api(cp('/assignment/'+ED.orig+'/delete'),{});ED=null;panel.close();toast('Deleted');refresh()},
  copyA:async()=>{const w=$('#cWk').value,to=$('#cTo').value;try{const a=await api(cp('/assignment/'+ED.orig+'/copy'),{to,weeks:w===''?null:+w});panel.close();toast(`Copied to ${to}`);if(to!==S.cls){S.cls=to;$('#cls').value=to}else if(a.studyAt)S.week=monday(a.studyAt);await refresh()}catch(e){$('#eErr').textContent=e.message}},
  test:v=>editTest(v||null),tsave:v=>saveTest(v||null),
  tdel:async(v,b)=>{if(!sure(b,'Click again to delete'))return;await api(cp('/test/'+v+'/delete'),{});panel.close();toast('Test deleted');refresh()},
  more:reuse,
  export:async()=>{const d=await api(cp('/export'));const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));const l=document.createElement('a');l.href=url;l.download=`blitz-plan-${S.cls}.json`.replace(/[^\w.-]+/g,'-');l.click();setTimeout(()=>URL.revokeObjectURL(url),5000)},
  matf:v=>{S.filter.mat=v;materials()},invf:v=>{S.filter.inv=v;students()},rtab:v=>{S.filter.ready=v;if(page()==='readiness')readiness()},
  invite:sendInvites,
  resend:async v=>{try{const r=await api(cp('/invites/'+v+'/resend'),{});S.inv=await api(cp('/invites'));students();toast(r.emailed?`Sent again to ${r.email}`:'New link ready. The old link no longer works.');if(!r.emailed)showLink(r.link,r.email)}catch(e){toast(e.message)}},
  iremove:async(v,b)=>{if(!sure(b,'Click to confirm'))return;await api(cp('/invites/'+v+'/remove'),{});toast('Done');refresh()},
  rdone:async v=>{try{await api(cp('/nudges/mark'),{status:'done',key:v});S.req=await api(cp('/nudges'));reqBadge();requests();toast('Marked done')}catch(e){toast(e.message)}},
  msave:()=>saveMail(),mzone:()=>saveMail({tz:myZone()}),
  mprev:async()=>{S.preview=await api('/api/class/teacher/email/preview');email()},
  mtest:async(v,b)=>{b.disabled=true;try{const r=await api('/api/class/teacher/email/test',{});toast(`Test email sent to ${r.to}`)}catch(e){$('#mErr').textContent=e.message}b.disabled=false},
  copy:async(v,b)=>{try{await navigator.clipboard.writeText(v);b.textContent='Copied'}catch{b.previousElementSibling.select()}},
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=ACTS[b.dataset.a];if(f){if(b.tagName!=='A')e.preventDefault();f(b.dataset.v,b)}});
document.addEventListener('change',async e=>{
  if(e.target.id==='cls'){S.cls=e.target.value;S.filter.test=null;refresh()}
  if(e.target.id==='rTest'){S.filter.test=e.target.value;readiness()}
  if(e.target.id==='imp'&&e.target.files[0]){try{const d=JSON.parse(await e.target.files[0].text());const r=await api(cp('/import'),d);panel.close();toast(`${r.added} added to Drafts`);await refresh()}catch(err){$('#eErr').textContent=err.message}}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='iEmail'){e.preventDefault();sendInvites()}});
pform.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.preventDefault()}); // Enter must not close the panel and lose edits
panel.addEventListener('close',()=>{ED=null});
$('#menu').onclick=()=>$('#side').classList.toggle('open');
$('#exit').onclick=async()=>{await signOut();S.account=undefined;onAuthChange()};
AUTH.ready.then(onAuthChange);
