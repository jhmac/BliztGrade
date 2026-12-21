// Screen-space centerlines. Both armies share the same mirrored distance coordinate.
const knots = [0,10,18,26,34,41,50];
const roads = {
  bloomhaven:    [[360,269,225,244,223,172,157],[360,340,344,306,308,361,376],[360,411,459,425,406,452,475]],
  glassjungle:   [[360,258,225,158,171,172,140],[360,337,344,295,261,350,397],[360,418,459,396,374,439,486]],
  goldenmonsoon: [[360,254,225,225,142,132,132],[360,341,344,344,294,236,231],[360,427,459,459,418,421,416]],
  sunspire:      [[360,268,225,168,211,180,132],[360,347,344,255,291,372,379],[360,426,459,404,386,454,478]]
};
const routes = ['top','center','bottom'];
export function point(world, lane, x) {
  const z = Math.max(0, Math.min(x,100-x));
  const ys = (roads[world] || roads.bloomhaven)[routes.indexOf(lane)];
  let j=1;
  while (j<6 && z>knots[j]) ++j;
  const t=(z-knots[j-1])/(knots[j]-knots[j-1]);
  const blend=world==='goldenmonsoon' ? t : t*t*(3-2*t);
  const gate=ys[2], open=Math.min(1,Math.max(0,(z-18)/11));
  const y=z<=18?ys[j-1]+(ys[j]-ys[j-1])*blend:gate+([161,294,429][routes.indexOf(lane)]-gate)*open*open*(3-2*open);
  return {x:120+10.4*x, y};
}
export function trace(c,world,lane,from=0,to=100) {
  c.beginPath();
  for(let i=from*2;i<=to*2;i++) {
    const p=point(world,lane,i/2);
    c.lineTo(p.x,p.y);
  }
}
export function markings(c,world,fast,time,select=false) {
  c.save();
  c.lineCap='round';c.lineJoin='round';
  for(const lane of routes) {
    const hot=fast.includes(lane);
    if(hot){
      trace(c,world,lane,33,67);
      c.strokeStyle='#ffcd4620';c.lineWidth=36;c.stroke();
      for(const side of [1,-1])for(let j=0;j<4;j++){
        const u=34+3*j+(time/750)%3, x=side===1?u:100-u;
        const p=point(world,lane,x), q=point(world,lane,x+side*.3);
        c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
        c.globalAlpha=.28+.19*Math.sin(j*.8);
        c.beginPath();c.moveTo(-5,-7);c.lineTo(2,0);c.lineTo(-5,7);
        c.strokeStyle='#995117';c.lineWidth=6;c.stroke();c.strokeStyle='#fffcc4';c.lineWidth=3;c.stroke();c.restore();
      }
    }
    if(select){
      trace(c,world,lane,10,90);
      c.strokeStyle='#fff6a87f';c.lineWidth=35;c.stroke();
      const p=point(world,lane,50);
      c.fillStyle='#12233bf0';c.strokeStyle=hot?'#ffcb42':'#fffbe6';c.lineWidth=2;
      c.beginPath();c.roundRect(554,p.y-19,172,38,18);c.fill();c.stroke();
      c.font='bold 18px system-ui';c.textAlign='center';c.fillStyle=c.strokeStyle;
      c.fillText(lane.toUpperCase()+(hot?'  +25%':''),640,p.y+6);
    }
  }
  c.restore();
}

// Cache one high-resolution parade ground. The approach paths meet its
// stepped edges at the three gates on either side.
let court, painted;
export function field(c,world) {
  if (court && painted===world) { c.drawImage(court,0,0,1280,540); return; }
  court=document.createElement('canvas'); court.width=2560;court.height=1080;
  painted=world;
  const g=court.getContext('2d');g.scale(2,2);
  const [dark,edge,base,lit,trim]={
    bloomhaven:['#3b5554','#8ba16a','#99be5d','#efdb82','#fff1b0'],
    glassjungle:['#163e53','#579999','#52a492','#b1dea3','#d5ffdb'],
    goldenmonsoon:['#433553','#a76753','#aa716b','#efb774','#ffdc96'],
    sunspire:['#77472c','#d89048','#e7aa5d','#ffe398','#ffedbc']
  }[world];
  let seed=2193;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const outline=new Path2D('M431 94 L530 94 L555 78 H725 L750 94 H849 L890 125 V193 L919 215 V374 L890 396 V458 L837 496 H443 L390 458 V396 L361 374 V215 L390 193 V125 Z');
  g.lineJoin='round';
  for(const [y,w,col] of [[14,28,dark],[9,25,edge],[5,23,dark],[1,21,trim],[0,17,edge],[0,5,dark],[0,2,trim]]) {
    g.save();g.translate(0,y);g.lineWidth=w;g.strokeStyle=col;g.stroke(outline);g.restore();
  }
  g.save();g.clip(outline);
  const light=g.createRadialGradient(600,216,14,640,280,325);
  light.addColorStop(0,lit);light.addColorStop(.76,base);light.addColorStop(1,edge);
  g.fillStyle=light; g.fillRect(320,60,640,450);
  // Broad facets and small worn chips in the surface.
  for(let i=0;i<950;i++){
    const x=350+rand()*580,y=70+rand()*440,w=i<200?18+rand()*52:1+rand()*8;
    g.fillStyle=rand()<.45?dark:trim;g.globalAlpha=i<200?.036:.13;
    g.beginPath();g.moveTo(x-w,y);g.lineTo(x-w*.4,y-w*.29);g.lineTo(x+w*.7,y-w*.21);g.lineTo(x+w,y);g.lineTo(x+w*.2,y+w*.31);g.lineTo(x-w*.5,y+w*.24);g.fill();
  }
  g.globalAlpha=.22;
  for(const y of [224,364]){
    g.setLineDash([6,10]);g.strokeStyle=trim;g.lineWidth=2;
    g.beginPath();g.moveTo(355,y);g.lineTo(925,y);g.stroke();
  }
  g.setLineDash([]);g.translate(640,294);g.scale(1,.71);
  g.strokeStyle=trim;
  for(const r of [110,102,76]){g.lineWidth=r===102?5:2;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
  for(let i=0;i<32;i++){
    g.rotate(Math.PI/16);g.fillStyle=trim;g.fillRect(-2,82,4,i%4?7:15);
  }
  g.fill(new Path2D('M0 -71 Q12 -12 71 0 Q12 12 0 71 Q-12 12 -71 0 Q-12 -12 0 -71'));
  // Follow the causeways through the rim, with capstones at each opening.

  const gateCanvas=document.createElement('canvas');
  gateCanvas.width=court.width;gateCanvas.height=court.height;
  const pen=gateCanvas.getContext('2d');pen.scale(2,2);
  for(const sign of [1,-1])for(const lane of routes) {
    const inner=lane==='center'?28:31;
    const outer=inner-10;
    const path=new Path2D();
    const at=z=>point(world,lane,sign>0?z:100-z);
    for(let i=outer;i<=inner;i+=.25){const q=at(i);path.lineTo(q.x,q.y)}
    for(const [width,color] of [[51,dark],[48,trim],[44,edge],[37,lit]]){
      pen.lineWidth=width;pen.strokeStyle=color;pen.stroke(path);
    }
    const grad=pen.createLinearGradient(at(outer).x,0,at(inner).x,0);
    grad.addColorStop(0,'#fff0');grad.addColorStop(.34,'white');grad.addColorStop(.62,'white');grad.addColorStop(1,'#fff0');
    pen.save();pen.globalCompositeOperation='destination-in';
    pen.fillStyle=grad;const mid=at(inner-5);
    pen.fillRect(mid.x-57,mid.y-74,114,148);pen.restore();
    for(const d of [-1,1]){
      const a=at(inner-5), b=at(inner-4.9), ang=Math.atan2(b.y-a.y,b.x-a.x);
      pen.save();pen.translate(a.x-d*26*Math.sin(ang),a.y+d*26*Math.cos(ang));
      for(const [dy,r,col] of [[1,8,dark],[-2,7,edge],[-5,7,trim],[-5,5,dark],[-6,3,lit]]){
        pen.fillStyle=col;pen.beginPath();pen.ellipse(0,dy,r,r*.74,0,0,Math.PI*2);pen.fill();
      }
      pen.restore();
    }
  }
  g.restore();
  g.drawImage(gateCanvas,0,0,1280,540);
  c.drawImage(court,0,0,1280,540);
}
