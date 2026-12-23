import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
from place import *; import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; os.makedirs(HERE+'work',exist_ok=True)
def yard(): # The Brick Yard: an alley wall buried in years of color, low sun throwing the fence's shadow across it
    g=np.random.default_rng(3); c=new(21); L=Layer(); L.rect(-4,-1,62,22,'#9c2018')
    zones=[(-3,5,'#1d4f8f'),(4,9,'#2a7f8f'),(9,15,'#c42a1c'),(14,22,'#d8301e'),(21,27,'#b81f1a'),(26,34,'#e0661a'),(33,40,'#c9241c'),(39,47,'#a8161a'),(46,52,'#d98a1e'),(51,58,'#234f93')]
    for x0,x1,k in zones: L.rect(x0,-1,x1-x0,22,k)
    for _ in range(90): x,y=g.uniform(-3,57),g.uniform(3,20); w,h=g.uniform(1.5,5),g.uniform(1.2,3.6); L.rect(x,y,w,h,['#1f5fae','#e8a21c','#c2187a','#e03a1c','#2f8f9a','#7a1f5c','#f2c230','#16386e','#d8d2c4','#8f1418','#e0661a'][g.integers(11)],.75)
    paint(c,L,3.0,asp=.42,load=3.2,flow=0.,jit=.25,var=.10,hue=.05,den=1.7); 
    M=Layer() # bricks: rows of long flat knife marks with dark mortar left between
    for j,y in enumerate(np.arange(2.2,20.5,.98)):
        M.line([(-4,y+g.normal(0,.04)),(18,y+g.normal(0,.05)),(40,y+g.normal(0,.05)),(58,y+g.normal(0,.04))],'#2c0d14',.13,.8)
        for x in np.arange(-4+(j%2)*1.2,58,2.4): M.line([(x+g.normal(0,.05),y),(x+g.normal(0,.05),y+.95)],'#2c0d14',.10,.65)
    paint(c,M,1.1,asp=.13,load=1.6,flow=0,jit=.05,den=1.1,passes=(1.,),dry=.55,edge=.15)
    patches(c,['#e02a1c','#f04a22','#b8141a','#ff7a2a','#7a0f16'],150,(8,4,46,19.5),3.4,seed=4,ang=(0,.10),mix=.7,load=4.); patches(c,['#1f6fc0','#2f9fb8','#d81f8a','#f7b81c','#e9e2d2','#143a7a','#2a7f5a'],95,(-3,4,57,19.8),2.8,seed=5,ang=(0,.12),mix=.85,load=4.)
    S=Layer(); S.poly([(10,20.5),(21,20.5),(11,1.5),(0,1.5)],'#ffffff',1); S.poly([(33,20.5),(45,20.5),(35,1.5),(23,1.5)],'#ffffff',1); sh=gs(S.out()[1],9)[...,None]; c.C[:]=np.clip(c.C*(.80+.42*sh)+sh*np.array([.075,.045,.0]),0,1) # low sun between the buildings
    N=Layer()
    for q in np.arange(-6,26,1.15): N.line([(36+q*.72,17),(36+q*.72+6.5,3.0)],'#000000',.13); N.line([(36+q*.72+7,17),(36+q*.72-1.5,3.0)],'#000000',.13)
    nm=gs(N.out()[1],2.2)*np.interp(np.arange(W)/F+X0,[37,41,50,55],[0,1,1,0]).astype(np.float32); c.C[:]*=1-.52*nm[...,None] # the net's shadow, thrown wide
    Q=Layer(); Q.rect(-1.2,2,5.2,8.6,'#14262c'); Q.rect(-.8,2,4.4,8.1,'#1f6f78'); Q.rect(49.5,8.6,5.4,6.4,'#1a1626'); Q.rect(50,9,2.1,5.6,'#f2b03a'); Q.rect(52.5,9,2.0,5.6,'#e8912a'); Q.line([(48.8,8.3),(55.6,8.3)],'#1a1626',.5)
    for k in range(5): Q.line([(47.5+k*2.0,8.2),(47.5+k*2.0,5.6)],'#1a1626',.18)
    Q.line([(47,5.6),(57,5.6)],'#1a1626',.35); paint(c,Q,1.7,asp=.36,load=2.8,flow=1.57,jit=.15,den=1.6)
    soften(c,1.6,.8); cr=Layer(); cols=['#d8a02a','#2a6fae','#b02a5a','#e8dcc8','#2a7f6f','#d85a22','#4a2a6a','#8f1f22']
    crowd(cr,4.6,31,1.9,5.4,cols,g,k=.72,arms=.22); crowd(cr,46.5,56.5,1.9,5.2,cols,g,k=.66,arms=.2); crowd(cr,5.2,30.5,1.3,3.9,cols,g,k=.86,arms=.30); paint(c,tint(cr,'#7a2f2f',.42),1.35,asp=.44,load=2.8,flow=1.45,jit=.28,var=.09,den=1.9,follow=.6); soften(c,2.6,.75)
    B=Layer(); B.poly(fl([(-12,-6),(70,-6),(70,40),(-12,40)]),'#4a3a50'); B.poly(fl([(-12,-6),(70,-6),(70,-1),(-12,-1)]),'#7a3a3e'); court_clip(B); B.poly(fl([(0,0),(46,0),(46,30),(0,30)]),'#5a4668'); B.poly(fl([(41+21*np.cos(t),15+21*np.sin(t)) for t in np.linspace(np.pi*.5+.55,np.pi*1.5-.55,40)]+[(46,2),(46,28)][::1]),'#8a3040',.85)
    B.c.restore(); lines(B,'#f3e8d2',.24,.9,key='#2f6fae',ka=.85); B.glow(20,-1,14,'#ff9a5a',.35)
    paint(c,floor_only(B),2.9,asp=.17,load=3.6,flow=floorflow,jit=.12,var=.09,hue=.03,den=1.9,passes=(1.,.6),dry=.3); patches(c,['#e8562a','#2f7fc0','#f2b52e','#b0246a','#1f1a30'],70,(-3,-4.5,57,1.6),3.6,seed=9,ang=(0,.06),asp=(.08,.17),mix=.45,cross=0,dry=(.5,.95)); L2=Layer(); lines(L2,'#f7eedc',.22,.95); paint(c,L2,1.9,asp=.12,load=3.,flow=floorflow,jit=.05,den=1.6,passes=(1.,),dry=.45,edge=.15); return c
def palm(): # Palm Terrace: a hillside terrace at sundown
    g=np.random.default_rng(5); c=new(22); L=Layer(); L.grad(5,20.5,[(0,'#ffd98a'),(.22,'#ffb05e'),(.48,'#f5745a'),(.75,'#c24a7e'),(1,'#6a3f8f')]); L.glow(16,9.5,11,'#fff0b0',.95); L.circ(16,9.5,3.1,'#fff6d2')
    for _ in range(12): x,y=g.uniform(-3,57),g.uniform(12,19); L.circ(x,y,g.uniform(3,7),['#ff9a7a','#e86a86','#ffc07a','#a8508f'][g.integers(4)],.55,ry=g.uniform(.4,1.0))
    paint(c,L,4.2,asp=.34,load=3.2,flow=lambda x,y:np.arctan2(-(y-9.5),(x-16))+np.pi/2*0+np.where(np.hypot(x-16,y-9.5)<9,np.pi/2,0),jit=.30,var=.05,hue=.03,den=1.8); 
    M=Layer(); M.poly([(-4,4),(-4,8.2),(4,9.6),(12,7.6),(20,8.0),(29,10.2),(38,8.0),(48,10.6),(58,9),(58,4)],'#8a5a9a'); M.poly([(-4,3),(-4,6.6),(8,7.6),(18,6.2),(30,7.6),(44,6.6),(58,7.6),(58,3)],'#4f8f9a'); M.rect(-4,5.2,62,.9,'#5fc0c0'); paint(c,M,3.0,asp=.34,load=2.8,flow=0,jit=.22,den=1.7); soften(c,3.2,.5)
    T=Layer(); T.rect(-4,1.5,62,4.6,'#f2b49a')
    for x in np.arange(-2,58,5.2): T.rect(x-1.45,1.5,2.9,2.4,'#7a3a6a'); T.circ(x,3.9,1.45,'#7a3a6a'); T.line([(x-2.6,1.5),(x-2.6,6.1)],'#ffd8b8',.55)
    T.rect(-4,5.9,62,.8,'#ffe0bd'); paint(c,T,1.9,asp=.34,load=2.7,flow=0,jit=.2,den=1.7)
    cr=Layer(); cols=['#17a398','#ffd25a','#e8486a','#fff0dc','#7a4fb0','#f28a3a','#2a6f9a']; crowd(cr,-3,57,5.9,3.6,cols,g,k=.88,arms=.35); crowd(cr,-3,32,1.5,4.4,cols,g,k=.95,arms=.30); crowd(cr,46,57,1.5,4.4,cols,g,k=.92,arms=.3); paint(c,tint(cr,'#d8747a',.42),1.35,asp=.44,load=2.8,flow=1.45,jit=.3,var=.08,den=1.9,follow=.6)
    A=Layer()
    for x,h,b in((-1.,15.5,1.6),(8.2,17.6,-1.3),(26.5,18.6,1.5),(50.5,17.5,-1.6),(55.6,14,1.2),(36,13.2,1.0)):
        p=[(x+b*(t**2),1.2+h*t*.92) for t in np.linspace(0,1,14)]; A.line(p,'#6a3a4a',.62); A.line([(q[0]-.14,q[1]) for q in p],'#c9785a',.2); tx,ty=p[-1]
        for a in np.linspace(-.5,3.64,13): 
            r=g.uniform(3.0,4.4); q=[(tx+r*u*np.cos(a),ty+r*u*np.sin(a)*.62-1.9*u*u+.3*u) for u in np.linspace(0,1,8)]; A.line(q,['#1f6f5a','#2f9a6a','#155048','#6ab84a'][g.integers(4)],.55)
    paint(c,A,1.9,asp=.26,load=3.0,flow=1.4,jit=.16,var=.10,den=2.0,follow=1.); 0; soften(c,2.3,.72)
    B=Layer(); B.poly(fl([(-12,-6),(70,-6),(70,40),(-12,40)]),'#e88a5a'); B.poly(fl([(-12,-6),(70,-6),(70,-1.5),(-12,-1.5)]),'#c25a6a'); court_clip(B); B.poly(fl([(0,0),(46,0),(46,30),(0,30)]),'#f0a06a')
    for i in range(16): a0=np.pi*.5+i*np.pi/16; B.poly(fl([(41,15)]+arc(41,15,40,a0,a0+np.pi/32,8)),'#ffce7a' if i%2 else '#18a59a',.62)
    B.poly(fl(arc(41,15,21,np.pi*.5,np.pi*1.5)),'#e2574f',.55); B.c.restore(); lines(B,'#fff4de',.26,.95,key='#128f8a',ka=.9); paint(c,floor_only(B),2.9,asp=.17,load=3.6,flow=floorflow,jit=.12,var=.07,hue=.03,den=1.9,passes=(1.,.6),dry=.3); patches(c,['#ffd98a','#e8486a','#18a59a','#ff8a4a'],70,(-3,-4.5,57,1.6),3.6,seed=8,ang=(0,.06),asp=(.08,.17),mix=.45,cross=0,dry=(.5,.95)); L2=Layer(); lines(L2,'#fff6e4',.22,.95); paint(c,L2,1.9,asp=.12,load=3.,flow=floorflow,jit=.05,den=1.6,passes=(1.,),dry=.4,edge=.15); return c
def roof(): # Rooftop After Dark: neon haze, water towers, a moon you could dunk on
    g=np.random.default_rng(7); c=new(23); L=Layer(); L.grad(3,20.5,[(0,'#ff8ac0'),(.18,'#d85aa8'),(.42,'#7a3fb0'),(.72,'#33308f'),(1,'#141a4f')]); L.glow(33.5,15.6,8,'#d8d0ff',.75); L.circ(33.5,15.6,2.5,'#fdf4e0')
    paint(c,L,4.4,asp=.34,load=3.2,flow=lambda x,y:np.where(np.hypot(x-33.5,y-15.6)<8,np.arctan2(-(y-15.6),x-33.5)+np.pi/2,.15*np.sin(x*.3)),jit=.25,var=.07,hue=.04,den=1.8); patches(c,['#c08af0','#5a4fd0','#5a9ae0','#c04fb8'],46,(-3,11,57,19.8),5.,seed=2,ang=(.05,.18),mix=.4,cross=0,asp=(.2,.36))
    M=Layer(); x=-4
    while x<58:
        w=g.uniform(3,6); h=g.uniform(8.0,14.5); k=['#3a2f86','#4a3a9a','#5a3a96','#2f3a8a'][g.integers(4)]; M.rect(x,2,w,h-2,k)
        for yy in np.arange(4.8,h-.7,1.05):
            for xx in np.arange(x+.5,x+w-.5,.95):
                if g.random()<.46: M.rect(xx,yy,.48,.62,['#ffd98a','#ffb45a','#ff9ad0','#a8f0e0'][g.choice(4,p=[.5,.25,.15,.1])])
        x+=w-.2
    paint(c,M,1.9,asp=.36,load=2.6,flow=1.57,jit=.12,den=1.8,follow=.7); soften(c,4.0,.45)
    T=Layer()
    for tx,ty,r in((3.5,8.2,2.3),(50.5,9.0,2.6)):
        for m in(-1,-.35,.35,1): T.line([(tx+m*r*.85,ty),(tx+m*r*1.0,2)],'#1a1440',.26)
        T.line([(tx-r,ty-2.6),(tx+r,ty-4.8)],'#1a1440',.16); T.rect(tx-r,ty,2*r,3.6,'#5a2f6a'); T.rect(tx-r,ty,.9,3.6,'#ff8ab0'); T.rect(tx+r-.6,ty,.6,3.6,'#2f2460'); T.poly([(tx-r-.3,ty+3.6),(tx+r+.3,ty+3.6),(tx,ty+5.6)],'#8f3f86'); T.line([(tx-r,ty+1.2),(tx+r,ty+1.2)],'#1a1440',.16); T.line([(tx-r,ty+2.4),(tx+r,ty+2.4)],'#1a1440',.16)
    T.rect(12.5,8.4,8.4,3.4,'#241a5a'); T.line([(13.2,9.0),(14.4,11.2),(15.6,9.0),(16.8,11.2),(18,9.0),(19.2,11.2),(20.2,9.0)],'#5ff5e0',.42); T.rect(-4,1.4,62,2.5,'#6a3a9a'); T.rect(-4,3.7,62,.5,'#ff7ac0'); paint(c,T,1.6,asp=.34,load=2.8,flow=1.4,jit=.16,den=1.9)
    cr=Layer(); cols=['#ff5fa8','#5ff0e0','#ffc84a','#8a6af0','#f0e8ff','#ff8a5a','#3a8fd0']; crowd(cr,-3,31,2.6,4.6,cols,g,k=.80,arms=.4); crowd(cr,45.5,57,2.6,4.6,cols,g,k=.75,arms=.4); crowd(cr,-3,30.5,1.4,4.0,cols,g,k=.95,arms=.35); paint(c,tint(cr,'#7a3fa8',.42),1.35,asp=.44,load=2.8,flow=1.45,jit=.3,var=.08,den=1.9,follow=.6)
    S=Layer(); BL=[]
    for x0,x1,y0,sag in((-4,18,13.2,2.4),(18,40,13.8,2.6),(38,58,13.4,2.4),(4,30,11.0,2.0)):
        t=np.linspace(0,1,20); p=[(x0+(x1-x0)*q,y0-sag*4*q*(1-q)) for q in t]; S.line(p,'#1a1440',.09)
        BL+=p[1::2]
    paint(c,S,.8,asp=.2,load=1.6,flow=0,jit=.1,den=1.6,passes=(1.,),edge=.2); GL=Layer(); [GL.glow(q[0],q[1]-.3,1.5,'#ffcf7a',.85) for q in BL]; im,al=GL.out(); c.C[:]=np.clip(c.C+im*al[...,None]*.55,0,1); q=np.array(BL); n=len(q); c.lay((q[:,0]-X0)*F,(Y1-q[:,1]+.3)*F,g.normal(0,.3,n),g.uniform(20,30,n),g.uniform(18,24,n),np.tile(hx('#fff0c4'),(n,1)),None,0,6.,0.,1); soften(c,2.4,.75)
    B=Layer(); B.poly(fl([(-12,-6),(70,-6),(70,40),(-12,40)]),'#3a2a86'); B.poly(fl([(-12,-6),(70,-6),(70,-1.5),(-12,-1.5)]),'#7a3a9a'); court_clip(B); B.poly(fl([(0,0),(46,0),(46,30),(0,30)]),'#4a34a0')
    for r,k in((36,'#ff5fa8'),(31,'#5ff0e0'),(26,'#ffc84a')): B.line(fl(arc(41,15,r,np.pi*.52,np.pi*1.48)),k,.45,.85)
    B.poly(fl(arc(41,15,21,np.pi*.5,np.pi*1.5)),'#8a3fae',.75); B.c.restore(); lines(B,'#bdfff0',.24,.95,key='#e0408f',ka=.8); B.glow(15,-.5,10,'#ff8ac8',.45); paint(c,floor_only(B),2.9,asp=.17,load=3.6,flow=floorflow,jit=.12,var=.08,hue=.03,den=1.9,passes=(1.,.6),dry=.3); patches(c,['#ff5fa8','#5ff0e0','#2a1f6a','#8a6af0','#ffc84a'],70,(-3,-4.5,57,1.6),3.6,seed=8,ang=(0,.06),asp=(.08,.17),mix=.45,cross=0,dry=(.5,.95)); L2=Layer(); lines(L2,'#d8fff6',.22,.95); paint(c,L2,1.9,asp=.12,load=3.,flow=floorflow,jit=.05,den=1.6,passes=(1.,),dry=.4,edge=.15); return c
def pier(): # The Long Pier: planks over open water, a slow wheel, striped stalls
    g=np.random.default_rng(9); c=new(24); L=Layer(); L.grad(6,20.5,[(0,'#ffe6b0'),(.25,'#ffd08a'),(.5,'#f5c0a0'),(.75,'#8fc0d0'),(1,'#4f8fc0')])
    for _ in range(16): x,y=g.uniform(-3,57),g.uniform(10.5,19); L.circ(x,y,g.uniform(2.5,6),['#fff4dc','#ffd8b0','#ffb890','#c8dce0'][g.integers(4)],.7,ry=g.uniform(.5,1.2))
    L.glow(47,9.5,10,'#fff6c8',.9); paint(c,L,4.2,asp=.34,load=3.2,flow=lambda x,y:.12*np.sin(x*.25),jit=.32,var=.05,hue=.03,den=1.8)
    M=Layer(); M.rect(-4,2,62,5.6,'#1f7f9a'); 
    for _ in range(120): x,y=g.uniform(-3,57),g.uniform(2.2,7.4); M.line([(x,y),(x+g.uniform(1,3.5),y+g.normal(0,.05))],['#2f9fb0','#176a86','#8fe0d8','#ffe0a0','#0f5878','#5fc8c8'][g.integers(6)],.32)
    M.poly([(43,7.6),(51,7.6),(49.5,2.2),(44.5,2.2)],'#ffeab8',.55); paint(c,M,2.6,asp=.22,load=2.8,flow=0,jit=.10,var=.08,den=1.8); soften(c,3.4,.5)
    T=Layer(); cx,cy,R=10.5,11.2,6.6; T.line([(cx,cy),(cx-3.6,2)],'#e8f0ec',.5); T.line([(cx,cy),(cx+3.6,2)],'#e8f0ec',.5); T.circ(cx,cy,R,'#f7f2e4',w=.42); T.circ(cx,cy,R*.86,'#e0503a',w=.22)
    for i in range(12): a=i/12*2*np.pi+.12; px,py=cx+R*np.cos(a),cy+R*np.sin(a); T.line([(cx,cy),(px,py)],'#f7f2e4',.17); T.circ(px,py-.55,.72,['#e8482a','#f7b52e','#1f8fa8','#f28aa0','#fff4dc','#2f5fae'][i%6])
    T.circ(cx,cy,.8,'#f7b52e'); paint(c,T,1.5,asp=.30,load=2.8,flow=0,jit=.14,den=2.1,follow=1.,edge=.15)
    Q=Layer()
    for x,k,w in((19.5,'#e0452a',7),(27.5,'#1f8fa8',6.2),(50,'#f0a02a',7.4),(-3.4,'#2f5fae',6.4)):
        Q.rect(x,1.6,w,4.8,'#7a4a3a',1,.8); Q.rect(x+.4,1.6,w-.8,2.0,'#f2dcb0')
        for i,xx in enumerate(np.linspace(x-.3,x+w+.3-.93*(w+.6)/7,7)): Q.poly([(xx+.3,8.0),(xx+.3+(w+.6)/7*.92,8.0),(xx+(w+.6)/7,5.9),(xx,5.9)],k if i%2==0 else '#fff6e2')
        Q.line([(x+w*.5,8),(x+w*.5,9.8)],'#fff6e2',.16); Q.poly([(x+w*.5,9.8),(x+w*.5+1.7,9.35),(x+w*.5,8.9)],k)
    paint(c,Q,1.6,asp=.36,load=2.8,flow=1.5,jit=.14,den=1.9)
    cr=Layer(); cols=['#e8562a','#fff0d2','#1f7f9a','#f7b52e','#f28aa0','#2f4f8f','#7ac0a0']; crowd(cr,-3,32,1.6,4.7,cols,g,k=.90,arms=.3); crowd(cr,46,57,1.6,4.7,cols,g,k=.88,arms=.3); paint(c,tint(cr,'#5a8f9a',.42),1.35,asp=.44,load=2.8,flow=1.45,jit=.3,var=.08,den=1.9,follow=.6)
    U=Layer()
    for x,y,s in((23,15.5,1.3),(28,17.2,1.),(35,15.9,1.2),(18.5,18,.9),(44,17.3,1.1),(39,18.3,.8)): U.line([(x-1.1*s,y+.45*s),(x-.4*s,y+.62*s),(x,y),(x+.45*s,y+.66*s),(x+1.2*s,y+.4*s)],'#ffffff',.34*s)
    paint(c,U,.9,asp=.34,load=3.,flow=0,jit=.1,den=1.8,passes=(1.,),edge=.2); soften(c,2.3,.75)
    B=Layer(); B.poly(fl([(-12,-6),(70,-6),(70,40),(-12,40)]),'#c98a5a')
    for i,y in enumerate(np.arange(-6,40,1.6)): B.poly(fl([(-12,y),(70,y),(70,y+1.45),(-12,y+1.45)]),['#d99a62','#c4824e','#e0ac74','#b8744a','#d08c58'][g.integers(5)])
    court_clip(B); B.poly(fl([(0,0),(46,0),(46,30),(0,30)]),'#2f9ab0',.62)
    for r in(38,32.5,27): 
        q=[(41+(r+1.2*np.sin(t*18))*np.cos(t),15+(r+1.2*np.sin(t*18))*np.sin(t)) for t in np.linspace(np.pi*.52,np.pi*1.48,90)]; B.line(fl(q),'#fff4dc',.42,.85)
    B.poly(fl(arc(41,15,21,np.pi*.5,np.pi*1.5)),'#1a5f86',.75); B.c.restore(); lines(B,'#fff6e2',.25,.95,key='#e8582c',ka=.9); paint(c,floor_only(B),2.9,asp=.17,load=3.6,flow=floorflow,jit=.08,var=.08,hue=.03,den=1.9,passes=(1.,.6),dry=.3); patches(c,['#ffd9a0','#1f8fa8','#e8582c','#8a4a2a'],70,(-3,-4.5,57,1.6),3.6,seed=8,ang=(0,.06),asp=(.08,.17),mix=.45,cross=0,dry=(.5,.95)); L2=Layer(); lines(L2,'#fff8ea',.22,.95); paint(c,L2,1.9,asp=.12,load=3.,flow=floorflow,jit=.05,den=1.6,passes=(1.,),dry=.4,edge=.15); return c
def aurora(): # Snow Day Court: northern lights over the shut school
    g=np.random.default_rng(11); c=new(25); L=Layer(); L.grad(4,20.5,[(0,'#9ad0e8'),(.2,'#5a9ad0'),(.5,'#2a5a9f'),(1,'#101f56')])
    for k,(col,y,a) in enumerate((('#5fffc0',15.6,.8),('#8af0ff',13.4,.6),('#b07aff',17.6,.65),('#5fffa0',11.9,.45))):
        xs=np.linspace(-4,58,60); m=y+1.5*np.sin(xs*.17+k*1.3)+.7*np.sin(xs*.41+k)
        for x,yy in zip(xs,m): L.line([(x,yy-.9),(x+.7,yy+2.4+1.2*np.sin(x*.9+k))],col,1.15,a*.55)
    paint(c,L,3.8,asp=.30,load=3.2,flow=lambda x,y:np.where(y>9,1.35+.2*np.sin(x*.3),0),jit=.20,var=.06,hue=.03,den=1.9,follow=.4); patches(c,['#baffdf','#c8a8ff','#7ae0ff'],60,(-3,11.5,57,18.5),4.2,seed=2,ang=(1.35,.12),asp=(.16,.3),mix=.42,cross=0)
    M=Layer()
    for x in np.arange(-4,60,1.7): h=g.uniform(5,8.6); x+=g.normal(0,.4); [M.poly([(x-(1.7-.5*j),3+h*.26*j),(x+(1.7-.5*j),3+h*.26*j),(x,3+h*(.26*j+.42))],['#1f4f6f','#2a6a7f','#183f62'][g.integers(3)]) or M.poly([(x-(1.0-.3*j),3+h*(.26*j+.17)),(x+.1,3+h*(.26*j+.40)),(x-.1,3+h*(.26*j+.20))],'#d8f0ff',.8) for j in range(3)]
    paint(c,M,2.2,asp=.34,load=2.8,flow=1.2,jit=.25,den=1.8); soften(c,3.2,.5)
    T=Layer(); T.rect(12,2,17,6.6,'#b8503f'); T.poly([(11.3,8.6),(29.7,8.6),(28.6,10.2),(12.4,10.2)],'#f0f8ff'); T.rect(18.6,8.6,3.8,3.4,'#b8503f'); T.poly([(18.1,12),(22.9,12),(20.5,14.1)],'#f0f8ff'); T.circ(20.5,10.5,.9,'#fff0c0')
    for xx in(13.1,16.0,23.2,26.1): T.rect(xx,5.3,1.8,2.3,'#ffd070'); T.line([(xx+.9,5.3),(xx+.9,7.6)],'#8a3a34',.16)
    for x,s in((-1,1.1),(6.5,1.35),(33.5,1.25),(47.5,1.2),(54,1.45)):
        for j in range(4): T.poly([(x-(2.3-.5*j)*s,2+2.2*j*s),(x+(2.3-.5*j)*s,2+2.2*j*s),(x,2+(2.2*j+3.6)*s)],['#1a5a5f','#237068','#154a55'][g.integers(3)]); T.poly([(x-(2.1-.5*j)*s,2+(2.2*j+.25)*s),(x-.1,2+(2.2*j+3.5)*s),(x+.25,2+(2.2*j+1.6)*s)],'#eef9ff',.92)
    paint(c,T,1.8,asp=.34,load=2.8,flow=1.3,jit=.2,den=1.9)
    N=Layer(); xs=np.linspace(-4,58,50); N.poly([(-4,.8)]+[(x,2.7+.55*np.sin(x*.5)+.35*np.sin(x*1.1+1)) for x in xs]+[(58,.8)],'#e8f4fd'); N.poly([(-4,.8)]+[(x,1.75+.3*np.sin(x*.7+2)) for x in xs]+[(58,.8)],'#b8d8f0')
    cr=Layer(); cols=['#e0244e','#ffc84a','#2f7fe0','#f3f8ff','#7a3fa0','#1fa08a','#ff7a4a']; crowd(cr,-3,31.5,2.6,4.6,cols,g,k=.90,arms=.35,hair=cols); crowd(cr,46,57,2.6,4.6,cols,g,k=.88,arms=.35,hair=cols); paint(c,tint(cr,'#5f8fc0',.42),1.35,asp=.44,load=2.8,flow=1.45,jit=.3,var=.08,den=1.9,follow=.6); paint(c,N,1.9,asp=.36,load=3.2,flow=0,jit=.22,var=.05,den=1.7); soften(c,2.3,.75)
    B=Layer(); B.poly(fl([(-12,-6),(70,-6),(70,40),(-12,40)]),'#dcecf8'); court_clip(B); B.poly(fl([(0,0),(46,0),(46,30),(0,30)]),'#8fc4e6')
    for a in np.arange(6)*np.pi/3+.26: B.line(fl([(15,15),(15+11*np.cos(a),15+11*np.sin(a))]),'#ffffff',.42,.9); [B.line(fl([(15+r*np.cos(a),15+r*np.sin(a)),(15+(r+2.6)*np.cos(a+d),15+(r+2.6)*np.sin(a+d))]),'#ffffff',.32,.9) for r in(5,8) for d in(.32,-.32)]
    B.poly(fl(arc(41,15,21,np.pi*.5,np.pi*1.5)),'#4f94cf',.75); B.c.restore(); lines(B,'#ffffff',.25,.95,key='#d8274e',ka=.85); B.glow(14,-.6,11,'#8affd0',.35); paint(c,floor_only(B),2.9,asp=.17,load=3.6,flow=floorflow,jit=.12,var=.05,hue=.03,den=1.9,passes=(1.,.6),dry=.3); patches(c,['#ffffff','#5fd0e0','#d8274e','#a8c8ff','#2f6fb8'],70,(-3,-4.5,57,1.6),3.6,seed=8,ang=(0,.06),asp=(.08,.17),mix=.45,cross=0,dry=(.5,.95)); L2=Layer(); lines(L2,'#ffffff',.22,.95); paint(c,L2,1.9,asp=.12,load=3.,flow=floorflow,jit=.05,den=1.6,passes=(1.,),dry=.4,edge=.15)
    s=np.random.default_rng(4); n=420; sz=s.uniform(3,11,n); c.lay(s.uniform(0,W,n),s.uniform(0,H*.86,n),s.uniform(-.5,.5,n),sz*1.3,sz,np.full((n,3),.97),None,0,2.2,0.,1); return c
P=dict(yard=yard,palm=palm,roof=roof,pier=pier,aurora=aurora)
if __name__=='__main__':
    for k in(sys.argv[1].split(',') if len(sys.argv)>1 else P): t=time.time(); c=P[k](); done(c,k); print(k,round(time.time()-t,1),flush=True)
