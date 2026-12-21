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
    for(const [mid,team] of [[40,sc.L],[920,sc.R]]){
      if(!team||Math.abs(mid-center)>scope*.65+41)continue;
      const span=80*W/scope*1.22;
      const far=project(mid,top),near=project(mid,H);
      cx.save();
      cx.transform(1,0,(near-far)/(H-top),1,far,top);
      cx.imageSmoothingEnabled=true;
      cx.drawImage(EndZones.perspective(team,mid>480),-span/2,0,span,H-top);
      cx.restore();
      const back=mid>480?960:0;
      stripe(back-.7,back+.7,top,H,chalk);
      for(const x of [mid-40,mid+40])for(const y of [top+1,H-2]){
        const px=project(x,y);cx.fillStyle='#ff5316';cx.fillRect(px-1.2,y-4,2.4,4);
      }
    }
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
  // Distances are measured from the line of scrimmage, positive downfield.
  // Every route uses the same play clock, including the pass and camera.
  const set=new Image();
  set.src='/set.webp';
  const stances=[[78,157,354,293],[628,35,307,421],[1101,49,313,401],
    [57,665,400,305],[575,565,380,402],[1144,563,285,408]];
  const contact=new Image(), strides=new Image();
  contact.src='/contact.webp';strides.src='/strides.webp';
  const poses=[
    [116,20,263,305],[549,60,383,261],[1060,15,344,306],
    [41,387,352,255],[522,420,431,210],[1048,455,431,171],
    [73,704,362,295],[629,692,255,307],[1130,720,291,280]
  ];
  const feet=[
    [42,35,406,316,252],[537,28,275,391,679],[904,28,363,333,1090],[1416,32,281,387,1539],
    [23,481,423,321,225],[536,478,286,394,680],[880,478,414,333,1080],[1398,481,302,389,1531]
  ];
  const progress=(t,a,b)=>clamp((t-a)/Math.max(.001,b-a),0,1);
  const ease=u=>u*u*(3-2*u);
  function plan(sc,kind,gain=0,td=false){
    const returning=kind==='return',run=kind==='run'||kind==='stuff'||returning,sack=kind==='sack';
    const loose=kind==='inc',pick=kind==='int';
    const line=sc.d>0?wx(100)-sc.x0:sc.x0-wx(0);
    const end=td?line+14:sack?-40:kind==="stuff"?-16:gain*8;
    const target=pick||loose?Math.min(102,line+9):Math.max(0,end-Math.min(86,Math.max(10,end*.32)));
    const exchange=returning?0:run?.62:0;
    const arrival=run?exchange:sack?0:Math.max(1.15,.8+target/143);
    const release=arrival-clamp((target+55)/250,.49,1.36);
    const finish=returning?clamp(.64+end/133,1,4.9):sack?1.18:run?exchange+.48+Math.max(0,end)/120:
      arrival+(pick?1.05:loose?.55:.28+(end-target)/125);
    return {kind,run,returning,sack,loose,pick,td,end,target,exchange,release,arrival,finish,
      duration:finish+(td||loose||pick?.35:.82)};
  }
  async function play(sc,kind,gain,td){
    if(!sc.silent&&kind!=="return")sfx.hut();
    const seq=sc.sequence={...plan(sc,kind,gain,td),start:performance.now()};
    const until=seconds=>wait(Math.max(0,seq.start+seconds*1000-performance.now()));
    if(!seq.run&&!seq.sack){
      await until(seq.release);
      if(scene!==sc&&scene?.returnScene!==sc)return;
      sfx.throw();
    }
    await until(seq.finish);
    if(scene!==sc&&scene?.returnScene!==sc)return;
    if(!seq.td&&!seq.loose&&!seq.pick)sfx.hit();
    await until(seq.duration);
    sc.ball.x=sc.x0+sc.d*(seq.pick?seq.target-82:seq.loose?seq.target:seq.end);
  }
  function normalPlay(sc){
    const seq=sc.sequence||plan(sc,sc.type==='run'?'run':'pass',sc.type==='bomb'?36:15);
    const {run,returning,sack,td,pick,loose,end,target,release,arrival,finish}=seq;
    const time=seq.start?clamp((NOW-seq.start)/1000,0,seq.duration):0;
    const t=Math.min(time,finish),post=time-finish;
    const down=post>=0&&!td&&!loose&&!pick;
    const d=sc.d,world=x=>sc.x0+d*x;
    const u=progress(t,arrival,finish),step=progress(t,0,arrival);
    const thrown=!run&&!sack&&t>=release;
    const flight=progress(t,release,arrival);
    const air=thrown&&t<arrival;
    const smooth=(a,b)=>ease(progress(t,a,b));

    const threat=td?Math.min(38,Math.max(12,end*.18)):0;
    const snap=progress(t,0,.21);

    const drop=smooth(.2,.62);
    const qx=-40-(run||sack?0:10*drop),qy=118;
    const backX=returning?end*u:t<arrival?lerp(-44,-31,step):lerp(-31,end,u*(.73+.27*u));
    const backY=returning?120-12*Math.sin(u*Math.PI*2):t<arrival?lerp(145,123,ease(step)):123-10*Math.sin(Math.PI*u)+7*u;
    const deep=sc.type==='bomb';
    const routeX=lerp(-16,target,step*(.78+.22*step));
    const routeY=81+26*ease(progress(step,deep?.59:.26,1));
    let x=run?backX:sack?qx:lerp(target,end,u);
    let y=run?backY:sack?qy:107+21*ease(u);
    if(!run&&!sack&&t<arrival){x=routeX;y=routeY}
    if(pick||loose){x=target+(pick?-82:32)*u;y=107+26*ease(u)}
    const fall=down?ease(progress(post,0,.45)):0;
    const ballX=run?(t<arrival?qx+9:x):sack?qx:!thrown?qx:air?lerp(qx+8,target+5,flight):x;
    const focus=returning?ballX+45:run?lerp(22,ballX+38,smooth(.22,1.18)):sack?22-29*drop:
      lerp(22,ballX+(pick?-26:24),smooth(release-.18,arrival+.08));
    const zoom=returning?1:smooth(.23,Math.min(finish,run?1.35:arrival+.38));
    scope=lerp(222,166,zoom);
    center=clamp(world(focus),70,890);
    cx.save();turf(sc);
    if(!returning)stripe(sc.x0-.35,sc.x0+.35,top,H,'#fff7e1ae');
    const actors=[];
    function add(id,X,Y,dir=1,stride=0,scale=1){
      actors.push({id,X,Y,dir,stride,scale});
    }
    const frame=offset=>reduced.matches?0:Math.floor(Math.abs(offset)/10)%4;
    function wide(X,Y,dist,dir=1){
      add(t<.066?31:[4,5,6,5][frame(dist)],X,Y,dir,dist,.92);
    }
    function defender(X,Y,dir,dist,lunging=false,stance=34){
      add(dist<1?stance:lunging?13:25+frame(dist),X,Y,dir,dist,.95);
    }
    const carrier=(X,Y,dist)=>{
      if(down)add(14+Math.min(3,Math.floor(post/.135)),X-7+fall*6,Y);
      else if(td&&post>=0)add(19,X,Y);
      else add(21+frame(dist),X,Y,1,dist);
    };
    if(returning){
      carrier(x,y,x);
      for(const [lead,lane] of [[72,86],[114,159]]){
        const bx=lead+x*.55;
        add(1,bx,lane);add(8,bx+15,lane,-1);
      }
      if(!down)defender(x-12-threat-(1-u)*35,lerp(155,y-2,ease(u)),1,x,!td&&u>.88);
      defender(lerp(144,x-47,u),88,1,x);
      defender(x*.86+56,154,-1,x);
    }else{
      // Shotgun doubles. The center and both outside receivers are on the line.
      // Guards open the run lane or drop into a pocket with the tackles.
      const push=smooth(.08,.88),drive=run?12:-8;
      const fight=Math.sin(t*10)*1.2*smooth(0,.28);
      for(let i=-2;i<=2;i++){
        const X=-6+(drive-(run?0:Math.abs(i)*4))*push+fight;
        const Y=118+i*11+Math.sign(i||-1)*push*(run?9:3);
        add(t<.11?29:i%2?1:2,X,Y,1,0,.79);
      }
      for(const i of [-2,-1,1,2]){
        const X=7+(drive-(run?0:Math.abs(i)*4))*push+fight;
        const Y=118+i*12+Math.sign(i)*push*(run?10:3);
        add(t<.12?32:8,X,Y,-1,0,.79);
      }
      // QB and offset back. A pass keeps the back in protection.
      if(sack&&down)carrier(x,y,0);
      else add(snap<1?30:run?(t<arrival?18:3):thrown?3:0,
        qx-(run?9*u:0),qy-(run?13*u:0));
      if(run&&t>=arrival)carrier(x,y,x+31);
      else if(run)wide(backX,backY,step*26);
      else add(t<.1?31:t<.53?4:1,-44+21*drop,145-7*drop,1,drop*26,.9);
      // Two outside releases, a slot seam/slant, and the opposite shallow cross.
      const travel=Math.max(0,t-.04)*82;
      const outside=run?Math.min(29,travel):travel;
      for(const edge of [-1,1]){
        const lane=edge<0?63:173;
        if(run&&outside===29)add(1,23,lane,1,0,.88);
        else wide(-6+outside,lane, outside);
        const cover=run?35:35+Math.max(0,travel-15);
        if(run&&outside===29)add(8,cover,lane,-1,0,.88);
        else defender(cover,lane,travel<15?-1:1,cover-35);
      }
      const cross=Math.min(1,travel/135);
      wide(-16+travel*.8,156-(run?9:39)*ease(cross),travel);
      if(run||sack)wide(-16+Math.min(52,travel),81,travel);
      else if(t<arrival||loose||pick){
        const track=routeX+u*21;
        if(air&&flight>.8)add(7,track,routeY);
        else wide(track,routeY-13*u,track+16);
      }else carrier(x,y,x-target);
      // Nickel, two linebackers and split safeties behind the four rushers.
      const read=smooth(.13,.61);
      if(run||sack){
        const pursuit=progress(t,.08,finish);
        const reach=sack?lerp(28,-51,pursuit):lerp(28,end-12-threat,ease(pursuit));
        const cut=sack?0:42*Math.sin(Math.PI*pursuit);
        if(!down)defender(reach-cut,lerp(108,y-2,pursuit),pursuit<.58?-1:1,
          pursuit*96,!td&&pursuit>.88,33);
        defender(31+12*read+u*30,138+12*read,read<.35?-1:1,read*20+u*30,false,33);
        defender(25+Math.min(26,travel*.52),81,travel<5?-1:1,Math.min(26,travel*.52));
        const approach=lerp(98,td?end-35:Math.max(end+15,62),smooth(.25,finish));
        defender(approach,91+read*4,-1,Math.abs(approach-98));
        defender(approach+7,149-9*read,-1,Math.abs(approach-98));
      }else{
        const trail=routeX+lerp(41,-23,ease(step));
        const chase=lerp(trail,x-12-threat,u);
        if(!down)defender(chase,lerp(routeY-9*smooth(0,.28),y-2,u),step<.18?-1:1,
          step*(target+18)+u*58,!td&&!pick&&!loose&&u>.81);
        defender(28+Math.min(46,travel*.5),108-8*read,1,Math.min(46,travel*.5),false,33);
        defender(31+Math.min(42,travel*.4),138-10*read,1,Math.min(42,travel*.4),false,33);
        if(pick){
          if(t<arrival)defender(lerp(98,target,step),lerp(91,107,ease(step)),-1,step*52);
          else add(25+frame(82*u),x,y,-1,82*u);
        }else{
          const sx=lerp(98,target+27,step);
          defender(lerp(sx,x-28,u),91-6*step+17*u,u>.02||target<71?-1:1,
            Math.abs(sx-98)+u*58);
        }
        const deepX=lerp(105,Math.max(88,target-22),step);
        defender(deepX+u*33,149+6*step,deepX<105&&u===0?-1:1,Math.abs(deepX-105)+u*33);
      }
    }
    const paintX=(X,Y)=>project(world(X),Y);
    const height=Y=>(19+clamp(Y-63,0,110)*.049+zoom*10)*Math.min(1.12,W/320);
    const mark=run&&t<arrival||!run&&!thrown||sack?[qx,qy]:[x,y];
    paintActors(actors,paintX,height,d);
    if(!returning&&snap<1){
      const fx=paintX(-36*snap,118);
      drawBall({ball:{x:fx,y:129-11*snap,z:0}},0);
    }
    if(!sc.silent&&!down&&!air&&!loose&&post<0){
      const px=paintX(...mark),py=mark[1]-height(mark[1])-5;
      polygon([[px-5,py-8],[px+5,py-8],[px,py]],'#132014');
      polygon([[px-4,py-7],[px+4,py-7],[px,py-1]],'#ff6500');
    }
    if(air||loose&&t>=arrival||pick&&t>=arrival){
      const by=air?lerp(qy-19,90,flight)-Math.sin(Math.PI*flight)*31:
        pick?y-17:lerp(82,119,ease(u))-Math.abs(Math.sin(2*Math.PI*u))*6;
      const px=paintX(ballX,air?lerp(qy,107,flight):y);
      cx.save();cx.translate(px,by);cx.scale(2.1,2.1);
      drawBall({ball:{x:0,y:12,z:0}},0);cx.restore();
    }
    if(!sc.silent){updateShake(sc);drawFlag(sc,W/2-center)}
    drawBanner(sc);
    for(const p of fx){cx.fillStyle=p.c;cx.fillRect(p.x,p.y,1.6,1.6)}
    cx.restore();
  }
  function paintActors(actors,paintX,height,d){
    for(const a of actors.sort((a,b)=>a.Y-b.Y)){
      const {id,X,Y,dir,stride}=a,px=paintX(X,Y),h=height(Y)*a.scale;
      if(px< -90||px>W+90)continue;
      let sheet,sx,sy,sw,sh,scale,origin;
      if(id>=29){
        sheet=set;[sx,sy,sw,sh]=stances[id-29];scale=h/410;origin=sw/2;
      }else if(id<12){
        sheet=roster;[sx,sy,sw,sh]=cells[id];scale=h/sh;origin=sw/2;
      }else if(id<21){
        sheet=contact;[sx,sy,sw,sh]=poses[id-12];scale=h/298;
        origin=id>=14&&id<=17?sw*.61:sw*.5;
      }else{
        sheet=strides;[sx,sy,sw,sh,origin]=feet[id-21];scale=h/372;origin-=sx;
      }
      const moving=id>=21&&id<29||id>=4&&id<=6;
      const lift=moving&&!reduced.matches?Math.abs(Math.sin(stride*Math.PI/22))*h*.045:0;
      cx.save();cx.translate(px,Y);
      cx.fillStyle='#0d2b19a6';cx.beginPath();cx.ellipse(-h*.18,1,h*.53,h*.079,-.1,0,7);cx.fill();
      cx.scale(d*dir*(id===8||id===20||id>=32?-1:1),1);
      const k=sheet.naturalWidth/(id<21||id>=29?1536:1774);
      const shoe=id>=21&&id<29&&id%2===1?h*.09:lift;
      cx.drawImage(sheet,sx*k,sy*k,sw*k,sh*k,-origin*scale,-sh*scale-shoe,sw*scale,sh*scale);
      cx.restore();
    }
  }
  function special(sc){
    const d=sc.d,world=x=>sc.x0+d*x;
    const t=sc.kickStart==null?0:Math.max(0,(NOW-sc.kickStart)/1000);
    const punt=sc.punting,fg=sc.type==='kick',ko=sc.type==='kickoff';
    const drop=progress(t,0,.25),rush=ease(progress(t,0,.48));
    const flight=sc.ball.fly||t>(ko?.52:punt?.57:.64);
    const focus=fg?-9:punt?-12:ko?51:0;
    const follow=flight?ease(progress(t,ko?.52:punt?.57:.64,1.12)):0;
    center=clamp(lerp(world(focus),sc.ball.x,follow),66,894);
    scope=ko?277:239;
    cx.save();turf(sc);
    const actors=[];
    function put(id,X,Y,dir=1,stride=0,scale=.84){actors.push({id,X,Y,dir,stride,scale})}
    const frame=Math.floor(t*11)%4;
    const running=[4,5,6,5][frame];
    if(sc.band)drawBand(sc,W/2-center);
    else if(ko){
      const distance=Math.max(0,t-.33)*155;
      for(let i=0;i<10;i++){
        const lane=65+i*12;
        put(t>.34?25+frame:34,-10+distance,lane,1,distance,.63);
        const depth=i%3===0?209:104;
        put(distance?running:31,depth-distance*.27,lane,-1,distance*.27,.65);
      }
      put(t?25+frame:33,-32+29*rush,119,1,rush*28);
      put(flight?7:31,(sc.ret.x-sc.x0)*d,115,-1);
    }else if(fg||punt){
      for(let i=-3;i<=3;i++){
        put(t>.13?1:29,-6-3*rush,118+i*11,1,0,.72);
        put(t>.13?8:32,7-3*rush,118+i*11,-1,0,.72);
      }
      for(const side of [-1,1]){
        put(t>.12?2:31,-17,118+side*44,1,0,.7);
        put(t?25+frame:34,10-38*rush,118+side*49,-1,rush*38,.72);
        put(33,44-17*rush,118+side*16,-1);
      }
      put(29,-58,118);
      put(t?running:31,-84+rush*21,140-13*rush,1,rush*26);
    }else{
      put(30,-17,120);put(33,17,120,-1);drawRef(sc,W/2-center);drawCoin(sc);
    }
    const paintX=(X,Y)=>project(world(X),Y);
    const height=Y=>26*Math.min(1,W/270);
    paintActors(actors,paintX,height,d);
    if(ko||fg||punt){
      const px=flight?project(sc.ball.x,118):paintX(ko?0:-56*drop,118);
      const py=flight?sc.ball.y-sc.ball.z+3:127;
      drawBall({ball:{x:px,y:Math.max(28,py),z:0,fly:sc.ball.fly}},0);
    }
    if(!sc.silent){updateShake(sc);drawFlag(sc,W/2-center)}
    drawBanner(sc);
    for(const p of fx){cx.fillStyle=p.c;cx.fillRect(p.x,p.y,1.6,1.6)}
    cx.restore();
  }
  function draw(sc){
    if(!sc||![roster,stands,set,strides,contact].every(img=>img.naturalWidth))return false;
    if(sc.returnScene){
      sc.returnScene.banner=sc.banner;sc.returnScene.flag=sc.flag;
      normalPlay(sc.returnScene);
    }else if(sc.los!=null&&sc.type!=='kick'&&!sc.punting)normalPlay(sc);
    else special(sc);
    return true;
  }
  return {draw,play};
})();
