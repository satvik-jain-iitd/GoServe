# refs/<key>.json for every final drawing that was measured (match under 1.0), compact
import json,subprocess,os,sys
subprocess.run(['python3','match.py'],cwd='/home/claude/work/build',stdout=subprocess.DEVNULL)
M=json.load(open('/home/claude/work/build/match.json')); D='/home/claude/gs-fix/app/tests/e2e/locked/refs/'
os.makedirs(D,exist_ok=True); n=0; miss=[]
for f in os.listdir(D): os.remove(D+f)
def r(v): return round(v*10)/10 if isinstance(v,float) else v
def walk(o):
    if isinstance(o,dict): return {k:walk(v) for k,v in o.items()}
    if isinstance(o,list): return [walk(v) for v in o]
    return r(o)
for k,o in M.items():
    if o[1] is None or o[1]>=0.75: miss.append((k,o[0],o[1])); continue
    d=walk(json.load(open('/home/claude/work/build/ref/raw/'+o[0].replace('.png','.json'))))
    d['from']=o[0].replace('.png','')
    open(D+k+'.json','w').write(json.dumps(d,ensure_ascii=False,separators=(',',':'))); n+=1
ex=0
for k,o in list(M.items()):   # the same moment in Night or on the short phone, measured but not on the board
    if o[1] is None or o[1]>=0.75 or not k.endswith('-d') or not o[0].endswith('-d.png'): continue
    for sfx in ('-n','-s'):
        kk=k[:-2]+sfx; src='/home/claude/work/build/ref/raw/'+o[0][:-6]+sfx+'.json'
        if kk in M or not os.path.exists(src): continue
        d=walk(json.load(open(src))); d['from']=o[0][:-6]+sfx+' (not on the board)'
        open(D+kk+'.json','w').write(json.dumps(d,ensure_ascii=False,separators=(',',':'))); ex+=1
print(ex,'more moments')
print(n,'written;',len(miss),'not yet')
if len(sys.argv)>1: print(miss)

# one file per family, each under 400 KB
import re,collections
fam=collections.defaultdict(dict)
for f in sorted(os.listdir(D)):
    if not f.endswith('.json'): continue
    k=f[:-5]; m=re.match(r'^(ai-[a-z]|[a-z]+\d?)',k); fam[m[1] if m else 'misc'][k]=open(D+f).read(); os.remove(D+f)
n=0
for g,items in fam.items():
    part,size,i=[],0,1
    def flush():
        global n
        open(D+f'{g}.{i}.json','w').write('{\n'+',\n'.join(part)+'\n}\n'); n+=1
    for k,v in items.items():
        l=json.dumps(k)+':'+v
        if size+len(l.encode())>400000: flush(); part,size,i=[],0,i+1
        part.append(l); size+=len(l.encode())
    if part: flush()
print(n,'files')
