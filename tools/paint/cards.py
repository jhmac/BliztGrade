import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Waist-up painted card for every player: them, mid-move, with their own colors going off behind."""
import cv2; cv2.setNumThreads(1)
from sprite import *; import sys,os
OUT=HERE+'../../public/court/people/'; os.makedirs(OUT,exist_ok=True)
CP=dict(hp=(0,3.2,0),hr=(.06,.05,0),cr=(.10,-.12,.03),nr=(-.02,-.02,0),hR=(-.95,3.95,1.05),hL=(1.25,3.55,.55),wR=(.75,.35,.4),wL=(-.3,-.8,.4),dR=(.1,.4,1),dL=(.2,-.4,1),eR=(-1,-.45,-.4),eL=(1,-.1,-.6),fL=(.5,.29,.3),fR=(-.5,.29,-.2),kL=(.3,.1,1),kR=(-.3,.1,1),hair=(0,0,-.15))
def card(id,w=720,h=960):
    member(id); r=rest(id); g=np.random.default_rng(sum(map(ord,id))); p=dict(CP); m=g.random()<.5; yaw=float(g.uniform(.28,.5))*(1 if m else -1); p['nr']=(.0,-yaw*.55,g.normal(0,.05)); p,s=fitpose(r,p); a=person(id,p,KIT[id],yaw=yaw,seed=3); R=Rm(0,yaw,0); hq=solve(r,p); bw=R@handball(r,p,('palm',.42),s); O=[a,ball(bw,BR,(.8,.4,.2))]
    head=a['T']['head'][1]+.42; top=float(a['P'][:,1].max()); span=4.15; cy=top+.34-span/2; px_=h/span; b=shoot(O,w,h,(0,cy+.4,26),(0,cy,0),2*np.degrees(np.arctan(span/2/26)),ao=16); im=light(b,lift=.9,rimk=.9)
    c=Canvas(w,h,int(g.integers(1,99))); c.ground(); K=KIT[id]; k=[K['a'],K['a'],K['b'],K['shoe']]; dk='#%02x%02x%02x'%tuple(int(v*255*.35) for v in hx(K['a'])); acc=['#1ba3c2','#f7b51b','#c22a3c','#0b2f4a','#f28a12','#5a2a86']; ac=[acc[i] for i in g.permutation(6)[:2]]; X,Y=w*.5,h*.50; c.burst(X,Y,h*.60,[ac[0],K['a'],K['b'],K['a'],ac[1],K['shoe'],K['a']],1000,core=dk); c.spatter(X,Y,h*.46,k+ac,240,big=1.1)
    fling(c,[(X-w*.22,h*.62),(X+w*.22,h*.60)],[[hx(q) for q in k]]*2,[(-1,-.3),(1,-.3)],h*.12,h*.028,40)
    for i in(1,2): figure(c,b,im,i)
    G=np.round(b['G']); c.avoid=cv2.dilate((G==FACE+1).astype(np.uint8),np.ones((41,41),np.uint8))>0; c.spatter(X,Y,h*.42,k,60,big=.8); kk=1-.66*cv2.GaussianBlur((G==FACE+1).astype(np.float32),(0,0),4.); o=c.finish(kk); return (cv2.resize(o,(420,560),interpolation=cv2.INTER_AREA)[:,:,::-1]*255).astype(np.uint8)
if __name__=='__main__':
    L=[]
    for id in(sys.argv[1].split(',') if len(sys.argv)>1 else ALL): im=card(id); cv2.imwrite(OUT+id+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,80]); L.append(im); print(id,flush=True)
    n=8; L+=[L[-1]*0]*((-len(L))%n); cv2.imwrite(HERE+'work/cards.jpg',np.vstack([np.hstack(L[i:i+n]) for i in range(0,len(L),n)]))
