import glob
from PIL import Image, ImageFilter, ImageEnhance
T='/tmp/claude-tool-results/d8dc4fdd-5c16-5b2a-b5d8-ba3c06e2f2d2/*'
g=lambda k:Image.open([f for f in glob.glob(T) if k in f][0])
def save(im,n,q=82): im.save(f'img/{n}.webp',quality=q,method=6); print(n,im.size)
k=g('yzw3u1').convert('RGB'); save(k,'lounge',84)
k.crop((200,90,1120,573)).resize((1200,630),Image.LANCZOS).save('img/share.jpg',quality=84)
up=lambda im:im.resize((im.width*3//2,im.height*3//2),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,60,2))
save(up(g('i3c53p').convert('RGB').crop((60,200,490,775))),'aussen',78)
save(up(g('4w27ve').convert('RGB').crop((0,410,540,960))),'sessel',78)
save(up(g('35r8zf').convert('RGB').crop((0,205,540,925))),'skyline',80)
# Logo (weiß auf schwarz) -> Transparenz aus Helligkeit
l=Image.open('/tmp/old/img/logo.png').convert('RGB'); a=l.convert('L').point(lambda v:min(255,max(0,int((v-14)*1.12))))
o=l.copy(); o.putalpha(a); o=o.crop(a.getbbox()); o=o.resize((900,int(900*o.height/o.width)),Image.LANCZOS); save(o,'logo',90)
i=Image.new('RGB',(512,512),'#14181a'); t=g('sx6329').convert('RGBA').crop((0,18,109,256)); t=t.resize((int(400*t.width/t.height),400),Image.LANCZOS); i.paste(t,((512-t.width)//2,56),t); i.save('img/icon.png',optimize=True)
