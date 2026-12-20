/* Stadium sound: a crowd made of many synthesized voices, cheers, groans, claps, whistles,
   and an original marching-band fight tune for each team (made up from the team's name, so it never changes) */
const AUD={bus:null,verb:null,ready:false,crowd:null,cheer:null,groan:null,crowdSrc:null};
const quiet=()=>muted||(scene&&scene.silent);
/* iPhone and iPad: web audio starts paused, goes quiet with the silent switch, and the announcer's voice can
   interrupt it. Every tap wakes it up, and a silent looping <audio> tag keeps the sound session in "playback" mode. */
let unlockEl=null;
function wake(){const a=ac();if(a&&a.state!=='running'){try{a.resume()}catch(e){}}}
function unlockAudio(){wake();try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}
 if(muted)return;
 if(!unlockEl){const n=4000,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);
  unlockEl=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));unlockEl.loop=true;unlockEl.volume=0.01;unlockEl.setAttribute('playsinline','')}
 if(unlockEl.paused)unlockEl.play().catch(()=>{});loadClips();if(ANN.on)loadAnnouncer()}
['touchend','pointerdown','keydown'].forEach(e=>addEventListener(e,unlockAudio,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
function audBus(){const a=ac();if(!a)return null;if(AUD.bus)return AUD.bus;
 const comp=a.createDynamicsCompressor();AUD.comp=comp;comp.threshold.value=-18;comp.ratio.value=4;comp.connect(a.destination);
 // stadium echo: a convolver with a made-up 2.4 s decaying impulse
 const len=a.sampleRate*2.4,ir=a.createBuffer(2,len,a.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
 const verb=a.createConvolver();verb.buffer=ir;const wet=a.createGain();wet.gain.value=.32;verb.connect(wet).connect(comp);
 const bus=a.createGain();bus.connect(comp);bus.connect(verb);AUD.bus=bus;
 renderCrowd();return bus}
// Render crowd voices once, off the main thread's audio clock
const VOW={ah:[800,1200,2500],eh:[550,1800,2500],oh:[500,900,2400],oo:[320,850,2300],ee:[300,2300,3000]};
async function voices(seconds,count,shape){const a=ac(),sr=a.sampleRate,oc=new OfflineAudioContext(2,Math.ceil(sr*seconds),sr),rnd=(x,y)=>x+Math.random()*(y-x);
 for(let v=0;v<count;v++){const kid=Math.random()<.35,f0=kid?rnd(240,340):rnd(105,230),vow=VOW[pick(shape.vowels)];
  const o=oc.createOscillator();o.type='sawtooth';const t0=rnd(0,.3);
  const lfo=oc.createOscillator(),ld=oc.createGain();lfo.frequency.value=rnd(.3,2.5);ld.gain.value=f0*rnd(.02,.06);lfo.connect(ld).connect(o.frequency);
  shape.pitch(o.frequency,f0,seconds);
  const out=oc.createGain(),env=oc.createGain(),pan=oc.createStereoPanner();pan.pan.value=rnd(-1,1);
  vow.forEach((F,i)=>{const bp=oc.createBiquadFilter();bp.type='bandpass';bp.frequency.value=F*rnd(.9,1.12);bp.Q.value=[6,8,10][i];const g=oc.createGain();g.gain.value=[1,.55,.25][i];o.connect(bp).connect(g).connect(out)});
  out.gain.value=.9/Math.sqrt(count);env.gain.setValueAtTime(0,0);shape.env(env.gain,seconds,rnd);
  out.connect(env).connect(pan).connect(oc.destination);o.start(t0);lfo.start(t0)}
 // a bed of breathy roar under the voices
 const n=oc.createBufferSource(),nb=oc.createBuffer(1,sr*seconds,sr),nd=nb.getChannelData(0);let p=0;for(let i=0;i<nd.length;i++){p=.97*p+(Math.random()*2-1)*.03;nd[i]=p*6}
 n.buffer=nb;const nf=oc.createBiquadFilter();nf.type='bandpass';nf.frequency.value=900;nf.Q.value=.5;const ng=oc.createGain();ng.gain.setValueAtTime(0,0);shape.env(ng.gain,seconds,()=>shape.bed);n.connect(nf).connect(ng).connect(oc.destination);n.start();
 return oc.startRendering()}
async function renderCrowd(){try{
  // Murmur: people talking in bursts (syllables), looped
  AUD.crowd=await voices(6,48,{vowels:['ah','eh','oh','ee'],bed:.35,pitch:()=>{},env:(g,s,r)=>{let t=0;while(t<s){const on=r(.08,.25),off=r(.02,.35),lv=r(.3,1);g.setValueAtTime(g.value||0,t);g.linearRampToValueAtTime(lv,t+.03);g.linearRampToValueAtTime(0,t+on);t+=on+off}}});
  loopSeam(AUD.crowd);
  // Cheer: everyone yells "ahh!" and "woo!", rising, then fading
  AUD.cheer=await voices(3.4,64,{vowels:['ah','ah','oo','eh'],bed:.6,pitch:(f,f0)=>{f.setValueAtTime(f0,0);f.linearRampToValueAtTime(f0*1.5,.6);f.linearRampToValueAtTime(f0*1.35,3)},env:(g,s,r)=>{const st=r(0,.25);g.setValueAtTime(0,st);g.linearRampToValueAtTime(1,st+.35);g.setValueAtTime(1,1.6);g.exponentialRampToValueAtTime(.001,s)}});
  // Groan: a falling "ohh"
  AUD.groan=await voices(2.4,48,{vowels:['oh','oo'],bed:.3,pitch:(f,f0)=>{f.setValueAtTime(f0*1.1,0);f.linearRampToValueAtTime(f0*.75,2.2)},env:(g,s,r)=>{const st=r(0,.15);g.setValueAtTime(0,st);g.linearRampToValueAtTime(.9,st+.25);g.exponentialRampToValueAtTime(.001,s)}});
  // Chant: the home crowd yelling "DE-FENSE!" in rhythm, ready to loop
  AUD.chant=await voices(1.6,56,{vowels:['eh','eh','ah'],bed:.15,pitch:(f,f0)=>{f.setValueAtTime(f0*1.35,0);f.setValueAtTime(f0*1.2,.42)},env:(g,s,r)=>{const j=r(0,.035);g.setValueAtTime(0,0);g.setValueAtTime(0,j);g.linearRampToValueAtTime(1,j+.04);g.linearRampToValueAtTime(.05,j+.2);g.linearRampToValueAtTime(0,j+.4);g.linearRampToValueAtTime(1,.44+j);g.linearRampToValueAtTime(.75,.72+j);g.linearRampToValueAtTime(0,.86+j)}});
  AUD.ready=true}catch(e){console.warn('crowd audio',e)}}
function chantOn(){if(AUD.chantSrc||quiet()||!AUD.chant)return;const a=ac(),bus=audBus(),s=a.createBufferSource(),g=a.createGain();s.buffer=AUD.chant;s.loop=true;g.gain.value=.7;s.connect(g).connect(bus);s.start();
 AUD.chantSrc={s,g}}
function chantOff(){const c=AUD.chantSrc;if(!c)return;AUD.chantSrc=null;try{const a=ac();c.g.gain.setTargetAtTime(0,a.currentTime,.2);c.s.stop(a.currentTime+.8)}catch(e){}}
function loopSeam(b){const sr=b.sampleRate,x=Math.floor(sr*.5),n=b.length;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<x;i++){const k=i/x;d[i]=d[i]*k+d[n-x+i]*(1-k)}}}
function playBuf(buf,vol,rate=1){const a=ac(),bus=audBus();if(!a||!bus||!buf)return null;wake();const s=a.createBufferSource(),g=a.createGain();s.buffer=buf;s.playbackRate.value=rate;g.gain.value=vol;s.connect(g).connect(bus);s.start();return{s,g}}
function claps(n=14,sec=2.2){const a=ac(),bus=audBus();if(!a||!bus)return;for(let i=0;i<n;i++){const t=a.currentTime+Math.random()*sec,len=.03,b=a.createBuffer(1,a.sampleRate*len,a.sampleRate),d=b.getChannelData(0);for(let j=0;j<d.length;j++)d[j]=(Math.random()*2-1)*Math.pow(1-j/d.length,4);
 const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),p=a.createStereoPanner();s.buffer=b;f.type='bandpass';f.frequency.value=1200+Math.random()*1600;f.Q.value=1.2;g.gain.value=.05+Math.random()*.06;p.pan.value=Math.random()*2-1;s.connect(f).connect(g).connect(p).connect(bus);s.start(t)}}
function whistles(n=3){const a=ac(),bus=audBus();if(!a||!bus)return;for(let i=0;i<n;i++){const t=a.currentTime+.2+Math.random()*1.4,o=a.createOscillator(),v=a.createOscillator(),vg=a.createGain(),g=a.createGain(),f=2600+Math.random()*900;o.frequency.value=f;v.frequency.value=7;vg.gain.value=40;v.connect(vg).connect(o.frequency);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.025,t+.05);g.gain.setValueAtTime(.025,t+.35);g.gain.linearRampToValueAtTime(0,t+.5);o.connect(g).connect(bus);o.start(t);v.start(t);o.stop(t+.55);v.stop(t+.55)}}
// The crowd during a live play
function crowdOn(lv){if(AUD.crowdSrc||quiet())return;const a=ac(),bus=audBus();if(!a||!bus)return;wake();if(asking())lv=.16;else if(lv==null)lv=scene&&scene.crowdLv!=null?scene.crowdLv:.55;if(scene&&scene.chant)chantOn();
 if(!AUD.ready||!AUD.crowd)return;
 const s=a.createBufferSource(),g=a.createGain(),t=a.currentTime;s.buffer=AUD.crowd;s.loop=true;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(lv,t+.8);s.connect(g).connect(bus);s.start(0,Math.random()*5);AUD.crowdSrc={s,g}}
function crowdOff(){chantOff();const c=AUD.crowdSrc;if(!c)return;const a=ac(),t=a.currentTime;AUD.crowdSrc=null;c.g.gain.cancelScheduledValues(t);c.g.gain.setValueAtTime(c.g.gain.value,t);c.g.gain.linearRampToValueAtTime(.0001,t+.9);c.s.stop(t+1)}
// Reactions: size 0..1
function cheer(size=.6){if(quiet())return;if(typeof CLIPBUF!=='undefined'&&CLIPBUF.play){playClip('play',.3+size*.7,1.1);return}if(!AUD.ready)return;playBuf(AUD.cheer,.25+size*.75,.95+Math.random()*.1);if(size>.4)claps(Math.round(10+size*30));if(size>.7)whistles(2+Math.round(size*3))}
function groan(){if(quiet()||!AUD.ready)return;playBuf(AUD.groan,.7,.95+Math.random()*.1)}

/* ---- fight tunes: original, generated from the team's name ---- */
function seeded(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296}}
const TUNES={};
function tuneFor(id){if(TUNES[id])return TUNES[id];const r=seeded('fight:'+id),pk=a=>a[Math.floor(r()*a.length)];
 const key=pk([58,60,63,65,62]),tempo=pk([126,132,138,144]),SC=[0,2,4,5,7,9,11,12,14,16];
 // rhythms in eighth notes that add up to 8 (one bar of 4/4)
 const RH=[[2,1,1,2,2],[1,1,1,1,2,2],[3,1,2,2],[2,2,1,1,2],[1,1,2,1,1,2],[2,1,1,1,1,2]];
 const notes=[];let deg=pk([0,2,4]);
 const bar=(end)=>{const rh=pk(RH);rh.forEach((len,i)=>{if(i===rh.length-1&&end!=null)deg=end;else{const step=pk([-2,-1,1,1,2,2,3,-3,0]);deg=Math.max(0,Math.min(9,deg+step))}notes.push([key+SC[deg],len])})};
 const a1=[];bar();bar(4);const phraseA=notes.splice(0);bar();bar(1);const phraseB=notes.splice(0);
 // A A' B A, ending on the home note
 const A2=phraseA.slice(0,-1).concat([[key+SC[2],phraseA[phraseA.length-1][1]]]);
 const melody=[...phraseA,...A2,...phraseB,...phraseA.slice(0,-1),[key+12,4],[null,4]];
 return TUNES[id]={melody,tempo,key}}
function fightSong(teamId){if(!musicOn||quiet()||asking())return;const a=ac(),bus=audBus();if(!a||!bus)return;wake();const T=tuneFor(teamId),e=60/T.tempo/2;let t=a.currentTime+.15;const hz=m=>440*Math.pow(2,(m-69)/12);
 stopBand();
 const out=a.createGain();out.gain.value=.3;AUD.song=out;const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;out.connect(lp).connect(bus);
 const brass=(m,t0,d,v=1)=>{for(const det of[-6,6]){const o=a.createOscillator(),g=a.createGain();o.type='sawtooth';o.frequency.value=hz(m);o.detune.value=det;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.5*v,t0+.03);g.gain.setValueAtTime(.42*v,t0+d*.8);g.gain.linearRampToValueAtTime(0,t0+d*.98);o.connect(g).connect(out);o.start(t0);o.stop(t0+d)}};

 let total=0;for(const[m,len]of T.melody){if(m!=null){brass(m,t,len*e);brass(m-12,t,len*e,.35)}total+=len;t+=len*e}
 // tuba on the beat and a marching snare
 const t0=a.currentTime+.15;for(let b=0;b<total/2;b++){const bt=t0+b*2*e,root=T.key-24+(Math.floor(b/4)%2?7:0);brass(root,bt,e*.9,.5)}}

/* ---- referee whistle ----
   Modeled on a pealess tri-chamber whistle: three close pitches near 3 kHz that beat against
   each other, plus breath noise, a quick pitch scoop as the ref blows, and stadium echo.
   kind: 'end' one sharp blast, 'long' a long blast (score, end of half), 'double' two short tweets */
function refWhistle(kind='end'){if(quiet())return;const a=ac(),bus=audBus();if(!a||!bus)return;
 const blasts=kind==='double'?[[0,.16],[.24,.16]]:kind==='long'?[[0,1.05]]:[[0,.34+Math.random()*.18]];
 const out=a.createGain(),lp=a.createBiquadFilter(),hp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=7000;hp.type='highpass';hp.frequency.value=900;out.gain.value=.11;
 out.connect(hp).connect(lp).connect(bus);const base=a.currentTime+.02,shift=.97+Math.random()*.06;
 for(const[off,len]of blasts){const t=base+off,end=t+len,env=a.createGain();env.connect(out);
  // attack, a little wobble from the ref's breath, then a fast cut-off
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(1,t+.018);env.gain.linearRampToValueAtTime(.82,t+.07);
  for(let k=t+.09;k<end-.05;k+=.045)env.gain.linearRampToValueAtTime(.78+Math.random()*.2,k);
  env.gain.linearRampToValueAtTime(0,end+.03);
  for(const f of[3150,3270,3420]){const o=a.createOscillator(),g=a.createGain();o.type='triangle';const F=f*shift;
   o.frequency.setValueAtTime(F*.9,t);o.frequency.exponentialRampToValueAtTime(F,t+.045);o.frequency.setValueAtTime(F,end-.04);o.frequency.exponentialRampToValueAtTime(F*.94,end+.03);
   g.gain.value=f===3270?.5:.3;o.connect(g).connect(env);o.start(t);o.stop(end+.05)}
  const nb=a.createBuffer(1,Math.ceil(a.sampleRate*(len+.1)),a.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const n=a.createBufferSource(),bp=a.createBiquadFilter(),ng=a.createGain();n.buffer=nb;bp.type='bandpass';bp.frequency.value=3300*shift;bp.Q.value=2.5;ng.gain.value=.35;n.connect(bp).connect(ng).connect(env);n.start(t);n.stop(end+.05)}}

/* ---- theme music: plays on the menus and after the final whistle, fades out when a game starts ---- */
const THEME={el:null,gain:null,on:false};
function themeSetup(){if(THEME.el)return true;const a=ac();if(!a)return false;const el=new Audio('/audio/theme.mp3');el.loop=true;el.preload='auto';el.setAttribute('playsinline','');
 try{const src=a.createMediaElementSource(el),g=a.createGain();g.gain.value=0;src.connect(g).connect(a.destination);THEME.gain=g}catch(e){}THEME.el=el;return true}
function themeFade(v,sec){const a=ac();if(THEME.gain&&a){THEME.gain.gain.cancelScheduledValues(a.currentTime);THEME.gain.gain.setTargetAtTime(v,a.currentTime,sec/3)}else if(THEME.el)THEME.el.volume=v}
function themeTick(){const inGame=!!((G&&G.phase!=='over')||(typeof HG!=='undefined'&&HG&&HG.st)||(scene&&scene.band));
 const want=musicOn&&!inGame&&!muted&&!document.hidden&&!!unlockEl;
 if(want&&!THEME.on){if(!themeSetup())return;THEME.on=true;wake();const p=THEME.el.play();if(p&&p.catch)p.catch(()=>{THEME.on=false});themeFade(.38,1.5)}
 else if(!want&&THEME.on){THEME.on=false;themeFade(0,1.2);const el=THEME.el;setTimeout(()=>{if(!THEME.on&&el)el.pause()},1500)}}
setInterval(themeTick,400);

/* ---- real crowd recordings (made with ElevenLabs) ---- */
const CLIPS={tdCrowd:'/audio/td-crowd.mp3',tdCrowd2:'/audio/td-crowd2.mp3',tdCrowd3:'/audio/td-crowd3.mp3',play:'/audio/play-crowd.mp3',big:'/audio/big-crowd.mp3',
 sack:'/audio/sack-crowd.mp3',sack2:'/audio/sack-crowd2.mp3',int:'/audio/int-crowd.mp3',broken:'/audio/broken-crowd.mp3'},CLIPBUF={};
// Each moment picks one of its recordings at random, so it isn't the same every time
const GROUPS={tdCrowd:['tdCrowd','tdCrowd2','tdCrowd3'],sack:['sack','sack2'],int:['int'],broken:['broken'],big:['big','play'],play:['play']};
async function loadClip(k){if(k in CLIPBUF)return CLIPBUF[k];CLIPBUF[k]=null;const a=ac();if(!a)return null;
 try{const ab=await fetch(CLIPS[k]).then(r=>r.arrayBuffer());CLIPBUF[k]=await new Promise((ok,no)=>a.decodeAudioData(ab,ok,no))}catch(e){CLIPBUF[k]=null}return CLIPBUF[k]}
function loadClips(){Object.keys(CLIPS).forEach(loadClip)}
function playClip(k,vol=1,from=0){if(quiet())return null;if(GROUPS[k]){const ks=GROUPS[k].filter(x=>CLIPBUF[x]);if(!ks.length)return null;k=pick(ks)}const a=ac(),b=CLIPBUF[k];if(!a||!b)return null;audBus();wake();
 // a new reaction takes over from the last one instead of piling up
 const L=AUD.lastClip;if(L){try{L.g.gain.setTargetAtTime(0,a.currentTime,.15);L.s.stop(a.currentTime+.8)}catch(e){}}
 const s=a.createBufferSource(),g=a.createGain();s.buffer=b;g.gain.value=vol;s.connect(g).connect(AUD.comp||a.destination);s.start(0,from);AUD.lastClip={s,g};return{s,g}}
// How the crowd reacts to what just happened (called with the on-field banner text)
function crowdReact(t,c,n){if(quiet())return;const r=(g,v)=>!!playClip(g,v);
 if(/^TOUCHDOWN/.test(t)&&c==='#ff6060')return groan();
 if(/SACK/.test(t))return r('sack',1)||cheer(.6);
 if(/INTERCEPT|PICKED/.test(t))return r('int',1)||cheer(.7);
 if(/BROKEN UP|DEFENDED/.test(t))return r('broken',.9)||cheer(.4);
 if(/STUFFED|STOPPED/.test(t))return r('big',.8)||cheer(.6);
 if(n>=15)return r('big',1)||cheer(.7);
 if(/FIRST DOWN/.test(t))return cheer(.4);
 if(/IT'S GOOD|2 POINTS/.test(t))return cheer(.55);
 if(/NO GOOD|BLOCKED/.test(t))groan()}

/* ---- quiet while a question is on screen: music and crowd reactions drop way down so the player can think ---- */
function asking(){return !!((typeof G!=='undefined'&&G&&G.cur&&!G.cur.done)||(typeof HG!=='undefined'&&HG&&HG.cur&&!HG.cur.done))}
let wasAsking=false;
setInterval(()=>{const q=asking();if(q===wasAsking)return;wasAsking=q;const a=AC;if(!a)return;const t=a.currentTime;
 if(q){stopBand();stopCommentary()}
 if(q&&AUD.lastClip)AUD.lastClip.g.gain.setTargetAtTime(.12,t,.3);
 if(AUD.chantSrc)AUD.chantSrc.g.gain.setTargetAtTime(q?.25:.7,t,.3);
 if(AUD.crowdSrc)AUD.crowdSrc.g.gain.setTargetAtTime(q?.16:(scene&&scene.crowdLv!=null?scene.crowdLv:.55),t,.3)},150);

// Share the music preference between the main theme, team songs and first downs.
let musicOn = ls('bg-music',true);
function stopBand(){
  if(!AUD.song)return;
  AUD.song.gain.setTargetAtTime(0,AC.currentTime,.035);
  AUD.song=null;
}
function firstDownCue(){
  if(!musicOn || quiet() || asking() || document.hidden)return;
  const ctx=ac(), bus=audBus();
  if(!ctx||!bus)return;
  stopBand();
  const mix=ctx.createGain();
  mix.gain.value=.085;
  mix.connect(bus);
  AUD.song=mix;
  [392,523.25,659.25,784].forEach((frequency,i)=>{
    const note=ctx.createOscillator(), env=ctx.createGain();
    const start=ctx.currentTime+i*.105;
    note.type='triangle';
    note.frequency.value=frequency;
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(1,start+.012);
    env.gain.exponentialRampToValueAtTime(.001,start+(i===3?.36:.15));
    note.connect(env).connect(mix);
    note.start(start);
    note.stop(start+.4);
  });
}
ACT.music=()=>{
  musicOn=!musicOn;
  try{localStorage.setItem('bg-music',JSON.stringify(musicOn))}catch{}
  if(!musicOn)stopBand();
  themeTick();
  syncSwitches();
};
