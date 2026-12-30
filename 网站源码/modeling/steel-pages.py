from pathlib import Path
import pypdfium2 as pdf
from PIL import Image,ImageDraw
import sys,re,json
out=Path('modeling/.build/proofs')
files=[next((Path.home()/'Desktop').glob(k+'*.pdf')) for k in ['入户装甲门','慕奈格-单门','慕奈格简介','斐曼车库门','巴赫整板','English Atlas','Silvelox']]
import numpy as np
base=Path('modeling/.build/proofs');base.mkdir(exist_ok=True,parents=True)
d=pdf.PdfDocument(files[0]);refs=[]
sheet=Image.new('RGB',(1000,900),'#dad6cf')
for i,k in enumerate([k for k in range(7,74) if k not in [8,10,12,14,16,18,20,22,30,34,39,43,47,55,61,65,68]]):
 p=d[k-1];im=p.render(scale=3400/p.get_width()).to_pil().convert('RGB');p.close()
 w,h=im.size
 thumb=im.crop((int(.766*w),int(.478*h),int(.968*w),int(.914*h)))
 m=np.array(thumb.convert('L'))<215
 yy,xx=np.where(m);x=np.nonzero(m.mean(0)>.24)[0];y=np.nonzero(m.mean(1)>.19)[0]
 rect=[x.min(),y.min(),x.max()+1,y.max()+1]
 face=im.crop(tuple(round(v*w/1220) for v in (148,90,463,699))) if k==28 else thumb.crop(rect);a,b=face.size
 code='GZL-%02dL'%(i+1)
 face.save(base/(code+'.jpg'),quality=98)
 face.thumbnail((96,158));sheet.paste(face,(i%10*100+5,i//10*180+18));ImageDraw.Draw(sheet).text((i%10*100,i//10*180),str(i+1)+' p'+str(k),fill='black')
 refs.append(dict(hinge='l' if i+1 in [1,6,8,9,14,15,24,26,27,28,29,30,31,32,33,35,44,45,46,47,50] else 'r',prefix='GZL',code=code,source=files[0].name,page=k))
sheet.save(out/'gzl31b.jpg',quality=93)
(base/'steel.json').write_text(json.dumps(refs,ensure_ascii=False),encoding='utf8')
