import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Loose knife strokes and drops for the live splatter, and the painted pieces of the menus."""
from place import *; import os
OUT=HERE+'../../public/court/art/'; os.makedirs(OUT,exist_ok=True)
def strokes():
    cw,ch=256,96; cols,rows=4,6; C=np.zeros((ch*rows,cw*cols,3),np.float32); Hh=np.zeros((ch*rows,cw*cols),np.float32); A=np.zeros((ch*rows,cw*cols),np.float32); g=np.random.default_rng(12)
    c=Canvas(cw*cols,ch*rows,4); c.C[:]=0; c.A=A
    for i in range(16): # knife strokes: red says which of the two colors, green how thick
        x,y=(i%4+.5)*cw,(i//4+.5)*ch; w=g.uniform(44,72); c.lay(np.array([x]),np.array([y]),0.,np.array([228.]),np.array([w]),np.array([[0.,0,0]]),np.array([[1.,1,1]]),np.array([g.normal(0,.10)]),3.4,np.array([g.uniform(.25,.85)]))
    for i in range(8): # drops and flicks
        x,y=(i%4+.5)*cw,(4+i//4+.5)*ch; 
        if i<4: c.lay(np.array([x]),np.array([y]),0.,np.array([g.uniform(80,200)]),np.array([g.uniform(56,78)]),np.array([[.4,.4,.4]]),None,0.,9.,0.,1)
        else: n=26; r=np.abs(g.normal(0,1,n)); c.lay(np.clip(x+g.normal(0,46,n),x-104,x+104),np.clip(y+g.normal(0,16,n),y-34,y+34),g.normal(0,.3,n),g.uniform(6,40,n),g.uniform(5,20,n),np.full((n,3),.4),None,0.,6.,0.,1)
    im=np.dstack([np.zeros_like(A),np.clip(c.H/9.,0,1),np.clip(c.C[:,:,0],0,1),np.clip(A,0,1)]); q=(im*255).astype(np.uint8); cv2.imwrite(OUT+'strokes.png',q); print('strokes',q.shape,os.path.getsize(OUT+'strokes.png')//1024)
def save(c,name,q=84,keep=None,scale=1.):
    a=np.clip(c.A,0,1); c.H*=cv2.GaussianBlur(a,(0,0),.8); o=c.finish(None,amt=.32); im=np.dstack([o[:,:,::-1]*255*a[...,None],a*255]).astype(np.float32); im=cv2.resize(im,None,fx=scale,fy=scale,interpolation=cv2.INTER_AREA) if scale!=1 else im; al=im[:,:,3:]/255; cv2.imwrite(OUT+name+'.webp',np.dstack([np.clip(np.where(al>.004,im[:,:,:3]/np.maximum(al,.004),0),0,255),im[:,:,3]]).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q]); print(name,im.shape,os.path.getsize(OUT+name+'.webp')//1024)
def slab(w,h,c0,c1,seed,rows=5,load=3.,dry=.18,extra=0,pad=.10,var=.05):
    """one fat swipe, wide enough to write on"""
    c=Canvas(w,h,seed); c.u=1.; c.C[:]=hx(c0); c.A=np.zeros((h,w),np.float32); g=c.g; n=rows; y=h/2+np.linspace(-1,1,n)*h*(.5-pad-.09); 
    for k in range(2): q=g.permutation(n); c.lay(w/2+g.normal(0,w*.010,n),y[q],g.normal(0,.010,n),w*g.uniform(.90,.975,n),np.full(n,h*(1-2*pad)/n*1.75),np.tile(hx(c0),(n,1))*(1+g.normal(0,var,(n,1))),np.tile(hx(c1),(n,1)),g.normal(0,.010,n),load,dry)
    if extra: n=extra; c.lay(g.uniform(w*.12,w*.88,n),g.uniform(h*.2,h*.8,n),g.normal(0,.05,n),w*g.uniform(.1,.35,n),h*g.uniform(.06,.16,n),np.tile(hx(c1),(n,1))*(1+g.normal(0,.05,(n,1))),np.tile(hx(c0),(n,1)),0.,load*.7,.7)
    return c
def sheet(w,h,seed,base=('#f7f1e6','#fffdf6','#ebe2d3'),name='sheet'):
    """a patch of white canvas troweled on by hand: calm in the middle, ragged at the edge"""
    c=Canvas(w,h,seed); c.u=1.; c.C[:]=hx(base[0]); c.A=np.zeros((h,w),np.float32); c.A[78:-78,78:-78]=1; g=c.g; B=[hx(b) for b in base]; m=26
    for ln,wd,n in((230,84,int(w*h/3000)),(130,46,int(w*h/2600))): x=g.uniform(m+ln*.35,w-m-ln*.35,n); y=g.uniform(m+wd*.3,h-m-wd*.3,n); k=g.integers(0,3,n); c.lay(x,y,g.normal(0,.22,n),ln*g.uniform(.6,1.2,n),wd*g.uniform(.6,1.2,n),np.array(B)[k],np.array(B)[(k+1)%3],g.normal(0,.10,n),2.0*g.uniform(.5,1.3,n),.25)
    c.C[:]=c.C*.5+hx(base[0])*.5; save(c,name,86)
def ui():
    for n,(a,b) in dict(a1=('#0d5a80','#16809f'),a2=('#8a2460','#c22a6c'),a3=('#b0380a','#d85c12'),a4=('#eba21a','#ffc848'),a5=('#3a2f8f','#5f48bc'),a6=('#1a6a40','#2f8f5a'),ok=('#157a42','#2ba562'),no=('#8f1626','#d8303f'),go=('#a5142a','#e8402c'),ink=('#1b1f4a','#323d86'),dim=('#8a8496','#aaa4b2'),chip=('#f3ece0','#fffdf6')).items(): save(slab(620,150,a,b,sum(map(ord,n)),rows=5,extra=3),n)
    save(slab(900,300,'#a5142a','#e8402c',5,rows=7,extra=6,load=3.6),'shout'); save(slab(900,300,'#1b1f4a','#323d86',6,rows=7,extra=5,load=3.6),'shout2'); sheet(900,900,8)
    save(slab(560,60,'#f28a12','#ffd34a',9,rows=2,pad=.16,load=2.4),'bar'); save(slab(560,60,'#12899a','#5fd0d8',10,rows=2,pad=.16,load=2.4),'bar2'); save(slab(560,60,'#b9a8a0','#d8ccc2',11,rows=2,pad=.16,load=2.4),'bar3')
    # a wide wash of the blue and gold burst for behind the front page
    c=Canvas(1920,1200,31); c.ground(); g=c.g
    c.burst(500,640,560,['#0b2f4a','#0f6f96','#1ba3c2','#a9e4ee','#1c4f86','#57b9d0'],1000,core='#0a1a30'); c.burst(1420,620,600,['#f7b51b','#ffd34a','#f28a12','#ffe79a','#e2700f'],1000,core='#8a2a08'); c.burst(960,700,520,['#b3230f','#e2500f','#8a1430','#d93a12','#5a1a6a','#c22a3c'],1000,core='#22060e'); c.spatter(960,640,560,['#0f6f96','#f7b51b','#b3230f','#1ba3c2','#5a1a6a'],500); o=c.finish(); cv2.imwrite(OUT+'poster.webp',(o[:,:,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78]); print('poster',os.path.getsize(OUT+'poster.webp')//1024)
if __name__=='__main__': strokes(); ui()
