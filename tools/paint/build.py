import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Builds the 24 people of Chalk Court: body, clothes, hair, gear, skin texture, brush directions. Writes one small file per person.
   Anatomy: MakeHuman base mesh and shape targets (CC0). Everything else is made here."""
import sys,json,time,pickle,zlib,base64,os,fast_simplification
from hair import *; from cast import make; from hero import hero,params
OLD,OB=pickle.load(__import__('lzma').open(HERE+'gear.pkl.xz')); CAST=json.load(open(HERE+'bodies.json')); OUT=HERE+'../../public/court/people/'; os.makedirs(OUT,exist_ok=True)
SKIN,FACE,TOP,SHORT,SOCK,SHOE,SOLE,LACE,HAIR,EYE,DARK,TEETH,TEE_,PANTS,OUTER,HAT,ACC,BEARD,METAL,PHONES,BAND,MOUTH,WRIST,KNEE=range(24)
J_=lambda n: joint(RB,n+'____head')
sh,el,wr=J_('upperarm01.L'),J_('lowerarm01.L'),J_('wrist.L'); hp_,kn,an=J_('upperleg01.L'),J_('lowerleg01.L'),J_('foot.L')
def seg(p,a,b): d=b-a; return ((p-a)@d)/(d@d)
M=RB*[1,1,1]; M=np.c_[ax,y,z]; low=wsum(['fore','hand']); ARM=np.where(low>.5,.5+.5*seg(M,el,wr),.5*seg(M,sh,el)); LEG=np.where(y<kn[1],.5+.5*seg(M,kn,an),.5*seg(M,hp_,kn))
isarm=(ax>.40)&(warm>.35)&body; isleg=(y<2.9)&body&(ax<.95)
# patterns for everything worn over the body
C1=lambda f,s=1: Cut(FB,np.where(body,f,-1)).sub(s)
lim2=limit+.045
TEE2=C1(np.minimum.reduce([np.where(ax>.40,.27-ARM,1.),ax-(limit-.13),y-3.95,4.95-y,np.where(y<4.25,.70-ax,1)]))
PANT=C1(np.minimum.reduce([3.30-y,y-.30,.95-ax]),0)
VEST=C1(np.minimum.reduce([lim2-ax,y-3.02,neckline(.22,5.06,.26,.14),np.where(z>.2,ax-.055,1.)]))
COAT=C1(np.minimum.reduce([lim2-ax,y-2.90,neckline(.22,5.06,.30,.14),np.where(z>.2,ax-.10,1.)]))
SOCK1=C1(np.minimum.reduce([.92-y,y-.24]),0); SOCK2=C1(np.minimum.reduce([1.34-y,y-.24]),0); WR=C1(np.where((x<0)&isarm,np.minimum(ARM-.80,.965-ARM),-1),1); KN=C1(np.where((x>0)&(y<2.2),np.minimum(1.80-y,y-1.33),-1),1)
BANDC=Cut(FB,mask(np.minimum(.036-np.abs(y-(5.605-.16*(ZC+.3-z))),1.))).sub(1)
# inside of the mouth: skin that sits well behind the lips
hf=(W0[:,BI['head']]>.8)&body; cand=np.where(hf&(ax<.115)&(y>5.078)&(y<5.23)&(z>.18)&(z<.53))[0]; fr,frb=front(np.c_[x[cand],y[cand]]); zf=np.einsum('ij,ij->i',frb,z[fr]); INM=np.zeros(NV,bool); INM[cand[zf-z[cand]>.018]]=True
NAMES=['SKIN','FACE','TOP','SHORT','SOCK','SHOE','SOLE','LACE','HAIR','EYE','DARK','TEETH','TEE','PANTS','OUTER','HAT','ACC','BEARD','METAL','PHONES','BAND','MOUTH','WRIST','KNEE']
BUDGET={SOCK:900,HAT:1500,ACC:1100,SKIN:5200}
def slim(p,t):                                    # fewer triangles, same shape; every value is carried over from the nearest old point
    P,F=p['P'],p['F']
    if len(F)<=t: return p
    N=p['N'] if p['N'] is not None else normals(P,F); q,f=fast_simplification.simplify(P.astype(np.float32),F.astype(np.int32),target_reduction=1-t/len(F),agg=3); q=q.astype(float); d,i=cKDTree(P).query(q,k=3); w=1/(d+1e-4); w/=w.sum(1,keepdims=True); g=lambda A: np.einsum('ij,ij...->i...',w,A[i]); u=np.unique(f); m=np.full(len(q),-1); m[u]=np.arange(len(u))
    return dict(P=q[u],F=m[f],W=ow(g(p['W']))[u],R=p['R'][i[:,0]][u],uv=g(p['uv'])[u],trim=g(p['trim'])[u],flow=nz(g(p['flow']))[u],N=nz(g(N))[u])
def ow(W): W=np.asarray(W); return W/np.maximum(W.sum(1,keepdims=True),1e-9)
def bone(n,name): W=np.zeros((n,len(BONES))); W[:,BI[name]]=1; return W
def flow_face(N):
    """strokes circle the eyes and mouth, run down the nose, and follow the jaw, the way a portrait is built up"""
    X,Y=RB[:,0],RB[:,1]; G=np.zeros((NV,3)); 
    def bump(cx,cy,rx,ry,a): e=a*np.exp(-(((X-cx)/rx)**2+((Y-cy)/ry)**2)); G[:,0]+=-2*(X-cx)/rx**2*e; G[:,1]+=-2*(Y-cy)/ry**2*e
    for m in(1,-1): bump(m*.115,5.395,.10,.075,1.)
    bump(0,5.15,.13,.085,1.1); bump(0,5.33,.035,.12,.8); r=np.exp(-((X/.24)**2+((Y-5.36)/.40)**2)); G[:,0]+=.5*2*X/.24**2*r*-1; G[:,1]+=.5*-2*(Y-5.36)/.40**2*r
    return nz(np.cross(N,G)+1e-6)
FF=None
def wrapshort(R,N):                  # around the hips: a true angle on the outside, straight across between the legs
    y=R[:,1]; b=np.linspace(y.min(),y.max(),9); q=lambda f:np.interp(y,(b[1:]+b[:-1])/2,[f(R[(y>=l-.03)&(y<=h+.03)]) for l,h in zip(b[:-1],b[1:])])
    hw=q(lambda r:np.abs(r[:,0]).max()); lo=q(lambda r:r[:,2].min()); hi=q(lambda r:r[:,2].max()); zc=(lo+hi)/2; hd=(hi-lo)/2
    s=np.clip(R[:,0]/hw,-1,1); c=(R[:,2]-zc)/hd; ci=np.where(N[:,2]*.6+c*hd>0,1,-1)*np.sqrt(np.maximum(1-s**2,.02)); w=sst(.6,.8,np.abs(s)); c=ci*(1-w)+c*w; l=np.hypot(s,c)+1e-6
    return np.c_[s/l,(y-1.6)/2,c/l]
def figure(V,p,wa):
    """slims wrists, ankles, knees and waist, and fills the muscles between, so limbs taper instead of looking like tubes"""
    V=V.copy(); J=lambda n: joint(V,n+'____head'); bump=lambda t,c,w: np.exp(-((t-c)/w)**2)
    for sd,m in(('L',1),('R',-1)):
        side=(x*m>0)
        for A,B_,q0,q1,par,msk,prof in((J(f'upperarm01.{sd}'),J(f'lowerarm01.{sd}'),0,.5,ARM,isarm,lambda t:1+.07*bump(t,.28,.12)-.05*bump(t,.5,.06)),(J(f'lowerarm01.{sd}'),J(f'wrist.{sd}'),.5,1.,ARM,isarm,lambda t:1+.09*bump(t,.64,.09)-.05*bump(t,.5,.06)-.20*bump(t,.98,.10)),
                                       (J(f'upperleg01.{sd}'),J(f'lowerleg01.{sd}'),0,.5,LEG,isleg,lambda t:1-.10*bump(t,.5,.08)),(J(f'lowerleg01.{sd}'),J(f'foot.{sd}'),.5,1.,LEG,isleg,lambda t:1+.10*bump(t,.66,.09)-.10*bump(t,.5,.08)-.22*bump(t,.97,.12))):
            i=side&msk&(par>=q0-(.0 if q0 else 9))&(par<q1+(.0 if q1<1 else .08)); ax_=nz(B_-A); d=V[i]-A; al=(d@ax_)[:,None]*ax_; V[i]=A+al+(d-al)*prof(par[i])[:,None]
    b=body&(ax<.72)&(W0[:,BI['armL']]+W0[:,BI['armR']]+wsum(['fore','hand'])<.5); k=1-(1-wa)*bump(y,3.72,.36)*b; V[:,0]*=k; V[:,2]=(V[:,2]-.02)*(1-(1-k)*.7)+.02
    return V
BIG={'cricket':1.34,'nana':1.36,'pogo':1.30,'mika':1.28,'slush':1.28,'sash':1.27,'zuri':1.24,'hallie':1.24,'flurry':1.22,'amara':1.20,'tater':1.16,'drift':1.10,'pike':1.16,'coo':1.20,'juno':1.18,'dune':1.20,'ledge':1.18}
WAIST={'zuri':.90,'mika':.92,'amara':.88,'sash':.89,'hallie':.90,'flurry':.90,'feather':.90,'beak':.88,'pogo':.92,'juno':.93,'dune':.92,'rizo':.92,'slush':.93}
def enlarge(id,parts,V,jf):
    """bigger heads, hands and shoes than life: the figure reads from across the court"""
    hs_=BIG.get(id,1.24); c=jf['neck'].copy(); c[1]+=.10
    def f(P,W):
        w=W[:,BI['head']]+W[:,BI['hair1']]+W[:,BI['hair2']]+.45*W[:,BI['neck']]; Q=P+(P-c)*(hs_-1)*w[:,None]
        for sd in 'LR': h_=jf['hand'+sd]; Q=Q+(P-h_)*.16*W[:,[BI['hand'+sd]]]; t=jf['foot'+sd]*[1,0,1]; Q=Q+(P-t)*.20*W[:,[BI['foot'+sd]]]
        return Q
    return hs_,f
def wraptop(P,F,V):
    Q=smooth(P,F,10); y_=Q[:,1]; b=np.linspace(y_.min(),y_.max()-.25,10); r=[Q[(y_>=l-.04)&(y_<=h+.04)] for l,h in zip(b[:-1],b[1:])]; m=(b[1:]+b[:-1])/2; r=[a[np.abs(a[:,0])<np.abs(a[:,0]).max()+1] for a in r]; g=lambda f: np.interp(y_,m,np.convolve(np.pad([f(a) for a in r],1,mode='edge'),[.25,.5,.25],'valid'))
    hw=g(lambda a:np.abs(a[:,0]).max()); hw=np.minimum(hw,np.quantile(hw,.6)*1.1); lo=g(lambda a:a[:,2].min()); hi=g(lambda a:a[:,2].max()); zc=(lo+hi)/2; hd=(hi-lo)/2; a=np.arctan2(Q[:,0]/hw,(Q[:,2]-zc)/hd)
    j0,j1=joint(V,'upperleg01.L____head')[1],joint(V,'upperarm01.L____head')[1]; r0,r1=joint(RB,'upperleg01.L____head')[1],joint(RB,'upperarm01.L____head')[1]; yy=r0+(y_-j0)*(r1-r0)/(j1-j0); return np.c_[np.sin(a),(yy-2.75)/2.35,np.cos(a)]
def assemble(id,view=False):
    k=CAST[id]; w=k.get('wear',{}); raw=make(id); V=figure(hero(norm(raw),params(id)),params(id),WAIST.get(id,.97)); N=normals(V,FB); parts=[]; Sd=Sdf(V,FB,.045); hm=np.ptp(raw[:NB,1])
    def put(P,F,W,R,uv,trim=None,flow=None,keepn=None): 
        n=len(P)
        if not n: return
        parts.append(dict(P=np.asarray(P,float),F=np.asarray(F,int),W=ow(W),R=np.full(n,R) if np.isscalar(R) else np.asarray(R),uv=(lambda q: q if q.shape[1]==3 else np.c_[q,np.ones(len(q))])(np.asarray(uv,float)),trim=np.ones(n) if trim is None else trim,flow=np.tile([0,-1.,0],(n,1)) if flow is None else flow,N=keepn))
    cyl=lambda R,c,lo,hi: (lambda a: np.c_[np.sin(a),(R[:,1]-lo)/(hi-lo),np.cos(a)])(np.arctan2(R[:,0],R[:,2]-c))
    # --- uniform
    pants=bool(w.get('pants')); loose=min(1.,k['body'].get('loose',0)*.6) if k.get('body') else 0
    shp,jer=uniform(V,Sd,loose)
    def cloth(cut,P,R,uv,fl=None): 
        P=smooth_edge(P,cut.F); e=bdist(cut.F,P); n=normals(P,cut.F); d=tan([0,-1.,0],n) if fl is None else fl(n); s=np.sin((cut.M@RB)[:,0]*9+(cut.M@RB)[:,1]*5)*.35; k_=getattr(cut,'n0',len(P)); put(P[:k_],getattr(cut,'F0',cut.F),(cut.M@W0)[:k_],R,np.asarray(uv)[:k_],np.clip(e/.12,0,1)[:k_],nz(d+np.cross(n,d)*s[:,None])[:k_],n[:k_]); return P
    if not pants: shp=cloth(SHO,shp,SHORT,wrapshort(SHO.M@RB,SHO.M@normals(RB,FB)))
    top_i=len(parts); jer=cloth(JER,jer,TOP,wraptop(jer,JER.F,V)); under=[(V,FB),(jer,JER.F)]+([] if pants else [(shp,SHO.F)])
    if w.get('sleeves'):
        R=TEE2.M@RB; a=TEE2.M@ARM; P=soft(TEE2,V,.028+.075*sst(.0,.27,a),6); P=P-[0,.02,0]*sst(.1,.27,a)[:,None]; cloth(TEE2,P,TEE_,np.c_[a,a])
    if pants:
        R=PANT.M@RB; yy=R[:,1]; P=soft(PANT,V,.045+.055*sst(3.2,2.4,yy)+.02*np.sin(yy*17+np.sin(R[:,2]*9))*sst(1.3,.4,yy),10); cloth(PANT,P,PANTS,np.c_[R[:,0],yy])
    if w.get('puffer'):
        R=VEST.M@RB; q=np.abs(np.sin((R[:,1]-3.02)*np.pi/.30)); e=np.clip(bdist(VEST.F,VEST.M@V)/.08,0,1); P=soft(VEST,V,.085+(.02+.085*q**.6)*e,22); P=over(P,jer,JER.F,.03); cloth(VEST,P,OUTER,np.c_[q,R[:,1]])
    if w.get('coat'):
        R=COAT.M@RB; P=over(soft(COAT,V,.10+.05*sst(4.2,3.,R[:,1]),16),jer,JER.F,.03); P=smooth_edge(P,COAT.F); W=COAT.M@W0; _,b=edges(COAT.F); hem=b[(R[b][:,:,1]<2.96).all(1)]; ids=np.unique(hem); o=len(P); K=13; c=np.array([0,0,.05]); out=nz((P[ids]-c)*[1,0,1]); rows_=[]; Wr=[]; 
        side=np.clip(P[ids][:,0]/.35,-1,1)
        for q in range(1,K+1):
            t=q/K; rows_.append(P[ids]+out*(.05+.24*t+.030*np.sin(np.arctan2(P[ids][:,0],P[ids][:,2]-.05)*15)*t)[:,None]*1.-[0,1.45*t,0]); w0=bone(len(ids),'hips')*(1-.75*t); w0[:,BI['thighL']]+=.75*t*(.5+.5*side); w0[:,BI['thighR']]+=.75*t*(.5-.5*side); Wr.append(w0)
        P2=np.concatenate([P]+rows_); W2=np.concatenate([W]+Wr); pos={v:i for i,v in enumerate(ids)}; F2=[COAT.F]; at=lambda q,v: v if q==0 else o+(q-1)*len(ids)+pos[v]
        dirF={ (t[i],t[(i+1)%3]) for t in COAT.F for i in range(3)}
        for a,b_ in hem:
            if (a,b_) in dirF: a,b_=b_,a
            for q in range(K): F2.append(np.array([[at(q,a),at(q,b_),at(q+1,a)],[at(q,b_),at(q+1,b_),at(q+1,a)]]))
        F2=np.concatenate(F2); n=normals(P2,F2); put(P2,F2,W2,OUTER,np.c_[np.full(len(P2),1.),P2[:,1]],np.clip(bdist(F2,P2)/.12,0,1),tan([0,-1,0],n))
    # --- skin that shows
    hide=(f_jersey<.10)
    if pants: hide&=~((y<3.25)&(ax<.95)&(y>.1))
    else: hide&=(f_shorts<.22)
    if w.get('puffer') or w.get('coat'): hide&=(np.minimum.reduce([lim2-ax,y-3.02,neckline(.22,5.06,.26,.14)])<.10)
    hide&=~((y<.42)&(ax<1.2)&body); vis=body&hide; F=FB[vis[FB].any(1)]; us=np.unique(F); mp=np.full(NV,-1); mp[us]=np.arange(len(us)); inm=INM[us]
    R=np.where(W0[us][:,BI['head']]+(W0[us][:,BI['neck']])>.5,FACE,SKIN); neckish=(y[us]<4.93)&(R==FACE); R=np.where(inm,MOUTH,R); limb=np.where(isarm[us],np.where(x[us]>0,.25,.5),np.where(isleg[us],np.where(x[us]>0,.75,1.),0.)); a=theta(RB[us]); vf=(5.86-y[us])/.98
    uvS=np.c_[np.where(isarm[us],ARM[us],np.where(isleg[us],LEG[us],0)),np.clip(np.hypot(x[us]/.27,(y[us]-5.04)/np.where(z[us]>.08,.25,.13)),0,3.5),np.ones(len(us))]; uv=np.where(((R==FACE)|(R==MOUTH))[:,None],np.c_[np.sin(a),vf,np.cos(a)],uvS); n=N[us]; ld=np.where(isarm[us][:,None],np.where(low[us][:,None]>.5,wr-el,el-sh)*np.c_[np.sign(x[us]),np.ones((len(us),2))],np.array([0,-1.,0])); d=tan(ld,n); fl=nz(d+np.cross(n,d)*.45); ff=flow_face(N)[us]; hw=sst(4.95,5.05,y[us])[:,None]*(np.isin(R,(FACE,MOUTH)))[:,None]; fl=nz(ff*hw+fl*(1-hw)); 
    low_=y[us]<4.93; hf_=(np.isin(R,(FACE,MOUTH))&~low_)[mp[F]].all(1); fb=F[~hf_|(y[us][mp[F]].max(1)<5.02)]; ub=np.unique(fb); V=V.copy(); Vb=V.copy(); q_=y>4.94; Vb[q_]-=N[q_]*.006; m2=np.full(NV,-1); m2[ub]=np.arange(len(ub)); ib=mp[ub]; put(Vb[ub],m2[fb],W0[ub],SKIN,uvS[ib],limb[ib],fl[ib],keepn=n[ib])
    if k['hair'] in('beanie','hijab','hoodup','paper'): hd_=np.degrees(np.abs(theta(RB[us]))); cov=(hairline(RB[us])>(.05 if k['hair']!='hijab' else .012))&(RB[us][:,1]>(5.63 if k['hair'] in('beanie','paper') else 5.45)); cov|=(k['hair']=='hijab')&(hd_>74); hf_&=~cov[mp[F]].all(1)
    fh=F[hf_]; uh=np.unique(fh); m2=np.full(NV,-1); m2[uh]=np.arange(len(uh)); ih=mp[uh]; R,uv,limb,fl,n=R[ih],uv[ih],limb[ih],fl[ih],n[ih]; us=uh; base=len(parts); put(V[us],m2[fh],W0[us],R,uv,limb,fl,keepn=n); eyes=[joint(V,f'eye.{s}____head') for s in 'LR']
    # --- eyes, lashes, teeth
    for s,c in zip('lr',eyes):
        i=np.unique(tris(f'helper-{s}-eye')); r0=np.linalg.norm(V[i]-c,axis=1).max(); th=np.linspace(0,1.25,8); P=[c+[0,0,r0]]; Q=[[0,0]]; f=[]
        for a1,t in enumerate(th[1:]):
            for b1 in range(18): p=b1/18*6.283; q=np.array([np.sin(t)*np.cos(p),np.sin(t)*np.sin(p),np.cos(t)]); P.append(c+q*r0); Q.append(q[:2])
        for b1 in range(18): f.append([0,1+b1,1+(b1+1)%18]); f+=[t for a1 in range(6) for t in([1+a1*18+b1,1+(a1+1)*18+b1,1+a1*18+(b1+1)%18],[1+a1*18+(b1+1)%18,1+(a1+1)*18+b1,1+(a1+1)*18+(b1+1)%18])]
        put(P,f,bone(len(P),'head'),EYE,np.array(Q)*.5+.5,flow=np.tile([1.,0,0],(len(P),1)))
        g=f'helper-{s}-eyelashes-2'; t=tris(g); i=np.unique(t); m_=np.full(NV,-1); m_[i]=np.arange(len(i)); P=V[i]; cc=P.mean(0); lk=1.15 if k.get('liner') else 1.; P=P+(P-c)*[.05*lk,.10*(lk-1)*3,.06]; put(np.r_[P,P],np.r_[m_[t],m_[t][:,::-1]+len(i)],bone(2*len(i),'head'),DARK,np.tile([0,0],(2*len(i),1)),flow=np.tile([1.,0,0],(2*len(i),1)))
    hv=[]                                              # which body vertex each morph follows
    for g in('helper-upper-teeth',):
        t=tris(g); i=np.unique(t); m_=np.full(NV,-1); m_[i]=np.arange(len(i)); P=V[i]*[.93,1,1]+([0,-.012,.012] if 'upper' in g else [0,-.004,.004]); hv.append((len(parts),i)); put(P,m_[t],bone(len(i),'head'),TEETH,np.c_[(RB[i][:,0]+.11)/.22,np.zeros(len(i))])
    # --- hair and beard
    sb=[(V[:NB],FB)]+[(jer,JER.F)]; So=Solid(sb); h=Head(V,So); st={'cap':'cap','beanie':'beanie','hoodup':'cap','hijab':None}.get(k['hair'],k['hair']); long=k['hair'] in('braids','locs','long','veil','mane','twin','waves','sleek'); H=style(st,h,V) if st else None
    def lock(G,R,longer=False): P,F_,U,T=G; put(P,F_,hang(P,h,longer),R,U,flow=T)
    if H: lock(H,HAIR,long)
    for q,nm in(('beard','big' if k.get('beard')==2 else 'beard'),('beard','big_stash'),('stash','stash'),('goatee','goatee'),('chops','chops'),('soul','soul')):
        if k.get(q): lock(beard(nm,h,V),BEARD)
    # --- hats and gear, refitted from the first sculpts
    def fit(nm,R,margin,to=None):
        o=OLD[nm]; p=o['p']; q=np.c_[p[:,0]*(h.wx+.012)/.375,h.eye[1]+np.where(p[:,1]>6.02,6.02+(p[:,1]-6.02)*{'beanie':.62,'paper':.72,'hoodup':.85}.get(nm,1.),p[:,1])*(h.H+.01)/.52-5.705*(h.H+.01)/.52,h.zb+(p[:,2]+.46)/.86*(h.zf-.03-h.zb)]; on_=normals(p,o['F']); out_=np.einsum('ij,ij->i',on_,nz(p-np.array([0,5.65,-.03])))>0; q,_=So.push(q,np.where(out_,margin+.040,margin*.45)); W=np.zeros((len(p),len(BONES)))
        for a1 in range(4): W[np.arange(len(p)),[BI[OB[b1]] for b1 in o['si'][:,a1]]]+=o['sw'][:,a1]
        n=normals(q,o['F']); d=nz(q-h.c); put(q,o['F'],W,R,np.c_[np.full(len(p),.5),(q[:,1]-h.eye[1])],flow=nz(np.cross(n,[0,1.,0])+1e-6) if nm in('beanie','paper') else tan([0,-1,0],n))
    if k['hair'] in('beanie','hijab','hoodup','paper'): fit(k['hair'],HAT,.035)
    if w.get('band'): P=soft(BANDC,V,.045,2); cloth(BANDC,P,BAND,np.c_[P[:,0],P[:,1]],lambda n: nz(np.cross(n,[0,1.,0])+1e-6))
    nj=joint(V,'neck01____head'); 
    for wn,nm,R in(('hood','hood',ACC),('tie','knot',ACC),('scarf','scarf',ACC),('lanyard','lanyard',ACC)):
        if not w.get(wn): continue
        o=OLD[nm]; p=o['p']; rn=np.abs(V[:NB][(np.abs(V[:NB,1]-nj[1]-.12)<.05)&(ax[:NB]<.5),0]).max()/.19; q=np.c_[p[:,0]*max(1.,rn),p[:,1]-4.98+nj[1]+.02,(p[:,2]+.02)*max(1.,rn)+nj[2]+.02]; S2=Solid(under); lo=.035+.03*np.clip((4.9-p[:,1])/.4,0,1); 
        for _ in range(3): q,_n=S2.push(q,lo)
        q=smooth(q,o['F'],2); W=np.zeros((len(p),len(BONES)))
        for a1 in range(4): W[np.arange(len(p)),[BI[OB[b1]] for b1 in o['si'][:,a1]]]+=o['sw'][:,a1]
        put(q,o['F'],W,R,np.c_[p[:,0],p[:,1]],flow=tan([0,-1,0],normals(q,o['F'])))
    for on,cut,R,off in((w.get('wrist'),WR,WRIST,.022),(w.get('knee'),KN,KNEE,.024)):
        if on: e=np.clip(bdist(cut.F,cut.M@V)/.03,0,1); P=soft(cut,V,off*(.35+.65*e),3); cloth(cut,P,R,np.c_[P[:,0],P[:,1]])
    if w.get('puffer') or w.get('coat'):              # the jersey only shows through the open front
        q=parts[top_i]; R0=(JER.M@RB)[:JER.n0]; under_=(np.minimum.reduce([lim2-ax,neckline(.22,5.06,.26,.14)])); u_=(JER.M@under_)[:JER.n0]>-.03; sh_=R0[:,1]>4.60; op=(R0[:,2]>.2)&(np.abs(R0[:,0])<.24); hid=(~op)&(u_|sh_|(R0[:,1]>3.15)); q['F']=q['F'][~hid[q['F']].all(1)]; u2=np.unique(q['F']); m2=np.full(len(q['P']),-1); m2[u2]=np.arange(len(u2)); q['F']=m2[q['F']]
        for k_ in('P','W','R','uv','trim','flow','N'): q[k_]=q[k_][u2]
    ft=joint(V,'foot.L____head'); sc=SOCK2 if w.get('socks') else SOCK1
    if not pants or True: P=soft(sc,V,.034 if w.get('socks') else .022,3); put(P,sc.F,sc.M@W0,SOCK,np.c_[P[:,0],(sc.M@RB)[:,1]],None,tan([0,-1,0],normals(P,sc.F)))
    B_=OLD['body']; fz=V[:NB][(y[:NB]<.25)&(x[:NB]>0)]; ln=np.ptp(fz[:,2])*1.10/1.62; ln=max(ln,.60)
    for s,m in(('L',1),('R',-1)):
        k1=(B_['x'][:,1]>=5)&(B_['x'][:,1]<=7)&(B_['p'][:,0]*m>0); tk=B_['F'][k1[B_['F']].all(1)]; i=np.unique(tk); m_=np.full(len(k1),-1); m_[i]=np.arange(len(i)); p=B_['p'][i]; j=joint(V,f'foot.{s}____head'); q=np.c_[j[0]+(p[:,0]-m*.35)*ln*1.06,p[:,1]*ln*1.02,j[2]+(p[:,2]+.05)*ln+.02]; nn=normals(q,m_[tk]); fl=nz(np.cross(nn,[1.,0,0])+1e-6); put(q,m_[tk],bone(len(q),'foot'+s),B_['x'][i,1],np.c_[(p[:,2]+.55)/1.75,p[:,1]],flow=fl)
    def solid(G,R,b1='head'): P,F_,U,T=G; put(P,F_,bone(len(P),b1),R,U,flow=T)
    if k.get('glasses'):
        gl=k.get('gl',1); r=.066*gl*(1+.3*(k['hs']>1)); zf=max(e_[2] for e_ in eyes)+.115; o=[]; bz=V[front([[0,5.385]])[0][0]][:,2].mean()+.018; zf=max(zf,bz)
        for m,c in zip((1,-1),eyes): t=np.linspace(0,6.283,25); o.append(tube(np.c_[c[0]*1.04+np.cos(t)*r,c[1]-.004+np.sin(t)*r*.94,zf-.05*np.abs(np.cos(t)*r+m*.0+m*0)/r*0-np.abs(c[0]*1.04+np.cos(t)*r)*.16],.0078*gl,sides=5)); er=h.wx*.97; o.append(tube([[c[0]*1.04+m*r,c[1]+.012,zf-(abs(c[0])*1.04+r)*.16],[m*er,c[1]+.012,zf-.16],[m*er,c[1]+.0,h.zc+.02]],.0065*gl,sides=5))
        o.append(tube([[-(eyes[0][0]*1.04-r),eyes[0][1]+.008,zf-.008],[0,eyes[0][1]+.018,zf+.006],[eyes[0][0]*1.04-r,eyes[0][1]+.008,zf-.008]],.0078*gl,sides=5)); solid(join(*o),METAL)
    if k.get('hoops'):
        for sd in 'lr': i,_=target(f'ears/{sd}-ear-lobe-incr'); c=V[i].mean(0); t=np.linspace(0,6.283,21); m=1 if sd=='l' else -1; solid(tube(np.c_[c[0]+m*(.012+.0*t),c[1]-.075+np.cos(t)*.062,c[2]+np.sin(t)*.062],.0095,sides=5),METAL)
    if k.get('phones'):
        er=[V[target(f'ears/{s}-ear-scale-incr')[0]].mean(0) for s in 'lr']; ex=max(abs(e_[0]) for e_ in er)+.05; c=(er[0]+er[1])/2; o=[]; d=[]
        for m in(1,-1): t=np.linspace(0,6.283,17); o+= [tube([[m*(ex-.02),c[1],c[2]],[m*(ex+.045),c[1],c[2]],[m*(ex+.06),c[1],c[2]]],np.array([.095,.095,.06]),sides=14)]; d.append(tube(np.c_[np.full(17,m*(ex-.015)),c[1]+np.cos(t)*.075,c[2]+np.sin(t)*.075],.032,sides=6))
        t=np.linspace(-.02,1.02,15)*np.pi; tp=(h.top+.05-c[1]) if k['hair']!='hightop' else .0
        arc=np.c_[np.cos(t)*(ex+.02),c[1]+np.sin(t)*tp,np.full(15,c[2])] if tp else np.c_[np.cos(t)*(ex+.02),c[1]+.05-np.sin(t)*.10,c[2]-np.sin(t)*(c[2]-h.zb+.06)]
        o.append(tube(arc,.026,sides=7)); solid(join(*o),PHONES); solid(join(*d),DARK)
    for i,p in enumerate(parts):
        if not len(p['P']): print('EMPTY',i,[len(q['P']) for q in parts][:i+3])
    parts=[slim(p,BUDGET[p['R'][0]]) if i!=base and p['R'][0] in BUDGET else slim(p,2100) if p['R'][0] in(SHOE,SOLE,LACE) else p for i,p in enumerate(parts)]
    if view: print(id,[(NAMES[p['R'][0]],len(p['P'])) for p in parts])
    return k,V,raw,parts,h,us,hv,base,eyes,hm
def smooth_edge(P,F,it=8):
    _,b=edges(F); n=len(P); A=sparse.csr_matrix((np.ones(2*len(b)),(np.r_[b[:,0],b[:,1]],np.r_[b[:,1],b[:,0]])),shape=(n,n)); d=np.asarray(A.sum(1)).ravel(); e=d==2; P=P.copy()
    for _ in range(it): Q=A@P; P[e]=P[e]*.5+Q[e]/2*.5
    return P
def bake(P,N,F,rays=48,reach=1.1):                # soft contact shadows
    T=trimesh.Trimesh(P,F,process=False); s=trimesh.ray.ray_pyembree.RayMeshIntersector(T,scale_to_box=False); g=np.random.default_rng(2); n=len(P); i=np.arange(rays)+.5; r=np.sqrt(i/rays); ph=i*2.39996; L=np.c_[r*np.cos(ph),r*np.sin(ph),np.sqrt(1-i/rays)]; a=np.where(np.abs(N[:,[0]])>.8,[[0,1.,0]],[[1.,0,0]]); u=nz(np.cross(N,a)); v=np.cross(N,u); D=(u[:,None]*L[None,:,[0]]+v[:,None]*L[None,:,[1]]+N[:,None]*L[None,:,[2]]).reshape(-1,3); O=np.repeat(P+N*.012,rays,0)
    d=s._scene.run(O.astype(np.float32),D.astype(np.float32),query='DISTANCE'); d=np.minimum(d,reach).reshape(n,rays)/reach; return np.clip((d**.7).mean(1),0,1)
def write(id):
    k,V,raw,parts,h,us,hv,base,eyes,hm=assemble(id,True); jf={'neck':joint(V,'neck01____head'),**{a+s_:joint(V,f'{b}.{s_}____head') for s_ in 'LR' for a,b in(('hand','wrist'),('foot','foot'))}}; hs_,big=enlarge(id,parts,V,jf); one=lambda p,b: big(np.atleast_2d(np.asarray(p,float)),bone(1,b))[0]
    for p in parts: p['P']=big(p['P'],p['W'])
    eyes=[one(e_,'head') for e_ in eyes]; P=np.concatenate([p['P'] for p in parts]); o=np.cumsum([0]+[len(p['P']) for p in parts]); F=np.concatenate([p['F']+o[i] for i,p in enumerate(parts)]); N=np.concatenate([p['N'] if p['N'] is not None else normals(p['P'],p['F']) for p in parts]); W=np.concatenate([p['W'] for p in parts]); R=np.concatenate([p['R'] for p in parts]); uv=np.concatenate([p['uv'] for p in parts]); tr=np.concatenate([p['trim'] for p in parts]); fl=np.concatenate([p['flow'] for p in parts]); n=len(P)
    solidF=F[~np.isin(R[F[:,0]],(DARK,EYE,MOUTH))]; ao=bake(P,N,solidF); ao=np.where(R==MOUTH,.15,ao)
    # shape changes: blink and shout, from the CC0 expression targets
    s=norm_scale(raw); full=np.zeros((2,NV,3)); 
    for sd in('left','right'): i,d=target(f'expression/units/caucasian/eye-{sd}-closure'); full[0][i]+=d*s*(1-CLOSE.get(id,0))*np.clip(params(id)['ey'],.6,1.1)
    i,d=target('expression/units/caucasian/mouth-open'); op=OPEN.get(id,0); full[1][i]+=d*s*max(0,.85-op); i,d=target('expression/units/caucasian/mouth-upward-retraction'); full[1][i]+=d*s*.35
    full*=hs_; mo=np.zeros((2,n,3)); mo[:,o[base]:o[base+1]]=full[:,us]
    for p,i in hv: mo[:,o[p]:o[p+1]]=full[:,i]
    li=[p for p in range(base+1,len(parts)) if parts[p]['R'][0]==DARK][:2]
    for p,s_ in zip(li,'lr'): i=np.unique(tris(f'helper-{s_}-eyelashes-2')); mo[0,o[p]:o[p+1]]=np.r_[full[0,i],full[0,i]]
    # only the beard, moustache and glasses ride along with the jaw
    for p in range(base+1,len(parts)):
        if parts[p]['R'][0]==BEARD: d,i=cKDTree(big(V[us],bone(len(us),'head'))).query(parts[p]['P']); mo[1,o[p]:o[p+1]]=full[1,us[i]]*.9
    ord_=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,ord_,1); w4/=w4.sum(1,keepdims=True); q=np.floor(w4*255+.5).astype(int); q[:,0]+=255-q.sum(1); q=np.clip(q,0,255)
    def octa(v): v=nz(v); a=np.abs(v).sum(1,keepdims=True); p=v[:,:2]/a; s=np.where(p>=0,1,-1); p=np.where(v[:,[2]]<0,(1-np.abs(p[:,::-1]))*s,p); return np.clip(np.round(p*127),-127,127).astype(np.int8)
    pq=np.round(P/8*32767).astype(np.int16); cs=np.round((np.clip(uv[:,2],-1,1)*.5+.5)*255).astype(np.uint8); uq=np.clip(np.round((uv[:,:2]+1)/5*65535),0,65535).astype(np.uint16)            # uv range -1..4
    def pk(a): a=np.ascontiguousarray(a).reshape(-1).astype(np.int64); d=(np.diff(a,prepend=0)&0xffff).astype(np.uint16); return np.r_[(d&255).astype(np.uint8),(d>>8).astype(np.uint8)]      # neighbours differ little, so differences pack small
    assert n<65536; blob=b''.join(a.tobytes() for a in(pk(pq.T),pk(uq.T),pk(F),octa(N).T,octa(fl).T,ord_.astype(np.uint8).T,q.astype(np.uint8).T,np.round(ao*255).astype(np.uint8),R.astype(np.uint8),np.round(np.clip(tr,0,1)*255).astype(np.uint8),cs,np.clip(np.round(mo/.30*127),-127,127).astype(np.int8).transpose(0,2,1)))
    J={}
    pj={'hips':(joint(V,'upperleg01.L____head')+joint(V,'upperleg01.R____head'))/2+[0,.10,0],'spine':joint(V,'spine04____head'),'chest':joint(V,'spine02____head'),'neck':joint(V,'neck01____head'),'head':joint(V,'head____head')}
    for s_ in 'LR':
        for a,b in(('clav','clavicle'),('arm','upperarm01'),('fore','lowerarm01'),('hand','wrist'),('thigh','upperleg01'),('shin','lowerleg01'),('foot','foot')): pj[a+s_]=joint(V,f'{b}.{s_}____head')
    pj['hair1']=one([0,h.eye[1]+.05,h.zc-.10],'head'); pj['hair2']=one([0,h.eye[1]-.42,h.zb],'head')
    knk,pin,ind=[[one(joint(V,f'finger{q}-1.{s_}____head'),'hand'+s_) for s_ in 'LR'] for q in(3,5,2)]
    meta=dict(n=n,t=len(F),J=[[round(float(c),4) for c in pj[b]] for b in BONES],top=round(float(P[np.isin(R,(FACE,HAIR,HAT))][:,1].max()),3),face=round(float(one([0,h.eye[1]-.06,.3],'head')[1]),3),hs=round(hs_,3),eye=[[round(float(c),4) for c in e_] for e_ in eyes],knk=[[round(float(c),4) for c in v] for v in knk],side=[[round(float(c),4) for c in(a-b)] for a,b in zip(ind,pin)],mouth=[round(float(c),4) for c in one(V[front([[0,5.153]])[0][0]].mean(0),'head')],hip=[round(float(np.abs(P[(R==TOP)&(np.abs(P[:,1]-pj['hips'][1]-.15)<.08)][:,0]).max()),3),round(float(P[(R==TOP)&(np.abs(P[:,1]-pj['hips'][1]-.25)<.12)][:,2].max()),3)],dm=round(float(hm),2),bare=round(float(one([0,h.top,h.zc],'head')[1]),3),gz=round(-.02-.16*CLOSE.get(id,0),3))
    z_=zlib.compress(blob,9); open(OUT+id+'.js','w').write('export default ['+json.dumps(meta,separators=(',',':'))+',"'+base64.b64encode(z_).decode()+'"];\n'); print(id,'verts',n,'tris',len(F),'KB',os.path.getsize(OUT+id+'.js')//1024,flush=True); return P,F,N,R,ao
from cast import P as SPEC
CLOSE={i:max(0,min(.8,s[4].get('eye-@-slit',0)*.75)) for i,s in SPEC.items()}; OPEN={i:s[4].get('mouth-open',0) for i,s in SPEC.items()}
if __name__=='__main__':
    ids=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else list(CAST); t=time.time()
    for id in ids: write(id)
    print(round(time.time()-t,1),'s')
