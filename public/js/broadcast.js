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
    const exchange=returning?0:run?.57:0;
    const arrival=run?exchange:sack?0:Math.max(1.28,.8+target/108);
    const release=arrival-clamp((target+55)/250,.49,1.36);
    const finish=returning?clamp(.64+end/133,1,4.9):sack?1.18:run?exchange+.62+Math.max(0,end)/96:
      arrival+(pick?1.05:loose?.55:.42+(end-target)/98);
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
    const pocket=sack?smooth(.61,finish):0;
    const qx=-40-(run?0:10*drop)+10*pocket,qy=118+(run?3*drop:sack?-7*pocket:0);
    const backX=returning?end*u:t<arrival?lerp(-44,-31,step):lerp(-31,end,u*(.73+.27*u));
    const backY=returning?120-12*Math.sin(u*Math.PI*2):t<arrival?lerp(145,123,ease(step)):123-10*Math.sin(Math.PI*u)+7*u;
    const deep=sc.type==='bomb';
    const routeX=lerp(-16,target,step*(.78+.22*step));
    const routeY=81+26*ease(progress(step,deep?.59:.26,1));
    let x=run?backX:sack?qx:lerp(target,end,u);
    let y=run?backY:sack?qy:107+21*ease(u);
    if(!run&&!sack&&t<arrival){x=routeX;y=routeY}
    if((pick||loose)&&t>=arrival){x=target+(pick?-82:32)*u;y=107+26*ease(u)}
    const fall=down?ease(progress(post,0,.45)):0;
    const ballX=run?(t<arrival?qx+9:x):sack?qx:!thrown?qx:air?lerp(qx+8,routeX+8,flight):x;
    const focus=returning?ballX+45:run?lerp(22,ballX+38,smooth(.22,1.18)):sack?22-29*drop:
      lerp(22,ballX+(pick?-26:24),smooth(release-.18,arrival+.08));
    const zoom=returning?1:smooth(.23,Math.min(finish,run?1.35:arrival+.38));
    scope=lerp(231,193,zoom);
    center=clamp(world(focus),70,890);
    cx.save();turf(sc);
    if(!returning)stripe(sc.x0-.35,sc.x0+.35,top,H,'#fff7e1ae');
    const actors=[];
    function add(id,X,Y,dir=1,stride=0,scale=1){
      actors.push({id,X,Y,dir,stride,scale});
    }
    const frame=offset=>reduced.matches?0:Math.floor(Math.abs(offset)/9)%4;
    function wide(X,Y,dist,dir=1){
      add(t<.066?31:35+frame(dist+Y*.49),X,Y,dir,dist,.92);
    }
    function defender(X,Y,dir,dist,lunging=false,stance=34){
      add(dist<1?stance:lunging?13:25+frame(dist+Y*.37),X,Y,dir,dist,.95);
    }
    const carrier=(X,Y,dist)=>{
      if(down)add(14+Math.min(3,Math.floor(post/.135)),X-7+fall*6,Y);
      else if(td&&post>=0)add(19,X,Y);
      else add(21+frame(dist),X,Y,1,dist);
    };
    if(returning){
      carrier(x,y,x);
      for(let i=0;i<10;i++){
        const lane=65+i*11.9;
        const meet=44+(i%4)*23;
        const contact=meet/(meet+65);
        const close=progress(u,0,contact);
        const engage=progress(u,contact,1);
        const bx=lerp(6+i%3*12,meet,close)+engage*24;
        const by=lane+(i%2?1:-1)*9*Math.sin(u*Math.PI);
        if(close<1)wide(bx,by,close*meet);
        else add(1+i%2,bx,by,1,0,.79);
        if(i===4||i===6||i===1){
          if(i===4&&down)continue;
          const dx=lerp(meet+66,end-(i===4?12+threat:i===6?39:61),u);
          defender(dx,lerp(lane,y+(i-4)*5,ease(u)),dx>x+6?-1:1,u*112,i===4&&!td&&u>.9);
        }else if(close<1)defender(meet+66-close*53,by,-1,close*53);
        else add(8,bx+13,by,-1,0,.79);
      }
      defender(lerp(153,end-25,u),lerp(72,y-14,ease(u)),x<130?-1:1,u*117);
    }else{
      // Shotgun doubles. The center and both outside receivers are on the line.
      // Guards open the run lane or drop into a pocket with the tackles.
      // The tackles ride the rush upfield. Each pair has its own leverage and footwork.
      for(let i=-2;i<=2;i++){
        const side=Math.sign(i||-1), edge=Math.abs(i)===2;
        const age=Math.max(0,t-.07-.025*Math.abs(i));
        const push=ease(progress(age,0,.52));
        const work=Math.min(age,1.6)+Math.max(0,age-1.6)*.34;
        const phase=age*(9+i*.48)+2*i;
        const drive=run?9+work*(edge?6:10):edge?-15-work*6:-7-work*3;
        const X=-6+push*(drive+Math.sin(phase)*2.1);
        const Y=118+i*11+side*push*((run?8:3)+work*(edge?5:2)+Math.cos(phase)*1.35);
        const releaseBlock=smooth(edge?.92:.67,edge?1.53:1.26);
        const free=i===0?push:releaseBlock;
        const bx=X+free*(run?Math.max(0,x-X-12)*.63:8);
        const by=Y+free*side*(i===0?9:5);
        if(i===0&&t>.42&&run)wide(bx,by,age*39);
        else add(age===0?29:Math.sin(phase)>.16?1:2,bx,by,1,age*35,.79);
        if(i===0)continue;
        const shed=smooth(edge?.84:1.04,edge?1.46:1.8);
        const pursuit=run||thrown;
        const dx=lerp(X+13,pursuit?Math.max(X+12,x-30-i*5):qx+9,shed*.83);
        const dy=lerp(Y+side*1.3,y+side*9,shed*.6);
        if(shed>.05)defender(dx,dy,pursuit?1:-1,age*48+i*3);
        else add(age===0?32:8,dx,dy,-1,age*38,.79);
      }
      // Keep the ball on the quarterback until the mesh or pass release.
      if(sack&&down)carrier(x,y,0);
      else if(snap<1)add(30,qx,qy);
      else if(run&&t<arrival)add(18,qx,qy);
      else if(run)wide(qx-16*u,qy-28*ease(u),u*39,-1);
      else if(!thrown)add(0,qx,qy,1,0,1);
      else if(t-release<.32)add(3,qx,qy);
      else add(30,qx+smooth(release+.32,finish)*9,qy+5*smooth(release+.32,finish));
      if(run&&t>=arrival)carrier(x,y,x+31);
      else if(run)wide(backX,backY,step*26);
      else {
        const leak=smooth(.64,1.4);
        if(t<.46||leak>.02)wide(-44+21*drop+Math.max(0,t-.64)*65,145-7*drop+22*leak,t*54);
        else add(1,-44+21*drop,145-7*drop,1,t*20,.9);
      }
      // Two outside releases, a slot seam/slant, and the opposite shallow cross.
      const travel=Math.max(0,t-.04)*82;
      for(const edge of [-1,1]){
        const lane=edge<0?63:171;
        const breakIn=smooth(.62,1.45);
        const stem=travel*(edge<0?.94:.86);
        const wx=-6+stem-(deep?4:22)*breakIn;
        const wy=lane-edge*(deep?6:24)*breakIn;
        if(run&&travel>29){
          const drive=(travel-29)*.45;
          const bx=23+drive+2*Math.sin(t*11+edge);
          const by=lane-edge*12*breakIn;
          add(Math.sin(t*10+edge)>0?1:2,bx,by,1,drive,.88);
          const peel=smooth(.86,finish)*.65;
          defender(lerp(bx+13,x-19,peel),lerp(by,y,peel),x>bx?1:-1,peel*90,false,8);
        }else{
          wide(wx,wy,stem);
          const help=run?0:smooth(release,finish)*.56;
          const cx=run?35:35+Math.max(0,stem-18)-19*breakIn;
          defender(lerp(cx,x-12,help),lerp(wy,y,help),stem<18||help>.1&&cx>x?-1:1,Math.max(0,stem-6));
        }
      }
      const cross=Math.min(1,travel/117);
      wide(-16+travel*.76,156-(run?9:79)*ease(cross),travel);
      if(run||sack)wide(-16+travel*.69,81+18*ease(cross),travel*.69);
      else if(t<arrival||loose||pick){
        const track=routeX+u*21;
        if(air&&flight>.76&&!pick)add(7,track,routeY);
        else wide(track,routeY-13*u,track+16);
      }else if(t-arrival<.095&&!down)add(7,x,y);
      else carrier(x,y,x-target);
      // Nickel, two linebackers and split safeties behind the four rushers.
      const read=smooth(.13,.61);
      if(run||sack){
        const pursuit=progress(t,.08,finish);
        const reach=sack?lerp(28,-51,pursuit):lerp(28,end-12-threat,ease(pursuit));
        const cut=sack?0:42*Math.sin(Math.PI*pursuit);
        if(!down)defender(reach-cut,lerp(108,y-2,pursuit),pursuit<.58?-1:1,
          pursuit*96,!td&&pursuit>.88,33);
        const flow=smooth(.17,finish);
        defender(lerp(31,end-29,flow),lerp(138,y+12,flow),x>20?1:-1,t*47,false,33);
        defender(25+travel*.28,81+flow*27,travel<12?-1:1,travel*.46);
        for(const side of [-1,1]){
          const start=side<0?98:105;
          const dest=td?end-27:Math.max(end+14,10);
          const approach=lerp(start,dest,flow);
          defender(approach,lerp(side<0?91:149,y+side*(td?18:9),flow),
            dest>start||x>approach?1:-1,flow*(Math.abs(dest-start)+30));
        }
      }else{
        const trail=routeX+lerp(41,-23,ease(step));
        const chase=lerp(trail,x-12-threat,u);
        if(!down)defender(chase,lerp(routeY-9*smooth(0,.28),y-2,u),step<.18?-1:1,
          step*(target+18)+u*58,!td&&!pick&&!loose&&u>.81);
        const swarm=smooth(release,finish);
        defender(lerp(28+travel*.35,x-34,swarm),108-8*read+swarm*15,pick&&u>.22?-1:1,travel*.54,false,33);
        defender(lerp(31+travel*.32,x-49,swarm),138+13*read-11*swarm,pick&&u>.22?-1:1,travel*.49,false,33);
        if(pick){
          if(t<arrival)defender(lerp(98,target,step),lerp(91,107,ease(step)),-1,step*52);
          else add(39+frame(82*u),x,y,-1,82*u);
        }else{
          const sx=lerp(98,target+27,step);
          defender(lerp(sx,x-28,u),91-6*step+17*u,u>.02||target<71?-1:1,
            Math.abs(sx-98)+u*58);
        }
        const deepX=lerp(105,Math.max(88,target-22),step);
        const safety=lerp(deepX,x+(td?-22:18),u);
        defender(safety,lerp(149+6*step,y+12,u),safety>x?-1:1,step*56+u*62);
      }
    }
    const paintX=(X,Y)=>project(world(X),Y);
    const height=Y=>(19+clamp(Y-63,0,110)*.049+zoom*10)*Math.min(1.12,W/320);
    const mark=run&&t<arrival||!run&&!thrown||sack?[qx,qy]:[x,y];
    // Keep nearby crossing traffic behind the exchange and catch.
    for(const a of actors){
      if(a.id===18||a.id===7||a.id>=21&&a.id<=24||a.id>=39||a.id>=14&&a.id<=17)a.front=14;
    }
    paintActors(actors,paintX,height,d);
    if(!returning&&snap<1){
      const fx=paintX(lerp(-4,qx+5,snap),118);
      football(fx,lerp(116,118-height(118)*.60,snap),height(118),-.15);
    }
    if(!sc.silent&&!down&&!air&&!loose&&post<0){
      const px=paintX(...mark),py=mark[1]-height(mark[1])-5;
      polygon([[px-5,py-8],[px+5,py-8],[px,py]],'#132014');
      polygon([[px-4,py-7],[px+4,py-7],[px,py-1]],'#ff6500');
    }
    if(!run&&!sack&&!pick&&!loose&&t>=arrival&&t-arrival<.095&&!down){
      const secure=smooth(arrival,arrival+.095);
      football(paintX(x,y)+d*height(y)*(.43-.22*secure),y-height(y)*(.83-.27*secure),height(y),-.35*d);
    }
    if(air||loose&&t>=arrival){
      const aim=pick?paintX(target,107):paintX(routeX,routeY)+d*height(107)*.43;
      const px=air?lerp(paintX(qx+8,qy),aim,1-Math.pow(1-flight,1.45)):paintX(x,y)+d*height(y)*.43;
      const by=air?lerp(qy-height(qy)*.81,107-height(107)*.83,flight)-Math.sin(Math.PI*flight)*24:
        lerp(107-height(107)*.83,y,ease(u))-Math.abs(Math.sin(2*Math.PI*u))*6;
      football(px,by,height(107),air?d*(flight-.5)*.95:u*8);
    }
    if(!sc.silent){updateShake(sc);drawFlag(sc,W/2-center)}
    drawBanner(sc);
    for(const p of fx){cx.fillStyle=p.c;cx.fillRect(p.x,p.y,1.6,1.6)}
    cx.restore();
  }
  function football(x,y,h,angle){
    cx.save();cx.translate(x,y);cx.rotate(angle);cx.scale(h/32,h/32);
    drawBall({ball:{x:0,y:12,z:0}},0);cx.restore();
  }
  // Off-ball runners share the stride cycle. Cover the baked-in football with
  // a curled glove. Interceptions have separate forearm anchors in each pose.
  const palms=[[350,177],[697,175],[1113,166],[1544,184]];
  const tuck=[[307,616],[726,622],[1180,607],[1607,633]];
  function glove(x,y,rx,ry,color){
    cx.beginPath();cx.ellipse(x,y,rx,ry,-.34,0,Math.PI*2);
    cx.fillStyle=color;cx.fill();cx.strokeStyle='#181910';cx.lineWidth=5;cx.stroke();
  }
  function paintActors(actors,paintX,height,d){
    for(const a of actors.sort((a,b)=>a.Y+(a.front||0)-b.Y-(b.front||0))){
      const {X,Y,dir,stride}=a,id=a.id>=35?a.id-14:a.id,px=paintX(X,Y),h=height(Y)*a.scale;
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
      if(!reduced.matches&&(id===1||id===2||id===8)&&stride){
        cx.rotate(.055*Math.sin(stride*.34));
        cx.translate(0,-Math.abs(Math.sin(stride*.38))*h*.042);
      }
      cx.drawImage(sheet,sx*k,sy*k,sw*k,sh*k,-origin*scale,-sh*scale-shoe,sw*scale,sh*scale);
      if(a.id>=35){
        const carrying=a.id>=39,idx=a.id-(carrying?39:35);
        const [xx,yy]=(carrying?tuck:palms)[idx];
        cx.translate((xx-sx-origin)*scale,(yy-sy-sh)*scale-shoe);
        if(carrying)football(0,0,h,-.42);
        cx.scale(scale,scale);
        if(carrying)glove(20,10,20,18,'#164933');
        else {
          glove(0,0,idx?30:38,idx?26:34,idx?'#0b402e':'#a85929');
          glove(idx?-9:8,3,23,21,'#fff7e1');
        }
      }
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
    const running=35+frame;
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
