// Original school-inspired field paint. Each team gets its own end in every matchup.
// Text, turf, lettering, keyline, treatment. P and S use the shared team palette.
const EndZones=(()=>{
  const styles={
    ALA:['ALABAMA','P','W','P','classic'],
    ARK:['ARKANSAS','P','W','P','speed'],
    AUB:['AUBURN','P','S','W','bars'],
    FLA:['FLORIDA','P','S','W','arc'],
    UGA:['GEORGIA','P','W','S','classic'],
    UK:['KENTUCKY','P','W','#112958','checks'],
    LSU:['LSU','S','P','W','helmet'],
    MSST:['STATE','P','W','#bbb9af','tails'],
    MIZ:['MIZZOU','S','P','S','diamonds'],
    OU:['OKLAHOMA','P','S','P','classic'],
    MISS:['Ole Miss','S','P','W','script'],
    SCAR:['CAROLINA','P','W','S','palm'],
    TENN:['','P','W','W','checkerboard'],
    TEX:['TEXAS','P','W','P','wide'],
    TAMU:['TEXAS A&M','P','W','P','classic'],
    VAN:['VANDERBILT','P','S','P','stars'],
    ILL:['ILLINOIS','P','S','W','bars'],
    IU:['INDIANA','P','W','P','candy'],
    IOWA:['IOWA','S','P','S','wide'],
    MD:['MARYLAND','#151616','W','#151616','flag'],
    MICH:['MICHIGAN','P','S','P','classic'],
    MSU:['SPARTANS','P','W','P','lines'],
    MINN:['MINNESOTA','P','S','W','classic'],
    NEB:['HUSKERS','P','W','P','slant'],
    NU:['WILDCATS','P','W','P','north'],
    OSU:['OHIO STATE','P','W','#161616','buckeye'],
    ORE:['OREGON','P','S','P','feather'],
    PSU:['PSU','W','P','W','diamonds'],
    PUR:['BOILERS','S','P','S','rail'],
    RUT:['RUTGERS','P','W','#121212','classic'],
    UCLA:['UCLA','P','S','W','wide'],
    USC:['TROJANS','S','P','W','diamonds'],
    UW:['WASHINGTON','P','S','P','classic'],
    WIS:['WISCONSIN','P','W','P','classic']
  };
  const cache=new Map();
  const width=1280,height=240;
  function paint(team,angled=false){
    const key=team.id+"-"+angled;
    if(cache.has(key))return cache.get(key);
    const colors={P:team.p,S:team.s,W:'#fffdf3'};
    const [name,a,b,c,style]=styles[team.id]||[team.n.toUpperCase(),'P','W','P','classic'];
    const bg=colors[a]||a,fg=colors[b]||b,rim=colors[c]||c;
    const img=document.createElement('canvas');img.width=width;img.height=height;
    const g=img.getContext('2d');
    function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
    function path(points,col){
      g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
      g.closePath();g.fillStyle=col;g.fill();
    }
    function disc(x,y,r,col){
      g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    rect(0,0,width,height,bg);
    if(style==='checkerboard'){
      for(let row=0;row<4;row++)for(let col=row%2;col<20;col+=2)
        rect(col*64,row*60,64,60,fg);
    }
    let space=44;
    for(const flip of [false,true]){
      g.save();if(flip){g.translate(width,0);g.scale(-1,1)}
      switch(style){
        case 'diamonds':
          space=name.length>5?218:395;
          for(let i=0;i<(space>300?4:2);i++){
            const x=48+i*96;
            const diamond=r=>[[x-r*.42,120],[x,120-r],[x+r*.42,120],[x,120+r]];
            path(diamond(116),rim);path(diamond(102),fg);
          }break;
        case 'checks':
          space=148;
          for(let r=0;r<5;r++)for(let i=0;i<3;i++)if((r+i)%2===0)
            rect(i*42,r*48,42,48,fg);break;
        case 'flag':
          space=240;
          for(let j=0;j<2;j++){
            g.save();g.translate(0,120*j);
            if(Boolean(j)===flip){
              rect(0,0,215,120,'#ffc927');
              for(let i=0;i<6;i+=2)rect(i*36,0,36,120,'#121212');
              g.beginPath();g.moveTo(0,-42);g.lineTo(216,77);g.lineTo(216,137);g.lineTo(0,18);g.clip();
              for(let i=0;i<6;i++)rect(i*36,0,36,120,i%2?'#121212':'#ffc927');
            }else{
              rect(0,0,215,120,'#c81731');
              rect(0,0,108,60,fg);rect(108,60,107,60,fg);
              for(const side of [1,-1]){
                g.save();g.translate(108,60);g.scale(side,side);
                rect(-10,-54,10,54,'#c81731');rect(0,-54,10,54,fg);
                rect(0,-10,80,10,fg);rect(0,0,80,10,'#c81731');
                for(const k of [-1,1])disc(80,k*10,11,k<0?fg:'#c81731');
                g.restore();
              }
            }g.restore();
          }break;
        case 'helmet':
          space=365;
          rect(0,61,336,118,fg);rect(0,86,336,68,rim);rect(0,101,336,38,fg);break;
        case 'stars':
          space=140;
          path(Array.from({length:10},(_,i)=>{
            const angle=i*Math.PI/5-Math.PI/2,r=i%2?25:60;
            return [69+r*Math.cos(angle),120+r*Math.sin(angle)]
          }),fg);break;
        case 'palm':
          space=177;
          disc(53,52,31,fg);disc(64,42,28,bg);
          path([[89,203],[98,100],[111,100],[121,203]],fg);
          for(let n=-3;n<=3;n++){
            g.save();g.translate(104,99);g.rotate(n*.65);
            path([[0,8],[-9,-30],[0,-65],[10,-27]],fg);g.restore()
          }break;
        case 'candy':
          space=123;for(let j=0;j<3;j++)rect(j*36,0,16,240,fg);break;
        case 'north':
          space=125;rect(8,0,14,240,fg);rect(34,0,44,240,fg);rect(90,0,14,240,fg);break;
        case 'buckeye':
          space=112;for(const x of [10,58])rect(x,0,17,240,rim);
          rect(27,0,31,240,fg);rect(35,0,15,240,team.s);break;
        case 'rail':case 'feather':case 'slant':case 'speed':
          space=style==='speed'?94:149;
          for(let j=0;j<4;j++){
            const y=14+j*55,l=style==='speed'?71:127;
            path([[0,y],[l-j*12,y],[l-j*12-30,y+36],[0,y+36]],fg)
          }break;
        case 'bars':case 'lines':case 'tails':
          space=125;
          for(const y of [73,110,147])rect(0,y,94,20,fg);break;
      }
      g.restore();
    }
    if(name){
      const script=style==='script';
      g.save();g.translate(640,120);
      const slant=['speed','slant','feather','rail'].includes(style);
      if(slant)g.transform(1,0,-.16,1,0,0);
      g.font=script?'italic bold 180px Georgia,serif':'1000 180px system-ui,sans-serif';
      if('letterSpacing' in g)g.letterSpacing=script?'0px':'6px';
      const m=g.measureText(name);
      const target=Math.min(width-2*space-24,name.length*229);
      g.scale(target/m.width,(angled?78:script?163:151)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||150));
      g.lineJoin='round';g.textAlign='left';g.fillStyle=fg;
      const x=-m.width/2,y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
      if(rim!==bg){g.strokeStyle=rim;g.lineWidth=13;g.strokeText(name,x,y)}
      g.fillText(name,x,y);g.restore();
    }
    // Fine, fixed turf grain keeps the paint stable as the camera moves.
    for(let i=0;i<5400;i++)rect(i*173%1280,(i*47+Math.floor(i/17))%240,3,2,i%3?'#ffffff0c':'#0000000e');
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(key,img);return img;
  }
  // Warp once at both ends, then pan with one affine transform per visible end zone.
  const projected=new Map();
  function perspective(team,right){
    const key=team.id+'-'+right;
    if(projected.has(key))return projected.get(key);
    const tex=paint(team,true),map=document.createElement('canvas');
    map.width=640;map.height=520;
    const g=map.getContext('2d');
    const strip=document.createElement('canvas');strip.width=240;strip.height=1280;
    const r=strip.getContext('2d');r.translate(120,640);r.rotate(right?Math.PI/2:-Math.PI/2);
    r.drawImage(tex,-640,-120);
    for(let y=0;y<520;y++){
      const w=640*(.78+.0032*137*(y+.5)/520)/1.22;
      g.drawImage(strip,0,y*1280/520,240,1280/520,(640-w)/2,y,w,1);
    }
    if(projected.size>=6)projected.delete(projected.keys().next().value);
    projected.set(key,map);return map;
  }
  return {paint,perspective};
})();
