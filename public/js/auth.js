/* Commissioner sign-in (Clerk). Only the adult who creates a league signs in, with an email.
   Players never sign in: they join with the league code or link and a nickname. */
const AUTH={mode:'dev',key:null,ready:null,clerk:null};
AUTH.ready=(async()=>{try{const c=await fetch('/api/config').then(r=>r.json());AUTH.mode=c.auth;AUTH.key=c.clerkKey}catch(e){}
 if(AUTH.mode!=='clerk'||!AUTH.key)return;
 const fapi=atob(AUTH.key.split('_')[2]).slice(0,-1),add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(/clerk-js/.test(src))s.setAttribute('data-clerk-publishable-key',AUTH.key);s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 try{await add(`https://${fapi}/npm/@clerk/ui@1/dist/ui.browser.js`);await add(`https://${fapi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`);
  await window.Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor},appearance:{variables:{colorPrimary:'#ffd21f',colorText:'#111'}}});AUTH.clerk=window.Clerk;AUTH.was=signedIn();
  AUTH.clerk.addListener(()=>{if(typeof onAuthChange==='function')onAuthChange()})}catch(e){console.warn('Clerk did not load',e)}})();
const signedIn=()=>!!(AUTH.clerk&&AUTH.clerk.user);
const userEmail=()=>signedIn()?(AUTH.clerk.user.primaryEmailAddress||{}).emailAddress||'':'';
async function authHeader(){try{if(AUTH.clerk&&AUTH.clerk.session){const t=await AUTH.clerk.session.getToken();if(t)return{Authorization:'Bearer '+t}}}catch(e){}return{}}
function openSignIn(){if(AUTH.clerk)AUTH.clerk.openSignIn({});}
function openSignUp(){if(AUTH.clerk)AUTH.clerk.openSignUp({});}
async function signOut(){if(AUTH.clerk){await AUTH.clerk.signOut()}}
// A signed-in commissioner's leagues come back on any device
async function restoreMine(){if(!signedIn())return 0;try{const r=await api('/api/my-leagues');let n=0;for(const x of r.leagues){const m=MY.find(y=>y.code===x.code);if(m){if(!m.admin){m.admin=x.admin;n++}}else if(x.token){MY.push({code:x.code,token:x.token,playerId:x.playerId,admin:x.admin});n++}}if(n)saveMy();return n}catch(e){return 0}}
