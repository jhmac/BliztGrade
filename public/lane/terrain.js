import { project } from './camera.js';
// Distances are authoritative simulation steps. Coordinates below follow each
// painting in its 836 x 468 native space, including the two different gates.
const routes=['top','center','bottom'];
const TAU=2*Math.PI;
const trails={
  bloomhaven:[
    [78,233,145,179,198,152,263,155,300,151,365,97,420,85,472,96,540,152,580,153,639,150,697,177,758,233],
    [78,233,151,226,209,222,271,229,365,238,420,249,475,238,570,226,622,221,694,229,758,233],
    [78,233,150,279,197,294,248,296,290,300,354,349,420,364,482,349,549,296,600,292,665,294,701,277,758,233]],
  glassjungle:[
    [78,256,135,206,276,197,319,145,464,144,508,97,686,97,758,168],
    [78,256,138,306,317,304,366,241,509,240,552,183,683,182,758,168],
    [78,256,149,368,236,392,350,389,457,334,548,337,632,290,693,255,758,168]],
  goldenmonsoon:[
    [78,222,150,158,214,142,267,128,323,82,418,54,510,80,573,128,636,144,690,158,758,222],
    [78,222,171,214,419,212,662,214,758,222],
    [78,222,156,271,214,285,272,307,334,359,418,389,502,359,564,305,620,285,687,272,758,222]],
  sunspire:[
    [78,233,118,163,160,145,246,156,285,147,365,76,427,55,485,60,589,111,684,121,758,188],
    [78,233,194,229,248,232,330,257,377,243,456,178,511,158,561,173,625,197,686,196,758,188],
    [78,233,115,312,164,330,215,324,268,335,339,372,422,382,481,356,555,273,607,259,676,275,727,245,758,188]]
};
export function point(world,lane,x,ms=0){
  const i=routes.indexOf(lane), path=(trails[world]||trails.bloomhaven)[i];
  const px=120+10.4*x,u=px*836/1280;
  let j=2;
  while(j<path.length-2 && path[j]<u)j+=2;
  const f=Math.max(0,Math.min(1,(u-path[j-2])/(path[j]-path[j-2])));
  const y=path[j-1]+(path[j+1]-path[j-1])*f*(1+.45*(1-f)*(2*f-1));
  const bob=world==='glassjungle'&&i===2?7:world==='bloomhaven'&&i===1?2:0;
  const lift=bob*Math.sin(ms*.002+u*.018)*Math.max(0,Math.min(1,(Math.min(x,100-x)-19)/9));
  return {x:px,y:50+y*501/468+lift};
}
export function trace(c,w,l,a=0,b=100,t=0){
  c.beginPath();
  for(let x=a;x<=b;x+=.5){const p=point(w,l,x,t);c.lineTo(p.x,p.y)}
}
function oval(c,x,y,a,b,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill();
}
function poly(c,pts,fill,stroke,width=1){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function star(c,x,y,r,col){
  c.save();c.translate(x,y);c.fillStyle=col;
  for(let j=0;j<4;j++){
    c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,r);c.quadraticCurveTo(0,0,r,0);c.lineTo(0,0);c.fill();
  }
  c.restore();
}
// Wind-borne facets make a third route below the two crystal stairways.
function facets(c,w,t){
  const ring=(x,y,r,h)=>Array.from({length:6},(_,j)=>[x+Math.cos(j*TAU/6)*r,y+Math.sin(j*TAU/6)*h]);
  for(let i=0;i<25;i++){
    const {x,y}=point(w,'bottom',10+i*80/24,t);
    const hue=(Math.sin(i*.84+t*.001)+1)*.5;
    poly(c,ring(x,y+12,30,24),'#102462','#4261bf',2);
    poly(c,[[x-27,y],[x,y+16],[x+26,y],[x,y+36]],'#5845ac','#9585ff');
    poly(c,ring(x,y,31,25),hue>.64?'#7d89ef':'#5952c1','#a6f4ff',2);
    poly(c,[[x-30,y],[x-15,y-21],[x+14,y-21],[x-8,y+8]],'#b3fbff66');
    star(c,x,y,5+hue*5,'#e8ffff');
  }
}
function pond(c,t){
  for(let j=0;j<25;j++){
    const k=(t*.00045+j*.39)%1,x=640+Math.sin(14*j)*129,y=300+Math.cos(j*5)*78;
    c.globalAlpha=(1-k)*.72;
    c.strokeStyle='#c7fff5';c.lineWidth=1.25;
    c.beginPath();c.ellipse(x,y,k*27,k*9,0,0,TAU);c.stroke();
  }
  for(let j=0;j<18;j++){
    const k=(t*.00036+j*.21)%1;
    c.globalAlpha=Math.sin(Math.PI*k);
    star(c,640+Math.sin(j*4+k)*65,244-k*87,3+3*k,'#fff3a6');
  }
}
function festival(c,t){
  c.save();c.translate(640,280);c.scale(1,.76);
  c.rotate(t*.00012);
  for(let i=0;i<48;i++){
    c.rotate(TAU/48);
    star(c,241,0,i%4===0?11:4,'#ffeb8c');
  }
  c.restore();
  for(let j=0;j<18;j++){
    const x=216+(j*173)%850+Math.sin(t*.001+j)*13,y=536-(t*.023+j*77)%590;
    const r=5+j%5;
    c.globalAlpha=.8;
    oval(c,x,y,r*1.5,r*1.8,'#ffb62c44');
    oval(c,x,y,r,r*1.25,'#ee5b15');oval(c,x,y,r*.65,r,'#ffbf33');
    oval(c,x,y,r*.32,r*.85,'#fff49f');
    c.fillStyle='#642539';for(const d of [-1,1])c.fillRect(x-r*.6,y+d*r*1.15-1,r*1.2,3);
  }
}
function dunes(c,t){
  for(let j=0;j<3;j++){
    const a=t*.00031+j*.52,x=620+Math.sin(a)*396,y=276+Math.cos(a*1.7)*185;
    c.save();c.translate(x,y);c.rotate(Math.sin(a)*.34);
    for(const d of [-1,1]){
      c.save();c.scale(d,1);const flap=7*Math.sin(t*.005+j);
      poly(c,[[0,0],[12,-9],[38,-13+flap],[14,2],[3,4],[5,10],[0,8]],'#35192955');
      c.restore();
    }
    c.restore();
  }
  for(let i=0;i<36;i++){
    const x=(t*.11+i*153)%1460-90,y=105+i*79%360;
    oval(c,x,y,18+i%5*9,1.2,'#fff2b03f');
  }
}
export function field(c,w,ms){
  c.save();
  if(w==='glassjungle')facets(c,w,ms);
  else if(w==='bloomhaven')pond(c,ms);
  else if(w==='goldenmonsoon')festival(c,ms);
  else dunes(c,ms);
  c.restore();
}
export function markings(c,world,fast,time,select=false) {
  c.save();
  c.lineCap='round';c.lineJoin='round';
  for(const lane of routes) {
    const hot=fast.includes(lane);
    if(hot){
      trace(c,world,lane,33,67,time);
      c.strokeStyle='#ffcd4620';c.lineWidth=36;c.stroke();
      for(const side of [1,-1])for(let j=0;j<4;j++){
        const u=34+3*j+(time/750)%3, x=side===1?u:100-u;
        const p=point(world,lane,x,time), q=point(world,lane,x+side*.3,time);
        c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
        c.globalAlpha=.28+.19*Math.sin(j*.8);
        c.beginPath();c.moveTo(-5,-7);c.lineTo(2,0);c.lineTo(-5,7);
        c.strokeStyle='#995117';c.lineWidth=6;c.stroke();c.strokeStyle='#fffcc4';c.lineWidth=3;c.stroke();c.restore();
      }
    }
    if(select){
      trace(c,world,lane,10,90,time);
      c.strokeStyle='#fff6a87f';c.lineWidth=35;c.stroke();
    }
  }
  c.restore();
}
// Route names while choosing. Drawn on the screen, not the ground, so they stay level and readable.
export function routeLabels(c,world,fast,time,view){
  c.save();c.font='bold 18px system-ui';c.textAlign='center';c.lineWidth=2;
  for(const lane of routes){
    const hot=fast.includes(lane), at=point(world,lane,Math.max(12,Math.min(88,(view.x-120)/10.4)),time);
    const p=project(view,at.x,at.y);
    if(p.y<70||p.y>515)continue;           // that route is out of view; its button still works
    p.y=Math.max(130,Math.min(438,p.y));   // clear of the health bars and the small map
    c.fillStyle='#12233bf0';c.strokeStyle=hot?'#ffcb42':'#fffbe6';
    c.beginPath();c.roundRect(p.x-86,p.y-19,172,38,18);c.fill();c.stroke();
    c.fillStyle=c.strokeStyle;c.fillText(lane.toUpperCase()+(hot?'  +25%':''),p.x,p.y+6);
  }
  c.restore();
}
