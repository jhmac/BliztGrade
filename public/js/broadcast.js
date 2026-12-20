// Art is separate from play resolution. World x still measures eight units per yard.
const broadcast = (() => {
  const roster = new Image(), stands = new Image();
  roster.src='/roster.webp';
  stands.src='/stands.webp';
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const grass=document.createElement('canvas');
  grass.width=grass.height=384;
  const ink=grass.getContext('2d');
  for(let i=0;i<12700;i++){
    ink.fillStyle=i%2?'#213c1724':'#e3f88031';
    ink.fillRect(Math.random()*384,Math.random()*384,2+Math.random()*4,3);
  }
  const blades=cx.createPattern(grass,'repeat');
  const cells=[
    [76,20,284,305],[422,34,298,290],[790,34,347,291],[1202,25,292,299],
    [53,357,263,306],[484,351,202,315],[807,355,251,310],[1174,354,325,315],
    [56,696,308,304],[426,692,270,310],[848,692,196,311],[1191,693,258,315]
  ];
  const top=43, chalk='#fff6d9';
  let center=480,scope=250,previous=null,stamp=0;
  const project=(x,y)=>W/2+(x-center)*W/scope*(.78+(y-top)*.0032);
  function polygon(points,color){
    cx.fillStyle=color;cx.beginPath();
    for(const [x,y] of points)cx.lineTo(x,y);
    cx.closePath();cx.fill();
  }
  function stripe(a,b,far,near,color){
    polygon([[project(a,far),far],[project(b,far),far],
      [project(b,near),near],[project(a,near),near]],color);
  }
  function turf(sc){
    const width=clamp(W*.84,240,390);
    const shift=(center*.4)%width;
    const jump=!reduced.matches && sc.mode==='live'?Math.floor(NOW/210)%2:0;
    for(let x=-shift;x<W;x+=width){
      cx.drawImage(stands,0,188+jump*4,1440,260,x,-1,width+.4,top+2);
    }
    cx.fillStyle='#61992e';cx.fillRect(0,top,W,H-top);
    for(let i=-10;i<110;i+=5){
      if(Math.abs(wx(i)-center)>scope*.7+40)continue;
      stripe(wx(i),wx(i+5),top,H,i<0||i>=100?'#11462e':i%10?'#538c2a':'#72a634');
    }
    cx.save();cx.translate(-Math.round(center),top);cx.scale(.34,.34);
    cx.fillStyle=blades;cx.fillRect(0,0,4300,450);cx.restore();
    cx.fillStyle=chalk;cx.fillRect(0,top,W,1.35);cx.fillRect(0,H-2,W,1.5);
    for(let i=0;i<=100;i++){
      const x=wx(i);
      if(Math.abs(x-center)>scope*.72)continue;
      if(i%5===0)stripe(x-.47,x+.47,top,H-1,'#fff8dbea');
      else for(const y of [44,83,148,174])stripe(x-.27,x+.27,y,y+3.6,'#fffbe8db');
      if(i%10===0&&i>0&&i<100)for(const y of [54,166]){
        cx.save();cx.translate(project(x,y),y);
        cx.transform(y===54?1.25:1.6,0,(x-center)*W/scope*.0032,1,0,0);
        cx.fillStyle=chalk;cx.textAlign='center';cx.textBaseline='middle';
        cx.font='1000 '+(y===54?13:16)+'px system-ui,sans-serif';
        cx.fillText(String(Math.min(i,100-i)),0,0);
        if(i!==50){const sign=i<50?-1:1;polygon([[sign*13,-1.5],[sign*17,-1.5],[sign*13,1]],chalk)}
        cx.restore();
      }
    }
    cx.save();cx.translate(project(wx(50),105),105);
    cx.transform(1.72,0,(wx(50)-center)*W/scope*.0032,1,0,0);
    cx.beginPath();cx.arc(0,0,23,0,Math.PI*2);cx.strokeStyle='#fff2bf99';cx.lineWidth=1.7;cx.stroke();
    polygon([[3,-19],[14,-19],[1,-3],[12,-3],[-14,19],[-4,3],[-13,3]],'#fff2bfbb');
    cx.restore();
    for(const [x,t] of [[40,sc.L],[920,sc.R]]){
      cx.save();cx.translate(project(x,110),110);cx.rotate(-Math.PI/2);
      cx.fillStyle=chalk;cx.font='italic 1000 17px system-ui';cx.textAlign='center';
      cx.fillText(t.n.toUpperCase(),0,0,119);cx.restore();
    }
    if(sc.fd!=null&&sc.fd!==wx(100)&&sc.fd!==wx(0)){
      const px=project(sc.fd,top);
      polygon([[px-3,top-5],[px+3,top-5],[px,top+1]],'#ff7914');
    }
    if(sc.type==='kick'){
      const goal=project(sc.d>0?935:25,109);
      cx.fillStyle='#ffce39';cx.fillRect(goal-1,81,2,54);
      for(const y of [81,133])cx.fillRect(goal-1,y-36,2,37);
    }
    if(sc.night)drawNight(sc,W/2-center);
  }
  // Choose a readable group of blockers and downfield routes. After the snap,
  // blend their screen positions into the engine's tackle and catch targets.
  function lineup(sc){
    if(sc.band)return [];
    if(sc.type==='kickoff')return [sc.rb,...sc.K.filter((_,i)=>i%2),...sc.Rv.filter((_,i)=>i%2===0),sc.ret].map(a=>[a]);
    if(sc.los==null)return [[sc.qb],[sc.s[0]]];
    if(sc.type==='kick')return [[sc.qb],[sc.rb],[sc.ol[1]],[sc.ol[4]],[sc.dl[1]],[sc.dl[3]]];
    const run=sc.type==='run';
    return [[run?sc.rb:sc.qb,-57,145],[sc.ol[1],-21,153],[sc.dl[1],-2,153],
      [sc.ol[4],15,158],[sc.dl[3],36,158],[sc.wr[0],137,107],
      [sc.cb[0],91,103],[sc.s[0],106,154],[sc.lb[1],9,88]];
  }
  function player(a,n,x,y,face,sc,carrier){
    const sprint=n>=4&&n!==8;
    const h=(y<95?33:36+(y-95)*.245)*Math.min(1.09,W/377);
    const [sx,sy,sw,sh]=cells[n],w=h*sw/sh;
    cx.save();cx.translate(x,y);
    polygon([[-w*.4,-1],[w*.38,-1],[w*.12,3],[-w*.74,5],[-w*.9,3]],'#142f19c4');
    if(carrier&&!a.down&&!sc.silent&&sc.mode!=='out'){
      cx.save();cx.translate(0,-h-3);
      polygon([[-5,-8],[5,-8],[0,0]],'#192317');polygon([[-4,-7],[4,-7],[0,-1]],'#ff6500');cx.restore();
    }
    cx.scale(face,1);
    if(a.down){cx.translate(-h*.5,-w*.38);cx.rotate(Math.PI/2)}
    else if(a.celeb&&!reduced.matches)cx.translate(0,-Math.abs(Math.sin(NOW*.01))*8);
    else if(sprint&&sc.mode==='live'&&!reduced.matches){
      for(let i=0;i<3;i++){
        const dx=-w*.36-((i*9+NOW*.07)%18);
        cx.fillStyle='#fff6dacb';cx.fillRect(dx-9,-h*(.25+i*.22),10+i*2,.65);
      }
    }
    cx.scale(n===8?-1:1,1);
    cx.drawImage(roster,sx*.75,sy*.75,sw*.75,sh*.75,-w/2,-h,w,h);
    cx.restore();
    if(carrier&&n!==0)drawBall({ball:{x:x+face*w*.27,y:y-h*.43+12,z:0}},0);
  }
  function draw(sc){
    if(!sc||!roster.naturalWidth||!stands.naturalWidth)return false;
    const normal=sc.los!=null&&sc.type!=='kick';
    const dt=clamp(NOW-stamp,0,60);stamp=NOW;
    if((sc.mode==="out"||sc.ball.fly)&&!sc.release)sc.release=NOW;
    const blend=sc.release?clamp((NOW-sc.release)/380,0,1):0;
    scope=265;
    const direction=sc.d||1;
    const focal=normal?sc.x0+direction*37:sc.type==='kickoff'?sc.ball.x+direction*52:sc.x0;
    const target=clamp(lerp(focal,sc.ball.x,normal&&sc.ball.carrier===sc.qb?0:blend),scope*.34,960-scope*.34);
    center=previous===sc?lerp(center,target,1-Math.exp(-dt/72)):target;
    previous=sc;
    cx.save();turf(sc);
    if(sc.band)drawBand(sc,W/2-center);
    const rows=lineup(sc);
    const b=sc.ball;
    if(!(normal&&sc.type==='run'&&blend===0)&&b.carrier&&!rows.some(([a])=>a===b.carrier))rows.push([b.carrier]);
    const t=Number.isFinite(sc.lt0)?clamp((NOW-sc.lt0)/sc.ld,0,1):0;
    const placed=rows.map(([a,dx,y],i)=>{
      const catching=a===sc.wr[0]&&b.fly;
      const rushing=a===sc.rb&&normal&&sc.type==='run';
      const runner=dx!==undefined&&i>=5;
      const shift=runner?22*(t-.5):rushing?32*t:0;
      const route=clamp(sc.x0+direction*(dx+shift),13,947);
      const moving=runner||rushing||a.down||a.tw||a===b.carrier&&sc.type==="run";
      const travel=moving?blend:0;
      const X=dx===undefined?a.x:lerp(route,a.x,travel);
      const Y=dx===undefined?a.y:lerp(y,clamp(a.y,84,164),travel);
      let py=dx===undefined?72+(Y-42)*.77:Y;
      if(sc.type==='kick'&&i>=2)py+=(i%2?19:-17);
      if(sc.type==="kickoff"&&a!==sc.kicker)py=clamp(py,79,170);
      const carrier=a===b.carrier || (rushing&&blend===0);
      const offense=sc.type==="kickoff"?a.k===sc.def:a.k===sc.off;
      const frame=reduced.matches||sc.mode!=='live'&&!a.mv?0:[0,1,2,1][Math.floor(NOW/145+i)%4];
      let n=offense?(catching?7:4+frame):9+frame;
      if(a===sc.qb&&normal)n=carrier?0:3;
      else if(normal&&a.role==='ol')n=a===sc.ol[1]?1:2;
      else if(normal&&a.role==='dl'&&!a.tw)n=8;
      else if(sc.type==="kickoff"&&carrier)n=4+frame;
      if(normal&&a===sc.s[0]&&blend<.6)n=11;
      if(normal&&a===sc.lb[1]&&blend<.6)n=9;
      const face=runner&&blend<.6?direction:a.face;
      return {a,n,x:project(X,py),y:py,face,carrier};
    });
    for(const {a,n,x,y,face,carrier} of placed.sort((a,b)=>a.y-b.y)){
      player(a,n,x,y,face,sc,carrier);
    }
    if(!b.carrier&&b.y>0){
      const x=project(b.x,b.y);
      drawBall({ball:{...b,x,z:Math.min(b.z,Math.max(0,b.y-22))}},0);
    }
    if(!sc.silent){
      updateShake(sc);drawFlag(sc,W/2-center);
      if(!sc.band&&(sc.coin||sc.ref?.sig&&sc.ref.sEnd>NOW))drawRef(sc,W/2-center);
      drawCoin(sc);
    }
    drawBanner(sc);
    for(const p of fx){cx.fillStyle=p.c;cx.fillRect(p.x,p.y,1.6,1.6)}
    cx.restore();return true;
  }
  return {draw};
})();
