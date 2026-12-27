# MakeHuman bodies and clothes (CC0) -> hd people for Stuegolf. Units in the source are decimetres, y up, the face looks along +z, the left side is +x.
import sys,os,json,struct; sys.path.insert(0,'tools')
from mh import *; from pv import tri,quads,render
from scipy.spatial import cKDTree
from scipy.optimize import minimize
OUT='people/'; os.makedirs(OUT,exist_ok=True)
REG=B['regions']; FQ=B['faceVerts'].reshape(-1,4).astype(int); FUV=B['faceUVs'].reshape(-1,4).astype(int); UV=B['uvs'].reshape(-1,2)
BONES=['pelvis','spA','spB','chest','neck','head']+[s+n for s in 'LR' for n in ('clav','uarm','farm','twist','hand','thigh','shin','foot','toe')]; NB=len(BONES); BI={n:i for i,n in enumerate(BONES)}
def where(n):
    b,_,s=n.partition('.'); s=s or ''
    if b in('root','pelvis'): return {'pelvis':1}
    if b=='spine05': return {'spA':1}
    if b=='spine04': return {'spA':.5,'spB':.5}
    if b=='spine03': return {'spB':1}
    if b in('spine02','spine01','breast'): return {'chest':1}
    if b in('neck01','neck02'): return {'neck':1}
    if b=='neck03': return {'neck':.5,'head':.5}
    m={'clavicle':{'clav':1},'shoulder01':{'clav':.5,'uarm':.5},'upperarm01':{'uarm':1},'upperarm02':{'uarm':1},'lowerarm01':{'farm':1},'lowerarm02':{'twist':1},'wrist':{'hand':1},'upperleg01':{'thigh':1},'upperleg02':{'thigh':1},'lowerleg01':{'shin':1},'lowerleg02':{'shin':1},'foot':{'foot':1}}
    if b in m: return {s+k:w for k,w in m[b].items()}
    if b.startswith('finger') or b.startswith('metacarpal'): return {s+'hand':1}
    if b.startswith('toe'): return {s+'toe':1}
    return {'head':1}
MAP=np.zeros((len(BN),NB)); 
for i,n in enumerate(BN):
    for k,w in where(n).items(): MAP[i,BI[k]]=w
W0=np.zeros((len(BASE),len(BN))); 
for i in range(len(BASE)):
    for j in range(B['wOff'][i],B['wOff'][i+1]): W0[i,B['wBone'][j]]+=B['wVal'][j]
W0/=np.maximum(W0.sum(1,keepdims=True),1e-9); WB=W0@MAP
nrm=lambda a:a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def normals(P,F):
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); o=np.zeros_like(P)
    for k in range(3): np.add.at(o,F[:,k],n)
    return nrm(o)
def rot(axis,a):
    x,y,z=nrm(np.array(axis,float)); c,s=np.cos(a),np.sin(a); C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
def curl(v,side,amount):
    """fingers closed round a grip; amount 0..1"""
    J=lambda n:joint(v,n+'.'+side+'____head'); T=lambda n:joint(v,n+'.'+side+'____tail'); M={}
    fdir=nrm(J('finger3-1')-J('wrist')); across=nrm(J('finger5-1')-J('finger2-1')); palm=nrm(np.cross(fdir,across))*(1 if side=='R' else -1); across=nrm(across-fdir*(across@fdir))
    for f in range(1,6):
        R=np.eye(3); t=np.zeros(3)
        for k in range(1,4):
            n=f'finger{f}-{k}'; o=J(n)
            if f==1: ax=nrm(np.cross(palm,nrm(T('finger1-3')-J('finger1-1')))); an=[.18,.42,.55][k-1]*amount; an2=[.42,0,0][k-1]*amount
            else: ax=nrm(np.cross(nrm(T(f'finger{f}-3')-J(f'finger{f}-1')),palm)); an=[.95,1.35,.85][k-1]*amount*(1+.05*(f-3)); an2=0
            L=rot(ax,an)
            if an2: L=rot(fdir,an2*(1 if side=='R' else -1))@L
            # rotate about this joint, then follow the parent
            t2=o-L@o; R2=R@L; t=R@t2+t; R=R2; M[n+'.'+side]=(R.copy(),t.copy())
    if amount>.9:
        a0=np.mean([M[f'finger2-{k}.{side}'][0]@J(f'finger2-{k}')+M[f'finger2-{k}.{side}'][1] for k in(1,2,3)],0); b0=np.mean([M[f'finger5-{k}.{side}'][0]@J(f'finger5-{k}')+M[f'finger5-{k}.{side}'][1] for k in(1,2,3)],0); g0=(a0+b0)/2; ax0=nrm(a0-b0); o1,o2,o3,tip=J('finger1-1'),J('finger1-2'),J('finger1-3'),T('finger1-3'); f1=nrm(fdir-ax0*(fdir@ax0)); rd=nrm(-f1*.35+palm*1.0); want=g0+ax0*.62+rd*.27; want3=g0+ax0*.36+rd*.30; hinge=nrm(np.cross(palm,nrm(tip-o1)))
        vec=lambda q:rot(q,np.linalg.norm(q)) if np.linalg.norm(q)>1e-6 else np.eye(3)
        def chain(x):
            R1=vec(x[:3]); t1=o1-R1@o1; h2=rot(hinge,x[3]); h3=rot(hinge,x[4]); R2=R1@h2; t2=R1@(o2-h2@o2)+t1; R3=R2@h3; t3=R2@(o3-h3@o3)+t2; return (R1,t1),(R2,t2),(R3,t3)
        def cost(x): c=chain(x); return 3*((c[2][0]@tip+c[2][1]-want)**2).sum()+2*((c[2][0]@o3+c[2][1]-want3)**2).sum()+.05*(x[:3]**2).sum()+.05*(x[3]**2+x[4]**2)+4*max(0,-x[3])**2+4*max(0,-x[4])**2
        best=min((minimize(cost,x0,method='Nelder-Mead',options=dict(maxiter=4000,maxfev=6000,xatol=1e-4,fatol=1e-6)) for x0 in(np.zeros(5),np.r_[ax0*.5,.2,.2],np.r_[-ax0*.5,.2,.2])),key=lambda q:q.fun); 
        for k,c in enumerate(chain(best.x)): M[f'finger1-{k+1}.{side}']=c
    P=v.copy(); idx=[BN.index(n) for n in M]; w=W0[:,idx]; tot=w.sum(1); s=tot>1e-4; q=v[s]*(1-tot[s])[:,None]
    for (R,t),i in zip(M.values(),range(len(idx))): q=q+(v[s]@R.T+t)*w[s][:,i:i+1]
    P[s]=q
    hold=lambda f:np.mean([M[f'finger{f}-{k}.{side}'][0]@J(f'finger{f}-{k}')+M[f'finger{f}-{k}.{side}'][1] for k in (1,2,3)]+[M[f'finger{f}-3.{side}'][0]@T(f'finger{f}-3')+M[f'finger{f}-3.{side}'][1]],0)
    a,b=hold(2),hold(5); return P,dict(grip=((a+b)/2),axis=nrm(a-b),palm=palm,fingers=fdir)
def grow(v,F,k):  # a coat over some faces
    return v+normals(v,F)*k
class Mesh:
    def __init__(s,name,mat,P,F,uv=None,fuv=None,w=None,n=None,band=None): s.name,s.mat,s.P,s.F,s.uv,s.fuv,s.w,s.n,s.band=name,mat,P,np.asarray(F,int),uv,fuv,w,n,band
    def pack(s,U,O):
        N=s.n if s.n is not None else normals(s.P,s.F); fuv=s.fuv if s.fuv is not None else s.F; uv=s.uv if s.uv is not None else np.zeros((fuv.max()+1,2)); band=s.band if s.band is not None else s.P[:,1]
        key=np.stack([s.F.reshape(-1),fuv.reshape(-1)],1); u,inv=np.unique(key,axis=0,return_inverse=True); vi,ti=u[:,0],u[:,1]; P=(s.P[vi]-O)*U; w=s.w[vi].copy()
        o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); ww=ww/ww.sum(1,keepdims=True); q=np.round(ww*255).astype(int); q[:,0]+=255-q.sum(1); lo,hi=P.min(0),P.max(0); t=uv[ti]
        d=dict(name=s.name,mat=s.mat,n=len(u),f=len(inv)//3,lo=lo.round(5).tolist(),hi=hi.round(5).tolist())
        b=np.round((P-lo)/np.maximum(hi-lo,1e-9)*65535).astype('<u2').tobytes()+(b'\0\0' if len(u)%2 else b''); b+=np.concatenate([np.round(N[vi]*127),np.zeros((len(u),1))],1).astype('i1').tobytes(); b+=np.round(np.clip(t,0,1)*65535).astype('<u2').tobytes(); b+=o.astype('u1').tobytes()+q.astype('u1').tobytes(); b+=np.round((band[vi]-O[1])*U*10000).astype('<i2').tobytes()+(b'\0\0' if len(u)%2 else b''); b+=inv.reshape(-1).astype('<u2').tobytes()+(b'\0\0' if len(inv)%2 else b''); return d,b
def garment(v,f):
    m,a,P,r,w=fit(v,f); F=tri(a['faceSizes'],a['faceVerts'].astype(int)); T=tri(a['faceSizes'],a['faceUVs'].astype(int)); uv=a['uvs'].reshape(-1,2).copy(); w=np.clip(w,0,None); w/=np.maximum(w.sum(1,keepdims=True),1e-9); return P,F,uv,T,(WB[r]*w[:,:,None]).sum(1),set(a.get('deleteVerts',np.array([])).tolist())
def comp(F,n):
    p=np.arange(n)
    def fd(a):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for f in F:
        a=fd(f[0])
        for q in f[1:]: p[fd(q)]=a
    return np.array([fd(i) for i in range(n)])
def loops(F):
    e={}
    for f in F:
        for a,b in ((f[0],f[1]),(f[1],f[2]),(f[2],f[0])): e[(a,b)]=1
    nx={a:b for a,b in e if (b,a) not in e}; out=[]
    while nx:
        s=next(iter(nx)); l=[s]; c=nx.pop(s)
        while c in nx and c!=s: l.append(c); c=nx.pop(c)
        out.append(l)
    return out
def grid(rows,closed=False):
    """rows of points -> mesh"""
    n=len(rows[0]); P=np.concatenate(rows); F=[]
    for i in range(len(rows)-1):
        for j in range(n if closed else n-1): a=i*n+j; b=i*n+(j+1)%n; F+= [(a,b,a+n),(b,b+n,a+n)]
    return P,np.array(F)
def collar(P,F,w):
    L=max((l for l in loops(F) if P[l][:,1].mean()>P[:,1].max()-1.6 and abs(P[l][:,0].mean())<.3),key=lambda l:P[l][:,1].mean()); q=P[L]; c=q.mean(0); a=np.arctan2(q[:,0]-c[0],q[:,2]-c[2]); o=np.argsort(a); q,a,l=q[o],a[o],np.array(L)[o]
    A=np.linspace(.16,2*np.pi-.16,44); g=lambda k:np.interp(A,np.r_[a-2*np.pi,a,a+2*np.pi],np.r_[k,k,k]); A2=A; Q=np.stack([g(q[:,i]) for i in range(3)],1); wi=np.array([l[np.argmin(np.abs((a-x+np.pi)%(2*np.pi)-np.pi))] for x in A]); out=nrm((Q-c)*[1,0,1]); up=np.array([0,1.,0]); front=np.clip((np.cos(A)-.55)/.45,0,1)[:,None]
    rows=[Q+out*.03-up*.03,Q+up*(.2-.05*front)-out*.02,Q+up*(.25-.05*front)+out*.05,Q+up*(.15-.05*front)+out*.13,Q-up*(.06+.16*front)+out*(.19+.03*front)]; R,G=grid(rows); return R,G,np.concatenate([w[wi]]*len(rows))
def surf(P,F,x,y):  # the front of the shirt at x, y
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; d=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]); d=np.where(abs(d)<1e-9,1e-9,d); u=((b[:,1]-c[:,1])*(x-c[:,0])+(c[:,0]-b[:,0])*(y-c[:,1]))/d; v=((c[:,1]-a[:,1])*(x-c[:,0])+(a[:,0]-c[:,0])*(y-c[:,1]))/d; m=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6); z=u*a[:,2]+v*b[:,2]+(1-u-v)*c[:,2]; return z[m].max() if m.any() else None
def placket(P,F,w,length=1.15):
    top=max(y for y in np.arange(P[:,1].min(),P[:,1].max(),.02) if surf(P,F,0,y) is not None and surf(P,F,0,y)>.3); rows=[]; tr=cKDTree(P); 
    for y in np.linspace(top-.01,top-length,9): rows.append(np.array([[x,y,(surf(P,F,x,y) or 0)+(.035 if abs(x)<.17 else .0)] for x in (-.18,-.165,0,.165,.18)]))
    R,G=grid(rows); G=G[:,::-1]; bt=[]; bf=[]; n0=0
    for y in (top-.22,top-.56,top-.9):
        z=surf(P,F,0,y)+.045; ring=[[.055*np.cos(t),y+.055*np.sin(t),z] for t in np.linspace(0,2*np.pi,11)[:-1]]; bt+=ring+[[0,y,z+.012]]; bf+=[(n0+i,n0+(i+1)%10,n0+10) for i in range(10)]; n0+=11
    bt=np.array(bt); return (R,G,w[tr.query(R)[1]]),(bt,np.array(bf),w[tr.query(bt)[1]])
def hat(v,kind):
    """a hat shaped after the skull itself"""
    ey=joint(v,'eye.L____head')[1]; hd=WB[:,BI['head']]>.35; lift={'beanie':-.1,'visor':.02,'flat':.04}.get(kind,.06); line=lambda p:p[:,1]-(ey+lift+.24*p[:,2]); keep=(REG!=255)&hd&(line(v)>-.02)&(abs(v[:,0])<.82); F=quads(FQ[keep[FQ].all(1)].reshape(-1)); 
    use=np.unique(F); ix=-np.ones(len(v),int); ix[use]=range(len(use)); P=v[use].copy(); F=ix[F]; big=comp(F,len(P)); k=np.bincount(big).argmax(); F=F[big[F[:,0]]==k]; use2=np.unique(F); ix=-np.ones(len(P),int); ix[use2]=range(len(use2)); P=P[use2]; F=ix[F]
    nb=[set() for _ in P]
    for f in F:
        for i in range(3): nb[f[i]]|={f[(i+1)%3],f[(i+2)%3]}
    nb=[list(s) for s in nb]
    for _ in range(14): P=np.array([p*.5+.5*P[n].mean(0) for p,n in zip(P,nb)])
    # even out the lower edge
    c=np.array([0,0,P[:,2].mean()]); h=line(P); E=[l for l in loops(F)]; E=max(E,key=len); P[E,1]-=line(P[E]); N=normals(P,F); N=np.where((N@np.array([0,0,0.])[:,None])>9,N,N); thick={'cap':.11,'beanie':.17,'bucket':.12,'flat':.13,'visor':.09}[kind]; t=np.clip(h/1.0,0,1)
    P=P+N*thick*np.where(np.isin(range(len(P)),E),.75,1)[:,None]
    P[E,1]-=line(P[E])+.02
    if kind=='cap': P[:,1]+=.16*t; 
    if kind=='bucket': P[:,1]+=.12*t
    if kind=='flat': P[:,2]+=.16*t; P[:,1]-=.02*t; P[:,0]*=1+.05*t
    if kind=='visor': F=F[(h[F]<.42).all(1)]
    q=P[E]; c=q.mean(0); a=np.arctan2(q[:,0]-c[0],q[:,2]-c[2]); r=np.hypot(q[:,0]-c[0],q[:,2]-c[2]); o=np.argsort(a); g=lambda A,k:np.interp(A,np.r_[a[o]-2*np.pi,a[o],a[o]+2*np.pi],np.r_[k[o],k[o],k[o]])
    def edge(A,out,down=0): R=g(A,r)+out; return np.stack([c[0]+np.sin(A)*R,g(A,q[:,1])-down,c[2]+np.cos(A)*R],1)
    parts=[(P,F)]; A0=np.linspace(-np.pi,np.pi,49)[:-1]
    if kind!='beanie': parts.append(grid([edge(A0,o,-y) for o,y in((-.05,-.05),(.0,-.06),(.022,-.02),(.022,.10),(-.04,.17))],True))
    if kind in('cap','visor','flat'):
        span,ln={'cap':(1.05,.66),'visor':(1.08,.64),'flat':(1.0,.36)}[kind]; A=np.linspace(-span,span,23); s=np.sqrt(np.clip(1-(A/span)**2,0,1)); rows=[]
        for u in np.linspace(0,1,7): e=edge(A,-.03+(ln*s)*u,.02+.10*u**1.4+.13*(abs(A)/span)**2*u); e[:,2]+=0; rows.append(e)
        low=[x-np.array([0,.045,0]) for x in rows]; parts+= [grid(rows),grid(low)]; P2,F2=grid([rows[-1],low[-1]]); parts.append((P2,F2))
    if kind=='bucket':
        A=np.linspace(-np.pi,np.pi,49)[:-1]; parts.append(grid([edge(A,-.02+.56*u,.0+.26*u) for u in np.linspace(0,1,6)],True))
    if kind=='beanie':
        A=np.linspace(-np.pi,np.pi,49)[:-1]; parts.append(grid([edge(A,o,-y) for o,y in ((.0,-.03),(.07,.0),(.1,.12),(.1,.3),(.06,.4),(-.03,.42))],True)); C=np.array([c[0],P[:,1].max()+.17,P[np.argmax(P[:,1]),2]]); T=np.linspace(0,np.pi,9); B2=np.linspace(0,2*np.pi,17)[:-1]; parts.append(grid([C+.24*np.stack([np.sin(t)*np.cos(B2),np.full(16,np.cos(t)),np.sin(t)*np.sin(B2)],1)*(1+.06*np.sin(B2*5+t*7))[:,None] for t in T],True))
    PP=np.concatenate([p for p,_ in parts]); off=np.cumsum([0]+[len(p) for p,_ in parts]); FF=np.concatenate([f+o for (_,f),o in zip(parts,off)]); w=np.zeros((len(PP),NB)); w[:,BI['head']]=1; return PP,FF,w,line
LOOKS=[
 dict(id='classic',sex='male',race='caucasian',muscle=.6,weight=.45,skin='young_caucasian_male',hair='hair_short02',suit='outfit_male_casualsuit04',polo=1,hat='cap'),
 dict(id='summer',sex='female',race='caucasian',muscle=.55,weight=.42,skin='young_caucasian_female',hair='hair_ponytail01',suit='outfit_female_casualsuit02',polo=1,hat='visor',sock=1),
 dict(id='tour',sex='male',race='african',muscle=.72,weight=.45,skin='young_african_male',hair='hair_short04',suit='outfit_male_casualsuit04',polo=1,hat='cap'),
 dict(id='links',sex='female',race='asian',muscle=.5,weight=.42,skin='young_asian_female',hair='hair_ponytail01',suit='outfit_female_casualsuit01',polo=1,hat='cap'),
 dict(id='heritage',sex='male',race='caucasian',muscle=.45,weight=.62,skin='middleage_caucasian_male',hair='hair_short02',suit='outfit_male_casualsuit05',hat='flat'),
 dict(id='winter',sex='female',race='african',muscle=.55,weight=.45,skin='young_african_female',hair='hair_elvs_french_braid_variation',suit='outfit_female_casualsuit01',polo=1,hat='beanie'),
 dict(id='bucket',sex='male',race='asian',muscle=.5,weight=.45,skin='young_asian_male',hair='hair_short01',suit='outfit_male_casualsuit03',hat='bucket'),
 dict(id='shorts',sex='male',race='caucasian',muscle=.65,weight=.42,skin='young_caucasian_male2',hair='hair_short01',suit='outfit_male_casualsuit04',polo=1,hat='cap',cut=1,sock=1),
 dict(id='astro',sex='male'),
]
def build(L):
    v=body(L['sex'],L['race'],L['muscle'],L['weight'],.5); J=lambda n,e='head':joint(v,n+'____'+e); real=REG!=255; lo,hi=v[real][:,1].min(),v[real][:,1].max(); U=(1.76 if L['sex']=='male' else 1.75)/(hi-lo); O=np.array([0,lo,0]); M=[]
    P,F,uv,T,w,dele=garment(v,L['suit']); c=comp(F,len(P)); ids=[k for k in np.unique(c) if (c==k).sum()>300 or L['suit'].endswith('05') and (c==k).sum()>200]; info=sorted(ids,key=lambda k:P[c==k][:,1].mean()); legs=info[0]; torso=info[1:]
    sh,el,wr=[np.stack([J(n+s) for s in('.L','.R')]) for n in('upperarm01','lowerarm01','wrist')]
    def band(P):  # how far down the body or along the sleeve, for stripes that run round it
        o=P[:,1].copy(); 
        for i,s in enumerate((1,-1)):
            d=nrm(el[i]-sh[i]); t=(P-sh[i])@d; m=np.clip((s*P[:,0]-abs(sh[i][0])+.12)/.35,0,1); o=o*(1-m)+(sh[i][1]-t)*m
        return o
    tp=P.copy()
    if L['suit'].endswith('05'):
        big=max(torso,key=lambda k:(c==k).sum()); green=c[F[:,0]]==big; shirt=np.isin(c[F[:,0]],[k for k in np.unique(c) if k not in(big,legs)])
        M+=[Mesh('vest','vest',P,F[green],uv,T[green],w),Mesh('shirt','shirt',P,F[shirt],uv,T[shirt],w,band=band(P))]
    else:
        s=np.isin(c[F[:,0]],torso); M.append(Mesh('shirt','shirt',P,F[s],uv,T[s],w,band=band(P)))
        if L.get('polo'):
            fs=F[s]; R,G,cw=collar(P,fs,w); M.append(Mesh('collar','collar',R,G,w=cw)); (a,b,cw),(d,e,dw)=placket(P,fs,w); M.append(Mesh('placket','collar',a,b,w=cw)); M.append(Mesh('buttons','button',d,e,w=dw))
    s=c[F[:,0]]==legs; f1,t1=F[s],T[s]; knee=J('lowerleg01.L')[1]
    if L.get('cut'):
        y=knee+.42; k=(P[f1][:,:,1]>y-.25).all(1); f1,t1=f1[k],t1[k]; low=P[:,1]<y+.2; leg=np.isin(range(len(P)),f1); m=leg&(P[:,1]<y+.05); P=P.copy(); P[m,1]=y; hipc=np.stack([J('lowerleg01.L'),J('lowerleg01.R')]); 
        fl=leg&(P[:,1]<y+1.6); side=np.where(P[:,0]>0,0,1); cx=(hipc[side]*1.0); g=np.clip((y+1.6-P[:,1])/1.6,0,1)*.13; P[fl,0]+=((P[:,0]-cx[:,0])*g)[fl]; P[fl,2]+=((P[:,2]-cx[:,2])*g)[fl]
        dele={i for i in dele if not(v[i,1]<y+1.0 and REG[i]!=255 and WB[i,[BI['Lthigh'],BI['Rthigh'],BI['Lshin'],BI['Rshin'],BI['Lfoot'],BI['Rfoot']]].sum()>.5)}
    M.append(Mesh('legs','trousers',P,f1,uv,t1,w))
    SP,SF,suv,ST,sw,sd=garment(v,'shoes_shoes01'); sc=comp(SF,len(SP)); isock=np.array([(sc==k).sum()<300 for k in range(len(SP))]) if False else np.isin(sc,[k for k in np.unique(sc) if (sc==k).sum()<300]); m=~isock[SF[:,0]]; M.append(Mesh('shoes','shoes',SP,SF[m],suv,ST[m],sw)); L.get('sock') and M.append(Mesh('socks','socks',SP,SF[~m],suv,ST[~m],sw)); dele|=sd
    H=None
    if L['hat']: hp,hf,hw,line=hat(v,L['hat']); M.append(Mesh('hat','hat',hp,hf,w=hw))
    HP,HF,huv,HT,hw,hd=garment(v,L['hair']); hw=np.zeros((len(HP),NB)); hw[:,BI['head']]=1
    if L['hat'] and L['hat']!='visor':
        d,_=cKDTree(v[real]).query(HP); under=(line(HP)>-.03)&(d<(.75 if L['hair']!='hair_ponytail01' else .4)); k=~under[HF].all(1); HF,HT=HF[k],HT[k]; near=(line(HP)>-.42)&(d<.6); HP=HP.copy(); HN=normals(v,quads(FQ[real[FQ].all(1)].reshape(-1))); _,i=cKDTree(v[real]).query(HP); base=v[real][i]; HP[near]=base[near]+(HP-base)[near]*np.clip(.022/np.maximum(d[near],1e-6),0,1)[:,None]
    # long hair falls with the neck and back
    y0=J('neck03')[1]; t=np.clip((y0+.3-HP[:,1])/1.6,0,1)[:,None]; hw=hw*(1-t); hw[:,BI['chest']]+=t[:,0]*.8; hw[:,BI['neck']]+=t[:,0]*.2; M.append(Mesh('hair','hair',HP,HF,huv,HT,hw))
    E,EF,euv,ET,ew,_=garment(v,'eyes_low-poly'); ew=np.zeros((len(E),NB)); ew[:,BI['head']]=1; M.append(Mesh('eyes','eyes',E,EF,euv,ET,ew))
    E,EF,euv,ET,ew,_=garment(v,'eyebrows_eyebrow0'+('05' if L['sex']=='male' else '01')); ew=np.zeros((len(E),NB)); ew[:,BI['head']]=1; M.append(Mesh('brows','brows',E,EF,euv,ET,ew))
    # the body, without what the clothes cover; the hands apart from the rest, once closed and once at ease
    ok=real[FQ].all(1)&~np.isin(FQ,list(dele)).any(1); 
    if L['hat'] and L['hat']!='visor': cov=(line(v)>.12)&(WB[:,BI['head']]>.35)&(abs(v[:,0])<.8); ok&=~cov[FQ].all(1)
    hands=np.stack([W0[:,[i for i,n in enumerate(BN) if n.endswith('.'+s) and n.split('.')[0].rstrip('0123456789-') in('wrist','finger','metacarpal')]].sum(1)>.55 for s in 'LR'],1); fh=hands[FQ].all(1); q=lambda m:(quads(FQ[m].reshape(-1)),quads(FUV[m].reshape(-1)))
    def qq(m):
        a=FQ[m]; b=FUV[m]; r=(a[:,3]!=a[:,0])&(a[:,2]!=a[:,3]); return np.vstack([a[:,:3],a[r][:,[0,2,3]]]),np.vstack([b[:,:3],b[r][:,[0,2,3]]])
    N=normals(v,qq(real[FQ].all(1))[0]); a,b=qq(ok&~fh.any(1)); M.append(Mesh('skin','skin',v,a,UV,b,WB,N)); G={}
    for i,s in enumerate('LR'):
        a,b=qq(fh[:,i])
        for nm,k in(('grip',1),('rest',.33)):
            p,g=curl(v,s,k); M.append(Mesh('hand'+s+nm,'skin',p,a,UV,b,WB,normals(p,qq(real[FQ].all(1))[0])))
            if k==1 and s=='L':
                el,wr=J('lowerarm01.L'),J('wrist.L'); d=nrm(wr-el); al=(v-wr)@d; arm=WB[:,[BI['Lfarm'],BI['Ltwist'],BI['Lhand']]].sum(1)>.9; lim=-.30; zone=real&arm&(al>lim-.02); a2,b2=qq(real[FQ].all(1)&zone[FQ].all(1)); gn=normals(p,qq(real[FQ].all(1))[0]); gp=p+gn*np.where(al<.3,.05,.022)[:,None]; e=sorted({i for l in loops(a2) for i in l}); gp[e]-=d*(al[e]-lim)[:,None]; gp[e]+=gn[e]*.02; M.append(Mesh('glove','glove',gp,a2,UV,b2,WB,gn))
            if k==1: G[s]={k2:((x-O)*U if k2=='grip' else x).round(4).tolist() for k2,x in g.items()}
        # a glove reaches a little up the wrist
    j={}; X=lambda p:((np.asarray(p)-O)*U).round(5).tolist()
    for s in 'LR': j.update({s+'sh':X(J('upperarm01.'+s)),s+'el':X(J('lowerarm01.'+s)),s+'wr':X(J('wrist.'+s)),s+'hip':X(J('upperleg01.'+s)),s+'kn':X(J('lowerleg01.'+s)),s+'an':X(J('foot.'+s)),s+'cl':X(J('clavicle.'+s)),s+'toe':X((J('toe1-1.'+s)+J('toe3-1.'+s))/2)})
    eye=(J('eye.L')+J('eye.R'))/2; j.update(neck=X(J('neck01')),skull=X(J('head')),eye=X(eye),head=X([0,eye[1]+.02,J('head')[2]+.05]))
    return M,U,O,dict(joints=j,hands=G,look={k:L[k] for k in('id','sex','skin','hair','suit','hat')})
def astro():
    L=dict(id='astro',sex='male',race='caucasian',muscle=.55,weight=.5,skin='young_caucasian_male',hair='hair_short02',suit='outfit_male_casualsuit03',hat=None)
    M,U,O,meta=build(L); by={m.name:m for m in M}; out=[]; J=meta['joints']; X=lambda p:np.array(p)/U+O
    def smooth(P,F,n):
        A={}; key=np.round(P,4); 
        for f in F:
            for i in range(3): A.setdefault(f[i],set()).update((f[(i+1)%3],f[(i+2)%3]))
        P=P.copy(); I=np.array(sorted(A)); nb=[list(A[i]) for i in I]
        for _ in range(n): P[I]=P[I]*.5+.5*np.array([P[q].mean(0) for q in nb])
        return P
    ve=by['shirt']; F=ve.F; hang=ve.P[:,1]; P=smooth(ve.P,F,3); P=P+normals(P,F)*.30; hip=X(J['Lhip'])[1]; P[:,1]=np.maximum(P[:,1],hip-.3)
    sh,el,wr=[np.stack([X(J[s+n]) for s in 'LR']) for n in('sh','el','wr')]
    def band(P):
        o=P[:,1].copy()
        for i,s in enumerate((1,-1)): d=nrm(el[i]-sh[i]); t=(P-sh[i])@d; m=np.clip((s*P[:,0]-abs(sh[i][0])+.12)/.35,0,1); o=o*(1-m)+(sh[i][1]-t)*m
        return o
    out.append(Mesh('shirt','shirt',P,F,ve.uv,ve.fuv,ve.w,band=band(ve.P)))
    lg=by['legs']; P=smooth(lg.P,lg.F,3); P=P+normals(P,lg.F)*np.where(lg.P[:,1]>X(J['Lkn'])[1],.24,.30)[:,None]; out.append(Mesh('legs','trousers',P,lg.F,lg.uv,lg.fuv,lg.w))
    sh_=by['shoes']; P=sh_.P+normals(sh_.P,sh_.F)*.12; out.append(Mesh('shoes','shoes',P,sh_.F,sh_.uv,sh_.fuv,sh_.w))
    for n in('handLgrip','handLrest','handRgrip','handRrest'):
        m=by[n]; m.mat='glove'; m.P=m.P+m.n*.055; out.append(m)
    def rigid(P,F,b): w=np.zeros((len(P),NB)); w[:,BI[b]]=1; return P,F,w
    def ball(c,r,th0,th1,ph0,ph1,n=20,k=30,sx=1,sz=1): return grid([np.array([[c[0]+r*sx*np.sin(t)*np.sin(p),c[1]+r*np.cos(t),c[2]+r*sz*np.sin(t)*np.cos(p)] for p in np.linspace(ph0,ph1,k)]) for t in np.linspace(th0,th1,n)])
    e=X(J['eye']); c=np.array([0,e[1]-.05,e[2]-.75]); a,b=ball(c,1.62,0,2.45,-np.pi,np.pi,26,45); p,f,w=rigid(a,b[:,::-1],'head'); out.append(Mesh('helmet','helmet',p,f,w=w))
    a,b=ball(c,1.66,.72,1.98,-1.18,1.18,18,30); a[:,2]+=.03; p,f,w=rigid(a,b[:,::-1],'head'); out.append(Mesh('visor','visor',p,f,w=w))
    n0=X(J['neck']); rg=[]
    for t in np.linspace(0,2*np.pi,9): rr=1.36+.17*np.cos(t); rg.append(np.array([[rr*np.sin(q),n0[1]+.18+.17*np.sin(t),n0[2]+.12+rr*np.cos(q)] for q in np.linspace(-np.pi,np.pi,41)[:-1]]))
    a,b=grid(rg,True); p,f,w=rigid(a,b,'chest'); out.append(Mesh('ring','metal',p,f,w=w))
    def box(c,h,r,b,name,mat):  # a rounded box
        u=np.linspace(-np.pi/2,np.pi/2,9); q=np.linspace(-np.pi,np.pi,33)[:-1]; sg=lambda x:np.where(np.cos(x)>=-1e-9,1,-1); rows=[]
        for t in u:
            for yy in ((-1,) if t<-1e-9 else (1,) if t>1e-9 else (-1,1)): rows.append(np.stack([c[0]+np.sign(np.sin(q)+1e-9)*(h[0]-r)+r*np.cos(t)*np.sin(q),np.full(len(q),c[1]+yy*(h[1]-r)+r*np.sin(t)),c[2]+np.sign(np.cos(q)+1e-9)*(h[2]-r)+r*np.cos(t)*np.cos(q)],1))
        a,f=grid(rows,True); n=len(a); a=np.vstack([a,[c[0],c[1]-h[1],c[2]],[c[0],c[1]+h[1],c[2]]]); m=len(q); z=n-m; f=np.vstack([f,[[n,(i+1)%m,i] for i in range(m)],[[n+1,z+i,z+(i+1)%m] for i in range(m)]]); p,f,w=rigid(a,f,b); return Mesh(name,mat,p,f,w=w)
    ch=(sh[0]+sh[1])/2; out.append(box([0,ch[1]-1.35,ch[2]-2.0],[1.95,2.75,.85],.35,'chest','pack','pack')); out.append(box([0,ch[1]+.95,ch[2]-2.05],[1.6,.5,.65],.25,'chest','top','pack')); out.append(box([0,ch[1]-2.05,ch[2]+1.62],[.95,.62,.34],.14,'chest','panel','metal'))
    return out,U,O,meta
def save(L):
    M,U,O,meta=astro() if L['id']=='astro' else build(L); hs=[];bs=b''
    for m in M:
        d,b=m.pack(U,O); d['at']=len(bs); bs+=b+b'\0'*(-len(b)%4); hs.append(d)
    meta['meshes']=hs; h=json.dumps(meta,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(OUT+L['id']+'.bin','wb').write(struct.pack('<I',len(h))+h+bs); print(L['id'],round((len(h)+len(bs))/1024),'KB',{d['name']:d['n'] for d in hs}); return M,U,O
if __name__=='__main__':
    import PIL.Image as I
    C=dict(shirt=(200,60,50),vest=(70,90,70),collar=(215,80,70),button=(245,245,245),trousers=(205,195,170),shoes=(235,235,230),socks=(250,250,250),hat=(60,80,110),hair=(60,40,30),glove=(240,240,240),helmet=(240,240,240),visor=(200,150,40),metal=(120,125,130),pack=(220,220,215),eyes=(250,250,250),brows=(50,35,25),skin=(224,170,140)); ims=[]
    for L in LOOKS:
        M,U,O=save(L); parts=[(m.P,m.F,C[m.mat]) for m in M if not m.name.endswith('rest') and m.name!='handLgrip' or L['id']=='astro' and 'rest' not in m.name]; y=9.3-(0 if L['sex']=='male' else 1)
        ims.append([render(parts,260,560,0,(0,0,0),31),render(parts,230,280,.55,(0,8.1 if L['sex']=='male' else 7,.3),88),render(parts,230,280,2.3,(4.2 if 0 else 0,8.1 if L['sex']=='male' else 7,.3),70)])
    o=I.new('RGB',(490*4,560*3))
    for i,(a,b,c) in enumerate(ims): x,y=490*(i%4),560*(i//4); o.paste(a,(x,y)); o.paste(b,(x+260,y)); o.paste(c,(x+260,y+280))
    o.save('/tmp/mh/pv.png')
