import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""The courts. Each is drawn as rough color layers, back to front, then painted with a knife: the farther the layer, the broader and softer the strokes."""
import cairocffi as cairo,math,sys,time
from impasto import *
F=44; X0,X1,Y0,Y1=-3.,57.,-4.5,20.; W,H=int((X1-X0)*F),int((Y1-Y0)*F)
rgb=lambda s,k=1.:tuple(np.clip(hx(s)*k,0,1))
def mixc(a,b,t): return hx(a)*(1-t)+hx(b)*t
class Layer:
    """a loose color sketch in feet; y goes up"""
    def __init__(s): s.sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); s.c=cairo.Context(s.sf); s.c.scale(F,-F); s.c.translate(-X0,-Y1); s.c.set_line_cap(cairo.LINE_CAP_ROUND); s.c.set_line_join(cairo.LINE_JOIN_ROUND)
    def col(s,c,a=1.,k=1.): c=rgb(c,k) if isinstance(c,str) else tuple(np.clip(np.array(c)*k,0,1)); s.c.set_source_rgba(*[float(v) for v in c],a)
    def poly(s,p,c,a=1.,k=1.,close=True,w=None): 
        s.c.move_to(*p[0]); [s.c.line_to(*q) for q in p[1:]]; close and s.c.close_path(); s.col(c,a,k)
        if w: s.c.set_line_width(w); s.c.stroke()
        else: s.c.fill()
    def rect(s,x,y,w,h,c,a=1.,k=1.): s.poly([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],c,a,k)
    def circ(s,x,y,r,c,a=1.,k=1.,ry=None,w=None):
        t=np.linspace(0,2*np.pi,40); s.poly([(x+r*np.cos(q),y+(ry or r)*np.sin(q)) for q in t],c,a,k,w=w)
    def line(s,p,c,w,a=1.,k=1.): s.poly(p,c,a,k,close=False,w=w)
    def grad(s,y0,y1,stops):
        g=cairo.LinearGradient(0,y0,0,y1); [g.add_color_stop_rgba(t,*[float(v) for v in rgb(c)],1) for t,c in stops]; s.c.set_source(g); s.c.rectangle(X0-1,y0,X1-X0+2,y1-y0); s.c.fill()
    def glow(s,x,y,r,c,a=.8):
        g=cairo.RadialGradient(x,y,0,x,y,r); q=[float(v) for v in rgb(c)]; g.add_color_stop_rgba(0,*q,a); g.add_color_stop_rgba(1,*q,0); s.c.set_source(g); s.c.arc(x,y,r,0,7); s.c.fill()
    def out(s): a=np.ndarray((H,W,4),np.uint8,bytes(s.sf.get_data())).astype(np.float32)/255; al=a[:,:,3]; return np.where(al[...,None]>.004,a[:,:,2::-1]/np.maximum(al,.004)[...,None],0),al
def gs(im,s): return cv2.GaussianBlur(im,(0,0),max(.6,s))
def paint(c,ly,L,asp=.32,load=2.6,flow=0.,jit=.30,var=.07,hue=.03,den=1.5,passes=(1.,.62),dry=.28,follow=.8,mask=None,edge=.35,under=None):
    im,al=ly.out() if isinstance(ly,Layer) else ly; im,al=im.astype(np.float32),al.astype(np.float32); g=c.g; al=al if mask is None else al*mask; px=L*F
    if al.max()<=0: return
    if under is None: under=.92 if edge>.3 else 0.
    if under: q=px*.30; w0=np.maximum(gs(al,q),.02); u=(gs(al,2.)*under)[...,None]; c.C[:]=c.C*(1-u)+gs(im*al[...,None],q)/w0[...,None]*.92*u; c.H[:]*=(1-.6*u[...,0])
    for pi,sc in enumerate(passes):
        s=px*sc*.10; wa=np.maximum(gs(al,s),.02); I=gs(im*al[...,None],s)/wa[...,None]; lum=I@np.array([.3,.59,.11],np.float32); gx,gy=cv2.Sobel(lum,5,1,0,ksize=3),cv2.Sobel(lum,5,0,1,ksize=3); f=lambda q:gs(q,px*.16); A,D,E=f(gx*gx),f(gx*gy),f(gy*gy); th=.5*np.arctan2(2*D,A-E)+np.pi/2; co=np.sqrt((A-E)**2+4*D*D)/(A+E+1e-6)*np.clip(np.sqrt(A+E)*22,0,1)
        ln0=px*sc; wd0=ln0*asp; p=den/(ln0*wd0*.55); Y,X=np.where(g.random(al.shape)<p*al); n=len(Y); o=g.permutation(n); Y,X=Y[o],X[o]; fl=flow(X/F+X0,Y1-Y/F) if callable(flow) else np.full(n,float(flow)); t=th[Y,X]; dd=(t-fl+np.pi/2)%np.pi-np.pi/2; ang=fl+dd*co[Y,X]*follow+g.normal(0,jit,n); ln=ln0*g.uniform(.6,1.35,n); wd=wd0*g.uniform(.6,1.3,n)
        for e in(-.42,.42): # don't smear far past the shape's own edge
            xx=np.clip((X+np.cos(ang)*ln*e).astype(int),0,W-1); yy=np.clip((Y+np.sin(ang)*ln*e).astype(int),0,H-1); bad=al[yy,xx]<edge; ln=np.where(bad,ln*.6,ln); wd=np.where(bad,wd*.8,wd)
        C0=I[Y,X]*(1+g.normal(0,var,(n,1)))+g.normal(0,1,(n,1))*np.array([hue,0,-hue]); x2=np.clip((X-np.sin(ang)*wd*.6+np.cos(ang)*ln*.3).astype(int),0,W-1); y2=np.clip((Y+np.cos(ang)*wd*.6+np.sin(ang)*ln*.3).astype(int),0,H-1); C1=I[y2,x2]*(1+g.normal(0,var*1.6,(n,1))); c.lay(X.astype(np.float32),Y.astype(np.float32),ang,ln,wd,C0,C1,g.normal(0,.16,n),load*g.uniform(.6,1.4,n),np.clip(dry+g.normal(0,.12,n),0,1))
def soften(c,s,flat=.5): c.C[:]=gs(c.C,s); c.H[:]=gs(c.H,s*.6)*flat
sy=lambda y:115./(130.-y); fx_=lambda x,y:27+(np.asarray(x,float)-27)*sy(np.asarray(y,float)); fy_=lambda y:20-20*sy(np.asarray(y,float))
FLOOR=None
def floor_only(ly,yb=-6.):
    im,al=ly.out(); m=np.zeros((H,W),np.float32); m[int((Y1-float(fy_(yb)))*F):]=1; return im,al*m
def court_clip(ly):
    ly.c.save(); ly.c.new_path(); p=[(float(fx_(x,y)),float(fy_(y))) for x,y in((0,0),(46,0),(46,30),(0,30))]; ly.c.move_to(*p[0]); [ly.c.line_to(*q) for q in p[1:]]; ly.c.close_path(); ly.c.clip()
def fl(pts): return [(float(fx_(x,y)),float(fy_(y))) for x,y in pts]
def arc(cx,cy,r,a0,a1,n=60): t=np.linspace(a0,a1,n); return [(cx+r*np.cos(q),cy+r*np.sin(q)) for q in t]
def lines(ly,c,w=.22,a=1.,key=None,ka=.6):
    if key: ly.poly(fl([(28,9),(46,9),(46,21),(28,21)]),key,ka)
    ly.line(fl([(46,9),(28,9),(28,21),(46,21)]),c,w,a); ly.line(fl(arc(28,15,6,np.pi*.5,np.pi*1.5)),c,w,a); q=math.asin(13/21.); ly.line(fl([(46,2),(41-0,2)]+arc(41,15,21,-np.pi/2-(np.pi/2-math.acos(0))+math.acos(13/21.)*-1+0,0,1)[:0]+[(41+21*np.cos(t),15+21*np.sin(t)) for t in np.linspace(-np.pi+q+0,-np.pi-q,50)]+[(46,28)]),c,w,a); ly.line(fl([(46,0),(0,0),(0,30),(46,30),(46,0)]),c,w*1.1,a)
SK=['#6a3b24','#8f5533','#c88a5e','#e0ae88','#4d2a1a','#b07549','#d9a676']
def crowd(ly,x0,x1,y,h,cols,g,n=None,k=1.,arms=.3,sit=False,hair=('#1a1214','#3a2218','#6a4a2a','#b88a4a','#20181c')):
    w=h*.40; xs=np.arange(x0,x1,w*.66); xs=xs+g.normal(0,w*.22,len(xs)); xs=xs[g.permutation(len(xs))]
    for x in xs:
        hh=h*g.uniform(.78,1.12); s=cols[g.integers(len(cols))]; sk=SK[g.integers(len(SK))]; b=y+g.normal(0,h*.02); top=b+hh*.80
        if g.random()<arms:
            for m in(-1,1): 
                if g.random()<.75: ly.line([(x+m*w*.32,top-hh*.08),(x+m*w*(.55+.3*g.random()),top+hh*g.uniform(.12,.38))],sk,w*.20,1,k)
        ly.poly([(x-w*.46,b),(x+w*.46,b),(x+w*.40,top-hh*.06),(x+w*.18,top),(x-w*.18,top),(x-w*.40,top-hh*.06)],s,1,k); ly.circ(x,top+hh*.09,w*.25,sk,1,k,ry=hh*.092); ly.circ(x+g.normal(0,.03)*w,top+hh*.145,w*.26,hair[g.integers(len(hair))],1,k,ry=hh*.062)
def patches(c,cols,n,box,L,load=3.,seed=1,ang=(0,.35),asp=(.30,.55),mix=.62,cross=.25,dry=(.25,.8)):
    """slabs of color dragged over what is already there, so they pick some of it up"""
    g=np.random.default_rng(seed); x=(g.uniform(box[0],box[2],n)-X0)*F; y=(Y1-g.uniform(box[1],box[3],n))*F; ln=L*F*g.uniform(.5,1.5,n); P=np.array([hx(s) for s in cols]); i=g.integers(0,len(P),n); S=gs(c.C,L*F*.10); loc=S[np.clip(y.astype(int),0,H-1),np.clip(x.astype(int),0,W-1)]; k=np.clip(g.normal(mix,.18,(n,1)),.1,1); c0=loc*(1-k)+P[i]*k; c1=loc*(1-k*.45)+P[i]*k*.45
    c.lay(x.astype(np.float32),y.astype(np.float32),np.where(g.random(n)<cross,np.pi/2,0)+ang[0]+g.normal(0,ang[1],n),ln,ln*g.uniform(*asp,n),c0*(1+g.normal(0,.08,(n,1))),c1,g.normal(0,.14,n),load*g.uniform(.6,1.4,n),g.uniform(*dry,n))
def tint(ly,col,k):
    im,al=ly.out(); l=(im@np.array([.3,.59,.11]))[...,None]; q=hx(col); return im*(1-k)+(q*(.45+1.1*l))*k,al
def new(seed): c=Canvas(W,H,seed); c.u=1.; c.C[:]=np.array([.35,.25,.25]); return c
GRADE=dict(yard=('#5a2430',.24,.88),palm=('#d88a80',.14,.94),roof=('#5a3a9a',.16,.96),pier=('#a8b8b0',.16,.95),aurora=('#6a9ac0',.16,.95)) # haze, how much, how bright: the scenery steps back so the players step forward
def done(c,name,rel=None,amt=.32,spec=.20):
    hz,kz,br=GRADE[name]; Y=np.linspace(Y1,Y0,H); far=np.clip((Y-1.6)/1.2,0,1)*np.interp(Y,[2,9,20],[1,1,.55]); far=np.repeat(far.astype(np.float32)[:,None],W,1)[...,None]; l=(c.C@np.array([.3,.59,.11]))[...,None]; q=c.C*(1-.22*far)+l*.22*far; q=q*(1-kz*far)+hx(hz)*kz*far; c.C[:]=q*(1-(1-br)*far)
    yy=np.linspace(Y1,Y0,H)[:,None]; K=np.repeat(np.interp(yy,[-4.5,1,6,20],[1.,.9,.62,.5]).astype(np.float32),W,1) if rel is None else rel; o=c.finish(K,amt=amt,spec=spec); cv2.imwrite(HERE+f'work/{name}.png',(np.clip(o,0,1)[:,:,::-1]*255).astype(np.uint8)); return o
floorflow=lambda x,y:np.arctan2(-(-.0),1)*np.ones_like(x)+np.clip((x-27)*.004,-.12,.12)
