/* Start-up: playbook, button and key handling, and what to open first */
let fc=V.map((_,i)=>i),fi=0,flip=false;
function drawFc(){const[t,d]=V[fc[fi]];$('#fc').textContent=flip?d:t;$('#fc').className='flash'+(flip?'':' front');$('#fcN').textContent=`${fi+1} / ${V.length}`}
$('#fc').onclick=()=>{flip=!flip;drawFc()};$('#fcF').onclick=()=>{fi=(fi+1)%V.length;flip=false;drawFc()};$('#fcP').onclick=()=>{fi=(fi-1+V.length)%V.length;flip=false;drawFc()};$('#fcS').onclick=()=>{fc=shuffle(fc);fi=0;flip=false;drawFc()};
const pb=$('#pb'),openPb=()=>{pb.hidden=false;drawFc();$('#pbX').focus()};
$('#pbX').onclick=()=>{pb.hidden=true};pb.addEventListener('click',e=>{if(e.target===pb)pb.hidden=true});
$('#wkX').onclick=()=>{$('#wk').hidden=true;const n=$('#nx');n&&n.focus({preventScroll:true})};$('#wkR').onclick=()=>wkQ&&openWork(...wkQ);
// Sound and announcer switches: the ones in the bar under the field are always on screen
function setMuted(m){muted=m;
 try{localStorage.setItem('bg-muted',JSON.stringify(m))}catch{}
 if(muted){
   crowdOff();stopCommentary();stopBand();
   if(AUD.lastClip)try{AUD.lastClip.s.stop()}catch{}
 }else unlockAudio();
 themeTick();syncSwitches()}
function syncSwitches(){
 document.querySelectorAll('[data-a=music]').forEach(b=>{
   b.textContent=musicOn?'Music on':'Music off';
   b.setAttribute('aria-pressed',String(musicOn));
 });
 const s=$('#sndB'),a=$('#annB');if(s){s.setAttribute('aria-pressed',String(!muted));s.textContent=muted?'SOUND OFF':'SOUND ON'}if(a){a.setAttribute('aria-pressed',String(ANN.on));a.textContent=ANN.on?'VOICE ON':'VOICE OFF'}
 document.querySelectorAll('[data-a=mute]').forEach(b=>b.textContent=muted?'Sound off':'Sound on');document.querySelectorAll('[data-a=ann]').forEach(b=>b.textContent=ANN.on?'Announcer on':'Announcer off')}
Object.assign(ACT,{pb:openPb,ann:()=>{annToggle();syncSwitches()},annq:()=>{annToggle();syncSwitches()},snd:()=>setMuted(!muted),mute:()=>setMuted(!muted)});
syncSwitches();
// HOME from anywhere. A solo game is saved and can be resumed; leaving a live league game needs a second tap.
let homeArm=0;
function goHome(b){if(CLASS){location.href='/';return}if(typeof HG!=='undefined'&&HG&&!HG.spec&&HG.st&&Date.now()-homeArm>4000){homeArm=Date.now();b.textContent='TAP AGAIN TO LEAVE';toast('Leaving pauses your live game. You have 5 minutes to come back before it counts as a forfeit.',4000);setTimeout(()=>{b.innerHTML='&#8962; HOME'},4000);return}
 homeArm=0;b.innerHTML='&#8962; HOME';if(typeof leaveGame==='function')leaveGame();if(PRAC){SEA=PRAC.saved;savedG=PRAC.savedG;PRAC=null}else if(G&&G.phase!=='over'){persist();savedG=G}
 crowdOff();if('speechSynthesis' in window)speechSynthesis.cancel();const wk=$('#wk');if(wk)wk.hidden=true;homeScreen()}
ACT.home=(v,b)=>goHome(b);
function goneHome(){if(typeof leaveGame==='function')leaveGame();if(PRAC){SEA=PRAC.saved;savedG=PRAC.savedG;PRAC=null}else if(G&&G.phase!=='over'){persist();savedG=G}crowdOff()}
// Practice games can be started over at any time (two taps), with the same opponent
let rsArm=0;
ACT.restart=(v,b)=>{if(!PRAC||!G)return;if(Date.now()-rsArm>4000){rsArm=Date.now();b.textContent='TAP AGAIN';setTimeout(()=>{b.innerHTML='&#8635; RESTART'},4000);return}
 rsArm=0;b.innerHTML='&#8635; RESTART';crowdOff();const wk=$('#wk');if(wk)wk.hidden=true;savedG=null;pbpClear();startGame(PRAC.opp,'practice');toast('Practice restarted. Fresh start!',2500)};
setInterval(()=>{const b=$('#restartB');if(b)b.hidden=!(typeof PRAC!=='undefined'&&PRAC&&G&&G.phase!=='over')},500);
// A new screen in the side panel starts at its top
new MutationObserver(()=>{P.scrollTop=0}).observe(P,{childList:true});

// Every button with data-a="name" runs ACT[name](value, button)
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;ac();
 // signed-out visitors only get the sign-in screen
 if(typeof gated==='function'&&gated()&&!OPEN_ACTS.has(b.dataset.a))return gateScreen();
 const f=ACT[b.dataset.a];if(f)f(b.dataset.v,b,e)});
P.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='jcode')ACT['lg-join']()});
addEventListener('keydown',e=>{
 if(!$('#wk').hidden){if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();$('#wkX').click()}return}
 if(!pb.hidden){if(e.key==='Escape')pb.hidden=true;return}
 if(/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement&&document.activeElement.tagName))return;
 const h=HG&&HG.cur&&!HG.cur.done?['h2ch','h2cmp']:G&&G.cur&&!G.cur.done?['ch','cmp']:null;if(!h)return;
 if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat&&/^[1-4a-dA-D]$/.test(e.key)){const b=P.querySelector(`[data-a=${h[0]}][data-i="${Number(e.key) ? Number(e.key)-1 : "abcd".indexOf(e.key.toLowerCase())}"]`);if(b&&!b.disabled){e.preventDefault();b.click()}}
 if(['<','>','='].includes(e.key)){const b=P.querySelector(`[data-a=${h[1]}][data-v="${e.key}"]`);if(b&&!b.disabled)b.click()}});
document.fonts&&document.fonts.load('8px "Press Start 2P"');

// Open the right screen: an invite link, a "play on another device" link, or the start screen
{const q=new URLSearchParams(location.search);P.innerHTML='<p class="lab">Loading…</p>';
 if(q.get('class'))classGame(q.get('class'));else AUTH.ready.then(()=>{if(gated()){PENDING_JOIN=(q.get('join')||'').toUpperCase();return gateScreen()}if(q.get('claim'))claim(q.get('claim'));else if(q.get('join'))lgJoin(q.get('join'));else homeScreen()})}
