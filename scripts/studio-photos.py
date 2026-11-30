# Immagini prodotto di studio -> WebP 1600x1200 (4:3), pezzo al ~74%, fondo esteso sfumato.
# Uso: python scripts/studio-photos.py ../00_MATERIALE/immagini-sito/prodotti public/foto/studio anteprima.jpg
import sys,glob,os
import numpy as np
from PIL import Image, ImageFilter
src,dst,prev=sys.argv[1:4]
os.makedirs(dst,exist_ok=True)
sheet=[]
FILL=0.74
for f in sorted(glob.glob(src+'/*.png')):
    im=Image.open(f).convert('RGB'); W,H=im.size
    sm=im.resize((512,int(512*H/W)))
    hsv=np.array(sm.convert('HSV')); sat,val=hsv[:,:,1],hsv[:,:,2]
    # pezzo = parti colorate (rame, ottone) o scure (guaina nera della twistabile) sul fondo grigio chiaro
    m=Image.fromarray((((sat>70)|(val<90))*255).astype('uint8')).filter(ImageFilter.MedianFilter(5))
    s=W/512; x0,y0,x1,y1=[v*s for v in m.getbbox()]
    bw,bh=x1-x0,y1-y0; cx,cy=(x0+x1)/2,(y0+y1)/2
    cw=max(bw/FILL,bh/FILL*4/3); ch=cw*3/4
    l,t=int(cx-cw/2),int(cy-ch/2); r,b=int(l+cw),int(t+ch)
    a=np.array(im)
    pl,pt,pr,pb=max(0,-l),max(0,-t),max(0,r-W),max(0,b-H)
    if pl or pt or pr or pb:
        NH,NW=H+pt+pb,W+pl+pr
        # sfondo liscio: bordi del fondo (righe/colonne esterne) mediati e sfumati
        ep=Image.fromarray(np.pad(a,((pt,pb),(pl,pr),(0,0)),mode='edge'))
        q=8; bgimg=ep.resize((NW//q,NH//q),Image.BOX).filter(ImageFilter.GaussianBlur(min(NW,NH)/q*0.06)).resize((NW,NH),Image.BICUBIC)
        mask=Image.new('L',(NW,NH),0); feather=int(min(W,H)*0.06)
        inner=Image.new('L',(W-2*feather,H-2*feather),255); mask.paste(inner,(pl+feather,pt+feather))
        mask=mask.filter(ImageFilter.GaussianBlur(feather/2))
        canvas=Image.composite(ep,bgimg,mask)
        a=np.array(canvas)
    c=Image.fromarray(a[t+pt:b+pt, l+pl:r+pl]).resize((1600,1200),Image.LANCZOS)
    n=os.path.basename(f)[:-4]
    c.save(f'{dst}/{n}.webp','WEBP',quality=78,method=6)
    print(n,os.path.getsize(f'{dst}/{n}.webp')//1024,'KB pad',pl,pt,pr,pb)
    tt=c.copy(); tt.thumbnail((400,300)); sheet.append(tt)
o=Image.new('RGB',(1600,300*((len(sheet)+3)//4)))
for i,tt in enumerate(sheet): o.paste(tt,((i%4)*400,(i//4)*300))
o.save(prev,quality=80)
