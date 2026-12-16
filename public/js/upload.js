/* Study material uploads: files, drag and drop, paste, review */
/* ================= STUDY MATERIAL UPLOADS ================= */
const PKEY='mb-packs';let MYPACKS=ls(PKEY,[]),UP=null;
const savePacks=()=>{try{localStorage.setItem(PKEY,JSON.stringify(MYPACKS))}catch(e){}};
function cachePack(pk){try{localStorage.setItem('mb-pack-'+pk.id,JSON.stringify(pk))}catch(e){}if(!MYPACKS.some(m=>m.id===pk.id)){MYPACKS.push({id:pk.id,subject:pk.subject,title:pk.title,count:(pk.items||[]).length,created:pk.created||Date.now()});savePacks()}}
async function ensurePacks(ids){for(const id of ids){if(QB.SUBJECTS['pack:'+id])continue;let pk=ls('mb-pack-'+id,null);if(!pk){try{pk=await api('/api/packs/'+id)}catch(e){continue}cachePack(pk)}QB.addPack(pk)}}
for(const m of MYPACKS){const pk=ls('mb-pack-'+m.id,null);if(pk)QB.addPack(pk)}
const subjName=id=>id==='math'?'Math':(QB.SUBJECTS[id]?QB.SUBJECTS[id].name:'Study pack');
const subs=()=>{const s=(SEA&&SEA.subjects||['math']).filter(x=>QB.SUBJECTS[x]);return s.length?s:['math']};
function upScreen(ctx){SCR='upload';UP={ctx,files:[],draft:null};scrollTo(0,0);const d=new Date();
 P.innerHTML=`<h2>Add study material</h2><p class="sub">Photos of study guides, worksheets or notes, PDFs, or pasted text. It all becomes game questions you can check before saving.</p>
 <div class="frm"><label>Subject<select id="psub" class="inp">${['Figure it out','Math','Science','Social Studies','English','Reading','Spanish','Other'].map(x=>`<option>${x}</option>`).join('')}</select></label><label>Name<input id="ptitle" class="inp" maxlength="60" value="Week of ${d.toLocaleDateString([],{month:'short',day:'numeric'})}"></label></div>
 <div class="drop" id="drop"><b>Drag and drop files here</b><span class="note">or</span><button class="btn dk" data-a="pk-pick">Choose files or take a photo</button><small class="note">Photos, screenshots, PDFs or .txt files</small><input type="file" id="pfile" multiple accept="image/*,application/pdf,.pdf,.txt,.md,text/plain" hidden></div>
 <div class="fl" id="pfiles"></div>
 <label class="lab" for="ptext">Or copy and paste text here (you can paste screenshots too)</label><textarea id="ptext" class="inp" rows="6" placeholder="Paste notes, vocabulary or review questions.&#10;Vocabulary works best one per line, like:&#10;Product - the result of multiplying numbers"></textarea>
 <div class="row" style="margin-top:12px"><button class="btn go" data-a="pk-build">Make questions</button><button class="btn dk" data-a="pk-cancel">Cancel</button></div><p class="note" id="perr" aria-live="polite"></p>`;
 const dz=$('#drop');['dragenter','dragover'].forEach(e=>dz.addEventListener(e,ev=>{ev.preventDefault();dz.classList.add('on')}));['dragleave','drop'].forEach(e=>dz.addEventListener(e,ev=>{ev.preventDefault();dz.classList.remove('on')}));
 dz.addEventListener('drop',ev=>addFiles(ev.dataTransfer.files));$('#pfile').addEventListener('change',e=>{addFiles(e.target.files);e.target.value=''})}
addEventListener('dragover',e=>{if(SCR==='upload')e.preventDefault()});addEventListener('drop',e=>{if(SCR==='upload'){e.preventDefault();if(!e.target.closest('#drop'))addFiles(e.dataTransfer.files)}});
document.addEventListener('paste',e=>{if(SCR!=='upload')return;const fs=[...((e.clipboardData&&e.clipboardData.items)||[])].filter(i=>i.kind==='file').map(i=>i.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();addFiles(fs)}});
function imgToJpeg(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const k=Math.min(1,1800/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.85))};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error(`Couldn't open ${file.name}. Try a screenshot or a JPEG.`))};im.src=u})}
const readURL=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error(`Couldn't read ${f.name}`));r.readAsDataURL(f)});
async function addFiles(list){const err=[];for(const f of [...(list||[])]){try{
  if(UP.files.length>=20){err.push('20 files at most');break}
  if(/^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name)){const u=await imgToJpeg(f);UP.files.push({name:f.name||'Pasted image',type:'image/jpeg',data:u.split(',')[1],thumb:u})}
  else if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){if(f.size>15e6){err.push(`${f.name} is over 15 MB`);continue}const u=await readURL(f);UP.files.push({name:f.name,type:'application/pdf',data:u.split(',')[1],thumb:null})}
  else if(/^text\//.test(f.type)||/\.(txt|md)$/i.test(f.name)){const t=await f.text(),ta=$('#ptext');ta.value=(ta.value?ta.value+'\n':'')+t}
  else err.push(`${f.name}: use photos, PDFs or text files`)}catch(e){err.push(e.message)}}
 drawFiles();if(err.length)$('#perr').textContent=err.join(' · ')}
function drawFiles(){const el=$('#pfiles');if(!el)return;el.innerHTML=UP.files.map((f,i)=>`<div class="fi">${f.thumb?`<img src="${f.thumb}" alt="">`:'<span class="pdf">PDF</span>'}<small>${esc(f.name)}</small><button class="lnk" data-a="pk-rm" data-i="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></div>`).join('')}
async function upBuild(b){const text=$('#ptext').value,sub=$('#psub').value;if(!UP.files.length&&!text.trim()){$('#perr').textContent='Add a photo, a file or some text first.';return}
 b.disabled=true;let s0=0;const tick=setInterval(()=>{$('#perr').textContent=`Reading your material… ${++s0} s (this can take up to a minute or two)`},1000);
 try{const r=await api('/api/packs/build',{subject:sub==='Figure it out'?'':sub,title:$('#ptitle').value,text,files:UP.files.map(f=>({type:f.type,data:f.data}))});UP.draft=r.draft;UP.ai=r.ai;clearInterval(tick);upReview()}
 catch(e){clearInterval(tick);b.disabled=false;$('#perr').textContent=e.message}}
const itemHtml=it=>it.type==='term'?`<b>${esc(it.t)}</b>: ${esc(it.d)}`:it.type==='mc'?`${esc(it.q)}<br><span class="ok2">✓ ${esc(it.a)}</span> <span class="note">✗ ${it.wrong.map(esc).join(' · ')}</span>`:it.type==='tf'?`${esc(it.s)} <b class="ok2">${it.a?'True':'False'}</b>`:`${esc(it.prompt)}: ${it.items.map(esc).join(' → ')}`;
function upReview(){SCR='review';scrollTo(0,0);const d=UP.draft;
 P.innerHTML=`<h2>Check the questions</h2><p class="sub">${d.items.length} questions from your material.${UP.ai?' AI made these and it can make mistakes, so remove anything that looks wrong.':''}</p>
 <div class="frm"><label>Subject<input id="rsub" class="inp" value="${esc(d.subject)}" maxlength="40"></label><label>Name<input id="rtitle" class="inp" value="${esc(d.title)}" maxlength="60"></label></div>
 <div class="row"><button class="btn go" data-a="pk-save">${UP.ctx==='league'?`Save to ${esc(LG.name)}`:'Save'}</button><button class="btn dk" data-a="pk-cancel">Cancel</button></div><p class="note" id="perr" aria-live="polite"></p>
 <div class="items">${d.items.map((it,i)=>`<div class="it"><span class="ity">${QB.TYPES[it.type]}</span><div>${itemHtml(it)}</div><button class="lnk" data-a="pk-del" data-i="${i}">Remove</button></div>`).join('')}</div>`}
async function upSave(b){const d=UP.draft;d.subject=$('#rsub').value;d.title=$('#rtitle').value;b.disabled=true;
 try{const body={pack:d};if(UP.ctx==='league'&&LME)body.code=LME.code;const r=await api('/api/packs',body);
  const pk={id:r.id,subject:r.subject,title:r.title,items:d.items,created:Date.now()};cachePack(pk);QB.addPack(pk);
  if(UP.ctx==='league'){UP=null;lgOpen(LME.code)}else{const id='pack:'+r.id;opt.subjects=[...new Set([...(opt.subjects||['math']),id])];if(SEA){SEA.subjects=opt.subjects;persist()}UP=null;title();say(`${esc(r.subject).toUpperCase()} ADDED: ${r.count} QUESTIONS.`)}}
 catch(e){b.disabled=false;$('#perr').textContent=e.message}}

/* ================= STUDY LIBRARY: see everything that was uploaded ================= */
async function getPack(id){let pk=ls('mb-pack-'+id,null);if(!pk){pk=await api('/api/packs/'+id);cachePack(pk);QB.addPack(pk)}return pk}
const ago=t=>t?new Date(t).toLocaleDateString([],{month:'short',day:'numeric'}):'';
function libScreen(ctx){SCR='library';const lg=ctx==='league'&&LG,A=lg&&LG.isAdmin;
 const rows=lg?(LG.packMeta||[]).map(m=>({id:m.id,subject:m.subject,title:m.title,count:m.count,by:(LG.players.find(p=>p.id===m.by)||{}).name,created:m.created,on:(LG.settings.subjects||[]).includes('pack:'+m.id)}))
  :MYPACKS.map(m=>({id:m.id,subject:m.subject,title:m.title,count:m.count,created:m.created||(ls('mb-pack-'+m.id,{})||{}).created,on:(opt.subjects||[]).includes('pack:'+m.id)}));
 const bySub={};rows.forEach(r=>(bySub[r.subject]=bySub[r.subject]||[]).push(r));
 P.innerHTML=`<h2>${lg?esc(LG.name)+': study material':'My study material'}</h2>
 <p class="sub">${rows.length?`${rows.length} pack${rows.length>1?'s':''}, ${rows.reduce((a,r)=>a+(r.count||0),0)} questions. Tap one to see every question and answer.`:'Nothing uploaded yet.'}${lg?'':' These are the packs on this device and in leagues you have opened.'}</p>
 ${Object.entries(bySub).map(([sub,list])=>`<div class="lab">${esc(sub)}</div><div class="libl">${list.map(r=>`<button class="libc" data-a="lib-view" data-v="${r.id}" data-c="${ctx}"><b>${esc(r.title)}</b><span>${r.count||'?'} questions${r.by?` · added by ${esc(r.by)}`:''}${r.created?` · ${ago(r.created)}`:''}</span><em class="${r.on?'ok2':'note'}">${r.on?'In games':'Not in games'}</em></button>`).join('')}</div>`).join('')}
 <div class="row" style="margin-top:14px"><button class="btn go" data-a="${lg?'pk-lg':'pk-new'}">+ Add study material</button><button class="btn dk" data-a="${lg?'lg-back':'title'}">Back</button></div>
 <p class="note">${lg?(A?'Turn packs on or off for games in the Study material card. ':''):'Turn packs on or off for your season on the Solo season screen. '}Only the questions are kept, not the original photos or PDFs.</p>`}
async function libView(id,ctx){SCR='library';P.innerHTML='<p class="lab">Loading…</p>';let pk;try{pk=await getPack(id)}catch(e){P.innerHTML=`<h2>Hmm</h2><p class="sub">${esc(e.message)}</p><button class="btn dk" data-a="lib" data-v="${ctx}">Back</button>`;return}
 const items=pk.items||[],kinds={};items.forEach(it=>kinds[it.type]=(kinds[it.type]||0)+1);const lg=ctx==='league'&&LG,A=lg&&LG.isAdmin;
 P.innerHTML=`<h2>${esc(pk.title)}</h2><p class="sub">${esc(pk.subject)} · ${items.length} questions${pk.created?` · added ${ago(pk.created)}`:''}: ${Object.entries(kinds).map(([k,n])=>`${n} ${QB.TYPES[k].toLowerCase()}`).join(', ')}.</p>
 <div class="row"><button class="btn dk" data-a="lib" data-v="${ctx}">Back to all material</button><button class="btn dk" data-a="lib-dl" data-v="${pk.id}">Download as a study sheet</button>${lg?(A?`<button class="btn dk" data-a="lg-packdel" data-v="${pk.id}">Remove from league</button>`:''):`<button class="btn dk" data-a="lib-rm" data-v="${pk.id}">Remove from this device</button>`}</div>
 <div class="items">${items.map((it,i)=>`<div class="it"><span class="ity">${QB.TYPES[it.type]}</span><div>${itemHtml(it)}${it.why?`<div class="note" style="margin-top:4px">${esc(it.why)}</div>`:''}</div><span class="note">${{easy:'Easy',med:'Medium',hard:'Hard'}[it.diff]||''}</span></div>`).join('')}</div>`}
function packMd(pk){const L=[`# ${pk.subject}: ${pk.title}`,'',`${pk.items.length} questions`,''];
 pk.items.forEach((it,i)=>{const n=`${i+1}.`;if(it.type==='term')L.push(`${n} **${it.t}**: ${it.d}`);else if(it.type==='mc')L.push(`${n} ${it.q}`,`   - Answer: **${it.a}**`);else if(it.type==='tf')L.push(`${n} True or false: ${it.s}`,`   - Answer: **${it.a?'True':'False'}**`);else L.push(`${n} ${it.prompt}: ${it.items.join(' → ')}`);if(it.why)L.push(`   - Why: ${it.why}`)});
 return L.join('\n')}


Object.assign(ACT,{
 'pk-new':()=>upScreen('solo'),
 'lib':v=>libScreen(v==='league'?'league':'home'),'lib-lg':()=>libScreen('league'),'lib-view':(v,b)=>libView(v,b.dataset.c||'home'),
 'lib-dl':async v=>{const pk=await getPack(v);download(`${pk.subject} - ${pk.title}.md`.replace(/[^\w .-]/g,''),packMd(pk),'text/markdown')},
 'lib-rm':(v,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to remove';return}MYPACKS=MYPACKS.filter(m=>m.id!==v);savePacks();try{localStorage.removeItem('mb-pack-'+v)}catch(e){}opt.subjects=(opt.subjects||['math']).filter(x=>x!=='pack:'+v);if(!opt.subjects.length)opt.subjects=['math'];if(SEA){SEA.subjects=[...opt.subjects];persist()}libScreen('home')},'pk-lg':()=>upScreen('league'),'pk-pick':()=>$('#pfile').click(),
 'pk-rm':(v,b)=>{UP.files.splice(+b.dataset.i,1);drawFiles()},'pk-build':(v,b)=>upBuild(b),'pk-save':(v,b)=>upSave(b),
 'pk-del':(v,b)=>{UP.draft.subject=$('#rsub').value;UP.draft.title=$('#rtitle').value;UP.draft.items.splice(+b.dataset.i,1);const y=scrollY;upReview();scrollTo(0,y)},
 'pk-cancel':()=>{const c=UP&&UP.ctx;UP=null;c==='league'?lgOpen(LME.code):homeScreen()},
});
