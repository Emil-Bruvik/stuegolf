import gzip,struct,json,numpy as np
A='/tmp/mh/npm/ara/package/assets/'
def load(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); d=b[8+n:]; T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'}
    return h['meta'],{a['name']:np.frombuffer(d,T[a['type']],a['length'],a['offset']) for a in h['arrays']}
BM,B=load('base.pack'); TM,TT=load('targets.pack'); BASE=B['positions'].reshape(-1,3).astype(float)
def target(v,name,k):
    if not k: return
    o,n,s=TM['targets'][name]; i=np.cumsum(TT['idx'][o:o+n].astype(int)); g=lambda a:(np.cumsum(TT[a+'lo'][o:o+n].astype(np.int64)|(TT[a+'hi'][o:o+n].astype(np.int64)<<8))&65535).astype(np.uint16).astype(np.int16).astype(float)*s
    # idx may be stored as steps
    np.add.at(v,i,np.stack([g('x'),g('y'),g('z')],1)*k)
def body(sex='male',race='caucasian',muscle=.5,weight=.5,height=.5,extra={}):
    v=BASE.copy(); target(v,f'macrodetails/{race}-{sex}-young',1)
    def lv(x,n): return {f'min{n}':max(0,1-2*x),f'average{n}':1-abs(2*x-1),f'max{n}':max(0,2*x-1)}
    for m,a in lv(muscle,'muscle').items():
        for w,b in lv(weight,'weight').items():
            if a*b: 
                target(v,f'macrodetails/universal-{sex}-young-{m}-{w}',a*b)
                if height!=.5: target(v,f'macrodetails/height/{sex}-young-{m}-{w}-{"max" if height>.5 else "min"}height',a*b*abs(2*height-1))
    for t,k in extra.items(): target(v,t,k)
    return v
def joint(v,n): return v[BM['joints'][n]].mean(0)
def fit(v,f):
    m,a=load('proxies/'+f+'.pack'); r=a['refs'].reshape(-1,3).astype(int); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3)
    s=np.array([abs(v[p[0]][i]-v[p[1]][i])/p[2] for i,p in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
    p=(v[r]*w[:,:,None]).sum(1)+o*s
    return m,a,p,r,w
BN=[b['name'] for b in BM['bones']]
