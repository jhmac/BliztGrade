import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Paints each person's skin as an oil portrait: warm forehead, red cheeks, nose and ears, cool jaw and eye sockets, brushed along the form."""
import sys,json,cv2,os; from hair import *; from build import INM
C_=json.load(open(HERE+'bodies.json')); S=1024
hexc=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],np.float32)/255
u=(np.arange(S)+.5)/S; v=(np.arange(S)+.5)/S; U,Vv=np.meshgrid(u,v); q=U-.5; TH=np.where(np.abs(q)<.40,q/.40*80,np.sign(q)*(80+(np.abs(q)-.40)/.10*100)); Y=5.86-Vv*.98
def grid():
    f=HERE+'work/grid.npz'
    if os.path.exists(f): return np.load(f)
    s=2; a=np.radians(TH[::s,::s]).ravel(); yy=Y[::s,::s].ravel(); n=len(a); d=np.c_[np.sin(a),0*a,np.cos(a)]; o=np.c_[0*a,yy,np.full(n,ZC)]+d*1.2; loc,ri,ti=FR.intersects_location(o,-d,multiple_hits=False); X=np.zeros((n,3)); X[ri]=loc; B=np.zeros((n,3)); B[ri]=trimesh.triangles.points_to_barycentric(RB[FB[ti]],loc); T=np.zeros(n,int); T[ri]=ti; g=dict(X=X.reshape(S//s,S//s,3).astype(np.float32),B=B.reshape(S//s,S//s,3).astype(np.float32),T=T.reshape(S//s,S//s)); np.savez(f,**g); return g
G=grid(); up=lambda a: cv2.resize(a.astype(np.float32),(S,S),interpolation=cv2.INTER_LINEAR); PX,PY,PZ=[up(G['X'][:,:,i]) for i in range(3)]
def vmask(t,p=1.):                                   # a soft mask from the points a shape target moves most
    m=np.zeros(NV)
    for n in t: i,d=target(n); e=np.linalg.norm(d,axis=1); m[i]=np.maximum(m[i],e/e.max())
    return up(np.einsum('ijk,ijk->ij',G['B'],m[FB[G['T']]]))**p
EARS=vmask(['ears/l-ear-scale-incr','ears/r-ear-scale-incr'],.5); UL=vmask(['mouth/mouth-upperlip-volume-incr']); LL=vmask(['mouth/mouth-lowerlip-volume-incr'])
gs=lambda cx,cy,rx,ry: np.exp(-(((np.abs(PX)-cx) if cx else PX)/rx)**2-((PY-cy)/ry)**2)*(PZ>.12)
st=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# brush direction on the canvas: around the eyes and mouth, down the nose, along the jaw
def field():
    H=np.zeros((S,S),np.float32)
    for m in(1,-1): H+=np.exp(-((PX-m*.115)/.10)**2-((PY-5.395)/.075)**2)
    H+=1.1*np.exp(-(PX/.13)**2-((PY-5.15)/.085)**2)+.8*np.exp(-(PX/.035)**2-((PY-5.33)/.12)**2); r=np.exp(-((TH/60)**2+((PY-5.36)/.40)**2)); H=cv2.GaussianBlur((H+.5*r).astype(np.float32),(0,0),5); gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=5); gy=cv2.Sobel(H,cv2.CV_32F,0,1,ksize=5); l=np.hypot(gx,gy)+1e-7; return (-gy/l).astype(np.float32),(gx/l).astype(np.float32)
FX,FY=field(); xx,yy=np.meshgrid(np.arange(S,dtype=np.float32),np.arange(S,dtype=np.float32))
def brushed(seed,cell,length):                       # noise pulled along the brush direction
    g=np.random.default_rng(seed); n=cv2.resize(g.normal(0,1,(S//cell,S//cell,3)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC); a=n.copy(); w=1.
    for sg in(1,-1):
        X=xx.copy();Y_=yy.copy()
        for i in range(length): fx=cv2.remap(FX,X,Y_,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); fy=cv2.remap(FY,X,Y_,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); X=X+sg*fx*2.2; Y_=Y_+sg*fy*2.2; a+=cv2.remap(n,X,Y_,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*(1-i/length); w+=1-i/length
    a/=np.sqrt(w)*.9; return a/a.std()
N1=brushed(3,3,11); N2=brushed(8,9,26); N3=brushed(12,34,20)
FXY=lambda pts: np.array([[ (lambda th:(.5+np.clip(th/80*.40,-.5,.5)))(np.degrees(np.arctan2(p[0],zat(p[0],p[1])-ZC)))*S, (5.86-p[1])/.98*S] for p in pts],np.float32)
_fp=cKDTree(np.c_[PX[::4,::4].ravel(),PY[::4,::4].ravel()][(PZ[::4,::4]>.25).ravel()]); _fz=PZ[::4,::4].ravel()[(PZ[::4,::4]>.25).ravel()]
def zat(a,b): d,i=_fp.query([a,b],k=6); return _fz[i].max()
def spline(p,n=24):
    p=np.asarray(p,float); t=np.linspace(0,len(p)-1,n); i=np.clip(t.astype(int),0,len(p)-2); f=(t-i)[:,None]; P=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); a,b,c,d=P[i],P[i+1],P[i+2],P[i+3]; return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f**2+(-a+3*b-3*c+d)*f**3)
SKIN_=dict(hallie='#e0b094',mika='#d9a676',books='#dda482',tater='#dba07a',ledge='#cf9468',slush='#c98f66',drift='#d49c76',pike='#cf8b68',salty='#dc8f6c',fig='#d69a76')
for k_,v_ in SKIN_.items(): C_[k_]['skin']=v_
BROW=dict(dune='#7a5426',amara='#2a1610',feather='#1c1014',slush='#2a1c18',flurry='#6a625e',nana='#a8a29c',salty='#8a5a26',beak='#6a2814',pike='#5a4a40'); BW=dict(mika=(15,.006),sash=(17,.009),hallie=(15,.007),pogo=(18,.008),nana=(15,.008),flurry=(16,.010),feather=(19,.008),beak=(19,.008),zuri=(17,.008),amara=(16,.009),juno=(25,.004),dune=(24,.004))
def paint(id):
    k=C_[id]; sk=hexc(k['skin']); lum=float(sk@[.3,.59,.11]); dk=np.clip((.55-lum)/.35,0,1); im=np.tile(sk,(S,S,1)).astype(np.float32); male=json.loads(json.dumps(k)).get('_',0)
    def lay(c,m): nonlocal im; m=np.clip(m,0,1)[...,None]; im=im*(1-m)+np.asarray(c,np.float32)*m
    mix=lambda a,b,t: a*(1-t)+np.asarray(b,np.float32)*t
    warm=mix(sk,[1.,.78,.36],.34); red=mix(sk,[.86,.20,.12],.42-.10*dk); cool=mix(sk,[.22,.46,.44],.30); vio=mix(sk,[.28,.16,.42],.36); deep=mix(sk,[.16,.03,.10],.62); hi=mix(sk,[1.,.90,.66],.40)
    lay(warm,.75*st(5.46,5.58,PY)*(PZ>.0)); bl=k.get('blush',0); lay(red,(.26+.30*bl)*gs(.165,5.275,.085,.062)); lay(red,(.55+(.4 if k.get('redNose') else 0))*gs(0,5.285,.052,.055)); lay(red,.55*EARS); lay(cool,.62*st(5.18,5.08,PY)*st(4.98,5.04,PY)*(PZ>.05)); lay(cool,.62*gs(.205,5.185,.06,.075)); lay(vio,.72*gs(.108,5.412,.066,.040)); lay(deep,.55*gs(.056,5.405,.020,.034)); lay(vio,.55*gs(.047,5.325,.014,.060)); lay(deep,.50*gs(.040,5.262,.020,.014)); lay(deep,.60*gs(0,5.232,.040,.010)); lay(cool,.40*gs(.235,5.45,.06,.07)); lay(hi,.80*gs(0,5.36,.013,.085)); lay(hi,.75*gs(0,5.292,.018,.016)); lay(hi,.55*gs(0,5.56,.11,.045)); lay(hi,.60*gs(.150,5.318,.050,.018)); lay(deep,.62*gs(0,5.098,.055,.013)); lay(hi,.30*gs(0,5.055,.035,.022)); lay(vio,.35*gs(0,5.205,.022,.018))
    if k.get('vitiligo'):
        pale=mix(sk,[.96,.72,.56],.58); n=cv2.GaussianBlur(N3[:,:,0],(0,0),5); e=lambda f: st(-.05,.05,f+n*.10); lay(pale,e(1-np.hypot((PX+.125)/.070,(PY-5.365)/.060))); lay(pale,e(1-np.hypot((PX-.05)/.085,(PY-5.10)/.070))); lay(pale,e(.8-np.hypot((PX-.13)/.05,(PY-5.56)/.05)))
    # brushwork: value, then warm against cool
    im*=1+(N1.mean(2)*.012+N2[:,:,0]*.016)[...,None]; t=N2[:,:,1]*.014+N3[:,:,1]*.016; im[:,:,0]*=1+t; im[:,:,2]*=1-t*1.3; im[:,:,1]*=1+N3[:,:,2]*.018
    # lips
    lc=hexc(k['lipC']) if k.get('lipC') else mix(sk,[.66,.16,.18],.40); full=np.clip(k['head'].get('lips',1),.8,1.7) if k.get('head') else 1; a=st(.17,.36,UL)*(PZ>.3); b=st(.17,.36,LL)*(PZ>.3); s=.92 if k.get('lipC') else .70; lay(mix(lc,[.2,0,.05],.40),a*s); lay(lc,b*s); lay(mix(lc,[1,.86,.78],.40),b*gs(0,5.138,.040,.007)*.8)
    def line(pts,w,c,al=1.,tp=.25,both=False):
        for m in((1,-1) if both else (1,)):
            P=FXY(spline([[p[0]*m,p[1]] for p in pts])); M=np.zeros((S,S),np.uint8); n=len(P)
            for i in range(n-1): t=i/(n-2); ww=w*(tp+(1-tp)*np.sin(np.pi*min(1,max(0,t)))**.7); cv2.line(M,tuple(np.round(P[i]*16).astype(int).tolist()),tuple(np.round(P[i+1]*16).astype(int).tolist()),255,max(1,int(round(ww))),cv2.LINE_AA,4)
            lay(c,cv2.GaussianBlur(M,(0,0),.9).astype(np.float32)/255*al)
    ink=np.array([.09,.04,.12]); soft_=mix(deep,[.20,.05,.08],.45); ln=mix(deep,[.05,.10,.14],.35)
    line([[-.080,5.158],[-.03,5.1545],[0,5.1525],[.03,5.1545],[.080,5.158]],4.5,soft_,.85)
    # eyes as a painter blocks them in: a shaded socket and one dark lash line, nothing drawn around it
    sock=mix(deep,[.10,.03,.06],.35)
    lay(sock,.60*gs(.112,5.432,.070,.024)); lay(sock,.38*gs(.112,5.392,.066,.026))
    line([[.056,5.394],[.085,5.415],[.115,5.421],[.150,5.410],[.184,5.390]],9,mix(ink,sk,.12),.88,.45,True)
    # full, soft brows
    hc=hexc(BROW.get(id) or k['hc']); g_=np.random.default_rng(8)
    for m in(1,-1):
        w_,ar=BW.get(id,(22,.006)); line([[m*.040,5.449],[m*.085,5.461+ar*.4],[m*.135,5.466+ar],[m*.192,5.446]],w_,mix(hc,sk,.20),.85,.45)
        for _ in range(26): x_=g_.uniform(.045,.180); y_=np.interp(x_,[.04,.085,.135,.192],[5.449,5.461+ar*.4,5.466+ar,5.446])+g_.normal(0,.0035); line([[m*x_,y_-.004],[m*(x_+.010),y_+.002],[m*(x_+.020),y_+.003]],4,hc,.55,.4)
    # shadows of a beard
    fb=np.where(True,0,0).astype(np.float32); A=np.abs(TH); upl=np.interp(A,[0,12,24,36,50,64,74,82],[5.24,5.225,5.160,5.150,5.185,5.28,5.40,5.35]); fz=np.minimum.reduce([upl-PY,(np.hypot(PX/.088,(PY-5.153)/.036)-1)*.09,PY-4.985,(84-A)*.01]); fm=st(-.004,.030,fz); hh=hexc(k.get('fhc') or k['hc'])
    if k.get('scruff'): g=np.random.default_rng(4); d=cv2.GaussianBlur((g.random((S,S))>.80).astype(np.float32),(0,0),.8); lay(mix(hh,cool,.35),fm*k['scruff']*(.42+.9*d*.5)); 
    if k.get('beard') or k.get('goatee') or k.get('chops'): lay(mix(hh,sk,.3),fm*(.75 if k.get('beard') else .0))
    age=k.get('age',0)
    if age:
        for j,yy_ in enumerate((5.535,5.565,5.595)): line([[-.13+.02*j,yy_-.006],[-.05,yy_+.006],[.05,yy_+.004],[.13-.02*j,yy_-.006]],4,ln,.50*age)
        for d in(-.022,0,.022): line([[.196,5.396+d*.4],[.215,5.394+d],[.236,5.392+d*1.8]],3,ln,.55*age,.5,True)
        line([[.052,5.262],[.085,5.225],[.108,5.175],[.110,5.13]],7,ln,.55*age,.3,True); line([[.100,5.115],[.106,5.085],[.098,5.055]],5,ln,.45*age,.3,True); line([[.018,5.468],[.013,5.445],[.016,5.42]],4,ln,.4*age,.4,True)
    if k.get('freckles'):
        g=np.random.default_rng(6); M=np.zeros((S,S),np.uint8)
        for _ in range(60): a_=g.normal(0,.115); b_=5.292+g.normal(0,.030)-abs(a_)*.05; P=FXY([[a_,b_]])[0]; cv2.circle(M,tuple(np.round(P*16).astype(int).tolist()),int(16*g.uniform(1.6,3.8)),int(g.uniform(120,255)),-1,cv2.LINE_AA,4)
        lay(mix(sk,[.60,.24,.08],.62),M.astype(np.float32)/255*.45)
    if 0: P=FXY([[.10,5.205]])[0]; M=np.zeros((S,S),np.uint8); cv2.circle(M,tuple(P.astype(int).tolist()),5,255,-1,cv2.LINE_AA); lay(ink,M/255.*.9)
    if 0: line([[.150,5.52],[.162,5.47],[.158,5.43]],6,mix(sk,[1,.80,.72],.55),.9,.5); line([[.165,5.34],[.172,5.30],[.168,5.26]],6,mix(sk,[1,.80,.72],.55),.9,.5)
    if 0: line([[0,5.085],[.002,5.062],[0,5.040]],6,ln,.7,.5)
    if k.get('bandage'): lay([.96,.80,.62],st(1.05,.98,np.maximum(np.abs(PX)/.075,np.abs(PY-5.335+PX*.08)/.017))*(PZ>.3)); lay([.85,.62,.46],st(1.05,.98,np.maximum(np.abs(PX)/.020,np.abs(PY-5.335+PX*.08)/.012))*(PZ>.3))
    # scalp colour where hair grows
    hl=PY-np.interp(A,HL[:,0],HL[:,1]); hs=hexc(k['hc'])*.62
    if k['hair'] not in('bald','hijab'): m=st(-.012,.028,hl); m=m*(1-EARS*.9) if k['hair']!='horseshoe' else m*st(5.60,5.55,PY); lay(hs,m*.92)
    elif k['hair']=='bald': lay(cool,st(-.02,.05,hl)*.35*(A>40))
    im=np.clip(im,0,1); return cv2.cvtColor((im*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR)
if __name__=='__main__':
    ids=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else list(C_); T=[]
    for id in ids: im=paint(id); cv2.imwrite(OUT+id+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,88]); T.append(cv2.resize(im,(420,420),interpolation=cv2.INTER_AREA))
    while len(T)%6: T.append(np.zeros_like(T[0]))
    cv2.imwrite('faces.png',np.vstack([np.hstack(T[i:i+6]) for i in range(0,len(T),6)])); print(sum(os.path.getsize(OUT+i+'.webp') for i in ids)/1e6,'MB')
