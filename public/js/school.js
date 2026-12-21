const $=s=>document.querySelector(s),board=$('#board');
const escapeText=value=>{const span=document.createElement('span');span.textContent=String(value);return span.innerHTML};
let current,sequence=0,account;
const button=(label,action,style='go')=>`<button class="btn ${style}" data-action="${action}">${label}</button>`;
function onAuthChange(){
  const next=AUTH.clerk?.user?.id||null;
  if(account===next)return;
  account=next;sequence++;current=null;
  $('#exit').hidden=!next;
  if(typeof weekRefresh==='function')weekRefresh();
  if(next)return request('view');
  if(new URLSearchParams(location.search).has('invite')){board.innerHTML='';return} // the invitation card above handles sign-in
  board.innerHTML=`<h1>Study with your class</h1><p>Sign in with the account your teacher invited.</p>
  ${AUTH.clerk?button('School sign-in','signin'):'School sign-in unavailable. Please contact your teacher.'}`;
}
async function request(action,extra={}){
  const id=++sequence;
  board.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
    const headers=await authHeader();
    if(!headers.Authorization)throw Error('Sign in with your school account.');
    const response=await fetch('/api/school',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});
    const result=await response.json();
    if(id!==sequence)return;
    if(!response.ok)throw Error(result.error||'Contact your teacher.');
    current=result;
    render();
    if(action==='accept'&&typeof weekRefresh==='function')weekRefresh(); // just joined: show this week's work
  }catch(e){
    // Students who joined by email invitation have no roster round: their study page is above
    if(id===sequence){current=null;board.innerHTML=document.body.dataset.member?'':`<p>${escapeText(e.message)}</p>${button('Refresh','view')}`}
  }
}
function render(){
  const r=current,esc=escapeText;
  let html=`<p class="lab">${esc(r.school)} · Grade ${esc(r.grade)} · ${esc(r.term)}</p>`;
  if(r.role==='teacher'){
    html+=`<h1>Class invitations</h1><p>Confirm each seat against the approved roster. Invitations appear inside the student’s school account for 48 hours.</p>`;
    r.groups.forEach((group,i)=>{
      html+=`<section class="card coach"><h2>${esc(group.name)}</h2>
      ${group.seats.map((s,j)=>`<div class="seat"><b>${esc(s.seat)}</b><span>${esc(s.status)}</span>
      ${['active','invited'].includes(s.status)?button('Withdraw','remove-'+i+'-'+j,'dk sm'):button('Invite','invite-'+i+'-'+j,'go sm')}</div>`).join('')}</section>`;
    });
    html+=button('Refresh roster','view','dk');
  }else{
    html+=`<h1>${esc(r.round)}</h1><p>${esc(r.group)} · ${r.count} questions</p>`;
    if(r.role==='invite')html+=`<p>If this is your class, accept your teacher’s invitation. Otherwise, sign out and tell your teacher.</p>${button('Join my class','accept')}`;
    else if(r.feedback){
      html+=`<div class="card coach"><h2>${r.feedback.correct?'Correct!':'Review this one'}</h2><p>${esc(r.feedback.answer)}</p>
      ${button(r.index===r.count?'See results':'Next question','view')}</div>`;
    }else if(r.index<r.count){
      html+=`<progress value="${r.index}" max="${r.count}"></progress><p class="lab">Play ${r.index+1} of ${r.count}</p>
      <h2>${esc(r.prompt)}</h2>${r.choices.map((x,i)=>`<button class="mode" data-action="answer-${i}"><b>${String.fromCharCode(65+i)} · ${esc(x)}</b></button>`).join('')}`;
    }else{
      html+=`<div class="card coach"><h2>Your result · ${r.right} / ${r.count}</h2>
      <p>Class averages</p>${r.scores.map(s=>`<div class="seat"><b>${esc(s.name)}</b>${s.percent}%</div>`).join('')||'Scores appear once at least five students in each participating class finish.'}</div>${button('Refresh scores','view','dk')}`;
    }
  }
  board.innerHTML=html;
}
board.onclick=e=>{
  const b=e.target.closest('button[data-action]');
  if(!b||b.disabled)return;
  const [a,i,j]=b.dataset.action.split('-');
  if(a==='signin')return openSignIn();
  if(a==='answer')return request(a,{index:current.index,version:current.version,choice:+i});
  if(a==='invite'||a==='remove'){
    const group=current.groups[i],seat=group.seats[j].seat;
    if(confirm((a==='invite'?'Invite ':'Withdraw access for ')+seat+' in '+group.name+'?'))request(a,{group:group.name,seat});
    return;
  }
  request(a);
};
$('#exit').onclick=async()=>{sequence++;current=null;board.textContent='Signing out…';await signOut();onAuthChange()};
AUTH.ready.then(onAuthChange);
