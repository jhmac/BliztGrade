/* Sign-in (Clerk). Everyone signs in with Google, Apple or an email before playing.
   Other players only ever see a nickname, team and player look. */
const AUTH={mode:'dev',key:null,ready:null,clerk:null,signup:'parent',consent:null};
AUTH.ready=(async()=>{try{const c=await fetch('/api/config').then(r=>r.json());AUTH.mode=c.auth;AUTH.key=c.clerkKey;AUTH.signup=c.signup||'parent'}catch(e){}
 if(AUTH.mode!=='clerk'||!AUTH.key)return;
 const fapi=atob(AUTH.key.split('_')[2]).slice(0,-1),add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(/clerk-js/.test(src))s.setAttribute('data-clerk-publishable-key',AUTH.key);s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 try{await add(`https://${fapi}/npm/@clerk/ui@1/dist/ui.browser.js`);await add(`https://${fapi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`);
  await window.Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor},appearance:{variables:{colorPrimary:'#ffd21f',colorText:'#111'}}});AUTH.clerk=window.Clerk;AUTH.was=signedIn();if(AUTH.signup&&typeof api==='function')await checkConsent();
  AUTH.clerk.addListener(()=>{if(typeof onAuthChange==='function')onAuthChange()})}catch(e){console.warn('Clerk did not load',e)}})();
// The top bar's account button: LOG IN, or the signed-in commissioner's account
function syncAcct(){const b=$('#acctB');if(!b)return;b.hidden=AUTH.mode!=='clerk';b.textContent=signedIn()?'ACCOUNT':'LOG IN';b.setAttribute('aria-label',signedIn()?`Account (${userEmail()})`:'Log in')}
AUTH.ready.then(syncAcct);
const signedIn=()=>!!(AUTH.clerk&&AUTH.clerk.user);
const userEmail=()=>signedIn()?(AUTH.clerk.user.primaryEmailAddress||{}).emailAddress||'':'';
async function authHeader(){try{if(AUTH.clerk&&AUTH.clerk.session){const t=await AUTH.clerk.session.getToken();if(t)return{Authorization:'Bearer '+t}}}catch(e){}return{}}
function openSignIn(){if(AUTH.clerk)AUTH.clerk.openSignIn({});}
function openSignUp(){if(AUTH.clerk)AUTH.clerk.openSignUp({});}
async function signOut(){if(AUTH.clerk){await AUTH.clerk.signOut()}}
// A signed-in commissioner's leagues come back on any device
async function restoreMine(){if(!signedIn())return 0;try{const r=await api('/api/my-leagues');let n=0;for(const x of r.leagues){const m=MY.find(y=>y.code===x.code);if(m){if(!m.admin){m.admin=x.admin;n++}}else if(x.token){MY.push({code:x.code,token:x.token,playerId:x.playerId,admin:x.admin});n++}}if(n)saveMy();return n}catch(e){return 0}}

/* ---------- account page for commissioners ---------- */
async function accountScreen(){SCR='account';P.innerHTML='<p class="lab">Loading your account…</p>';await AUTH.ready;if(SCR!=='account')return;
 if(AUTH.mode!=='clerk')return P.innerHTML=`<h2>Account</h2><p class="sub">Commissioner accounts aren't switched on for this site.</p><button class="btn dk" data-a="title">Back</button>`;
 if(!signedIn())return P.innerHTML=`<h2>Your account</h2><p class="sub">Sign in to see your leagues and change your email or password.</p>
  <div class="row"><button class="btn go" data-a="au-in">Sign in</button><button class="btn dk" data-a="au-up">Create an account</button><button class="btn dk" data-a="title">Back</button></div>`;
 const u=AUTH.clerk.user,email=userEmail(),name=[u.firstName,u.lastName].filter(Boolean).join(' '),since=u.createdAt?new Date(u.createdAt).toLocaleDateString([],{month:'long',day:'numeric',year:'numeric'}):'';
 const via=(u.externalAccounts||[]).map(x=>String(x.provider||'').replace(/^oauth_/,'')).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)),pw=!!u.passwordEnabled,verified=(u.primaryEmailAddress&&u.primaryEmailAddress.verification&&u.primaryEmailAddress.verification.status)==='verified';
 P.innerHTML=`<h2>Your account</h2>
 <div class="card acct"><img src="${esc(u.imageUrl||'')}" alt="" class="acimg"><div><b>${esc(name||email)}</b>${name?`<div>${esc(email)}</div>`:''}<div class="note">Member${since?' since '+esc(since):''}</div></div></div>
 <div class="card"><h3 class="h3">Sign-in and security</h3>
  <div class="kv"><span>Email</span><b>${esc(email)} ${verified?'<em class="ok2">verified</em>':'<em class="bad3">not verified</em>'}</b></div>
  <div class="kv"><span>Password</span><b>${pw?'Set':'Not set'}${via.length?` · also signs in with ${esc(via.join(', '))}`:''}</b></div>
  <div class="row"><button class="btn go" data-a="au-prof">Change email, password or security</button></div>
  <p class="note">Opens your secure account settings: change or add an email, set or change your password, turn on two-step verification, see the devices you're signed in on, or delete your account.</p></div>
 <div class="card"><h3 class="h3">Your leagues</h3><div id="acl"><p class="note">Loading…</p></div><div class="row"><button class="btn dk" data-a="lg-new">Create a new league</button></div></div>
 <div class="card"><h3 class="h3">Privacy</h3><p class="note">Your email is only used to sign in. Other players only ever see your nickname, team and player look, never your email or real name. Uploaded study material is kept as questions only, not the original photos or PDFs. <a href="/privacy" target="_blank" rel="noopener">Read the privacy policy</a>.</p>
  <div class="row"><button class="btn dk" data-a="au-del">Delete my Blitz Grade data</button></div>
  <p class="note" id="delmsg" aria-live="polite">Removes this account from every league. In leagues that already have a schedule, your player stays in past scores as "Former player" so the standings still add up. To close the sign-in account too, use <b>Change email, password or security</b> above, then <b>Delete account</b>.</p></div>
 <div class="row"><button class="btn dk" data-a="au-out">Sign out</button><button class="btn dk" data-a="title">Back</button></div>`;
 try{const r=await api('/api/my-leagues');const el=$('#acl');if(!el)return;await restoreMine();
  el.innerHTML=r.leagues.length?r.leagues.map(x=>`<div class="acl"><div><b>${esc(x.name)}</b><span class="note">${x.role==='commissioner'?'Commissioner':'Player'}${x.nick?` as ${esc(x.nick)}`:''} · Code <b class="hi2">${esc(x.code)}</b> · ${x.players} player${x.players===1?'':'s'}${x.locked?` · ${x.played}/${x.games} games played`:' · schedule not made yet'}</span></div><div class="row" style="margin:0"><button class="btn go sm" data-a="lg-open" data-v="${esc(x.code)}">Open</button><button class="btn dk sm" data-a="au-copy" data-v="${esc(x.code)}">Copy invite link</button></div></div>`).join('')
   :'<p class="note">You\'re not in a league yet. Create one, or join with a code from a friend.</p>'}catch(e){const el=$('#acl');if(el)el.innerHTML=`<p class="note bad3">${esc(e.message)}</p>`}}
async function copyInvite(code,b){const link=`${location.origin}/?join=${encodeURIComponent(code)}`;try{await navigator.clipboard.writeText(link);b.textContent='Copied!'}catch(e){prompt('Copy this invite link:',link)}setTimeout(()=>{if(b.isConnected)b.textContent='Copy invite link'},2000)}
// Delete what the server keeps about this account (two taps), then forget its leagues on this device
async function deleteMine(b){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Delete my Blitz Grade data'}},5000);return}
 b.disabled=true;const m=$('#delmsg');try{const r=await api('/api/me/delete',{});MY=[];saveMy();if(m)m.textContent=`Done. Your account is out of ${r.leagues} league${r.leagues===1?'':'s'}. You can close the sign-in account with the button above.`;b.textContent='Deleted'}
 catch(e){b.disabled=false;delete b.dataset.sure;b.textContent='Delete my Blitz Grade data';if(m)m.textContent=e.message}}
if(typeof ACT!=="undefined")Object.assign(ACT,{'au-del':(v,b)=>deleteMine(b),account:accountScreen,'au-prof':()=>{if(AUTH.clerk)AUTH.clerk.openUserProfile({})},'au-copy':(v,b)=>copyInvite(v,b)});

/* ---------- everyone signs in: the gate shown to signed-out visitors ---------- */
// Before an account can play, whoever made it says who they are and agrees to the privacy policy
// (src/consent.js). AUTH.signup is 'parent' (parents make accounts for kids under 13) or '13plus'.
const gated=()=>AUTH.mode==='clerk'&&(!signedIn()||!AUTH.consent);
let PENDING_JOIN='';
// Things a signed-out visitor can still do: sign in, read the playbook, change sound, answer who's making the account
const OPEN_ACTS=new Set(['au-in','au-up','home','snd','annq','mute','ann','pb','account','title','au-who','au-agree','au-out']);
// A choice made before signing up waits here until the new account exists (2 hours at most)
const CONSENT_KEY='bg-consent';
async function checkConsent(){AUTH.consent=null;if(AUTH.mode!=='clerk'||!signedIn())return;
 try{let c=await api('/api/me/consent');
  const w=JSON.parse(sessionStorage.getItem(CONSENT_KEY)||'null');sessionStorage.removeItem(CONSENT_KEY);
  if(!c.done){if(w&&Date.now()-w.at<72e5&&c.kinds.includes(w.kind))c=await api('/api/me/consent',{kind:w.kind,agree:true})}
  AUTH.consent=c.done?c.kind:null}catch(e){console.warn('consent check',e)}}
const PRIV='<a href="/privacy" target="_blank" rel="noopener">privacy policy</a>';
function gateTop(){SCR='gate';G=null;if(typeof HG!=='undefined')HG=null;if(typeof stopLeague==='function')stopLeague();hud();attract()}
function gateScreen(){gateTop();if(signedIn())return whoScreen();
 P.innerHTML=`<h2>Welcome to Blitz Grade</h2><p class="sub">The football study game. Sign in to play a solo season, join your friends' league, or run one.</p>
 ${PENDING_JOIN?`<p class="note">You were invited to league <b class="hi2">${esc(PENDING_JOIN)}</b>. Sign in and you'll go straight to joining it.</p>`:''}
 ${AUTH.clerk?`<div class="row"><button class="btn go" data-a="au-up">Create an account</button><button class="btn dk" data-a="au-in">Sign in</button></div>
 <p class="note">Use Google, Apple or an email. ${AUTH.signup==='13plus'?'Blitz Grade is for players 13 and older for now.':'<b>Parents:</b> players under 13 need a parent to make their account.'}</p>`
 :'<p class="note bad3">Sign-in could not load. Check your connection and refresh.</p>'}
 <div class="row"><button class="btn dk" data-a="pb">How to play</button></div>
 <p class="note"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></p>`}
// Step 1: who is making this account? (before signing up, or right after signing in for the first time)
function whoScreen(){gateTop();const done=signedIn(),teen=AUTH.signup==='13plus';
 P.innerHTML=`<h2>${done?'One more step':'Who is making this account?'}</h2>
 ${done?`<p class="sub">Signed in as <b>${esc(userEmail())}</b>. Before you play, tell us who is making this account.</p>`:'<p class="sub">Pick one.</p>'}
 <div class="row" style="flex-direction:column;align-items:stretch">
 ${teen?'':'<button class="btn go" data-a="au-who" data-v="parent">I\'m a parent or guardian, setting it up for my child</button>'}
 <button class="btn ${teen?'go':'dk'}" data-a="au-who" data-v="teen">I'm a student, 13 or older</button>
 <button class="btn dk" data-a="au-who" data-v="kid">I'm a student, 12 or younger</button></div>
 <div class="row">${done?'<button class="btn dk" data-a="au-out">Sign out</button>':'<button class="btn dk" data-a="title">Back</button>'}</div>`}
// Step 2: agree. A parent agrees for their child; a student 13+ agrees for themselves.
function agreeScreen(kind){gateTop();const done=signedIn();
 if(kind==='kid')return P.innerHTML=AUTH.signup==='13plus'
  ?`<h2>Not yet!</h2><p class="sub">Blitz Grade is for players 13 and older for now. We'd love to have you when you're 13.</p><div class="row">${done?'<button class="btn dk" data-a="au-out">Sign out</button>':'<button class="btn dk" data-a="au-up">Back</button>'}</div>`
  :`<h2>Grab a parent!</h2><p class="sub">A parent or guardian needs to make your account. Hand them this screen.</p>
  <div class="row"><button class="btn go" data-a="au-who" data-v="parent">I'm the parent, set it up</button>${done?'<button class="btn dk" data-a="au-out">Sign out</button>':'<button class="btn dk" data-a="au-up">Back</button>'}</div>`;
 const par=kind==='parent';
 P.innerHTML=`<h2>${par?'For parents':'Almost there'}</h2>
 ${par?`<p class="sub">You make and own your child's account. Blitz Grade never asks for your child's email.</p>
 <ul class="note"><li>Sign up with <b>your own</b> email, Google or Apple account.</li><li>Make one account for each child. With Gmail you can add <b>+name</b>, like <b>you+sam@gmail.com</b>, to give each child their own.</li><li>Other players only see your child's nickname, team and player look.</li></ul>`
 :`<p class="sub">Other players only see your nickname, team and player look, never your email or real name.</p>`}
 <label class="note" style="display:block;margin:8px 0"><input type="checkbox" id="ag1"> ${par?'I\'m this player\'s parent or legal guardian.':'I\'m 13 or older.'}</label>
 <label class="note" style="display:block;margin:8px 0"><input type="checkbox" id="ag2"> I've read the ${PRIV} and agree that Blitz Grade can keep what it lists${par?' so my child can play':''}.</label>
 <div class="row"><button class="btn go" data-a="au-agree" data-v="${par?'parent':'teen'}">${done?'Agree and play':'Agree and create the account'}</button><button class="btn dk" data-a="au-up">Back</button></div>
 <p class="note bad3" id="agerr" aria-live="polite"></p>`}
async function agree(kind,b){const e=$('#agerr');if(e)e.textContent='';if(!$('#ag1').checked||!$('#ag2').checked){if(e)e.textContent='Check both boxes first.';return}
 if(!signedIn()){sessionStorage.setItem(CONSENT_KEY,JSON.stringify({kind,at:Date.now()}));return openSignUp()}
 b.disabled=true;try{const c=await api('/api/me/consent',{kind,agree:true});AUTH.consent=c.done?c.kind:null;passGate()}catch(x){b.disabled=false;if(e)e.textContent=x.message}}
// Through the gate: straight to the league they were invited to, or the start screen
function passGate(){if(typeof restoreMine==='function')restoreMine();const c=PENDING_JOIN;PENDING_JOIN='';return c?lgJoin(c):homeScreen()}
if(typeof ACT!=="undefined")Object.assign(ACT,{'au-who':v=>agreeScreen(v),'au-agree':(v,b)=>agree(v,b)});
