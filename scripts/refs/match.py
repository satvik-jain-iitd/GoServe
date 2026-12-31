import json,re,os,glob,sys,pickle
import numpy as np
from PIL import Image
A=json.load(open('/home/claude/work/review/rr/assets.json'))
md=open('/home/claude/work/review/src24/pictures.md').read()
keys={}; board=None
for l in md.splitlines():
    if l.startswith('## '): board=l[3:].split(' ·')[0]
    m=re.match(r"- `([^`]+)` (\w+) (.*)",l)
    if m: keys.setdefault(m[1],{'boards':[], 'say':m[3], 'blob':m[2]})['boards'].append(board)
skip=re.compile(r'^(aa-|ka-|ra-|so-now-|sheet-)|-(today|now)(-|$)|^p(55|69|70)-now|p\d+-today')
fin={k:v for k,v in keys.items() if not skip.search(k) and not v['say'].startswith('Before') and not v['say'].startswith('Today:')}
CP='sig.pkl'; C=pickle.load(open(CP,'rb')) if os.path.exists(CP) else {}
def sig(p):
    k=(p,int(os.path.getmtime(p)))
    if k not in C:
        im=Image.open(p).convert('RGB'); big=im.resize((140,300),Image.BOX)
        C[k]=(np.asarray(big.resize((30,60),Image.BOX),dtype=np.int16),np.asarray(big,dtype=np.uint8),im.width/im.height,im.size)
    return C[k]
raws=[(p,)+sig(p) for p in glob.glob('ref/raw/*/*.png')]
R=np.stack([r[1] for r in raws]); ratio=np.array([r[3] for r in raws]); out={}
for k,v in fin.items():
    a=A.get(k)
    if not a or not os.path.exists(a['local']): out[k]=('nolocal',None,None); continue
    s,b,r,size=sig(a['local'])
    d=np.abs(R-s).mean(axis=(1,2,3)); d=np.where(np.abs(ratio-r)<0.02,d,999)
    i=[j for j in np.argsort(d,kind='stable')[:6]]
    e=sorted((float(np.abs(raws[j][2].astype(np.int16)-b.astype(np.int16)).mean()) if d[j]<900 else 999.0,j) for j in i)
    out[k]=(raws[e[0][1]][0][8:],round(e[0][0],2),size)
pickle.dump(C,open(CP,'wb')); json.dump(out,open('match.json','w'),indent=0)
print(len(fin),'final;',sum(1 for o in out.values() if o[1] is not None and o[1]<0.6),'matched')
