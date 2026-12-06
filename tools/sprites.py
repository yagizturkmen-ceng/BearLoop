from PIL import Image, ImageDraw
import sys
OUT=sys.argv[1]; K=4
OL='#3b2412'; FUR='#9a6332'; FUR2='#7d4c22'; TAN='#e2bf8f'; SC='#ffcf1f'; SC2='#e0a800'; BAG='#d6453d'; BAG2='#a8302a'
def E(d,b,fill,w=3): d.ellipse([v*K for v in b],fill=fill,outline=OL,width=w*K//2)
def RR(d,b,r,fill,w=3): d.rounded_rectangle([v*K for v in b],radius=r*K,fill=fill,outline=OL,width=w*K//2)
def back(frame):
    W,H=72,84; im=Image.new('RGBA',(W*K,H*K),(0,0,0,0)); d=ImageDraw.Draw(im)
    if frame=='jump': lo,ro,ly=-2,-2,-6; la,ra=-8,-8
    elif frame=='a': lo,ro,ly=-6,2,0; la,ra=-5,5
    else: lo,ro,ly=2,-6,0; la,ra=5,-5
    # bacaklar
    RR(d,(22,62+lo+ly,33,80+lo+ly),5,FUR2); RR(d,(39,62+ro+ly,50,80+ro+ly),5,FUR2)
    E(d,(21,74+lo+ly,34,82+lo+ly),TAN); E(d,(38,74+ro+ly,51,82+ro+ly),TAN)
    # kollar
    E(d,(9,42+la,22,62+la),FUR2); E(d,(50,42+ra,63,62+ra),FUR2)
    # gövde
    E(d,(16,36,56,74),FUR)
    # kuyruk
    E(d,(32,66,40,73),TAN,2)
    # sırt çantası
    RR(d,(23,42,49,64),6,BAG); RR(d,(27,52,45,60),3,BAG2,2)
    d.line([(27*K,43*K),(24*K,38*K)],fill=OL,width=3*K); d.line([(45*K,43*K),(48*K,38*K)],fill=OL,width=3*K)
    # baş
    E(d,(8,3,20,15),FUR); E(d,(11,6,17,12),TAN,0)
    E(d,(52,3,64,15),FUR); E(d,(55,6,61,12),TAN,0)
    E(d,(12,5,60,43),FUR)
    E(d,(22,10,36,20),'#ab7440',0)  # parlama
    E(d,(18,46,30,66),'#b07842',0)  # gövde ışığı
    # atkı + uçuşan uç
    RR(d,(14,34,58,44),5,SC)
    tail = [(46,40),(64,46+(4 if frame=='a' else -2)),(62,52+(4 if frame=='a' else -2)),(44,44)] if frame!='b' else [(26,40),(8,46),(10,52),(28,44)]
    d.polygon([(x*K,y*K) for x,y in tail],fill=SC,outline=OL,width=K)
    d.line([(20*K,39*K),(52*K,39*K)],fill=SC2,width=2*K)
    return im.resize((96,112),Image.LANCZOS)
def face():
    W=H=150; im=Image.new('RGBA',(W*K,H*K),(0,0,0,0)); d=ImageDraw.Draw(im)
    E(d,(14,10,48,44),FUR,4); E(d,(22,18,40,36),TAN,0)
    E(d,(102,10,136,44),FUR,4); E(d,(110,18,128,36),TAN,0)
    E(d,(18,20,132,128),FUR,4)
    E(d,(48,70,102,116),TAN,0)
    for cx in (52,98):
        E(d,(cx-10,52,cx+10,74),'#1a0f08',0); E(d,(cx-5,55,cx+1,62),'#ffffff',0)
    E(d,(30,78,46,88),'#f08f80',0); E(d,(104,78,120,88),'#f08f80',0)
    RR(d,(64,74,86,88),7,'#2a170a',0)
    d.arc([62*K,84*K,76*K,100*K],20,160,fill=OL,width=3*K); d.arc([74*K,84*K,88*K,100*K],20,160,fill=OL,width=3*K)
    RR(d,(26,118,124,136),9,SC,4)
    d.polygon([(x*K,y*K) for x,y in [(96,128),(118,148),(104,150),(88,132)]],fill=SC,outline=OL,width=2*K)
    return im.resize((110,110),Image.LANCZOS)
back('a').save(OUT+'/bear_run1.png'); back('b').save(OUT+'/bear_run2.png'); back('jump').save(OUT+'/bear_jump.png'); face().save(OUT+'/bear_face.png')
