# quick shaded preview of posed-in-bind meshes with a tiny software renderer
import numpy as np
from PIL import Image
def tri(sz,fv):
    out=[];o=0
    for s in map(int,sz):
        q=fv[o:o+s]; o+=s
        out.append((q[0],q[1],q[2])); 
        if s==4: out.append((q[0],q[2],q[3]))
    return np.array(out)
def quads(fv):
    q=fv.reshape(-1,4); a=q[:,[0,1,2]]; b=q[:,[0,2,3]]; b=b[(q[:,3]!=q[:,0])&(q[:,2]!=q[:,3])]; return np.vstack([a,b])
def render(parts,W=420,H=900,yaw=0,center=(0,0,0),scale=48):
    z=np.full((H,W),-1e9); im=np.full((H,W,3),(70,78,84),float); c,s=np.cos(yaw),np.sin(yaw)
    for P,F,col in parts:
        p=P-np.array(center); X=p[:,0]*c+p[:,2]*s; Z=-p[:,0]*s+p[:,2]*c; x=W/2+X*scale; y=H/2-p[:,1]*scale
        V=np.stack([x,y,Z],1)[F]; e1=np.stack([X,p[:,1],Z],1)[F]; n=np.cross(e1[:,1]-e1[:,0],e1[:,2]-e1[:,0]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
        for t in range(len(F)):
            if n[t,2]<=0: continue
            v=V[t]; x0,x1=int(max(0,np.floor(v[:,0].min()))),int(min(W-1,np.ceil(v[:,0].max()))); y0,y1=int(max(0,np.floor(v[:,1].min()))),int(min(H-1,np.ceil(v[:,1].max())))
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(v[1,1]-v[2,1])*(v[0,0]-v[2,0])+(v[2,0]-v[1,0])*(v[0,1]-v[2,1])
            if abs(d)<1e-9: continue
            a=((v[1,1]-v[2,1])*(gx-v[2,0])+(v[2,0]-v[1,0])*(gy-v[2,1]))/d; b=((v[2,1]-v[0,1])*(gx-v[2,0])+(v[0,0]-v[2,0])*(gy-v[2,1]))/d; g=1-a-b; m=(a>=-.01)&(b>=-.01)&(g>=-.01); zz=a*v[0,2]+b*v[1,2]+g*v[2,2]; m&=zz>z[y0:y1+1,x0:x1+1]
            l=.25+.75*max(0,n[t]@np.array([-.45,.5,.74])); z[y0:y1+1,x0:x1+1][m]=zz[m]; im[y0:y1+1,x0:x1+1][m]=np.array(col)*l
    return Image.fromarray(im.clip(0,255).astype('uint8'))
