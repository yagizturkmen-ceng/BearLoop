import sys, random, math
from PIL import Image, ImageDraw, ImageFilter
OUT=sys.argv[1]; K=3; random.seed(7)
CX,HY,GY,LG=233,120,372,105
sc=lambda z:0.18+0.82*z*z; yA=lambda z:HY+(GY-HY)*z*z
OL=(45,28,14,255)
def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
def hexc(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))

# ---------- arka plan ----------
def background():
    W=466*K; im=Image.new('RGB',(W,W)); d=ImageDraw.Draw(im)
    top,mid=hexc('#2c5c9e'),hexc('#f3c58e')
    for y in range(HY*K):
        d.line([(0,y),(W,y)],fill=lerp(top,mid,(y/(HY*K))**1.6))
    # güneş
    d.ellipse([300*K,62*K,350*K,112*K],fill=(255,226,160)); 
    # uzak dağlar
    def ridge(base,amp,col,seed,step=18):
        random.seed(seed); pts=[(0,base*K)]
        x=0
        while x<=466:
            pts.append((x*K,(base-random.uniform(0.3,1)*amp)*K)); x+=step
        pts+= [(W,base*K),(W,(HY+5)*K),(0,(HY+5)*K)]
        d.polygon(pts,fill=col)
    ridge(112,38,(120,138,170),3,28); ridge(116,26,(84,110,120),5,20)
    # orman şeridi (küçük çamlar)
    random.seed(11)
    for x in range(-6,472,7):
        h=random.randint(10,20); b=HY+2
        d.polygon([((x-5)*K,b*K),((x+5)*K,b*K),(x*K,(b-h)*K)],fill=(28,70,44))
    # çimen
    g1,g2=hexc('#4f8a3e'),hexc('#2f6a2e')
    for y in range(HY*K,W):
        t=(y-HY*K)/(W-HY*K); d.line([(0,y),(W,y)],fill=lerp(g1,g2,t))
    # çimen dokusu
    for _ in range(5000):
        y=random.uniform(HY,466); x=random.uniform(0,466); s=0.4+2.2*((y-HY)/346)
        c=random.choice([(70,125,55),(38,90,38),(90,140,60)])
        d.line([(x*K,y*K),((x+random.uniform(-1,1)*s)*K,(y-2.5*s)*K)],fill=c,width=max(1,int(s*K*0.4)))
    # yol
    left=[];right=[]
    for i in range(0,121):
        z=i/100; y=yA(z); w=1.62*LG*sc(z)
        left.append(((CX-w)*K,y*K)); right.append(((CX+w)*K,y*K))
    d.polygon(left+right[::-1],fill=(150,106,64))
    # yol gölgesi/gradyan
    ov=Image.new('RGBA',(W,W),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for i in range(0,120):
        z0=i/100; z1=(i+1)/100
        a=int(70*(1-z0))
        od.polygon([((CX-1.62*LG*sc(z0))*K,yA(z0)*K),((CX+1.62*LG*sc(z0))*K,yA(z0)*K),((CX+1.62*LG*sc(z1))*K,yA(z1)*K),((CX-1.62*LG*sc(z1))*K,yA(z1)*K)],fill=(40,30,30,a))
    im.paste(ov,(0,0),ov); d=ImageDraw.Draw(im)
    # toprak benekleri ve taşlar
    for _ in range(1800):
        z=math.sqrt(random.random())*1.15; y=yA(z); w=1.55*LG*sc(z); x=CX+random.uniform(-w,w); s=sc(z)
        c=random.choice([(128,88,52),(170,126,80),(115,80,48),(185,150,105)])
        r=random.uniform(0.6,2.2)*s
        d.ellipse([(x-r)*K,(y-r*0.6)*K,(x+r)*K,(y+r*0.6)*K],fill=c)
    # tekerlek izi gibi şerit izleri
    for lane in (-1,0,1):
        for i in range(0,115,2):
            z=i/100;y=yA(z);x=CX+lane*LG*sc(z);s=sc(z)
            d.ellipse([(x-9*s)*K,(y-1.5*s)*K,(x+9*s)*K,(y+1.5*s)*K],fill=(136,94,56))
    # yol kenarı taşları
    for i in range(0,118):
        z=i/100; s=sc(z)
        for side in (-1,1):
            x=CX+side*1.62*LG*s; y=yA(z)
            if random.random()<0.6:
                r=random.uniform(2,4.5)*s
                d.ellipse([(x-r)*K,(y-r*0.7)*K,(x+r)*K,(y+r*0.7)*K],fill=random.choice([(120,120,118),(150,148,140),(95,95,92)]))
    im=im.resize((466,466),Image.LANCZOS)
    im.save(OUT+'/bg.png',optimize=True)

# ---------- sprite yardımcıları ----------
BUCKETS=[0.2,0.28,0.38,0.5,0.62,0.76,0.9,1.05,1.2]
def canvas(w,h): im=Image.new('RGBA',(w*K*2,h*K*2),(0,0,0,0)); return im,ImageDraw.Draw(im)
S=K*2
def P(pts): return [(x*S,y*S) for x,y in pts]
def B(b): return [v*S for v in b]

def rock(w=70,h=58):
    im,d=canvas(w,h)
    d.ellipse(B((4,h-10,w-4,h-1)),fill=(0,0,0,70))
    d.polygon(P([(6,h-6),(3,30),(14,10),(32,3),(52,6),(66,22),(67,h-8),(40,h-3)]),fill=(118,120,124),outline=OL,width=S)
    d.polygon(P([(14,12),(32,5),(50,8),(40,24),(20,28)]),fill=(160,162,166))
    d.polygon(P([(44,30),(64,24),(65,h-9),(42,h-5)]),fill=(92,94,98))
    d.line(P([(28,30),(36,40),(33,50)]),fill=(70,70,74),width=S)
    for x,y,r in [(18,8,7),(30,4,6),(42,6,5)]:
        d.ellipse(B((x-r,y-r/2,x+r,y+r/1.5)),fill=(84,140,60))
    return im
def log(w=335,h=42):
    im,d=canvas(w,h)
    d.ellipse(B((10,h-9,w-10,h-1)),fill=(0,0,0,70))
    d.rounded_rectangle(B((14,4,w-14,h-6)),radius=16*S,fill=(122,76,36),outline=OL,width=S)
    for y in (12,20,28):
        d.line(P([(30,y),(w-40,y+random.randint(-2,2))]),fill=(96,58,26),width=S)
    d.rectangle(B((24,6,w-24,10)),fill=(150,98,52))
    for cx in (20,w-20):
        d.ellipse(B((cx-14,4,cx+14,h-6)),fill=(214,170,110),outline=OL,width=S)
        d.ellipse(B((cx-8,10,cx+8,h-12)),outline=(160,112,62),width=S)
        d.ellipse(B((cx-3,16,cx+3,h-18)),fill=(160,112,62))
    for x in (90,200,260):
        d.ellipse(B((x-10,0,x+10,9)),fill=(84,140,60))
    return im
def honey(w=40,h=46):
    im,d=canvas(w,h)
    d.ellipse(B((2,2,w-2,h-2)),fill=(255,220,90,70))
    d.ellipse(B((7,14,w-7,h-4)),fill=(240,160,20),outline=OL,width=S)
    d.ellipse(B((11,18,20,28)),fill=(255,226,140))
    d.rounded_rectangle(B((10,8,w-10,16)),radius=3*S,fill=(200,60,50),outline=OL,width=S)
    d.polygon(P([(13,20),(18,32),(14,36),(10,30)]),fill=(255,200,60))
    d.ellipse(B((w/2-6,26,w/2+6,36)),fill=(255,236,170),outline=OL,width=S)
    return im
def tree(w=120,h=200):
    im,d=canvas(w,h)
    d.ellipse(B((20,h-14,w-20,h-2)),fill=(0,0,0,70))
    d.rectangle(B((w/2-8,h-40,w/2+8,h-6)),fill=(98,62,30),outline=OL,width=S)
    layers=[(h-34,58,(30,92,48)),(h-76,48,(36,104,54)),(h-114,38,(44,116,60)),(h-148,26,(54,130,68))]
    for base,half,col in layers:
        d.polygon(P([(w/2-half,base),(w/2+half,base),(w/2,base-62)]),fill=col,outline=OL,width=S)
        d.polygon(P([(w/2,base-60),(w/2+half-6,base-4),(w/2+6,base-4)]),fill=tuple(max(0,c-18) for c in col))
    return im
def export(name,fn,size):
    big=fn()
    for i,s in enumerate(BUCKETS):
        w=max(4,round(size[0]*s)); h=max(4,round(size[1]*s))
        big.resize((w,h),Image.LANCZOS).save('%s/%s_%d.png'%(OUT,name,i),optimize=True)
background()
export('rock',rock,(70,58)); export('log',log,(335,42)); export('honey',honey,(54,62)); export('tree',tree,(120,200))
