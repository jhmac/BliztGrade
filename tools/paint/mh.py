import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Reads the CC0 MakeHuman base mesh and shape targets (data only) and mixes them into a person."""
import numpy as np, json, os, functools
D=os.environ.get('MAKEHUMAN',HERE+'makehuman')+'/makehuman/data/'
def load_obj():
    V=[];VT=[];G={};g=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]; G.setdefault(g,[])
        elif l.startswith('f '): G[g].append([[int(y) if y else 0 for y in (x.split('/')+['0'])[:2]] for x in l.split()[1:]])
    return np.array(V),np.array(VT),G
BASE,VT,GR=load_obj(); NV=len(BASE)
@functools.lru_cache(None)
def target(path):
    i=[];d=[]
    for l in open(D+'targets/'+path+'.target'):
        if l[0]=='#': continue
        a=l.split()
        if len(a)==4: i.append(int(a[0])); d.append([float(x) for x in a[1:]])
    return np.array(i,int),np.array(d,float).reshape(-1,3)
def has(p): return os.path.exists(D+'targets/'+p+'.target')
def add(V,path,w):
    if abs(w)<1e-4: return
    i,d=target(path)
    if len(i): V[i]+=d*w
def tri(v,names):          # 0..1 value spread over low / average / high
    lo,mid,hi=names; return {lo:max(0,1-2*v),mid:1-abs(2*v-1),hi:max(0,2*v-1)}
def person(male=.5,age=.5,muscle=.5,weight=.5,height=.5,prop=.5,race=(0,0,1),mods={}):
    """age: 0 baby, .1875 child, .5 young adult, 1 old. race weights only blend bone structure: african, asian, caucasian sets."""
    V=BASE.copy(); G={'male':male,'female':1-male}
    A={'baby':0,'child':0,'young':0,'old':0}
    if age<.1875: t=age/.1875; A['baby']=1-t; A['child']=t
    elif age<.5: t=(age-.1875)/.3125; A['child']=1-t; A['young']=t
    else: t=(age-.5)/.5; A['young']=1-t; A['old']=t
    M=tri(muscle,('minmuscle','averagemuscle','maxmuscle')); W=tri(weight,('minweight','averageweight','maxweight')); H={'minheight':max(0,1-2*height),'maxheight':max(0,2*height-1)}; P={'uncommonproportions':max(0,1-2*prop),'idealproportions':max(0,2*prop-1)}
    R=dict(zip(('african','asian','caucasian'),race)); s=sum(R.values()); R={k:v/s for k,v in R.items()}
    for g,gw in G.items():
        for a,aw in A.items():
            if gw*aw<1e-4: continue
            for r,rw in R.items(): add(V,f'macrodetails/{r}-{g}-{a}',gw*aw*rw)
            for m,mw in M.items():
                for w,ww in W.items():
                    q=gw*aw*mw*ww
                    if q<1e-4: continue
                    add(V,f'macrodetails/universal-{g}-{a}-{m}-{w}',q)
                    for h,hw in H.items(): add(V,f'macrodetails/height/{g}-{a}-{m}-{w}-{h}',q*hw)
                    for p,pw in P.items():
                        if has(f'macrodetails/proportions/{g}-{a}-{m}-{w}-{p}'): add(V,f'macrodetails/proportions/{g}-{a}-{m}-{w}-{p}',q*pw)
    apply(V,mods); return V
PAIR=[('incr','decr'),('up','down'),('out','in'),('forward','backward'),('convex','concave'),('uncompress','compress')]
def apply(V,mods):
    """mods: 'nose/nose-hump': +/-w picks incr or decr. '@' at the start of a file name means both l- and r-."""
    for k,w in mods.items():
        ks=[k.replace('@','l-'),k.replace('@','r-')] if '@' in k else [k]
        for q in ks:
            if has(q): add(V,q,w); continue
            for a,b in PAIR:
                if has(f'{q}-{a}') and has(f'{q}-{b}'): add(V,f'{q}-{a if w>0 else b}',abs(w)); break
            else: raise KeyError(q)
def expr(V,mods,race='caucasian'):
    for k,w in mods.items():
        for q in ([k.replace('@','left'),k.replace('@','right')] if '@' in k else [k]): add(V,f'expression/units/{race}/{q}',w)
SK=json.load(open(D+'rigs/default.mhskel')); WT=json.load(open(D+'rigs/default_weights.mhw'))['weights']
def joint(V,n): return V[SK['joints'][n]].mean(0)
def tris(name):
    o=[]; 
    for f in GR[name]:
        a=[x[0]-1 for x in f]; o.append(a[:3]); 
        if len(a)==4: o.append([a[0],a[2],a[3]])
    return np.array(o)
def normals(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V)
    for i in range(3): np.add.at(N,F[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
