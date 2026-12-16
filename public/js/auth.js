/* Commissioner sign-in (Clerk). Only the adult who creates a league signs in, with an email.
   Players never sign in: they join with the league code or link and a nickname. */
const AUTH={mode:'dev',key:null,ready:null,clerk:null};
AUTH.ready=(async()=>{try{const c=await fetch('/api/config').then(r=>r.json());AUTH.mode=c.auth;AUTH.key=c.clerkKey}catch(e){}
 if(AUTH.mode!=='clerk'||!AUTH.key)return;
 const fapi=atob(AUTH.key.split('_')[2]).slice(0,-1),add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(/clerk-js/.test(src))s.setAttribute('data-clerk-publishable-key',AUTH.key);s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 try{await add(`https://${fapi}/npm/@clerk/ui@1/dist/ui.browser.js`);await add(`https://${fapi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`);
  await window.Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor},appearance:{variables:{colorPrimary:'#ffd21f',colorText:'#111'}}});AUTH.clerk=window.Clerk;AUTH.was=signedIn();
  AUTH.clerk.addListener(()=>{if(typeof onAuthChange==='function')onAuthChange()})}catch(e){console.warn('Clerk did not load',e)}})();
// The top bar's account button: LOG IN, or the signed-in commissioner's account
function syncAcct(){const b=$('#acctB');if(!b)return;b.hidden=AUTH.mode!=='clerk';b.textContent=signedIn()?'ACCOUNT':'LOG IN';b.setAttribute('aria-label',signedIn()?`Account (${userEmail()})`:'Commissioner log in')}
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
 if(!signedIn())return P.innerHTML=`<h2>Commissioner account</h2><p class="sub">Accounts are only for the adult who runs a league. Sign in to see your leagues, invite players and change your email or password.</p><p class="note">Players never need an account: they join with a league code and a nickname.</p>
  <div class="row"><button class="btn go" data-a="au-in">Sign in</button><button class="btn dk" data-a="au-up">Create an account</button><button class="btn dk" data-a="title">Back</button></div>`;
 const u=AUTH.clerk.user,email=userEmail(),name=[u.firstName,u.lastName].filter(Boolean).join(' '),since=u.createdAt?new Date(u.createdAt).toLocaleDateString([],{month:'long',day:'numeric',year:'numeric'}):'';
 const via=(u.externalAccounts||[]).map(x=>String(x.provider||'').replace(/^oauth_/,'')).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)),pw=!!u.passwordEnabled,verified=(u.primaryEmailAddress&&u.primaryEmailAddress.verification&&u.primaryEmailAddress.verification.status)==='verified';
 P.innerHTML=`<h2>Your account</h2>
 <div class="card acct"><img src="${esc(u.imageUrl||'')}" alt="" class="acimg"><div><b>${esc(name||email)}</b>${name?`<div>${esc(email)}</div>`:''}<div class="note">Commissioner${since?' since '+esc(since):''}</div></div></div>
 <div class="card"><h3 class="h3">Sign-in and security</h3>
  <div class="kv"><span>Email</span><b>${esc(email)} ${verified?'<em class="ok2">verified</em>':'<em class="bad3">not verified</em>'}</b></div>
  <div class="kv"><span>Password</span><b>${pw?'Set':'Not set'}${via.length?` · also signs in with ${esc(via.join(', '))}`:''}</b></div>
  <div class="row"><button class="btn go" data-a="au-prof">Change email, password or security</button></div>
  <p class="note">Opens your secure account settings: change or add an email, set or change your password, turn on two-step verification, see the devices you're signed in on, or delete your account.</p></div>
 <div class="card"><h3 class="h3">Your leagues</h3><div id="acl"><p class="note">Loading…</p></div><div class="row"><button class="btn dk" data-a="lg-new">Create a new league</button></div></div>
 <div class="card"><h3 class="h3">Privacy</h3><p class="note">Only you, the commissioner, have an account. Players never give an email or real name: the game keeps just their nickname, team and player look. Uploaded study material is kept as questions only, not the original photos or PDFs.</p></div>
 <div class="row"><button class="btn dk" data-a="au-out">Sign out</button><button class="btn dk" data-a="title">Back</button></div>`;
 try{const r=await api('/api/my-leagues');const el=$('#acl');if(!el)return;await restoreMine();
  el.innerHTML=r.leagues.length?r.leagues.map(x=>`<div class="acl"><div><b>${esc(x.name)}</b><span class="note">Code <b class="hi2">${esc(x.code)}</b> · ${x.players} player${x.players===1?'':'s'}${x.locked?` · ${x.played}/${x.games} games played`:' · schedule not made yet'}</span></div><div class="row" style="margin:0"><button class="btn go sm" data-a="lg-open" data-v="${esc(x.code)}">Open</button><button class="btn dk sm" data-a="au-copy" data-v="${esc(x.code)}">Copy invite link</button></div></div>`).join('')
   :'<p class="note">You haven\'t created a league yet.</p>'}catch(e){const el=$('#acl');if(el)el.innerHTML=`<p class="note bad3">${esc(e.message)}</p>`}}
async function copyInvite(code,b){const link=`${location.origin}/?join=${encodeURIComponent(code)}`;try{await navigator.clipboard.writeText(link);b.textContent='Copied!'}catch(e){prompt('Copy this invite link:',link)}setTimeout(()=>{if(b.isConnected)b.textContent='Copy invite link'},2000)}
Object.assign(ACT,{account:accountScreen,'au-prof':()=>{if(AUTH.clerk)AUTH.clerk.openUserProfile({})},'au-copy':(v,b)=>copyInvite(v,b)});
