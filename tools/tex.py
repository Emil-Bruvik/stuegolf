import numpy as np,sys; sys.path.insert(0,'tools')
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter as G,binary_erosion as BE,label
from mh import *; import conv
T=A+'textures/'; O=conv.OUT
def out(a,n,q=82,s=None):
    im=Image.fromarray(np.clip(a,0,255).astype('uint8')) if isinstance(a,np.ndarray) else a
    if s: im=im.resize((s,s),Image.LANCZOS)
    im.save(O+n+'.webp',quality=q,method=6)
for L in conv.LOOKS[:-1]: out(Image.open(T+f'skin_{L["skin"]}.jpg').convert('RGB'),'skin_'+L['skin'],84,1024)
for h in {L['hair'] for L in conv.LOOKS[:-1]}:
    im=Image.open(T+h+'_dye.png').convert('RGBA'); im.thumbnail((768,768),Image.LANCZOS); im.save(O+h+'.webp',quality=80,method=6)
for b in('05','01'): im=Image.open(T+f'eyebrows_eyebrow0{b}.png').convert('RGBA'); im.thumbnail((256,256)); im.save(O+f'brow{b}.webp',quality=85)
for e in('brown','blue','darkbrown'): out(Image.open(T+f'eyes_{e}.png').convert('RGB'),'eye_'+e,85,256)
N=1024; R=np.random.default_rng(4); yy,xx=np.mgrid[0:N,0:N]
def noise(sx,sy): a=G(R.standard_normal((N,N)),(sy,sx),mode='wrap'); return a/a.std()
def folds():
    h=np.zeros((N,N))
    for ang,sx,sy,k in((.5,70,13,1.),(-.55,64,12,1.),(.12,90,16,.8),(1.2,60,14,.5)):
        a=noise(sx,sy); c,s=np.cos(ang),np.sin(ang); u=(xx*c-yy*s)%N; v=(xx*s+yy*c)%N; b=a[v.astype(int),u.astype(int)]; b=1-np.abs(np.tanh(b*.8)); mask=np.clip(noise(90,90)*.6+.45,0,1); h+=k*b**2*mask
    return G(h,2.2)
def suit(f,shirtwr):
    im=np.asarray(Image.open(T+f+'_normal.jpg').convert('RGB').resize((N,N),Image.LANCZOS)).astype(float)/127.5-1; nx,ny=im[...,0].copy(),im[...,1].copy()
    m,a=load('proxies/'+f+'.pack'); F=conv.tri(a['faceSizes'],a['faceUVs'].astype(int)); uv=a['uvs'].reshape(-1,2); from PIL import ImageDraw; cov=Image.new('L',(N,N)); d=ImageDraw.Draw(cov)
    for t in F: d.polygon([(uv[i,0]*N,(1-uv[i,1])*N) for i in t],fill=255)
    cov=np.asarray(cov)>0; flat=G((np.hypot(nx,ny)).astype(float),24)<.02
    h=folds(); w=G((flat&cov).astype(float),6)*shirtwr; nx+=-np.gradient(h,axis=1)*7*w; ny+=np.gradient(h,axis=0)*7*w # +y up in the map
    weave=noise(.7,.7)*.02; nx+=weave; ny+=noise(.7,.7)*.02
    div=np.gradient(nx,axis=1)-np.gradient(ny,axis=0); sh=1.0
    for s,k in((2,1.6),(6,5.),(16,11.)): sh=sh-np.clip(G(div,s)*k,-.05,.17)
    e=BE(cov,iterations=2)&cov; seam=G((cov&~BE(cov,iterations=5)).astype(float),1.6); sh=sh*(1-.14*seam); sh=sh*(1+.02*noise(.8,.8)); sh=np.where(cov,sh,G(sh,3)); n=np.stack([nx,ny,np.sqrt(np.clip(1-nx**2-ny**2,.05,1))],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    out((n*.5+.5)*255,f[7:]+'_n',86); out(np.clip(sh*.93,0,1)*255,f[7:]+'_s',84); print(f,'flat share',(flat&cov).sum()/cov.sum())
for f,k in(('outfit_male_casualsuit04',1),('outfit_male_casualsuit03',.6),('outfit_male_casualsuit05',.5),('outfit_female_casualsuit01',.4),('outfit_female_casualsuit02',.4)): suit(f,k)
im=np.asarray(Image.open(T+'outfit_shoes01.jpg').convert('L').resize((512,512),Image.LANCZOS)).astype(float); lo=G(im,40); out(np.clip(222+(im-lo)*1.3+ (lo-90)*.35,60,250),'shoes_s',84); out(Image.open(T+'outfit_shoes01_normal.jpg').convert('RGB'),'shoes_n',84,512)
import os; fs=sorted(os.listdir(O)); print(sum(os.path.getsize(O+f) for f in fs)//1024,'KB'); [print(f,os.path.getsize(O+f)//1024,end='; ') for f in fs]
