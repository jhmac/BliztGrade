/* Class planner for teachers: a week calendar of study material, practice and tests.
   Drafts wait in the tray until the teacher checks the questions and drags them onto a day. */
const $=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg'),form=$('#dlgF');
const esc=v=>{const s=document.createElement('span');s.textContent=String(v??'');return s.innerHTML};
const DAY=864e5,DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const S={me:null,cls:null,plan:null,week:monday(Date.now()),account:undefined};

function monday(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
const addDays=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return d.getTime()};
const sameDay=(a,b)=>a&&b&&new Date(a).toDateString()===new Date(b).toDateString();
const atHour=(day,h)=>{const d=new Date(day);d.setHours(h,0,0,0);return d.getTime()};
const fmtDay=t=>new Date(t).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const fmtTime=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const fmtWhen=t=>t?fmtDay(t)+', '+fmtTime(t):'not set';
const toInput=t=>{if(!t)return'';const d=new Date(t),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
const fromInput=v=>v?new Date(v).getTime():null;

async function api(path,body){
  const h=await authHeader();
  if(!h.Authorization&&AUTH.mode==='clerk')throw Error('Sign in with your school account.');
  const r=await fetch(path,{method:body===undefined?'GET':'POST',headers:{...h,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(j.error||'Something went wrong. Try again.');
  return j;
}
const cp=p=>'/api/class/t/'+encodeURIComponent(S.cls)+p;

/* ---------- start ---------- */
function onAuthChange(){
  const next=AUTH.clerk?.user?.id||null;
  if(S.account===next)return;
  S.account=next;$('#exit').hidden=!next;
  if(!next&&AUTH.mode==='clerk'){app.innerHTML=`<h1>Class planner</h1><p>Sign in with the school account on the approved roster.</p>${AUTH.clerk?'<button class="btn go" data-a="signin">School sign-in</button>':'School sign-in is unavailable right now.'}`;return}
  start();
}
async function start(){
  try{
    S.me=await api('/api/class/me');
    if(S.me.role!=='teacher'){app.innerHTML='<p>The planner is for teachers. <a href="/">Go to your class page</a>.</p>';return}
    S.cls=S.cls&&S.me.classes.includes(S.cls)?S.cls:S.me.classes[0];
    await load();
  }catch(e){app.innerHTML=`<p>${esc(e.message)}</p><button class="btn dk" data-a="retry">Try again</button>`}
}
async function load(){S.plan=await api(cp('/plan'));render()}
const A=id=>S.plan.assignments.find(a=>a.id===id);
const T=id=>S.plan.tests.find(t=>t.id===id);

/* ---------- the week ---------- */
function chip(kind,a,label){
  const drag=kind==='study'?` draggable="true" data-drag="${a.id}"`:'';
  return`<button class="chip ${kind}${a.status==='draft'?' dr':''}" data-a="edit" data-v="${a.id}"${drag} title="${esc(label)}">${esc(label)}</button>`;
}
function render(){
  const P=S.plan,days=[...Array(7)].map((_,i)=>addDays(S.week,i)),today=Date.now();
  const drafts=P.assignments.filter(a=>a.status==='draft').sort((a,b)=>b.updated-a.updated);
  const label=`${new Date(S.week).toLocaleDateString([],{month:'long',day:'numeric'})} – ${new Date(days[6]).toLocaleDateString([],{month:'long',day:'numeric'})}`;
  app.innerHTML=`<div class="bar">
    <label class="lab0">Class <select id="cls">${P.classes.map(c=>`<option ${c===S.cls?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
    <span class="row0"><button class="btn dk sm" data-a="wk" data-v="-1" aria-label="Previous week">◀</button><button class="btn dk sm" data-a="wk" data-v="0">This week</button><button class="btn dk sm" data-a="wk" data-v="1" aria-label="Next week">▶</button></span>
    <b class="wkl">${esc(label)}</b>
    <span class="row0"><button class="btn go sm" data-a="new">+ Assignment</button><button class="btn sm" data-a="test">+ Test date</button><button class="btn dk sm" data-a="insights">Class insights</button><button class="btn dk sm" data-a="more">Reuse…</button></span>
  </div>
  <div class="planner">
    <aside class="tray" data-drop="tray"><h2>Drafts</h2><p class="note">Check the questions, then drag a draft onto a day, or tap Schedule.</p>
      ${drafts.map(a=>`<div class="draft" draggable="true" data-drag="${a.id}"><b>${esc(a.title)}</b><span class="note">${a.items.length} questions · ${a.approved?'<em class="ok2">checked</em>':'<em class="bad3">needs checking</em>'}</span>
        <span class="row0"><button class="btn sm" data-a="edit" data-v="${a.id}">${a.approved?'Schedule':'Check questions'}</button></span></div>`).join('')||'<p class="note">No drafts. Upload this week\'s study guide with <b>+ Assignment</b>.</p>'}
    </aside>
    <div class="cal">${days.map((d,i)=>{
      const items=[];
      for(const a of P.assignments){
        if(sameDay(a.studyAt,d))items.push([a.studyAt,chip('study',a,'📖 '+a.title+(sameDay(a.playAt,a.studyAt)?' · study + play':' · study opens'))]);
        if(a.playAt&&!sameDay(a.playAt,a.studyAt)&&sameDay(a.playAt,d))items.push([a.playAt,chip('play',a,'🎮 '+a.title+' · play opens')]);
        if(sameDay(a.dueAt,d))items.push([a.dueAt,chip('due',a,'⏰ '+a.title+' · due')]);
      }
      for(const t of P.tests)if(sameDay(t.at,d))items.push([t.at,`<button class="chip testc" data-a="test" data-v="${t.id}">📝 ${esc(t.title)} · ${esc(fmtTime(t.at))}</button>`]);
      items.sort((x,y)=>x[0]-y[0]);
      return`<div class="day${sameDay(d,today)?' today':''}" data-drop="${d}"><div class="dh"><b>${DAYS[i]}</b><span>${new Date(d).getDate()}</span>
        <button class="add" data-a="newday" data-v="${d}" aria-label="Add an assignment on ${esc(fmtDay(d))}">+</button></div>${items.map(x=>x[1]).join('')}</div>`}).join('')}</div>
  </div>
  <p class="note">📖 study material shows on students' dashboards · 🎮 practice questions open · ⏰ due · 📝 test. Students see nothing before its date.</p>`;
}

/* ---------- drag and drop ---------- */
app.addEventListener('dragstart',e=>{const el=e.target.closest('[data-drag]');if(!el)return;e.dataTransfer.setData('text/plain',el.dataset.drag);e.dataTransfer.effectAllowed='move'});
app.addEventListener('dragover',e=>{const d=e.target.closest('.day');if(d){e.preventDefault();d.classList.add('over')}});
app.addEventListener('dragleave',e=>{const d=e.target.closest('.day');if(d)d.classList.remove('over')});
app.addEventListener('drop',async e=>{
  const d=e.target.closest('.day');if(!d)return;e.preventDefault();d.classList.remove('over');
  const a=A(e.dataTransfer.getData('text/plain'));if(!a)return;
  const day=+d.dataset.drop,start=a.studyAt?new Date(a.studyAt):null;
  const at=start?(()=>{const x=new Date(day);x.setHours(start.getHours(),start.getMinutes(),0,0);return x.getTime()})():atHour(day,7);
  if(!a.approved)return editAssignment(a.id,{studyAt:at});
  try{await api(cp('/assignment/'+a.id+'/move'),{studyAt:at});await load()}catch(err){alertBox(err.message)}
});

/* ---------- dialogs ---------- */
function openDlg(html,wide){form.innerHTML=html;dlg.className=wide?'wide':'';if(!dlg.open)dlg.showModal()}
function alertBox(msg){openDlg(`<h2 id="dlgT">Heads up</h2><p>${esc(msg)}</p><div class="row0"><button class="btn go" value="x">OK</button></div>`)}

// The assignment editor: material, questions, check, schedule
let ED=null;
function editAssignment(id,preset={}){
  const a=id?structuredClone(A(id)):{title:'',subject:'',notes:'',items:[],approved:false,studyAt:null,playAt:null,dueAt:null};
  ED={...a,...preset,orig:id||null,building:false};
  drawEditor();
}
function itemRow(it,i){
  const f=(k,v,ph,w)=>`<input data-i="${i}" data-f="${k}" value="${esc(v)}" placeholder="${ph}" ${w?`style="flex:${w}"`:''}>`;
  let body='';
  if(it.type==='mc')body=`${f('q',it.q,'Question',3)}<p class="note">Green box: right answer. Red boxes: wrong answers.</p><div class="row0">${f('a',it.a,'Right answer')}${[0,1,2].map(k=>`<input data-i="${i}" data-f="wrong.${k}" value="${esc((it.wrong||[])[k]||'')}" placeholder="Wrong answer">`).join('')}</div>`;
  else if(it.type==='tf')body=`${f('s',it.s,'Statement',3)}<select data-i="${i}" data-f="a"><option value="true" ${it.a?'selected':''}>True</option><option value="false" ${it.a?'':'selected'}>False</option></select>`;
  else if(it.type==='term')body=`<div class="row0">${f('t',it.t,'Term')}${f('d',it.d,'Meaning',3)}</div>`;
  else body=`${f('prompt',it.prompt,'What to put in order')}<textarea data-i="${i}" data-f="items" rows="3" placeholder="One step per line, in the right order">${esc((it.items||[]).join('\n'))}</textarea>`;
  return`<div class="qi"><span class="qt">${{mc:'Multiple choice',tf:'True or false',term:'Term',order:'Order'}[it.type]}</span>${body}
    <div class="row0">${f('topic',it.topic||'','Topic (for class insights)')}<button class="btn dk sm" data-a="qdel" data-v="${i}" type="button">Remove</button></div></div>`;
}
function drawEditor(){
  const e=ED,classes=S.plan.classes;
  openDlg(`<h2 id="dlgT">${e.orig?'Assignment':'New assignment'}</h2>
  <div class="grid2"><label>Title<input id="eTitle" value="${esc(e.title)}" placeholder="Week 3: Fractions"></label><label>Subject<input id="eSubj" value="${esc(e.subject)}" placeholder="Math"></label></div>
  <label>Notes for students (shows when study opens)<textarea id="eNotes" rows="3" placeholder="What to read, what the test will cover…">${esc(e.notes)}</textarea></label>
  <fieldset><legend>1 · Make questions from the study guide</legend>
    <p class="note">Upload photos or PDFs of the study guide, or paste text. Only the questions are kept, not the files.</p>
    <div class="row0"><input type="file" id="eFiles" multiple accept="image/*,application/pdf"><button class="btn go sm" type="button" data-a="build" ${e.building?'disabled':''}>${e.building?'Reading… (up to a minute)':'Make questions'}</button></div>
    <textarea id="eText" rows="2" placeholder="Or paste text. One &quot;term - meaning&quot; per line works too."></textarea>
  </fieldset>
  <fieldset><legend>2 · Check the questions (${e.items.length})</legend>
    <div id="qs">${e.items.map(itemRow).join('')||'<p class="note">No questions yet.</p>'}</div>
    <div class="row0"><button class="btn dk sm" type="button" data-a="qadd" data-v="mc">+ Multiple choice</button><button class="btn dk sm" type="button" data-a="qadd" data-v="tf">+ True or false</button><button class="btn dk sm" type="button" data-a="qadd" data-v="term">+ Term</button></div>
    <label class="chk"><input type="checkbox" id="eOk" ${e.approved?'checked':''} ${e.items.length?'':'disabled'}> I checked these questions. They're ready for my students.</label>
  </fieldset>
  <fieldset><legend>3 · Schedule</legend>
    <div class="grid3"><label>📖 Study opens<input type="datetime-local" id="eStudy" value="${toInput(e.studyAt)}"></label>
    <label>🎮 Play opens <small>(blank = same time)</small><input type="datetime-local" id="ePlay" value="${toInput(e.playAt&&e.playAt!==e.studyAt?e.playAt:null)}"></label>
    <label>⏰ Due <small>(optional)</small><input type="datetime-local" id="eDue" value="${toInput(e.dueAt)}"></label></div>
    <p class="note">Leave study blank to keep it as a draft.</p>
  </fieldset>
  ${e.orig?`<fieldset><legend>Copy</legend><div class="row0"><select id="cTo">${classes.map(c=>`<option ${c===S.cls?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <select id="cWk"><option value="">as a draft</option>${[0,1,2,3,4].map(w=>`<option value="${w}">${w?`${w} week${w>1?'s':''} later`:'same dates'}</option>`).join('')}</select>
    <button class="btn dk sm" type="button" data-a="copy">Copy</button></div></fieldset>`:''}
  <p class="err" id="eErr" aria-live="polite"></p>
  <div class="row0 end">${e.orig?'<button class="btn dk" type="button" data-a="adel">Delete</button>':''}<button class="btn dk" value="x">Close</button><button class="btn go" type="button" data-a="asave">Save</button></div>`,true);
}
function readEditor(){
  ED.title=$('#eTitle').value;ED.subject=$('#eSubj').value;ED.notes=$('#eNotes').value;ED.approved=$('#eOk').checked;
  ED.studyAt=fromInput($('#eStudy').value);ED.playAt=fromInput($('#ePlay').value);ED.dueAt=fromInput($('#eDue').value);
}
form.addEventListener('input',e=>{
  const el=e.target;if(!ED||el.dataset.i==null)return;
  const it=ED.items[+el.dataset.i],[k,n]=el.dataset.f.split('.');
  if(k==='wrong'){it.wrong=it.wrong||[];it.wrong[+n]=el.value}
  else if(k==='a'&&it.type==='tf')it.a=el.value==='true';
  else if(k==='items')it.items=el.value.split('\n');
  else it[k]=el.value;
  $('#eOk').checked=false; // any change needs a fresh check
});
const files=list=>Promise.all([...list].slice(0,20).map(f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok({type:f.type,data:String(r.result).split(',')[1]});r.onerror=no;r.readAsDataURL(f)})));
async function build(){
  readEditor();const text=$('#eText').value,fs=await files($('#eFiles').files);
  ED.building=true;drawEditor();
  try{
    const d=await api(cp('/build'),{text,files:fs,title:ED.title,subject:ED.subject});
    ED.items=[...ED.items,...d.items];if(!ED.title)ED.title=d.title||'';if(!ED.subject)ED.subject=d.subject||'';ED.approved=false;
  }catch(err){ED.err=err.message}
  ED.building=false;drawEditor();if(ED.err){$('#eErr').textContent=ED.err;ED.err=null}
}
async function saveAssignment(){
  readEditor();
  const body={title:ED.title,subject:ED.subject,notes:ED.notes,items:ED.items.map(it=>it.type==='order'?{...it,items:(it.items||[]).filter(x=>x.trim())}:it),approved:ED.approved,studyAt:ED.studyAt,playAt:ED.playAt,dueAt:ED.dueAt};
  if(ED.orig)body.id=ED.orig;
  try{const a=await api(cp('/assignment'),body);ED=null;dlg.close();if(a.studyAt)S.week=monday(a.studyAt);await load()}
  catch(err){$('#eErr').textContent=err.message}
}

// Tests: a date, the assignments it covers, and a note
function editTest(id,day){
  const t=id?T(id):{title:'',at:atHour(day||addDays(Date.now(),7),8),covers:[],notes:''};
  const list=S.plan.assignments.slice().sort((a,b)=>(b.studyAt||b.updated)-(a.studyAt||a.updated));
  openDlg(`<h2 id="dlgT">${id?'Test':'New test date'}</h2>
   <div class="grid2"><label>Name<input id="tTitle" value="${esc(t.title)}" placeholder="Unit 3 test"></label><label>Date and time<input type="datetime-local" id="tAt" value="${toInput(t.at)}"></label></div>
   <label>Note for students<textarea id="tNotes" rows="2" placeholder="Bring a pencil. Covers chapters 3 and 4.">${esc(t.notes)}</textarea></label>
   <fieldset><legend>What it covers</legend><p class="note">Students practice these more as the test gets closer, and see reminders 7, 3 and 1 days before.</p>
   <div class="covers">${list.map(a=>`<label class="chk"><input type="checkbox" value="${a.id}" ${t.covers.includes(a.id)?'checked':''}> ${esc(a.title)} <small>${a.studyAt?esc(fmtDay(a.studyAt)):'draft'}</small></label>`).join('')||'<p class="note">Add assignments first.</p>'}</div></fieldset>
   <p class="err" id="eErr" aria-live="polite"></p>
   <div class="row0 end">${id?`<button class="btn dk" type="button" data-a="tdel" data-v="${id}">Delete</button>`:''}<button class="btn dk" value="x">Close</button><button class="btn go" type="button" data-a="tsave" data-v="${id||''}">Save</button></div>`,true);
}
async function saveTest(id){
  const body={title:$('#tTitle').value,at:fromInput($('#tAt').value),notes:$('#tNotes').value,covers:[...form.querySelectorAll('.covers input:checked')].map(x=>x.value)};
  if(id)body.id=id;
  try{const t=await api(cp('/test'),body);dlg.close();S.week=monday(t.at);await load()}catch(err){$('#eErr').textContent=err.message}
}

// Class insights: how ready each seat is, and which topics the class misses most
async function insights(testId){
  const up=S.plan.tests.filter(t=>t.at>Date.now()-DAY).sort((a,b)=>a.at-b.at);
  if(testId===undefined)testId=up[0]?.id||'';
  openDlg('<h2 id="dlgT">Class insights</h2><p>Loading…</p>',true);
  try{
    const r=await api(cp('/insights'+(testId?'?test='+encodeURIComponent(testId):'')));
    const bar=(p,c)=>`<span class="meter"><i style="width:${Math.max(3,p)}%;background:${c}"></i></span>`;
    const color=p=>p>=80?'var(--good)':p>=50?'var(--hi)':'var(--bad)';
    openDlg(`<h2 id="dlgT">Class insights</h2>
    <label class="lab0">For <select id="iTest"><option value="">everything open to practice</option>${S.plan.tests.slice().sort((a,b)=>a.at-b.at).map(t=>`<option value="${t.id}" ${t.id===testId?'selected':''}>${esc(t.title)} · ${esc(fmtDay(t.at))}</option>`).join('')}</select></label>
    <p class="note">${r.questions} practice questions${r.test?' on this test':''}. Level 5 means a student has every one of them right three times in a row: ready for a 100.${r.waiting?` ${r.waiting} seat${r.waiting>1?'s have':' has'} not joined yet.`:''}</p>
    <div class="grid2 tops">
     <section><h3>Weakest topics first</h3>${r.topics.length?r.topics.slice(0,12).map(t=>`<div class="mrow"><span>${esc(t.topic)}<small>${t.from?' · '+esc(t.from):''} · ${t.answers} answers, ${t.students} student${t.students>1?'s':''}</small></span>${bar(t.accuracy,color(t.accuracy))}<b>${t.accuracy}%</b></div>`).join(''):'<p class="note">No practice answers yet.</p>'}</section>
     <section><h3>Readiness by seat</h3>${r.seats.length?r.seats.sort((a,b)=>a.pct-b.pct).map(s=>`<div class="mrow"><span>${esc(s.seat)}<small> · Lv ${s.lv} ${esc(s.title)}</small></span>${bar(s.pct,color(s.pct))}<b>${s.pct}%</b></div>`).join(''):'<p class="note">No students have joined yet.</p>'}</section>
    </div><div class="row0 end"><button class="btn go" value="x">Close</button></div>`,true);
  }catch(err){openDlg(`<h2 id="dlgT">Class insights</h2><p>${esc(err.message)}</p><div class="row0 end"><button class="btn go" value="x">Close</button></div>`)}
}
function reuse(){
  openDlg(`<h2 id="dlgT">Reuse a plan</h2>
  <p>Save this class's whole plan as a file, to bring back next year or into another class. Everything you bring in arrives as drafts, so you can check the questions and set new dates.</p>
  <div class="row0"><button class="btn go" type="button" data-a="export">Save plan file</button></div>
  <label>Bring in a plan file<input type="file" id="imp" accept="application/json,.json"></label>
  <p class="err" id="eErr" aria-live="polite"></p><div class="row0 end"><button class="btn dk" value="x">Close</button></div>`);
}

/* ---------- buttons ---------- */
const ACTS={
  signin:()=>openSignIn(),retry:start,
  wk:v=>{S.week=+v?addDays(S.week,7*+v):monday(Date.now());render()},
  new:()=>editAssignment(null),newday:v=>editAssignment(null,{studyAt:atHour(+v,7)}),edit:v=>editAssignment(v),
  build,asave:saveAssignment,
  qadd:v=>{readEditor();ED.items.push(v==='mc'?{type:'mc',q:'',a:'',wrong:['','','']}:v==='tf'?{type:'tf',s:'',a:true}:{type:'term',t:'',d:''});ED.approved=false;drawEditor()},
  qdel:v=>{readEditor();ED.items.splice(+v,1);ED.approved=false;drawEditor()},
  adel:async(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';return}await api(cp('/assignment/'+ED.orig+'/delete'),{});ED=null;dlg.close();load()},
  copy:async()=>{const w=$('#cWk').value,to=$('#cTo').value;try{const a=await api(cp('/assignment/'+ED.orig+'/copy'),{to,weeks:w===''?null:+w});dlg.close();if(to!==S.cls)S.cls=to;else if(a.studyAt)S.week=monday(a.studyAt);await load()}catch(err){$('#eErr').textContent=err.message}},
  test:v=>editTest(v||null),tsave:v=>saveTest(v||null),
  tdel:async(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';return}await api(cp('/test/'+v+'/delete'),{});dlg.close();load()},
  insights:()=>insights(),more:reuse,
  export:async()=>{const d=await api(cp('/export'));const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));const l=document.createElement('a');l.href=url;l.download=`blitz-plan-${S.cls}.json`.replace(/[^\w.-]+/g,'-');l.click();setTimeout(()=>URL.revokeObjectURL(url),5000)},
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=ACTS[b.dataset.a];if(f){e.preventDefault();f(b.dataset.v,b)}});
document.addEventListener('change',async e=>{
  if(e.target.id==='cls'){S.cls=e.target.value;load()}
  if(e.target.id==='iTest')insights(e.target.value);
  if(e.target.id==='imp'&&e.target.files[0]){try{const d=JSON.parse(await e.target.files[0].text());const r=await api(cp('/import'),d);dlg.close();await load();alertBox(`${r.added} assignment${r.added===1?'':'s'} added to Drafts.`)}catch(err){$('#eErr').textContent=err.message}}
});
dlg.addEventListener('close',()=>{ED=null});
// Enter in a text box must not close the dialog and lose the edits
form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.preventDefault()});
$('#exit').onclick=async()=>{await signOut();S.account=undefined;onAuthChange()};
AUTH.ready.then(onAuthChange);
