# BearLoop - uygulama ikonu (gece sahnesi + 3D ayı + Fredoka yazı). Patron onayladı.
# Kullanım: python tools/icon.py  (Blender ayı karesi tools/blender/frames/run1_front.png gerekir)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, random, numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B=os.path.join(ROOT,'tools','blender')+os.sep; C=os.path.join(ROOT,'entry','src','main','js','default','common')+os.sep
S=1024; TY=812; FS=150
bg=Image.open(C+'bg_c.png').convert('RGBA')
im=bg.crop((40,20,426,406)).resize((S,S),Image.LANCZOS).filter(ImageFilter.GaussianBlur(3))
random.seed(4)
glow=Image.new('RGBA',(S,S)); g=ImageDraw.Draw(glow)
for _ in range(40):
    x,y=random.randint(40,S-40),random.randint(30,420); r=random.choice([2,3,3,4]); g.ellipse([x-r,y-r,x+r,y+r],fill=(255,255,230,230))
for _ in range(12):
    x,y=random.randint(120,S-120),random.randint(560,720); r=random.randint(5,8); g.ellipse([x-r,y-r,x+r,y+r],fill=(255,230,120,255))
im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(6))); im.alpha_composite(glow)
halo=Image.new('RGBA',(S,S)); ImageDraw.Draw(halo).ellipse([S/2-300,S/2-400,S/2+300,S/2+180],fill=(255,200,90,90))
im.alpha_composite(halo.filter(ImageFilter.GaussianBlur(90)))
bear=Image.open(B+'frames/run1_front.png').convert('RGBA'); bear=bear.crop(bear.getbbox())
h=640; bear=bear.resize((int(bear.width*h/bear.height),h),Image.LANCZOS)
bx,by=int(S/2-bear.width/2),80
rim=Image.new('RGBA',(S,S)); rim.alpha_composite(bear,(bx,by))
rl=Image.new('RGBA',(S,S),(255,214,120,0)); rl.putalpha(rim.split()[3].filter(ImageFilter.GaussianBlur(10)).point(lambda v:int(v*0.55))); im.alpha_composite(rl)
sh=Image.new('RGBA',(S,S)); ImageDraw.Draw(sh).ellipse([S/2-180,by+h-40,S/2+180,by+h+25],fill=(0,0,0,120)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)))
im.alpha_composite(bear,(bx,by))
vig=Image.new('L',(S,S),0); ImageDraw.Draw(vig).ellipse([-120,-120,S+120,S+120],fill=255); vig=vig.filter(ImageFilter.GaussianBlur(120))
im=Image.composite(im,Image.new('RGBA',(S,S),(5,8,30,255)),vig)
band=Image.new('RGBA',(S,S)); ImageDraw.Draw(band).rectangle([0,TY-90,S,S],fill=(10,12,40,190)); im.alpha_composite(band.filter(ImageFilter.GaussianBlur(30)))
F=ImageFont.truetype(os.path.join(ROOT,'tools','fonts','Fredoka-TR.ttf'),FS); F.set_variation_by_name('Bold')
txt=Image.new('RGBA',(S,S)); ImageDraw.Draw(txt).text((S/2+5,TY+9),'BearLoop',font=F,fill=(30,15,0,200),anchor='mm',stroke_width=15,stroke_fill=(30,15,0,200))
im.alpha_composite(txt.filter(ImageFilter.GaussianBlur(8)))
txt=Image.new('RGBA',(S,S)); ImageDraw.Draw(txt).text((S/2,TY),'BearLoop',font=F,fill=(255,194,26),anchor='mm',stroke_width=13,stroke_fill=(74,42,16))
im.alpha_composite(txt)
grad=Image.new('RGBA',(S,S)); gd=ImageDraw.Draw(grad)
for y in range(TY-80,TY+80): k=(y-TY+80)/160; gd.line([(0,y),(S,y)],fill=(255,int(238-62*k),int(130-110*k),255))
mask=Image.new('L',(S,S),0); ImageDraw.Draw(mask).text((S/2,TY),'BearLoop',font=F,fill=255,anchor='mm')
im.paste(grad,(0,0),mask)
hm=np.zeros((S,S),np.uint8); hm[TY-75:TY-20,:]=80
im.paste(Image.new('RGBA',(S,S),(255,250,225,255)),(0,0),Image.fromarray(np.minimum(np.array(mask),hm)))
m=Image.new('L',(S,S),0); ImageDraw.Draw(m).ellipse([0,0,S-1,S-1],fill=255)
out=Image.new('RGBA',(S,S)); out.paste(im,(0,0),m); out.save('/tmp/icon/icon_c2.png')
sheet=Image.new('RGB',(1180,560),(28,34,30)); dd=ImageDraw.Draw(sheet)
H=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26); s=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
dd.text((20,14),'BearLoop · İkon C (gece sahnesi, yüksek kalite)',font=H,fill=(250,214,90))
b=out.resize((460,460),Image.LANCZOS); sheet.paste(b,(20,70),b)
x=530
for z in [216,112,64]:
    sm=out.resize((z,z),Image.LANCZOS); sheet.paste(sm,(x,300-z//2),sm); dd.text((x+z//2,430),'%dpx'%z,font=s,fill=(220,220,220),anchor='mm'); x+=z+40
dd.text((sheet.width-200,sheet.height-30),'Hazırlayan: Yağız',font=s,fill=(250,214,90))
sheet.save('/mnt/project-files/run-bear-preview/ikon-c-gece.png')
