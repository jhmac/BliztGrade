/* Sign-in (Clerk). Everyone signs in with Google, Apple or an email before playing.
   Other players only ever see a nickname, team and player look. */
const AUTH={mode:'dev',key:null,ready:null,clerk:null};
AUTH.ready=(async()=>{try{const c=await fetch('/api/config').then(r=>r.json());AUTH.mode=c.auth;AUTH.key=c.clerkKey}catch(e){}
 if(AUTH.mode!=='clerk'||!AUTH.key)return;
 const fapi=atob(AUTH.key.split('_')[2]).slice(0,-1),add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(/clerk-js/.test(src))s.setAttribute('data-clerk-publishable-key',AUTH.key);s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 try{await add(`https://${fapi}/npm/@clerk/ui@1/dist/ui.browser.js`);await add(`https://${fapi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`);
  await window.Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor},appearance:{variables:{colorPrimary:'#ffd21f',colorText:'#111'}}});AUTH.clerk=window.Clerk;AUTH.was=signedIn();
  AUTH.clerk.addListener(()=>{if(typeof onAuthChange==='function')onAuthChange()})}catch(e){console.warn('Clerk did not load',e)}})();
// The top bar's account button: LOG IN, or the signed-in commissioner's account
function syncAcct(){const b=$('#acctB');if(!b)return;b.hidden=AUTH.mode!=='clerk'||(typeof CLASS!=='undefined'&&!!CLASS);b.textContent=signedIn()?'ACCOUNT':'LOG IN';b.setAttribute('aria-label',signedIn()?`Account (${userEmail()})`:'Log in')}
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
const gated=()=>AUTH.mode==='clerk'&&!signedIn();
let PENDING_JOIN='';
// Things a signed-out visitor can still do: sign in, read the playbook, change sound
const OPEN_ACTS=new Set(['au-in','au-up','home','snd','annq','mute','ann','pb','account','title']);
function gateScreen(){SCR='gate';G=null;if(typeof HG!=='undefined')HG=null;if(typeof stopLeague==='function')stopLeague();hud();attract();
 P.innerHTML=`<h2>Welcome to Blitz Grade</h2><p class="sub">The football study game. Sign in to play a solo season, join your friends' league, or run one.</p>
 ${PENDING_JOIN?`<p class="note">You were invited to league <b class="hi2">${esc(PENDING_JOIN)}</b>. Sign in and you'll go straight to joining it.</p>`:''}
 ${AUTH.clerk?`<div class="row"><button class="btn go" data-a="au-up">Create an account</button><button class="btn dk" data-a="au-in">Sign in</button></div>
 <p class="note">Use Google, Apple or an email. <b>Parents:</b> if your player is under 13, please create the account for them with your own email or Google or Apple sign-in.</p>`
 :'<p class="note bad3">Sign-in could not load. Check your connection and refresh.</p>'}
 <div class="row"><button class="btn dk" data-a="pb">How to play</button></div>
 <p class="note"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></p>`}
