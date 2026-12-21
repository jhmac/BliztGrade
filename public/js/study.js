// Shared by at-home drills, football practice and live invitations.
let studyMinutes=15, studySubject;
function studyChoice(){
  return LG.training.find(t=>t.subject===studySubject)||LG.training[0];
}
function studyLabel(g){
  const name=LG.training.find(t=>t.subject===g.subject)?.name||'League material';
  return g.minutes?`${esc(name)} · ${g.minutes} min`:'Exhibition';
}
function timePicker(){
  return `<div class="lab">How long do you have?</div><div class="row">
    ${[5,10,15,20,30].map(m=>`<button class="tog" data-a="studyTime" data-v="${m}" aria-pressed="${studyMinutes===m}">${m} min</button>`).join('')}
    <label class="note">Minutes <input class="inp" style="width:85px" id="studyMins" type="number" value="${studyMinutes}" min="1" max="60"></label></div>
    <p class="note">Choose 1–60 minutes. Finish the last question when time runs out.</p>`;
}
function studyBoard(players,busy){
  const t=studyChoice();
  if(!t)return '';
  const me=ME_PROG;
  return `<section class="card coach"><div class="camp"><strong>Study & play</strong><b>Level ${me.lv} · ${me.xp} XP</b></div>
  <div class="row">${LG.training.map((x,i)=>`<button class="tog" data-a="studyTopic" data-v="${i}" aria-pressed="${x===t}">${esc(x.name)}</button>`).join('')}</div>
  <progress value="${me.into}" max="${me.need}"></progress><span class="note">${me.left} XP to level ${me.lv+1}</span>
  ${timePicker()}
  <div class="row"><button class="btn go" data-a="studyCPU">Play computer</button><button class="btn dk" data-a="studyDrill">Timed quiz</button></div>
  <div class="lab">Online now · ${esc(t.name)}</div>
  ${players.map(p=>{
    const level=p.level;
    return `<div class="onl" style="flex-wrap:wrap"><span class="ondot"></span>${avImg(p.team,p.av,'av xs')}<b>${esc(p.name)}</b>
    <span class="tag">${level?'Level '+level:'Online'}</span>${level>me.lv?'<b style="color:var(--hi)">+5 bonus</b>':''}
    ${busy(p.id)||busy(LG.me)?'<span class="note">Busy</span>':`<button class="btn dk sm" data-a="lg-chal" data-v="${p.id}">Challenge</button>`}</div>`;
  }).join('')||'<p class="note">No teammates online yet. Practice now to build your level.</p>'}
  <p class="note">Earn 10 XP per new correct answer, plus 5 against a higher level. All your XP counts toward one level. Only online league members see your level. Challenges are optional and leave standings unchanged.</p></section>`;
}
function setMinutes(m){
  if(!Number.isInteger(m)||m<1||m>60)return false;
  studyMinutes=m;
  if($('#studyMins'))$('#studyMins').value=m;
  P.querySelectorAll('[data-a=studyTime]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v===m));
  return true;
}
function validMinutes(){
  const field=$('#studyMins');
  if(!field)return true;
  if(setMinutes(+field.value))return true;
  field.focus();toast('Choose 1 to 60 whole minutes.');return false;
}
P.addEventListener('change',e=>{if(e.target.id==='studyMins')validMinutes()});
Object.assign(ACT,{
  studyTime:v=>setMinutes(+v),
  studyTopic:v=>{studySubject=LG.training[+v].subject;renderHub()},
  studyCPU:()=>{if(validMinutes())startPractice('',studyMinutes,studyChoice().subject)}
});
function studyClock(until){
  const s=Math.max(0,Math.ceil((until-Date.now())/1000));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
setInterval(()=>{
  const until=HG?.until||G?.until;
  if(until)$('#hQ').textContent=studyClock(until);
  if(G?.until && Date.now()>=G.until && !G.loading && (!G.cur||G.cur.done) &&
      P.querySelector('[data-a=call],[data-a=def],[data-a=toss],[data-a=kr],#nx') && !G.grading)endPractice();
},300);
