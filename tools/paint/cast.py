import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""The 24 people of Chalk Court, described as anatomy. Bone-structure weights are (a, b, c) blends of the three base sets."""
from mh import *
H='head/head-';N='nose/nose-';M='mouth/mouth-';C='chin/chin-';E='eyes/@eye-';K='cheek/@cheek-';F='forehead/forehead-';R='ears/@ear-';B='eyebrows/eyebrows-';NK='neck/neck-';T='torso/torso-';S='stomach/stomach-'
A='armslegs/@'
def pw(x,arms=1.,legs=.8,v=.8,**k):   # comic-book muscle: shoulders, chest, back, arms and legs together
    d={A+'upperarm-muscle':x*arms,A+'upperarm-shoulder-muscle':x*arms,A+'lowerarm-muscle':x*arms*1.1,A+'hand-scale':x*.55*arms,T+'muscle-pectoral':x*.9,T+'muscle-dorsi':x,T+'vshape':x*v,A+'upperleg-muscle':x*legs,A+'lowerleg-muscle':x*legs,A+'foot-scale':x*.35}
    return {a:b for a,b in d.items() if b}
# The body, then the face. Bodies run the whole range; faces stay in balanced proportions and differ by bone structure, eyes, nose and lips.
P={
'zuri':(dict(male=.10,age=.47,muscle=.95,weight=.28,height=.66,prop=1,race=(1,0,.1)),{**pw(.35,arms=.8,legs=2.4,v=.6),NK+'scale-vert':.25},
  dict(male=0,age=.48,weight=.30,muscle=.8,race=(1,0,.1)),{H+'diamond':.80,K+'bones':1.05,K+'volume':-.55,C+'width':-.35,C+'prominent':.25,E+'scale':.55,E+'corner2':.95,N+'scale-horiz':-.45,N+'point-width':-.4,M+'cupidsbow':.6,M+'lowerlip-volume':.30},{'mouth-corner-puller': 0.15, 'eyebrows-@-down': 0.2}),
'books':(dict(male=1,age=.42,muscle=.18,weight=.02,height=.80,race=(0,0,1)),{T+'scale-horiz':-.35,A+'upperarm-scale-vert':.35,A+'lowerarm-scale-vert':.35,A+'hand-scale':.3,NK+'scale-vert':.4,NK+'scale-horiz':-.2},
  dict(male=1,age=.46,weight=.30,race=(0,.05,1)),{H+'oval':.35,H+'scale-vert':.15,E+'scale':.45,K+'bones':.55,K+'volume':-.4,C+'width':.10,C+'prominent':.35,C+'height':.15,N+'greek':.4,N+'scale-vert':.12,N+'point-width':-.3,M+'lowerlip-volume':.3,M+'upperlip-volume':.2},{'mouth-corner-puller': 0.75, 'eyebrows-left-up': 0.4, 'mouth-parling': 0.0}),
'pogo':(dict(male=.05,age=.44,muscle=.75,weight=.72,height=.30,race=(1,.1,.2)),{**pw(.45,arms=.6,legs=3.0,v=0),'buttocks/buttocks-volume':.4},
  dict(male=0,age=.45,weight=.70,race=(1,.1,.1)),{H+'round':.90,K+'volume':.70,K+'bones':.25,E+'scale':.75,N+'scale-horiz':-.25,N+'scale-vert':-.2,N+'point':.45,M+'cupidsbow':.4,M+'scale-horiz':.25,C+'width':-.05,C+'height':-.2},{'mouth-corner-puller': 1.1, 'mouth-upward-retraction': 0.45, 'mouth-open': 0.3}),
'tater':(dict(xw=.55,xm=.35,male=1,age=.48,muscle=.9,weight=1.0,height=.92,race=(0,0,1)),{**pw(.75,arms=1.4,legs=.35,v=.3),S+'pregnant':.40,NK+'scale-horiz':1.0,NK+'scale-vert':-.35},
  dict(male=1,age=.50,weight=.60,muscle=.9,race=(0,0,1)),{H+'square':.85,H+'rectangular':.3,C+'width':.95,C+'prominent':.65,C+'height':.25,C+'cleft':.4,K+'bones':.45,F+'trans':.45,B+'trans-down':.35,E+'scale':.05,N+'greek':.3,N+'point-width':.15,M+'lowerlip-volume':.25,M+'scale-horiz':.15},{'mouth-corner-puller': 0.7, 'eyebrows-@-down': 0.25}),
'mika':(dict(male=.05,age=.45,muscle=.55,weight=.32,height=.40,race=(0,1,.1)),{NK+'scale-vert':.15},
  dict(male=0,age=.45,weight=.42,race=(0,1,.1)),{H+'oval':.35,H+'invertedtriangular':.35,K+'bones':.25,K+'volume':.2,C+'width':-.45,C+'height':-.15,E+'scale':.95,N+'scale-horiz':-.3,N+'scale-vert':-.15,N+'point-width':-.3,M+'cupidsbow':.7,M+'lowerlip-volume':.50,M+'upperlip-volume':.3,M+'scale-horiz':-.2},{}),
'cricket':(dict(male=.85,age=.27,muscle=.5,weight=.36,height=.5,race=(.5,.1,.6)),{},
  dict(male=.9,age=.36,weight=.42,race=(.4,.1,.6)),{H+'oval':.3,E+'scale':.35,N+'point-width':-.2,K+'volume':.15,M+'lowerlip-volume':.2},{'mouth-corner-puller': 1.1, 'mouth-upward-retraction': 0.35, 'mouth-open': 0.12}),
'moss':(dict(male=1,age=.50,muscle=.85,weight=.30,height=.84,prop=1,race=(.15,.35,.6)),{**pw(.55,v=1.),S+'tone':.6},
  dict(male=1,age=.51,weight=.30,muscle=.8,race=(.10,.65,.30)),{H+'rectangular':.45,H+'diamond':.3,K+'bones':.95,K+'volume':-.7,C+'width':.45,C+'prominent':.50,C+'triangle':.25,B+'trans-down':.45,E+'corner2':.55,E+'scale':.10,N+'greek':.45,N+'point-width':-.25,M+'lowerlip-volume':.3,M+'upperlip-volume':.15},{'eye-@-slit': 0.12, 'mouth-corner-puller': 0.35}),
'juno':(dict(xm=.5,male=1,age=.53,muscle=1.0,weight=.62,height=.84,prop=1,race=(1,0,.05)),{**pw(1.25,arms=1.15,legs=.7,v=1.0),S+'tone':1.,NK+'scale-horiz':.6},
  dict(male=1,age=.54,weight=.36,muscle=1.,race=(1,0,.05)),{H+'square':.50,H+'rectangular':.35,C+'width':.75,C+'prominent':.65,C+'bones':.5,K+'bones':1.05,K+'volume':-.8,F+'trans':.35,B+'trans-down':.3,E+'scale':.10,N+'scale-horiz':-.10,N+'greek':.35,M+'cupidsbow':.3,M+'lowerlip-volume':.1},{'eyebrows-@-down': 0.35}),
'amara':(dict(male=.05,age=.50,muscle=.92,weight=.42,height=.98,prop=1,race=(.45,.1,.7)),{**pw(.50,arms=.9,legs=1.5,v=.5),NK+'scale-vert':.2},
  dict(male=0,age=.51,weight=.34,race=(.30,.1,.8)),{H+'oval':.75,H+'scale-vert':.08,K+'bones':.70,K+'volume':-.3,C+'width':-.1,C+'prominent':.15,E+'scale':.65,E+'corner2':.45,N+'greek':.75,N+'scale-vert':.10,N+'scale-horiz':-.35,N+'point-width':-.3,M+'cupidsbow':.6,M+'lowerlip-volume':.75,M+'upperlip-volume':.60},{'mouth-corner-puller': 0.35, 'eyebrows-right-up': 0.35}),
'rizo':(dict(male=1,age=.47,muscle=.92,weight=.06,height=.46,race=(.3,.15,.7)),{**pw(.45,arms=1.2,legs=.5,v=1.),S+'tone':1.},
  dict(male=1,age=.48,weight=.20,race=(.4,.1,.6)),{H+'invertedtriangular':.85,K+'bones':.80,K+'volume':-.75,C+'prominent':.55,C+'width':-.25,C+'triangle':.4,E+'scale':.40,E+'corner2':.25,N+'hump':.3,N+'scale-depth':.15,N+'point-width':-.35,M+'scale-horiz':.35,M+'lowerlip-volume':.3},{'mouth-corner-puller': 1.2, 'mouth-upward-retraction': 0.55, 'mouth-open': 0.12, 'eyebrows-right-up': 0.75}),
'nana':(dict(male=0,age=.86,muscle=.35,weight=.95,height=.20,race=(1,0,.2)),{'hip/hip-scale-horiz':.3,S+'pregnant':.4},
  dict(male=0,age=.70,weight=.62,race=(1,0,.15)),{H+'round':.45,K+'bones':.65,K+'volume':.2,E+'scale':.40,N+'scale-horiz':-.15,C+'width':.05,M+'cupidsbow':.3,M+'scale-horiz':.15},{'mouth-corner-puller': 1.05, 'mouth-upward-retraction': 0.3, 'mouth-open': 0.08}),
'fig':(dict(male=1,age=.64,muscle=.35,weight=.58,height=.62,race=(0,0,1)),{S+'pregnant':.32,T+'vshape':-.4},
  dict(male=1,age=.62,weight=.32,race=(.05,0,1)),{H+'oval':.35,H+'scale-vert':.18,F+'scale-vert':.15,C+'prominent':.45,C+'width':.15,K+'bones':.75,K+'volume':-.5,E+'scale':.25,N+'greek':.45,N+'hump':.3,N+'scale-vert':.2,N+'point-width':-.25},{'mouth-corner-puller': 0.1, 'eyebrows-right-up': 0.4}),
'sash':(dict(male=.05,age=.47,muscle=.85,weight=.30,height=.56,prop=1,race=(1,0,0)),{**pw(.30,arms=1.1,legs=1.4,v=.5),NK+'scale-vert':.15},
  dict(male=0,age=.47,weight=.38,race=(1,0,.05)),{H+'invertedtriangular':.95,F+'temple':.3,K+'bones':.70,K+'volume':.1,C+'width':-.65,C+'triangle':.3,E+'scale':.85,E+'corner2':.45,N+'scale-horiz':-.4,N+'scale-vert':-.12,N+'point-width':-.3,M+'cupidsbow':.7,M+'lowerlip-volume':.30,M+'upperlip-volume':.20,M+'scale-horiz':-.15},{'mouth-depression': 0.35, 'eyebrows-right-up': 0.7}),
'pike':(dict(xw=.25,xm=.35,male=1,age=.62,muscle=1.0,weight=1.0,height=.44,race=(0,0,1)),{**pw(1.0,arms=1.4,legs=-.15,v=.5),S+'pregnant':.80,A+'lowerleg-scale-vert':-.5,A+'upperleg-scale-vert':-.4,NK+'scale-horiz':1.0,NK+'scale-vert':-.35},
  dict(male=1,age=.63,weight=.85,muscle=1.,race=(.05,.25,.8)),{H+'square':1.05,H+'fat':.45,H+'scale-horiz':.3,C+'width':1.05,C+'prominent':.65,C+'jaw-drop':.2,K+'volume':.2,F+'trans':.85,B+'trans-down':.75,E+'scale':-.15,N+'volume':.45,N+'point-width':.5,N+'width2':.35,M+'scale-horiz':.35,M+'lowerlip-volume':.3},{'eyebrows-@-down': 0.6, 'mouth-depression': 0.5, 'mouth-upward-retraction': 0.75, 'mouth-open': 0.12}),
'hallie':(dict(male=.03,age=.47,muscle=.45,weight=.08,height=.92,prop=1,race=(0,.3,.8)),{A+'lowerleg-scale-vert':.35,A+'upperleg-scale-vert':.25,A+'lowerarm-scale-vert':.25,NK+'scale-vert':.3,NK+'scale-horiz':-.1},
  dict(male=0,age=.49,weight=.24,race=(0,.35,.8)),{H+'oval':.65,H+'scale-vert':.12,K+'bones':.90,K+'volume':-.7,C+'width':-.25,C+'prominent':.15,E+'scale':.70,E+'corner2':.30,N+'scale-horiz':-.4,N+'point-width':-.4,N+'greek':.3,M+'cupidsbow':.7,M+'lowerlip-volume':.60,M+'upperlip-volume':.45,M+'scale-horiz':-.1},{}),
'coo':(dict(xm=.35,male=1,age=.48,muscle=1.0,weight=.92,height=.30,race=(.8,.25,.2)),{**pw(1.05,arms=1.2,legs=.35,v=.5),T+'scale-horiz':.35,NK+'scale-horiz':.7},
  dict(male=1,age=.50,weight=.60,muscle=1.,race=(.95,.15,.05)),{H+'square':.35,H+'round':.35,H+'scale-horiz':.2,C+'width':.80,C+'prominent':.40,K+'bones':.55,K+'volume':.1,F+'trans':.4,E+'scale':.10,N+'scale-horiz':.25,N+'point-width':.25,N+'flaring':.3,M+'scale-horiz':.45},{'mouth-corner-puller': 1.15, 'mouth-upward-retraction': 0.75, 'mouth-open': 0.14}),
'ledge':(dict(male=1,age=.52,muscle=.62,weight=0.0,height=1,prop=.6,race=(0,.1,1)),{**pw(.25,legs=.3,v=.8),A+'upperarm-scale-vert':.6,A+'lowerarm-scale-vert':.6,A+'lowerleg-scale-vert':.7,A+'upperleg-scale-vert':.5,A+'hand-scale':.6,NK+'scale-vert':.35},
  dict(male=1,age=.54,weight=.05,race=(0,.05,1)),{H+'rectangular':.80,H+'scale-vert':.40,H+'scale-horiz':-.2,K+'bones':1.10,K+'volume':-1.1,C+'prominent':.80,C+'height':.45,C+'width':.30,N+'hump':.85,N+'scale-vert':.4,N+'scale-depth':.35,N+'point':-.25,N+'point-width':-.35,F+'trans':.35,B+'trans-down':.35,E+'scale':.05,M+'lowerlip-volume':.35,M+'scale-horiz':.15},{'mouth-depression': 0.45}),
'feather':(dict(xm=.45,male=.14,age=.49,muscle=1.0,weight=.50,height=.58,prop=1,race=(1,0,.05)),{**pw(.90,arms=1.2,legs=1.3,v=.9),S+'tone':1.},
  dict(male=.05,age=.50,weight=.42,muscle=1.,race=(1,0,.15)),{H+'square':.65,K+'bones':.85,K+'volume':-.3,C+'width':.40,C+'prominent':.35,E+'scale':.50,E+'corner2':.35,N+'scale-horiz':-.25,N+'point-width':-.2,M+'cupidsbow':.4,M+'scale-horiz':.35,M+'lowerlip-volume':.15},{'mouth-corner-puller': 1.1, 'mouth-upward-retraction': 0.6, 'mouth-open': 0.12, 'eyebrows-left-up': 0.4}),
'salty':(dict(xw=.40,male=1,age=.45,muscle=.55,weight=1.0,height=.36,race=(0,0,1)),{**pw(.35,arms=1.4,legs=1.,v=-.3),S+'pregnant':1.5,NK+'scale-horiz':.4},
  dict(male=1,age=.46,weight=.90,race=(0,0,1)),{H+'round':.75,H+'fat':.30,K+'volume':.55,C+'width':.55,C+'prominent':.30,E+'scale':.45,N+'point':.35,N+'point-width':.2,NK+'double':.2,M+'lowerlip-volume':.3,M+'upperlip-volume':.15,M+'scale-horiz':.2},{'mouth-corner-puller': 1.1, 'mouth-upward-retraction': 0.45, 'mouth-open': 0.3}),
'beak':(dict(xm=.60,male=.16,age=.51,muscle=1.0,weight=.72,height=.92,prop=1,race=(0,0,1)),{**pw(1.15,arms=1.2,legs=1.1,v=1.0),NK+'scale-horiz':.35},
  dict(male=.05,age=.52,weight=.40,muscle=1.,race=(0,0,1)),{H+'rectangular':.40,H+'diamond':.40,K+'bones':1.0,K+'volume':-.45,C+'prominent':.40,C+'width':.20,E+'scale':.55,E+'corner2':.35,N+'hump':.75,N+'greek':.45,N+'scale-vert':.12,N+'scale-horiz':-.3,N+'point-width':-.3,M+'cupidsbow':.5,M+'lowerlip-volume':.60,M+'upperlip-volume':.4,M+'scale-horiz':.3},{'mouth-upward-retraction': 0.7, 'mouth-open': 0.45, 'mouth-corner-puller': 0.35}),
'dune':(dict(xm=.30,male=1,age=.49,muscle=1.0,weight=.40,height=.78,prop=1,race=(.1,.15,.9)),{**pw(.80,arms=1.,legs=.6,v=1.5),S+'tone':1.},
  dict(male=1,age=.49,weight=.28,muscle=.9,race=(.05,.05,1)),{H+'square':.45,H+'rectangular':.25,C+'cleft':1.,C+'width':.65,C+'prominent':.60,C+'height':.15,K+'bones':.90,K+'volume':-.7,B+'trans-down':.25,E+'scale':.30,E+'corner2':.25,N+'greek':.55,N+'point-width':-.35,M+'lowerlip-volume':.35,M+'upperlip-volume':.2,M+'scale-horiz':.2},{'mouth-corner-puller': 0.85, 'mouth-upward-retraction': 0.35, 'mouth-open': 0.06, 'eyebrows-left-up': 0.35}),
'flurry':(dict(male=.03,age=.56,muscle=.70,weight=.26,height=.90,prop=1,race=(1,0,0)),{**pw(.20,legs=1.2,v=.4),NK+'scale-vert':.35,NK+'scale-horiz':-.1},
  dict(male=0,age=.56,weight=.22,race=(1,0,.05)),{H+'oval':.45,H+'diamond':.50,F+'scale-vert':.15,H+'scale-vert':.10,K+'bones':1.25,K+'volume':-.85,C+'width':-.15,C+'prominent':.15,E+'scale':.45,E+'corner2':.95,N+'scale-horiz':-.4,N+'scale-vert':.08,N+'point-width':-.3,M+'cupidsbow':.7,M+'lowerlip-volume':.45,M+'upperlip-volume':.4},{'mouth-corner-puller': 0.12}),
'drift':(dict(xw=.45,xm=.85,male=1,age=.55,muscle=1.0,weight=1.0,height=1,race=(0,0,1)),{**pw(1.55,arms=1.35,legs=.15,v=.9),T+'scale-horiz':.5,NK+'scale-horiz':1.4,NK+'scale-vert':-.25},
  dict(male=1,age=.57,weight=.65,muscle=1.,race=(0,0,1)),{H+'square':.85,H+'scale-horiz':.2,C+'width':1.0,C+'prominent':.6,K+'bones':.75,F+'trans':1.0,B+'trans-down':.95,E+'scale':-.10,N+'greek':.4,N+'width1':.4,N+'volume':.3,N+'scale-vert':.15,M+'lowerlip-volume':.3},{'eyebrows-@-down': 0.6, 'mouth-depression': 0.3}),
'slush':(dict(male=.95,age=.45,muscle=.95,weight=.22,height=.34,prop=1,race=(0,.85,.3)),{**pw(.55,arms=1.1,legs=1.2,v=1.),S+'tone':1.},
  dict(male=.9,age=.47,weight=.22,race=(0,1,.1)),{H+'invertedtriangular':.95,H+'diamond':.45,K+'bones':.95,K+'volume':-.55,C+'width':-.30,C+'triangle':.55,C+'prominent':.3,E+'corner2':.95,E+'scale':.35,N+'greek':.25,N+'point-width':-.35,M+'cupidsbow':.3,M+'scale-horiz':.3,M+'lowerlip-volume':.25},{'mouth-corner-puller': 1.2, 'mouth-upward-retraction': 0.5, 'mouth-open': 0.08, 'eyebrows-right-up': 0.4}),
}
# How each head is pushed past natural. Types are in hero.py; the rest is what makes that one person.
HERO={
'zuri':('heroine',dict(cheek=.95,hollow=1.0,chinw=-.45,nosew=-.35,jaw=-.05,tilt=.34,brow=.35,slash=.35,ink=.7,glare=.45,muz=-.2)),
'books':('slick',dict(jaw=.05,jawl=.0,chinw=-.35,nosel=1.1,noset=1.1,brow=.55,long=.09,neck=-.25,skull=.98,ey=.95,glare=.1,slash=0)),
'pogo':('heroine',dict(ex=1.26,ey=1.12,cheek=.55,hollow=-.4,chinw=-.25,mw=1.10,noseup=.8,skull=1.0,glare=-.15)),
'tater':('bruiser',dict(brow=.95,jaw=1.35,jawl=1.3,chinw=1.2,md=-.1,neck=.7,ey=.84,skull=.86,naso=.8,furrow=.5,lines=0,glare=.45,slash=.5)),
'mika':('heroine',dict(ex=1.30,ey=1.06,tilt=.30,chinw=-.85,jawl=-.6,nosew=-.6,mw=.80,glare=.05,muz=-.3)),
'cricket':('slick',dict(jaw=-.35,jawl=-.3,chinw=-.6,ex=1.20,ey=1.05,brow=.35,sock=.35,nosel=.3,noset=.5,noseup=.6,slash=0,hollow=.3,neck=-.2,skull=1.,long=0,ink=.7,es=1.06,glare=.35)),
'moss':('slick',dict(brow=.95,ey=.74,jaw=.55,chinw=.3,long=.09,nosel=.9,tilt=.08,naso=.45,glare=.1,slash=.45)),
'juno':('hero',dict(cheek=1.35,hollow=1.35,jaw=.95,brow=1.1,neck=.5,chinw=.7,skull=.88,glare=1.05)),
'amara':('heroine',dict(ex=1.18,ey=1.0,cheek=.75,hollow=.75,chinw=-.35,nosel=.8,long=.04,tilt=.24,brow=.3,glare=.0)),
'rizo':('slick',dict(jaw=-.05,chinw=-.35,chinf=.8,hook=.5,nosel=.8,cheek=1.1,hollow=1.2,ex=1.1,tilt=.28,neck=-.1,naso=.7,glare=.55,slash=.5)),
'nana':('heroine',dict(ex=1.04,ey=.80,brow=.55,sock=.7,cheek=1.0,hollow=.7,chinf=.9,chinw=.1,jaw=.25,jawl=.2,nosew=.4,noset=.7,noseup=0,mw=1.10,es=1.,tilt=.16,skull=.96,naso=1.,lines=1.,ink=.95,furrow=.8,slash=.6,glare=.35)),
'fig':('hero',dict(brow=1.15,ey=.74,hook=.6,nosel=1.1,jaw=.3,lines=1.,naso=1.,long=.09,neck=0,skull=.96,glare=.5,slash=.8)),
'sash':('heroine',dict(ex=1.24,ey=1.02,tilt=.34,chinw=-.75,brow=.45,md=.55,mw=.80,furrow=.9,glare=0.65,muz=-.75)),
'pike':('bruiser',dict(brow=1.7,sock=1.4,ey=.66,jaw=1.55,jawl=1.4,chinf=1.4,chinw=1.4,nosew=1.4,md=1.2,muz=1.0,skull=.80,neck=1.0,lines=1.,lipl=.6,glare=1.5)),
'hallie':('heroine',dict(ex=1.22,ey=.94,tilt=.32,chinw=-.65,cheek=.75,hollow=.95,long=.05,nosew=-.65,mw=.82,glare=.0,muz=-.35)),
'coo':('bruiser',dict(brow=1.0,ey=.78,jaw=1.25,md=-.4,muz=.7,nosew=1.0,neck=.8,mw=1.12,skull=.88,lines=.0,glare=.8)),
'ledge':('hero',dict(brow=1.35,sock=1.3,ey=.66,cheek=1.6,hollow=1.15,jaw=.5,chinf=1.2,chinl=.12,hook=1.1,nosel=1.2,long=.12,md=.8,neck=-.1,naso=1.,glare=1.2)),
'feather':('heroine',dict(ex=1.16,ey=1.0,brow=.55,cheek=1.0,hollow=.9,jaw=.35,jawl=.25,chinw=-.05,nosew=-.15,mw=1.08,tilt=.32,slash=.45,ink=.8,neck=.15,naso=.3,furrow=.5,glare=0.55)),
'salty':('bruiser',dict(brow=.9,ey=.86,hollow=-.2,cheek=.8,jaw=1.0,md=-.5,noset=.9,nosew=.9,slash=0,furrow=.3,skull=.9,neck=.7,lines=0,naso=1.,glare=.25)),
'beak':('heroine',dict(ex=1.16,ey=.98,brow=.6,cheek=1.1,hollow=1.1,jaw=.35,jawl=.2,chinf=.7,chinw=-.05,hook=1.2,nosel=1.1,noseup=-.3,nosew=-.3,mw=1.06,tilt=.32,slash=.5,ink=.85,neck=.25,naso=.35,furrow=.6,glare=1.0)),
'dune':('hero',dict(jaw=.85,chinw=.6,ey=.84,tilt=.22,brow=1.0,nosel=.9,md=-.2,naso=.45,glare=.65,slash=.7)),
'flurry':('heroine',dict(ex=1.24,ey=.88,tilt=.36,cheek=1.15,hollow=1.25,chinw=-.55,long=.05,nosew=-.45,brow=.35,glare=.05,muz=-.55)),
'drift':('bruiser',dict(brow=1.75,sock=1.45,ey=.68,nosel=1.0,noset=1.0,nosew=1.2,cheek=1.3,skull=.82,neck=1.1,lines=1.,glare=1.5)),
'slush':('slick',dict(jaw=.05,chinw=-.45,chinf=.8,cheek=1.15,hollow=1.1,tilt=.38,ex=1.14,ey=.80,nosel=.6,brow=.8,naso=.45,glare=0.55,slash=.0)),
}
_avg={}
HEADW=None; HDV=np.where((BASE[:13380,1]>BASE[:13380,1].max()-2.2)&(np.hypot(BASE[:13380,0],BASE[:13380,2])<1.4))[0]
def headmask(V):   # 1 on the head, fades out down the neck, measured on the base mesh so it is the same vertices for everyone
    global HEADW
    if HEADW is None:
        y=BASE[:,1]; j=joint(BASE,'neck____head') if 'neck____head' in SK['joints'] else joint(BASE,'neck02____head'); hd=joint(BASE,'head____head')
        r=np.hypot(BASE[:,0],BASE[:,2]-hd[2]); HEADW=np.clip((y-(j[1]+.1))/(hd[1]+.25-j[1]),0,1)*(r<1.6); HEADW=HEADW**2*(3-2*HEADW)
    return HEADW
_f=(BASE[:,1]-6.2)+.5*(BASE[:,2]-1.1); _f=np.clip((_f+.42)/.44,0,1)*(np.hypot(BASE[:,0],BASE[:,2]-.5)<1.7)*(BASE[:,1]>5.7); FACEW=_f*_f*(3-2*_f)   # the whole face down to the underside of the chin, fading down the neck
FK=.74
def make(id,head=1.09):
    """builds the body and the face as two people, then sets the face on the body, fading together down the neck"""
    mac,mods,face,fm,ex=P[id]; mac=dict(mac); xw=mac.pop('xw',0); xm=mac.pop('xm',0); V=person(**mac)
    for k,q in (('weight',xw),('muscle',xm)):       # past the end of the scale, for the giants
        if q: V+=q*(person(**{**mac,k:1.})-person(**{**mac,k:.5}))*(1-.65*headmask(V)[:,None])
    f={**dict(height=.5,muscle=.55,prop=.75),**face}; Q=person(**f); apply(Q,{a:b*FK for a,b in fm.items()}); expr(Q,{a:b for a,b in ex.items()}); w=FACEW[:,None]; c=joint(V,'head____head'); d=joint(Q,'head____head'); s=np.clip(np.ptp(V[HDV,1])/np.ptp(Q[HDV,1]),.90,1.08); Q=(Q-d)*s*head+c
    V=V*(1-w)+Q*w; apply(V,mods); return V
if __name__=='__main__':
    from look import view; import cv2,sys
    ids=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else list(P); F=tris('body'); hw=headmask(BASE); jn=joint(BASE,'neck01____head')[1]; keep=(BASE[F][:,:,1].min(1)>jn-.7)&(np.abs(BASE[F][:,:,0]).max(1)<2.2); F=F[keep]
    X=[tris(g) for g in ('helper-l-eye','helper-r-eye')]; TT=[tris(g) for g in('helper-upper-teeth','helper-lower-teeth')]; L=[tris(g) for g in('helper-l-eyelashes-1','helper-r-eyelashes-1')]; ims=[]
    for id in ids:
        V=make(id); N=normals(V,F); top=V[:13380][BASE[:13380,1]>7.5][:,1].max(); c=(0,top-1.35,.3)
        m=[(V,F,N,(150,180,225))]+[(V,e,normals(V,e),(250,250,250)) for e in X+TT]+[(V,e,normals(V,e),(40,30,40)) for e in L]
        im=view(m,(380,430),.5,c,3.5); cv2.putText(im,id,(8,24),0,.7,(255,255,255),2); ims.append(im)
    while len(ims)%6: ims.append(np.zeros_like(ims[0]))
    import json; C_=json.load(open(HERE+'cast.json')); FB_=tris('body'); BB=[]
    for id in ids:
        V=make(id); g=V[:13380,1]; sc=C_[id]['h']*6.15/np.ptp(g); V=(V-[0,g.min(),0])*sc; BB.append(cv2.putText(view([(V,FB_,normals(V,FB_),(150,180,225))],(300,520),.35,(0,3.8,0),8.0),id,(8,22),0,.7,(255,255,255),2))
    while len(BB)%8: BB.append(np.zeros_like(BB[0]))
    cv2.imwrite(HERE+'bodies.png',np.vstack([np.hstack(BB[i:i+8]) for i in range(0,len(BB),8)]))
    cv2.imwrite(HERE+'heads.png',np.vstack([np.hstack(ims[i:i+6]) for i in range(0,len(ims),6)]))
