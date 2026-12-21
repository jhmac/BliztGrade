// Timed gestures use the same attack clock as the sprite sheets.
const tau=Math.PI*2, clamp=x=>Math.min(1,Math.max(0,x));
const colors={elder:'#ffcd58',beetle:'#ffff99',archer:'#8cffff',koi:'#63eeff',mender:'#68ffb1',rex:'#ff8326',siege:'#ff7426',tower:'#e8baff'};
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#ffffff');g.addColorStop(.3,color);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function line(c,x,y,a,b,width,color){
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
export function gesture(c,type,phase,face,calm=false) {
  if(phase<0||phase>=1||calm)return {dx:0,dy:0};
  const wind=Math.sin(Math.PI*clamp(phase/.42)),snap=Math.sin(Math.PI*clamp((phase-.28)/.4));
  const follow=Math.sin(Math.PI*clamp((phase-.46)/.54));
  const reach={elder:11,beetle:14,archer:-3,koi:27,rex:22,mender:1}[type]||0;
  return {dx:face*(reach*snap-5*wind-3*follow),
    dy:type==='koi'? -19*wind+27*snap-10*follow:type==='beetle'?-10*snap:type==='rex'?-7*snap:0};
}
export function weapon(c,type,x,y,d,p) {
  if(p<0||p>=1)return;
  c.save();c.translate(x,y);c.scale(d,1);c.lineCap='round';
  const color=colors[type],a=clamp((p-.23)/.49),wind=clamp(p/.4);
  c.globalAlpha*=Math.sin(Math.PI*clamp(p/.85));
  if(type==='archer'||type==='mender'){
    if(p<.46)glow(c,20,type==='archer'?-29:-32,5+wind*13,color);
  }else if(type==='rex'){
    glow(c,27,-37,6+wind*16,color);
    for(let j=0;j<4;j++)line(c,-26-j*3,-19-j*4,-26-j*3-19*a,-19-j*4,2,'#ffec9d');
  }else{
    const r=type==='elder'?51:type==='koi'?32:24;
    c.translate(0,-r*.82);
    c.rotate((a-.5)*3.4);
    c.beginPath();c.arc(0,0,r,-1.8,.3);c.arc(0,0,r-10,.3,-1.8,true);c.closePath();
    c.fillStyle=color;c.fill();c.beginPath();c.arc(0,0,r,-1.8,.31);c.strokeStyle='#fffde4';c.lineWidth=3;c.stroke();
    glow(c,r,0,12,color);
  }
  c.restore()
}
export function projectile(c,kind,x0,y0,x1,y1,t,side){
  if(t<0||t>=1)return;
  const col=kind==='tower'?(side==='a'?'#42ceff':'#ff842c'):colors[kind];
  const arc=kind==='tower'?12:kind==='mender'?45:32;
  const pt=f=>[x0+(x1-x0)*f,y0+(y1-y0)*f-4*arc*f*(1-f)];
  c.save();c.lineCap='round';
  for(let i=1;i<=11;i++){
    const a=pt(Math.max(0,t-(i-1)*.033)),b=pt(Math.max(0,t-i*.033));
    c.globalAlpha=(12-i)/14;line(c,...a,...b,(12-i)*.74,col);line(c,...a,...b,(12-i)*.25,'#ffffff')
  }
  c.globalAlpha=1;const [x,y]=pt(t);c.translate(x,y);
  c.rotate(Math.atan2(y1-y0-4*arc*(1-2*t),x1-x0));
  glow(c,0,0,kind==='archer'?11:17,col);
  if(kind==='archer'){
    line(c,-22,0,4,0,4,'#28434b');line(c,-21,0,4,0,2,'#fff2a4');
    c.fillStyle='#fff';c.beginPath();c.moveTo(9,0);c.lineTo(-3,-5);c.lineTo(-1,0);c.lineTo(-3,5);c.fill();
  }
  c.restore()
}
export function impact(c,kind,x,y,t,calm=false){
  if(t<0||t>=1)return;
  const fire=kind==='siege'||kind==='rex',heal=kind==='mender',col=colors[kind]||'#ffdb76';
  const size=({siege:106,rex:65,elder:59,koi:39,beetle:24,mender:40}[kind]||31)*(calm?.46:1);
  const out=1-(1-t)**3;
  c.save();c.translate(x,y);c.globalAlpha*=1-t;
  c.beginPath();c.ellipse(0,0,size*out,size*out*(fire?.65:.4),0,0,tau);c.strokeStyle=col;c.lineWidth=1+6*(1-t);c.stroke();
  if(!calm && !fire && !heal && t<.43){
    // A short contact glint leaves the defender visible through recovery.
    c.save();c.rotate(-.48+t*.75);c.globalAlpha*=1-t/.43;
    const l=size*(.75+t);
    c.fillStyle='#fffbea';c.beginPath();
    for(let j=0;j<8;j++){
      const r=j%2?l*.13:j%4?l:l*.5;
      c.lineTo(Math.cos(j*tau/8)*r,Math.sin(j*tau/8)*r);
    }
    c.closePath();c.fill();c.restore();
  }
  if(fire&&!calm){
    c.save();
    c.globalCompositeOperation='lighter';
    if(t<.4)glow(c,0,-size*t,size*(1-t*2.4),'#ff8b20');
    c.restore();
    for(let j=0;j<10;j++){
      const a=j*2.4,r=size*(.19+.19*Math.sin(j*7)**2)*Math.sin(Math.PI*Math.sqrt(t));
      const X=Math.cos(a)*size*.49*out,Y=Math.sin(a)*size*.38*out-t*size*.6;
      const g=c.createRadialGradient(X,Y-r*.42,0,X,Y,r+.1);
      g.addColorStop(0,t<.28+.027*j?'#fff6a0':'#ceb4a3');g.addColorStop(.68,t<.28+.027*j?'#ff991d':'#886478');g.addColorStop(1,t<.28+.027*j?'#cb3a27':'#49364b');
      c.fillStyle=g;c.beginPath();c.arc(X,Y,r,0,tau);c.fill()
    }
  }
  if(fire&&!calm){
    for(let j=0;j<16;j++){
      const q=clamp((t-.012*j)*1.38), speed=(.35+(j%5)*.16)*size;
      const X=Math.sin(j*17)*speed*q,Y=-speed*2*q+size*q*q*1.52;
      if(q>0 && q<1) glow(c,X,Y,1+size*.085*(1-q),'#ff982c');
    }
  }
  if(t<.56)glow(c,0,0,size*(1-t*1.7),col);
  for(let j=0;j<(calm?3:fire?20:10);j++){
    const a=j*2.4,s=size*(.51+.72*Math.cos(j*8)**2);
    const X=Math.cos(a)*s*out,Y=Math.sin(a)*s*out*.74+(heal?-t:1.55*t*t-t)*size;
    if(heal){line(c,X-4,Y,X+4,Y,3,col);line(c,X,Y-4,X,Y+4,3,col)}
    else{
      line(c,X,Y,X+Math.cos(a)*size*.25*(1-t),Y+Math.sin(a)*size*.25*(1-t),fire?5:3,j%2?col:'#fffad5');
      if(fire&&j%3===0){c.save();c.translate(X,Y);c.rotate(j+t*9);c.fillStyle='#734234';c.fillRect(-5,-4,10,8);c.fillStyle='#f2aa50';c.fillRect(-5,-4,10,3);c.restore()}
    }
  }
  c.restore()
}

// Secondary motion is tied to locomotion, altitude and each attack cycle.
export function flourish(c,u,face,phase,now){
  const t=(now+u.seed)*.001;
  c.save();c.scale(face,1);c.lineCap='round';
  if(u.type==='beetle' && u.lift>0){
    const f=.4+.6*Math.abs(Math.sin(t*42));
    for(const sign of [-1,1]){
      c.save();c.translate(-4,-20);c.rotate(sign*f*.58+.45);
      c.fillStyle='#c9ffffb5';c.strokeStyle='#fff5b1';c.lineWidth=1.4;
      c.beginPath();c.ellipse(-14,0,16,6,0,0,tau);c.fill();c.stroke();
      line(c,0,0,-26,0,1,'#fff');c.restore();
    }
  }else if(u.type==='koi'){
    for(let j=0;j<2;j++){
      c.beginPath();
      for(let i=0;i<=30;i++){
        c.lineTo(-14-1.8*i,-49-7*j+(4+i*.13)*Math.sin(t*9-i*.21+j*2));
      }
      c.strokeStyle=j?'#99fffabb':'#fffff888';c.lineWidth=j?2:3;c.stroke();
    }
  }else if(u.type==='rex' && u.moving){
    for(let i=0;i<4;i++){
      const a=(t*2.4+i/4)%1;
      c.globalAlpha=.6*(1-a);c.fillStyle='#fff3d6';c.beginPath();
      c.arc(-12-a*27,-39-a*23,2+6*a,0,tau);c.fill();
    }
  }else if(u.type==='elder' && phase>.41 && phase<1){
    const a=(phase-.41)/.59;
    c.globalAlpha=1-a;
    for(let j=0;j<8;j++){
      const angle=j*tau/8,dx=Math.cos(angle),dy=Math.sin(angle)*.4;
      const r=18+50*Math.sqrt(a);
      line(c,32,0,32+dx*r*.57,dy*r*.57,3,'#542c29');
      line(c,32+dx*r*.57,dy*r*.57,37+dx*r,dy*r-4,2,'#ffda67');
    }
  }else if(u.type==='mender' && phase<1){
    for(let j=0;j<6;j++){
      const a=t*4+j*tau/6;
      glow(c,Math.cos(a)*27,-6-phase*54+Math.sin(a)*10,7,'#92ff99');
    }
  }else if(u.type==='archer' && phase<.4){
    const n=phase/.4;
    line(c,18,-42,6-n*14,-28,1.5,'#fffbcc');
    line(c,6-n*14,-28,20,-11,1.5,'#fffbcc');
    line(c,6-n*14,-28,32-n*14,-28,2,'#ffeca5');
  }
  c.restore();
}
