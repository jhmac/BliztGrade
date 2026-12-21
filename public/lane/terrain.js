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
  const bend = x > 50 && z > 18 ? Math.sin((z-18)*Math.PI/32) * [32,-32,25,-35][Object.keys(roads).indexOf(world)] * Math.sin((z-18)*.235) : 0;
  return {x:120+10.4*x, y:bend+ys[j-1]+(ys[j]-ys[j-1])*blend};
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
      c.strokeStyle='#ffcd4640';c.lineWidth=36;c.stroke();
      for(const side of [1,-1])for(let j=0;j<4;j++){
        const u=34+3*j+(time/750)%3, x=side===1?u:100-u;
        const p=point(world,lane,x), q=point(world,lane,x+side*.3);
        c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
        c.globalAlpha=.45+.35*Math.sin(j*.8);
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
