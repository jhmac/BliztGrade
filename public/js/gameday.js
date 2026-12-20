/* Game-day realism: the stadium announcer, the referee and his signals, penalty flags, the chains,
   the down-and-distance graphic, night games under the lights, home crowds, the coin toss,
   kickoffs, and the halftime band. Loaded after core.js and audio.js. */

/* ---------- stadium announcer (the browser's own voice, no account or key) ---------- */
// On iPad and iPhone the browser's own speaking voice silences the crowd and music, so there the game
// only uses the recorded announcer below and never falls back to the browser voice.
const IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const ANN={on:ls('bg-ann2',true),voice:null};
/* Recorded announcer: ~250 phrases spoken by Kokoro (a free, open-source voice), in one audio file.
   A line like "Third down, seven to go." is stitched from its phrases and mixed with the crowd. */
const ANNC={map:null,buf:null,srcs:[],max:1,loading:false};
async function loadAnnouncer(){if(ANNC.map||ANNC.loading)return;ANNC.loading=true;const a=ac();if(!a){ANNC.loading=false;return}
 try{const[m,ab]=await Promise.all([fetch('/audio/announcer.json').then(r=>r.json()),fetch('/audio/announcer.mp3').then(r=>r.arrayBuffer())]);
  ANNC.buf=await new Promise((ok,no)=>a.decodeAudioData(ab,ok,no));ANNC.map=m.clips;ANNC.max=Math.max(...Object.keys(m.clips).map(k=>k.split(' ').length))}catch(e){ANNC.loading=false}}
const W1='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),W10='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const numWords=n=>n<20?W1[n]:n===100?'one hundred':W10[Math.floor(n/10)]+(n%10?' '+W1[n%10]:'');
const annNorm=s=>String(s).toLowerCase().replace(/&/g,' and ').replace(/-/g,' ').replace(/\d+/g,m=>' '+(+m<=100?numWords(+m):m)+' ').replace(/[^a-z ]/g,'').split(' ').filter(Boolean);
function speakClips(text){if(!ANNC.buf)return false;const w=annNorm(text),out=[];let miss=0;
 for(let i=0;i<w.length;){let hit=false;for(let L=Math.min(ANNC.max,w.length-i);L>0;L--){const c=ANNC.map[w.slice(i,i+L).join(' ')];if(c){out.push(c);i+=L;hit=true;break}}if(!hit){miss++;i++}}
 if(!out.length||miss>w.length*.4)return false;
 const a=ac();audBus();wake();ANNC.srcs.forEach(s=>{try{s.stop()}catch(e){}});ANNC.srcs=[];
 const g=a.createGain();g.gain.value=1.2;g.connect(AUD.comp||a.destination);let t=a.currentTime+.05;
 for(const[st,d]of out){const s=a.createBufferSource();s.buffer=ANNC.buf;s.connect(g);s.start(t,st,d);ANNC.srcs.push(s);t+=d+.05}
 const L=AUD.lastClip;if(L)L.g.gain.setTargetAtTime(Math.min(L.g.gain.value,.4),a.currentTime,.1);return true}
function pickVoice(){if(!('speechSynthesis' in window))return null;const v=speechSynthesis.getVoices().filter(x=>/^en/i.test(x.lang));
 return v.find(x=>/Daniel|Alex|Fred|Aaron|Guy|David|Mark|Google US English/i.test(x.name))||v.find(x=>/en-US/i.test(x.lang))||v[0]||null}
if('speechSynthesis' in window){ANN.voice=pickVoice();speechSynthesis.onvoiceschanged=()=>{ANN.voice=pickVoice()}}
function announce(text,delay=0){if(!text||!ANN.on||muted||(scene&&scene.silent))return;
 const go=()=>{try{if(!ANN.on||muted||asking())return;if(speakClips(text)||IOS||!('speechSynthesis' in window))return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);if(ANN.voice)u.voice=ANN.voice;u.rate=1.05;u.pitch=.8;u.volume=1;u.onend=u.onerror=()=>{if(typeof wake==='function')wake()};speechSynthesis.speak(u)}catch(e){}};
 delay?setTimeout(go,delay):go()}
function stopCommentary(){
  ANNC.srcs.forEach(source=>{try{source.stop()}catch{}});
  ANNC.srcs=[];
  if('speechSynthesis' in window)speechSynthesis.cancel();
}
function annToggle(b){ANN.on=!ANN.on;try{localStorage.setItem('bg-ann2',JSON.stringify(ANN.on))}catch(e){}if(!ANN.on)stopCommentary();else loadAnnouncer();if(b)b.textContent=ANN.on?'Announcer on':'Announcer off';if(ANN.on)announce('Announcer is on.')}
const annBtn=()=>`<button class="btn dk" data-a="music" aria-pressed="${musicOn}">Music ${musicOn?'on':'off'}</button><button class="btn dk" data-a="ann">${ANN.on?'Announcer on':'Announcer off'}</button>`;
const sayNum=n=>RULES.NUM[n]||String(n);
const school=id=>(TM[id]||{}).n||id;
// What the announcer says about a play
function callPlayText(o){const{kind,gain,team,first,play}=o,abs=Math.abs(gain||0),yd=abs===1?'one yard':`${sayNum(abs)} yards`;
 switch(kind){
  case 'td':return `Touchdown, ${school(team)}!`;
  case 'gain':
   if(first)firstDownCue();
   if(gain>=10 && Math.random()<.5)return `They pick up ${yd}.`+(first?' First down!':'');
   return (play==='run'?`Run for ${yd}.`:`Complete, ${yd}.`)+(first?' First down!':'');
  case 'sack':return `Sacked! Loss of ${yd}.`;
  case 'stuff':return 'Stopped at the line.';
  case 'inc':return 'Incomplete.';
  case 'int':return 'Intercepted!';
  case 'fg':return pick(['Field goal is good!', 'The kick is up, and it is good!']);
  case 'fgmiss':return 'The kick is no good.';
  case 'blocked':return 'Blocked kick!';
  case 'pat':return play==='two'?'Two point try is good!':'Extra point is good.';
  case 'patmiss':return 'No good.';
  case 'punt':return 'Punt away.';
  default:return ''}}
const penSay=(pen,num)=>pen.declined?`Flag on the play. ${pen.n} on the defense. The offense declines.`:pen.offsetting?'Flag on the play. Offsetting penalties. Replay the down.':`Flag on the play. ${pen.call?pen.call.replace(/^([^.]*)\./,`$1${num!=null?', number '+num:''}.`):RULES.call(pen,num)}`;

/* ---------- the referee ---------- */
// Arm angles in degrees: 0 hangs down, 90 points out to the side, 180 straight up; negative crosses the body.
const POSE={
 idle:()=>[8,8,4],td:()=>[178,178,5],first:()=>[8,92,5],
 inc:t=>{const a=90+55*Math.sin(t*11);return[a,a,5]},flag:t=>[8,Math.min(165,t*700),5],
 hold:()=>[-70,-50,3],roll:t=>[-60+25*Math.sin(t*14),-60+25*Math.sin(t*14+3),3],fold:()=>[-88,-88,3],
 hips:()=>[38,38,3],push:t=>{const a=82+12*Math.sin(t*9);return[a,a,5]},chop:t=>[150,168+12*Math.sin(t*12),5],
 mask:t=>[8,-150+22*Math.sin(t*10),4],ground:t=>{const a=40*Math.sin(t*8);return[60+a,-60+a,5]},head:()=>[160,160,3],
 offset:t=>{const a=28*Math.sin(t*10);return[90+a,90-a,5]}};
function refOf(sc){if(!sc.ref){const x=(sc.los!=null?sc.los:sc.x0)-sc.d*64;sc.ref={x,y:MID+38,tx:x,ty:MID+38,skin:pick(SK),sig:null,sT:0,sEnd:0,dir:sc.d}}return sc.ref}
// Show a signal; it moves the referee toward the ball first
function refSignal(sc,sig,ms=2600,dir){if(!sc||sc.silent)return;const r=refOf(sc),b=sc.ball;r.tx=clamp(b.x-sc.d*30,20,940);r.ty=clamp(b.y+30,FY0+30,FY1-4);r.sig=sig;r.sT=NOW;r.sEnd=NOW+ms;r.dir=dir==null?sc.d:dir}
function drawRef(sc,ox){const r=refOf(sc);r.x+=(r.tx-r.x)*.08;r.y+=(r.ty-r.y)*.08;
 const X=r.x+ox-9,Y=r.y-27;if(X<-20||X>W+20)return;
 cx.fillStyle='rgba(0,0,0,.28)';cx.beginPath();cx.ellipse(X+10,r.y,7,2.2,0,0,7);cx.fill();
 cx.drawImage(refSprite(r.skin),X,Y,18,28);
 const t=(NOW-r.sT)/1000,key=r.sig&&NOW<r.sEnd?r.sig:'idle';let[la,ra,len]=(POSE[key]||POSE.idle)(t);if(key==='first'&&r.dir<0)[la,ra]=[ra,la];
 const Lh=len*1.3,ln=(a,b,c,d)=>{cx.beginPath();cx.moveTo(a,b);cx.lineTo(c,d);cx.stroke()};cx.lineCap='round';
 const arm=(side,ang)=>{const sx=X+(side<0?7.6:19.4)*2/3,sy=Y+15.8*2/3,a=ang*Math.PI/180,ex=sx+side*Math.sin(a)*Lh,ey=sy+Math.cos(a)*Lh,mx=sx+(ex-sx)*.45,my=sy+(ey-sy)*.45;
  cx.strokeStyle='#0c0c10';cx.lineWidth=2.9;ln(sx,sy,ex,ey);cx.lineWidth=1.9;cx.strokeStyle='#f2f2f2';ln(sx,sy,mx,my);cx.strokeStyle=r.skin;ln(mx,my,ex,ey);
  cx.fillStyle='#0c0c10';cx.beginPath();cx.arc(ex,ey,1.25,0,7);cx.fill();cx.fillStyle=r.skin;cx.beginPath();cx.arc(ex,ey,.85,0,7);cx.fill()};
 arm(-1,la);arm(1,ra);cx.lineCap='butt'}
// A yellow flag thrown from the referee to the spot of the foul
function throwFlag(sc,tx){if(!sc||sc.silent)return;const r=refOf(sc);sc.flag={fx:r.x,fy:r.y-22,tx:clamp(tx,20,940),ty:MID+R(-34,34),t0:NOW,dur:560};r.sig='flag';r.sT=NOW;r.sEnd=NOW+600}
function drawFlag(sc,ox){const f=sc.flag;if(!f)return;const p=Math.min(1,(NOW-f.t0)/f.dur),x=Math.round(lerp(f.fx,f.tx,p))+ox,y=Math.round(lerp(f.fy,f.ty,p)-46*4*p*(1-p));
 if(p<1){cx.fillStyle='#ffd21f';cx.fillRect(x-2,y-2,5,4);cx.fillStyle='#fff7a8';cx.fillRect(x-1,y-1,2,1)}
 else{cx.fillStyle='rgba(0,0,0,.25)';cx.fillRect(x-3,y+2,7,2);cx.fillStyle='#ffd21f';cx.fillRect(x-3,y-1,7,3);cx.fillStyle='#e0a800';cx.fillRect(x+2,y-1,2,3)}}
async function flagSequence(sc,pen,spotX,num){if(!pen||!sc)return;throwFlag(sc,spotX);sfx.whistle('double');await wait(700);
 ban(pen.declined?'DECLINED':pen.offsetting?'OFFSETTING':'FLAG!','#ffd21f',sc);announce(penSay(pen,num));
 refSignal(sc,pen.sig||'offset',3200);await wait(1400)}
// The play never happens: an early jump, or the clock running out
async function preSnapAnim(sc,key){if(key==='falseStart'){const a=sc.ol[2];tw(a,a.x+sc.d*7,a.y,160);await wait(220);tw(a,a.sx,a.sy,240)}
 else if(key==='offside'){const a=sc.dl[1];tw(a,sc.x0-sc.d*8,a.y,200);await wait(260);sc.dl[1].down=0;tw(a,a.sx,a.sy,300)}
 await wait(260)}

/* ---------- the chains, the down marker and the TV graphic ---------- */
const DIG={1:['010','110','010','010','111'],2:['111','001','111','100','111'],3:['111','001','011','001','111'],4:['101','101','111','001','001']};
function drawChains(sc,ox){if(!sc.dd||sc.los==null)return;const d=sc.dd;
 if(sc.fd!=null&&d.down){const a=sc.fd-sc.d*80;cx.fillStyle='#111';cx.fillRect(ox+Math.min(a,sc.fd),25,Math.abs(sc.fd-a),1);
  for(const x of[a,sc.fd]){cx.fillStyle='#ff7a00';cx.fillRect(ox+x-1,17,2,12);cx.fillRect(ox+x-3,15,6,3)}}
 if(d.down){const x=ox+sc.los;cx.fillStyle='#ff7a00';cx.fillRect(x-1,22,2,7);cx.fillStyle='#111';cx.fillRect(x-5,10,11,12);cx.fillStyle='#ff7a00';cx.fillRect(x-4,11,9,10);
  const g=DIG[Math.min(4,d.down)];cx.fillStyle='#fff';g.forEach((row,j)=>[...row].forEach((c,i)=>{if(c==='1')cx.fillRect(x-3+i*2,12+j*2-1,2,2)}))}}
function drawBug(sc){if(!sc.dd||!sc.dd.down||sc.mode==='out')return;const d=sc.dd,txt=`${ord(d.down)} & ${d.goal?'GOAL':d.togo}`;
 cx.font='8px "Press Start 2P",monospace';cx.textAlign='left';cx.textBaseline='middle';const w=cx.measureText(txt).width+10;
 cx.fillStyle='rgba(0,0,0,.7)';cx.fillRect(4,FY1-17,w,13);cx.fillStyle=d.down>=3?'#ffd21f':'#fff';cx.fillText(txt,9,FY1-10);cx.textAlign='center'}

/* ---------- night games under the lights ---------- */
const TOWERS=[110,340,620,850];
function drawNight(sc,ox){cx.fillStyle='rgba(6,10,40,.38)';cx.fillRect(0,0,W,H);
 cx.save();cx.globalCompositeOperation='lighter';
 for(const t of TOWERS){const x=t+ox;if(x<-140||x>W+140)continue;const g=cx.createRadialGradient(x,MID,4,x,MID,150);g.addColorStop(0,'rgba(255,245,210,.13)');g.addColorStop(1,'rgba(255,245,210,0)');cx.fillStyle=g;cx.fillRect(x-150,FY0,300,FY1-FY0)}
 cx.restore();
 for(const t of TOWERS){const x=t+ox;if(x<-20||x>W+20)continue;cx.fillStyle='#3a3a3a';cx.fillRect(x-1,4,2,24);cx.fillStyle='#fffbe0';cx.fillRect(x-6,1,12,5);cx.fillStyle='#ffe98a';for(let i=0;i<4;i++)cx.fillRect(x-5+i*3,2,2,3);
  const g=cx.createRadialGradient(x,3,1,x,3,16);g.addColorStop(0,'rgba(255,250,220,.55)');g.addColorStop(1,'rgba(255,250,220,0)');cx.fillStyle=g;cx.fillRect(x-16,0,32,20)}}

/* ---------- coin toss ---------- */
function drawCoin(sc){const c=sc.coin;if(!c)return;const t=(NOW-c.t0)/1000,dur=2.2,p=Math.min(1,t/dur),hgt=Math.sin(p*Math.PI)*46,y=70-hgt,x=W/2;
 const spin=p<1?Math.cos(t*(26-18*p)):1,w=Math.max(1,Math.round(9*Math.abs(spin)));
 cx.fillStyle='rgba(0,0,0,.35)';cx.fillRect(x-6,116,12,2);
 cx.fillStyle='#7a5a10';cx.fillRect(x-w-1,y-10,w*2+2,20);cx.fillStyle=spin>0?'#f3c843':'#d9a92a';cx.fillRect(x-w,y-9,w*2,18);
 if(p>=1){cx.font='8px "Press Start 2P",monospace';cx.fillStyle='#7a5a10';cx.fillText(c.res==='heads'?'H':'T',x,y+1)}}
function tossScene(L,R,hs){const sc=makeScene({off:hs==='R'?away(L):home(L),def:hs==='R'?home(R):away(R),d:1,x0:wx(50),type:'pass',L,R,los:null,fd:null,home:hs});
 // captains meet at midfield; everyone else stays on their sideline
 [...sc.actors].forEach((a,i)=>{a.x=a.sx=a.lx=wx(50)+(a.face>0?-1:1)*(40+(i%5)*10);a.y=a.sy=a.ly=a.face>0?FY1-10-(i%3)*6:FY0+18+(i%3)*6});
 sc.qb.x=sc.qb.sx=wx(50)-14;sc.qb.y=sc.qb.sy=MID+6;sc.s[0].x=sc.s[0].sx=wx(50)+14;sc.s[0].y=sc.s[0].sy=MID+6;sc.s[0].face=-1;
 sc.ball.carrier=null;sc.ball.x=wx(50);sc.ball.y=-60;refOf(sc).x=refOf(sc).tx=wx(50);sc.ref.y=sc.ref.ty=MID-6;sc.night=GD.night;cam=wx(50)-W/2;return sc}
async function flipCoin(sc,res){sc.coin={t0:NOW,res};tone(1800,.05,'triangle',.05);await wait(2300);tone(900,.06,'square',.04);await wait(600)}

/* ---------- kickoffs ---------- */
// recDir: +1 if the receiving team drives toward the right. spotY: where the return ends, from the receiver's own goal.
function kickScene(o){const recDir=o.recDir,d=-recDir,kickX=recDir>0?wx(65):wx(35),retX=recDir>0?wx(3):wx(97);
 const sc=makeScene({off:o.kick,def:o.rec,d,x0:kickX,type:'kickoff',L:o.L,R:o.R,los:null,fd:null,home:o.home});
 const K=[...sc.ol,sc.qb,...sc.wr],Rv=[...sc.dl,...sc.lb,...sc.cb,sc.s[1]],span=FY1-FY0-28,put=(a,x,y,f)=>{a.x=a.sx=a.lx=x;a.y=a.sy=a.ly=y;a.face=f};
 K.forEach((a,i)=>put(a,kickX-d*6,FY0+14+i*span/(K.length-1),d));put(sc.rb,kickX-d*30,MID,d);
 Rv.forEach((a,i)=>{const row=i<5?0:i<8?1:2,n=[5,3,3][row],k=row===0?i:row===1?i-5:i-8;put(a,kickX+d*[90,200,330][row],FY0+30+k*(span-30)/Math.max(1,n-1)+(row===2?20:0),-d)});
 put(sc.s[0],retX,MID,-d);sc.kicker=sc.rb;sc.ret=sc.s[0];sc.K=K;sc.Rv=Rv;sc.recDir=recDir;sc.ball.carrier=null;sc.ball.x=kickX;sc.ball.y=MID;sc.ball.z=0;
 sc.ref=null;refOf(sc).x=refOf(sc).tx=kickX+d*40;sc.ref.y=sc.ref.ty=FY1-8;sc.night=GD.night;sc.crowdLv=.8;return sc}
async function kickoffAnim(sc,o){const d=sc.d,rd=sc.recDir,k=sc.kicker,ret=sc.ret,spotX=wx(rd>0?o.spot:100-o.spot);
 tw(k,sc.ball.x-d*3,MID,520);await wait(540);tone(110,.09,'sine',.35);noise(.06,.2);cheer(.45);announce(o.say||"Here's the kick.");
 const deep=o.touchback?(rd>0?wx(-6):wx(106)):ret.x;throwBall(sc,deep,MID,1700,120);
 sc.K.forEach(a=>tw(a,lerp(a.x,deep,.72),lerp(a.y,MID,.35),1700));sc.Rv.forEach(a=>tw(a,a.x-rd*60,a.y,1300));tw(ret,deep,MID,1600);
 await wait(1760);
 if(o.touchback){ret.down=0;ban('TOUCHBACK','#fff',sc);announce('Touchback.');refSignal(sc,'td',1600);await wait(1500);return}
 sc.ball.carrier=ret;const dur=clamp(Math.abs(spotX-ret.x)*3.2,900,2600);tw(ret,o.td?(rd>0?wx(104):wx(-4)):spotX,MID+R(-22,22),o.td?dur+500:dur);
 sc.Rv.forEach(a=>tw(a,lerp(a.x,spotX,.85)-rd*R(6,30),a.y+R(-12,12),dur));sc.K.forEach(a=>tw(a,spotX+rd*R(4,26),lerp(a.y,MID,.6),dur));
 await wait(o.td?dur+520:dur);
 if(o.td){celebrate(sc);ban('TOUCHDOWN!','#ffe14d',sc);sfx.td(o.team);refSignal(sc,'td',2600);await wait(1500);return}
 const tk=sc.K.reduce((b,a)=>Math.abs(a.x-ret.x)+Math.abs(a.y-ret.y)<Math.abs(b.x-ret.x)+Math.abs(b.y-ret.y)?a:b);tw(tk,ret.x+rd*4,ret.y,160);await wait(170);ret.down=1;sfx.hit();
 ban(`RETURN TO THE ${o.spot>=50?(o.spot===50?'50':'OPP '+(100-o.spot)):o.spot}`,'#fff',sc);announce(o.after||`Returned to the ${o.spot>50?(100-o.spot)+' yard line, in their territory':o.spot+' yard line'}.`);await wait(1100)}

/* ---------- halftime band ---------- */
function bandOn(sc,cols){const b=[];for(let r=0;r<4;r++)for(let c=0;c<8;c++)b.push({x:wx(30)+c*22,y:MID-36+r*24,ph:Math.random()*6});sc.band={b,cols,t0:NOW};sc.actors.length=0;sc.ball.carrier=null;sc.ball.x=wx(45);sc.ball.y=-60}
function drawBand(sc,ox){const B=sc.band;if(!B)return;const t=(NOW-B.t0)/1000,step=Math.floor(t*4)%2;
 for(const m of B.b){const x=Math.round(m.x+t*14)%560+wx(15)+ox,y=Math.round(m.y);if(x<-10||x>W+10)continue;const c=B.cols[(Math.round(m.y)>>3)%B.cols.length];
  cx.fillStyle='rgba(0,0,0,.3)';cx.fillRect(x-3,y,8,2);cx.fillStyle=c;cx.fillRect(x-2,y-12,6,8);cx.fillStyle='#fff';cx.fillRect(x-2,y-16,6,3);cx.fillStyle='#ffd21f';cx.fillRect(x-1,y-18,4,2);
  cx.fillStyle='#111';cx.fillRect(x-2+(step?0:2),y-4,2,4);cx.fillRect(x+2-(step?0:2),y-4,2,4);cx.fillStyle='#f3c843';cx.fillRect(x+4,y-11,3,2)}}

/* ---------- home crowds and pressure ---------- */
const GD={night:false};
let shaking=false;
function updateShake(sc){const want=!!(sc&&sc.shake&&sc.mode==='live'&&!matchMedia('(prefers-reduced-motion:reduce)').matches);if(want!==shaking){shaking=want;const c=$('#cv');if(c)c.classList.toggle('shake',want)}}
// Situation-based crowd: loud on 3rd and 4th down, a chant when the home team needs a stop, hushed for kicks
function crowdFor(sc,o){const big=o.down>=3,kick=o.kick;sc.crowdLv=kick?.22:big?1:.55;sc.chant=!!(big&&!kick&&o.homeOnD);sc.shake=!!(big&&!kick&&o.shakeMe);if(big&&!kick&&o.say!==false)announce(`${o.down===3?'Third':'Fourth'} down.`,300)}

/* ---------- drawing hooks called from core.js draw() ---------- */
function gdField(sc,ox){if(!sc||sc.silent)return;if(sc.night)drawNight(sc,ox);drawChains(sc,ox);drawBand(sc,ox)}
function gdTop(sc,ox){if(!sc)return;updateShake(sc);if(sc.silent)return;drawFlag(sc,ox);if(!sc.band&&!sc.noRef)drawRef(sc,ox);drawCoin(sc);drawBug(sc)}
