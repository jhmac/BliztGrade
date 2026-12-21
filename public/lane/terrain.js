// All geometry, including tap targets, follows the same battle clock.
const routes=['top','center','bottom'];
const themes={
  bloomhaven:['#183361','#1587a1','#80ede1','#582d47','#b75039','#ef9a55','#ffe18c','#ff88a8'],
  glassjungle:['#12164c','#11568b','#54ebe5','#123955','#22617c','#53b7af','#baffcd','#80ffff'],
  goldenmonsoon:['#22153f','#66356a','#fa8b70','#4b233c','#903e38','#d76c4b','#ffdf86','#ffb338'],
  sunspire:['#193c5e','#168e9a','#85edd8','#68343a','#ba663e','#edb259','#fff2af','#49efc4']
};
const TAU=Math.PI*2;
const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
// Sample the painted trails in a 520-wide reference space. The center span
// joins the two banks. The approaches and building sites never bob.
const trails={
  bloomhaven:[
    [49,148,88,110,125,91,156,96,195,91,220,69,300,68,355,104,395,91,432,110,471,148],
    [49,148,86,139,125,141,154,127,194,126,260,146,320,119,357,136,395,141,434,139,471,148],
    [49,148,90,169,125,186,155,175,195,165,255,192,320,159,358,182,395,189,431,167,471,148]],
  glassjungle:[
    [49,148,86,109,125,92,155,66,195,71,260,64,310,82,360,56,395,91,433,108,471,148],
    [49,148,86,138,125,141,155,121,195,108,260,147,325,111,360,112,395,141,434,138,471,148],
    [49,148,94,171,125,187,154,163,195,154,260,192,325,160,360,153,395,188,436,167,471,148]],
  goldenmonsoon:[
    [49,148,90,106,125,92,157,92,195,59,260,58,322,49,358,100,395,92,430,106,471,148],
    [49,148,90,140,158,141,196,121,260,105,310,101,359,149,395,141,431,139,471,148],
    [49,148,90,176,125,188,157,188,195,172,260,172,320,163,359,195,395,188,432,176,471,148]],
  sunspire:[
    [49,148,87,110,125,92,155,68,195,78,260,59,320,97,360,60,395,92,433,109,471,148],
    [49,148,90,141,125,141,154,104,195,119,260,139,325,125,360,97,395,141,435,141,471,148],
    [49,148,86,170,125,188,155,166,195,157,260,190,325,168,360,156,395,188,434,170,471,148]]
};
export function point(world,lane,x,ms=0){
  const i=routes.indexOf(lane), path=(trails[world]||trails.bloomhaven)[i];
  const px=120+10.4*x, u=px*520/1280;
  let j=2;
  while(j<path.length-2 && path[j]<u)j+=2;
  const f=(u-path[j-2])/(path[j]-path[j-2]);
  const road=path[j-1]+(path[j+1]-path[j-1])*(.55*f+.45*ease(f));
  const mix=ease((65-Math.abs(u-260))/44);
  const span=[68,128,186][i]+1.4*Math.sin(ms*.0013+i);
  return {x:px,y:(road+(span-road)*mix)*1280/520};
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
function bank(y){return 346+9*Math.sin(y*.034)+5*Math.cos(y*.082)}
function gorge(c,w,t,p){
  const [deep,mid,foam,,rock,,gold,gem]=p;
  c.save();
  c.beginPath();
  for(let y=-10;y<=730;y+=10)c.lineTo(bank(y),y);
  for(let y=730;y>=-10;y-=10)c.lineTo(1280-bank(y),y);
  c.closePath();c.clip();
  const water=c.createLinearGradient(340,0,940,0);
  for(const [x,color] of [[0,deep],[.19,mid],[.43,deep],[.54,mid],[.72,deep],[.86,mid],[1,deep]])water.addColorStop(x,color);
  c.fillStyle=water;c.fillRect(320,0,640,720);
  for(let i=0;i<120;i++){
    const x=350+(i*79.7)%588,y=(i*131+t*(38+i%9*4))%800-40;
    c.globalAlpha=.14+.14*Math.sin(i+t*2);
    oval(c,x,y,2+i%16,.8+i%3*.4,foam);
  }
  c.globalAlpha=1;
  // Twin falls spill into a pool beneath the suspended decks.
  for(const sign of [-1,1]){
    c.save();c.translate(640,0);c.scale(sign,1);
    const x=w==='sunspire'?136:100;
    const grad=c.createLinearGradient(0,0,0,460);
    grad.addColorStop(0,foam);grad.addColorStop(.43,mid);grad.addColorStop(1,foam+'55');
    c.fillStyle=grad;c.fillRect(x-46,0,91,396);
    for(let j=0;j<57;j++){
      const xx=x-45+j*1.6;
      c.globalAlpha=.08+(j%6)*.055;
      c.fillStyle=w==='glassjungle'?['#ff89ea','#ffdf72',foam,'#8ccaff'][Math.floor(j/15)]:foam;
      c.fillRect(xx,0,2,400);
      c.fillStyle='#fff';c.fillRect(xx,(t*(134+j%5*24)+j*77)%430-76,1+j%3,22+j%59);
      oval(c,xx,390+Math.sin(t*4+j)*6,9,4+j%8,foam);
    }
    c.globalAlpha=1;
    for(let j=0;j<24;j++){
      const y=j*32,x=640-bank(y);
      poly(c,[[x+18,y-19],[x-10,y-16],[x-25,y+3],[x-17,y+42],[x+25,y+28]],deep);
      poly(c,[[x+13,y-23],[x-7,y-17],[x-19,y+2],[x-11,y+16],[x+16,y+19]],rock);
      poly(c,[[x+13,y-23],[x-7,y-17],[x-19,y+2],[x-4,y-5],[x+11,y-5]],gold);
      for(let n=0;n<4;n++){
        const xx=x-n*6,yy=y+Math.cos(n*7+j)*9;
        oval(c,xx,yy,10,7,deep);oval(c,xx,yy-4,10,7,j%3===0?gem:mid);
        oval(c,xx-3,yy-8,5,2,gold);
      }
    }
    c.restore();
  }
  for(let j=0;j<30;j++){
    const x=386+(j*129)%503,y=(t*24+j*87)%730;
    c.globalAlpha=.45+.4*Math.sin(j+t*2);star(c,x,y,2+j%5,foam);
  }
  c.restore();
}
function post(c,x,y,p,w,t){
  const [,,,ink,wood,,gold,gem]=p;
  c.fillStyle=ink;c.fillRect(x-5,y-18,10,21);
  c.fillStyle=wood;c.fillRect(x-3,y-18,5,18);
  oval(c,x,y-16,8,4,gold);
  const pulse=1.3*Math.sin(t*2+x);
  if(w==='goldenmonsoon'){
    oval(c,x,y-27+pulse,8,12,'#ff582e');oval(c,x,y-27+pulse,5,10,gold);
    c.fillStyle=ink;c.fillRect(x-5,y-39+pulse,10,3);
  }else{
    poly(c,[[x-6,y-25],[x,y-35+pulse],[x+6,y-25],[x,y-17]],gem,ink,1.6);
    poly(c,[[x-5,y-25],[x,y-33+pulse],[x,y-20]],'#fff9');
  }
}
function deck(c,w,l,ms,p){
  const [,,,ink,rim,face,gold,gem]=p;
  const pts=[];
  const n=16;
  for(let j=0;j<=n;j++){
    const step=37+26*j/n;
    const {x,y}=point(w,l,step,ms);
    const q=ease((Math.min(step,100-step)-18)/19);
    const h=24+q*13;
    pts.push({x,y,h});
  }
  const top=pts.map(v=>[v.x,v.y-v.h]),low=pts.map(v=>[v.x,v.y+v.h]);
  const edge=top.concat(low.slice().reverse());
  c.save();c.lineJoin='round';
  c.translate(0,24);poly(c,edge,'#08142b77','#09182d55',11);
  c.translate(0,-10);poly(c,edge,ink,ink,8);
  c.translate(0,-6);poly(c,edge,rim,ink,3);
  c.translate(0,-8);poly(c,edge,face,ink,6);poly(c,edge,null,gold,3);
  const sheen=c.createLinearGradient(505,0,775,0);
  for(const [at,col] of [[0,'#36113088'],[.22,'#fff58d2b'],[.39,'#69293a42'],[.58,'#fff9be50'],[.79,'#54214350'],[1,'#35144077']])sheen.addColorStop(at,col);
  poly(c,edge,sheen);
  for(let j=1;j<=n;j++){
    const [x,y]=top[j-1], [X,Y]=top[j], b=low[j][1],a=low[j-1][1];
    const glint=j%3===0?'#fffcad29':'#56213d12';
    poly(c,[[x+1,y+3],[X-1,Y+3],[X-1,b-3],[x+1,a-3]],glint,'#3c1e353d');
    c.fillStyle='#fff3b688';c.fillRect(x+1,y+4,1.5,a-y-8);
    const shade=c.createLinearGradient(x,y,x,a);
    shade.addColorStop(0,'#36112d81');shade.addColorStop(.22,'#ffeda112');shade.addColorStop(.69,'#fff7c123');shade.addColorStop(1,'#47112c80');
    poly(c,[[x,y+2],[X,Y+2],[X,b-2],[x,a-2]],shade);
    for(let k=0;k<6;k++){
      const gx=x+3+(k*53+j*19)%13,gy=y+7+(j*31+k*29)%(a-y-22);
      c.fillStyle=k%2?'#49202e2b':'#ffeebe58';c.fillRect(gx,gy,1,5+(k*j)%9);
    }
    if(w==='glassjungle')poly(c,[[x,y+5],[X,(Y+b)*.5],[x,a-5]],'#bafff42e');
    for(const yy of [y+6,a-6])oval(c,x+8,yy,2.2,1.7,ink);
  }
  for(const sign of [-1,1]){
    for(let j=1;j<=15;j+=7){
      const a=pts[j],b=pts[j+7];
      if(l==='center' && Math.abs(a.x-640)<89)continue;
      const y=a.y+a.h*sign;
      if(b && (l!=='center'||Math.abs(b.x-640)>=89)){
        c.beginPath();c.moveTo(a.x,y-14);c.quadraticCurveTo((a.x+b.x)/2,(y+b.y+sign*b.h)*.5+9,b.x,b.y+sign*b.h-14);
        c.lineWidth=4;c.strokeStyle=ink;c.stroke();c.lineWidth=1.6;c.strokeStyle=gold;c.stroke();
      }
      if(w==='bloomhaven'||w==='glassjungle'){
        for(let n=0;n<7;n++){
          c.save();c.translate(a.x+n*4-12,y+Math.sin(n*2)*4+5);
          c.rotate(n*.97+.25*Math.sin(ms*.002+n));oval(c,0,0,9,4,'#173f3f');oval(c,-2,-1,7,2.5,n%2?'#6fbc54':'#bed953');c.restore();
        }
        for(let n=0;n<5;n++)oval(c,a.x+9+4*Math.cos(n*1.26),y+4*Math.sin(n*1.26),3,3,gem);
        oval(c,a.x+9,y,2,2,gold);
      }
      post(c,a.x,y,p,w,ms*.001);
    }
  }
  c.restore();
}
function island(c,w,ms,p){
  const [deep,mid,foam,ink,rim,face,gold,gem]=p;
  const {x,y}=point(w,'center',50,ms);
  c.save();c.translate(x,y);c.scale(.56,.32);
  oval(c,0,34,159,141,'#0d173994');
  oval(c,0,21,153,139,ink);
  c.save();c.rotate(ms*.00023);
  const petals=w==='bloomhaven'?12:w==='glassjungle'?8:20;
  for(let j=0;j<petals;j++){
    c.rotate(TAU/petals);
    const r=420/petals;
    if(w==='bloomhaven'){
      oval(c,142,0,40,r,ink);oval(c,144,0,36,r-4,gem);oval(c,154,0,21,r-11,'#ffdaae');
    }else if(w==='glassjungle'){
      poly(c,[[100,-r],[198,0],[100,r]],mid,ink,4);
      poly(c,[[108,-r+6],[192,0],[119,3]],foam);
    }else{
      poly(c,[[118,-r],[164,-r*.76],[w==='sunspire'?189:164,0],[164,r*.76],[118,r]],rim,ink,3);
      poly(c,[[124,-r+3],[161,-r*.65],[w==='sunspire'?182:161,0],[124,0]],gold);
    }
  }
  c.restore();
  for(const [r,col] of [[152,ink],[148,gold],[143,rim],[130,ink],[127,gold],[123,face]])oval(c,0,0,r,r,col);
  const sun=c.createRadialGradient(-32,-42,4,0,0,125);
  sun.addColorStop(0,'#fff9bf8f');sun.addColorStop(.77,'#fff2a220');sun.addColorStop(1,'#50173865');
  oval(c,0,0,124,124,sun);
  for(let j=0;j<24;j++){
    c.rotate(TAU/24);oval(c,137,0,4,4,j%2?gold:gem);
    c.fillStyle='#fff6c533';c.fillRect(86,-1,35,2);
  }
  for(let j=0;j<8;j++){
    c.rotate(TAU/8);
    poly(c,[[12,0],[68,-18],[107,0],[68,18]],'#fffec726','#ffefab6b',2);
  }
  c.rotate(-ms*.00035);star(c,0,0,87,'#fff6bd88');star(c,0,0,48,gold);
  c.restore();
}
function drawCrossings(c,w,ms){
  const p=themes[w]||themes.bloomhaven;
  c.save();c.translate(640,0);c.scale(.38,1);c.translate(-640,0);
  gorge(c,w,ms*.001,p);c.restore();
  for(const l of routes){
    deck(c,w,l,ms,p);
    if(l==='center')island(c,w,ms,p);
  }
}
export function markings(c,world,fast,time,select=false,view=null) {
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
      const p=point(world,lane,view?(view.x-120)/10.4:50,time);
      c.save();c.translate(p.x,p.y);c.scale(1/(view?.z||1),1/(view?.z||1));
      c.fillStyle='#12233bf0';c.strokeStyle=hot?'#ffcb42':'#fffbe6';c.lineWidth=2;
      c.beginPath();c.roundRect(-86,-19,172,38,18);c.fill();c.stroke();
      c.font='bold 18px system-ui';c.textAlign='center';c.fillStyle=c.strokeStyle;
      c.fillText(lane.toUpperCase()+(hot?'  +25%':''),0,6);c.restore();
    }
  }
  c.restore();
}

// Redraw the bridges at the simulation cadence and reuse them between ticks.
// Only the strip over the gorge needs an offscreen buffer.
let surface, stamp, lastWorld, density;
export function field(c,w,ms){
  const scale=c.canvas.width>=1920?2:1;
  if(!surface||scale!==density){
    density=scale;
    surface=document.createElement('canvas');
    surface.width=720*scale;surface.height=720*scale;
    stamp=undefined;
  }
  if(stamp===undefined || w!==lastWorld || ms<stamp || ms-stamp>=40){
    const pen=surface.getContext('2d');
    pen.setTransform(scale,0,0,scale,-280*scale,0);
    pen.clearRect(280,0,720,720);
    drawCrossings(pen,w,ms);
    stamp=ms;lastWorld=w;
  }
  c.drawImage(surface,280,0,720,720);
}
