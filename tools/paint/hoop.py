from poses import *
def tubes(segs,r,sides=6):
    P,F,o=[],[],0
    for a,b in segs:
        a,b=np.array(a,float),np.array(b,float); d=u1(b-a); x=u1(np.cross(d,[.3,1,.2])); y=np.cross(d,x); t=np.arange(sides)/sides*2*np.pi; c=np.cos(t)[:,None]*x+np.sin(t)[:,None]*y; P+=[a+c*r,b+c*r]; i=np.arange(sides); j=(i+1)%sides; F+=[np.c_[i,j,i+sides]+o,np.c_[j,j+sides,i+sides]+o]; o+=2*sides
    return np.concatenate(P),np.concatenate(F)
def obj(P,F,col,D=(0,1,0)):
    n=len(P); C=np.tile(np.array(col,float),(n,1)); return dict(P=P,F=F,C=C,G=np.full(n,40.),D=np.tile(np.array(D,float),(n,1)),U=np.zeros((n,3)),TR=np.ones((n,1)),CB=C,N=normals(P,F),tex=None,face=None)
def merge(os):
    o=0; F=[]
    for q in os: F.append(q['F']+o); o+=len(q['P'])
    m={k:np.concatenate([q[k] for q in os]) for k in('P','C','G','D','U','TR','CB','N')}; m['F']=np.concatenate(F); m['tex']=m['face']=None; return m
def hoop(c,face,bend=0.,swing=(0,0,0),flare=0.):
    """rim center, direction the board faces"""
    c=np.array(c,float); f=u1(face); s=u1(np.cross([0,1,0],f)); R=.78; t=np.linspace(0,2*np.pi,25); dn=lambda p:np.array([0,-bend*np.clip(((p-c)@f+R)/(2*R),0,1),0]); ring=[c+R*(np.cos(a)*f+np.sin(a)*s) for a in t]; ring=[p+dn(p) for p in ring]; rim=obj(*tubes(list(zip(ring[:-1],ring[1:])),.055,8),(.93,.30,.06),s); bc=c-f*(R+.55)
    neck=obj(*tubes([(c-f*R,bc+[0,-.12,0]),(c-f*R+s*.3,bc+s*.3+[0,-.12,0]),(c-f*R-s*.3,bc-s*.3+[0,-.12,0])],.06),(.93,.30,.06))
    net=[]; N=12; sw=np.array(swing,float); lv=[(0,R),(-.38,R*.86),(-.74,R*.68),(-1.08,R*.54),(-1.42,R*.50)]; pt=lambda i,j:(lambda y,r:c+[0,y*(1+.12*flare),0]+(r+flare*.30*(-y))*(np.cos((i+.5*(j%2))/N*2*np.pi)*f+np.sin((i+.5*(j%2))/N*2*np.pi)*s)+sw*(y/1.4)**2)(*lv[j]); 
    for j in range(4):
        for i in range(N): a=pt(i,j); net+=[(a,pt(i,j+1)),(a,pt(i-1 if j%2==0 else i+1,j+1))]
    net=obj(*tubes(net,.028,4),(.97,.95,.90))
    def slab(ctr,w,h,d,col):
        q=trimesh.creation.box((w,h,d)); v=np.asarray(q.vertices); q=trimesh.Trimesh(np.asarray(ctr)+v[:,:1]*s+v[:,1:2]*[0,1,0]+v[:,2:]*f,q.faces); P=q.triangles.reshape(-1,3); return obj(P,np.arange(len(P)).reshape(-1,3),col,s)
    b=[slab(bc+[0,1.05,0],3.7,2.5,.10,(.93,.94,.95))]; g=bc+f*.06+[0,.75,0]
    for a_ in((0,.62,1.35,.10),(0,-.42,1.35,.10)): b.append(slab(g+[0,a_[1],0],a_[2],a_[3],.03,(.85,.16,.10)))
    for x_ in(-.62,.62): b.append(slab(g+s*x_+[0,.10,0],.10,1.1,.03,(.85,.16,.10)))
    e=bc+[0,1.05,0]
    for y_,w_,h_ in((1.25,3.8,.12),(-1.25,3.8,.12)): b.append(slab(e+[0,y_,0]+f*.02,w_,h_,.13,(.10,.22,.42)))
    for x_ in(-1.87,1.87): b.append(slab(e+s*x_+f*.02,.12,2.6,.13,(.10,.22,.42)))
    pole=-f*2.6+bc; b.append(obj(*tubes([(bc-f*.1+[0,.8,0],pole+[0,-.6,0]),(bc-f*.1+[0,.0,0],pole+[0,-1.6,0]),(pole+[0,.1,0],[pole[0],-.1,pole[2]])],.17,10),(.12,.17,.32),(0,1,0)))
    return merge([rim,neck]+b),net
