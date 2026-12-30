"""Extract the verified regions of the 2024 MUNAIGE pivot catalog. Pass the local PDF as argv[1]."""
import json,sys
from pathlib import Path
import numpy as np
import pypdfium2 as pdf
from PIL import Image
here=Path(__file__).resolve().parent
d=pdf.PdfDocument(sys.argv[1])
cache=here/'.build/opd'
cache.mkdir(parents=True,exist_ok=True)
for r in json.loads((here/'pivot.json').read_text(encoding='utf-8')):
 p=d[r['page']-1]
 photo=p.render(scale=3000/p.get_width()).to_pil()
 w,h=round(1250*r['aspect']),1250
 A=[];B=[]
 for (u,v),(a,b) in zip([(0,0),(w,0),(0,h),(w,h)],r['quad']):
  A.extend([[u,v,1,0,0,0,-a*u,-a*v],[0,0,0,u,v,1,-b*u,-b*v]]);B.extend([a,b])
 im=photo.transform((w,h),Image.Transform.PERSPECTIVE,np.linalg.solve(A,B),Image.Resampling.BICUBIC)
 im.save(cache/(r['code']+'.jpg'),quality=97)
 p.close()

