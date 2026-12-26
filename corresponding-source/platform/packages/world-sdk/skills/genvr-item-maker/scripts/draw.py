# Drawing tools shared by the one-by-one items (exec'd): curves, soft bodies, feathers, tubes. No shape in here belongs to any item.
import bpy,bmesh,os,sys,math
import numpy as np
from math import sin,cos,pi
from mathutils import Vector as V
from mathutils.geometry import delaunay_2d_cdt
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
P3=lambda x,y,z:(x/1000-.75,y/1000,(GROUND-z)/1000)
# ---------- curves and inflation
def curve(P,n=8,closed=True):                                    # smooth line through drawn points
    P=np.array(P,float);m=len(P);out=[]
    for i in range(m if closed else m-1):
        a,b,c,d=(P[(i+k)%m] if closed else P[min(max(i+k,0),m-1)] for k in(-1,0,1,2))
        for t in np.arange(n)/n:out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed:out.append(P[-1])
    return np.array(out)
def dist(P,X,Y):                                                 # signed distance to a closed line, positive inside
    e=np.full(X.shape,1e9);ins=np.zeros(X.shape,bool)
    for p,q in zip(P,np.roll(P,-1,0)):
        d=q-p;t=np.clip(((X-p[0])*d[0]+(Y-p[1])*d[1])/(d@d+1e-9),0,1);e=np.minimum(e,np.hypot(X-p[0]-t*d[0],Y-p[1]-t*d[1]))
        ins^=((p[1]>Y)!=(q[1]>Y))&(X<(q[0]-p[0])*(Y-p[1])/(q[1]-p[1]+1e-12)+p[0])
    return np.where(ins,e,-e)
class Puff:                                                      # soft body with exactly this outline: height from the Poisson equation, a circle becomes a ball
    def __init__(s,P,step=5,it=1500):
        s.h=step;s.o=P.min(0)-3*step;n=((P.max(0)-s.o)/step+4).astype(int);X,Y=np.meshgrid(s.o[0]+step*np.arange(n[0]),s.o[1]+step*np.arange(n[1]));m=dist(P,X,Y)>0;u=np.zeros(X.shape);R,C=np.indices(X.shape)
        for _ in range(it):
            for c in(0,1):
                g=m&((R+C)%2==c);w=np.zeros_like(u);w[1:-1,1:-1]=(u[2:,1:-1]+u[:-2,1:-1]+u[1:-1,2:]+u[1:-1,:-2])/4+step*step;u=np.where(g,u+1.9*(w-u),u)
        s.u=np.maximum(u,0)
    def __call__(s,x,y):
        a=np.clip((np.asarray(x,float)-s.o[0])/s.h,0,s.u.shape[1]-1.001);b=np.clip((np.asarray(y,float)-s.o[1])/s.h,0,s.u.shape[0]-1.001);i=a.astype(int);j=b.astype(int);f=a-i;g=b-j;u=s.u
        return np.sqrt(np.maximum(0,(u[j,i]*(1-f)+u[j,i+1]*f)*(1-g)+(u[j+1,i]*(1-f)+u[j+1,i+1]*f)*g))
PARTS={}
def mesh(name,v,f,uv=None):
    me=bpy.data.meshes.new(name);me.from_pydata([V(p) for p in v],[],f);me.update()
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    bm.to_mesh(me);bm.free()
    o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    for p in me.polygons:p.use_smooth=True
    PARTS[name]=(np.array(v,float),uv);return o
sm=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
def outline(TOP,BOT,tip,n=4):
    global T_,B_,BODY,puff,NS,NT,TIP
    T_,B_=curve(TOP,n,False),curve(BOT,n,False);TIP=tip;BODY=np.concatenate([T_,[tip],B_[::-1]]);puff=Puff(BODY);NS,NT=len(T_),19
def rib(s,t):                                                    # s along the bird 0..1, t 0 back line .. 1 belly line
    s=np.asarray(s,float)*(NS-1);i=np.clip(s.astype(int),0,NS-2);f=(s-i)[...,None];a=T_[i]*(1-f)+T_[i+1]*f;b=B_[i]*(1-f)+B_[i+1]*f;c=np.cos(np.pi*np.asarray(t,float))[...,None];p=(a+b)/2+(a-b)/2*c
    return p[...,0],p[...,1]
def body():
    v=[];uv=[];f=[]
    for side in(-1,1):
        s,t=np.meshgrid(np.linspace(0,1,NS),np.linspace(0,1,NT),indexing='ij');x,z=rib(s,t);y=Yb(x,z)*side;y[:,0]=y[:,-1]=0;o=len(v)
        v+=[P3(a,b,c) for a,b,c in zip(x.ravel(),y.ravel(),z.ravel())];uv+=list(zip(s.ravel(),t.ravel()))
        for i in range(NS-1):
            for j in range(NT-1):q=(o+i*NT+j,o+i*NT+j+1,o+i*NT+NT+j+1,o+i*NT+NT+j);f.append(q if side<0 else q[::-1])
        c=len(v);v.append(P3(TIP[0],0,TIP[1]));uv.append((1,.5));e=o+(NS-1)*NT;f+=[(e+j,e+j+1,c) if side<0 else (e+j+1,e+j,c) for j in range(NT-1)]
        f.append(tuple(o+j for j in range(NT))[::-1 if side<0 else 1])
    o=mesh('Body',v,f,uv);bm=bmesh.new();bm.from_mesh(o.data);L=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[L].uv=uv[l.vert.index]
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0004);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
def plate(name,P,yc,th,k,cap,side,step=21):                      # outline P; yc(x,z) where it lies; k, cap how it swells outward
    P=curve(P,5);pf=Puff(P,4,500);lo,hi=P.min(0),P.max(0);G=[(a,b) for a in np.arange(lo[0]+7,hi[0],step) for b in np.arange(lo[1]+7,hi[1],step)];g=np.array(G);G=g[dist(P,g[:,0],g[:,1])>step*.45] if len(G) else np.zeros((0,2));A=np.concatenate([P,G]);n=len(P)
    vv,_,ff,_,_,_=delaunay_2d_cdt([V(p) for p in A],[(i,(i+1)%n) for i in range(n)],[],1,1e-4);A=np.array([tuple(p) for p in vv]);m=len(A)
    h=np.minimum(pf(A[:,0],A[:,1])*k,cap*(1-np.exp(-pf(A[:,0],A[:,1])*k/cap)));base=yc(A[:,0],A[:,1]);h[:n]=0
    v=[P3(a,side*(b+th/2+q),c) for (a,c),b,q in zip(A,base,h)]+[P3(a,side*(b-th/2),c) for (a,c),b in zip(A,base)]
    f=[tuple(t) for t in ff]+[tuple(m+i for i in t[::-1]) for t in ff]+[(i,(i+1)%n,m+(i+1)%n,m+i) for i in range(n)]
    RIM[name]=(P,side*(base[:n]+th/2),side)
    o=mesh(name,v,f);u=[((a-lo[0])/(hi[0]-lo[0]),1-(c-lo[1])/(hi[1]-lo[1])) for a,c in A]*2;bm=bmesh.new();bm.from_mesh(o.data);L=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[L].uv=u[l.vert.index]
    bm.to_mesh(o.data);bm.free();FEATHER[name.split(' ')[0]]=(P,lo,hi)
FEATHER={};SWELL={};RIM={}
def wingbed(x0,x1,z0,z1,gap=40):                                 # smooth surface on which a folded wing lies
    global Yw
    nx,nz=int((x1-x0)/10)+1,int((z1-z0)/10)+1;g=np.meshgrid(x0+10*np.arange(nx),z0+10*np.arange(nz));w=np.hypot(Yb(*g),gap)
    for _ in range(14):q=np.pad(w,1,'edge');w=(q[1:-1,1:-1]*2+q[2:,1:-1]+q[:-2,1:-1]+q[1:-1,2:]+q[1:-1,:-2])/6
    w=np.maximum(w,Yb(*g)*.985)
    def Yw(x,z):
        a=np.clip((np.asarray(x,float)-x0)/10,0,nx-1.01);b=np.clip((np.asarray(z,float)-z0)/10,0,nz-1.01);i=a.astype(int);j=b.astype(int);f=a-i;g=b-j;return (w[j,i]*(1-f)+w[j,i+1]*f)*(1-g)+(w[j+1,i]*(1-f)+w[j+1,i+1]*f)*g
def horn(name,X,top,edge,low,W,n=10):
    v=[];f=[];m=2*n;xs=np.linspace(X[0],X[-1],15);at=lambda Q:(lambda c:np.interp(xs,c[:,0],c[:,1]))(curve(list(zip(X,Q)),8,False))
    for x,a,e,b,w in zip(xs,at(top),at(edge),at(low),at(W)):
        for i in range(n):t=pi*i/n;v.append(P3(x,-cos(t)*w,e+(a-e)*sin(t)**.85))
        for i in range(n):t=pi*i/n;v.append(P3(x,cos(t)*w,e+(b-e)*sin(t)))
    for j in range(len(xs)-1):f+=[(j*m+i,j*m+(i+1)%m,j*m+m+(i+1)%m,j*m+m+i) for i in range(m)]
    o=mesh(name,v,f+[tuple(range(m))[::-1],tuple(range(len(v)-m,len(v)))]);bm=bmesh.new();bm.from_mesh(o.data);L=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        ii=[l.vert.index for l in fa.loops];und=sum((i%m)>=n or i%m==0 for i in ii)==len(ii)
        for l in fa.loops:i=l.vert.index;r=i%m;q=sin(pi*r/n) if r<n else sin(pi*(r-n)/n);l[L].uv=((i//m)/(len(xs)-1),(.5-.5*q) if und else (.5+.5*q))   # lower half of the tile: inside of the mouth
    bm.to_mesh(o.data);bm.free()
def loft(name,L,n=9):                                            # tongue and throat: rings x, z, half height, half width
    v=[];f=[]
    for x,z,h,w in L:v+=[P3(x,cos(2*pi*i/n)*w,z+sin(2*pi*i/n)*h) for i in range(n)]
    for j in range(len(L)-1):f+=[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for i in range(n)]
    o=mesh(name,v,f+[tuple(range(n))[::-1],tuple(range(len(v)-n,len(v)))]);bm=bmesh.new();bm.from_mesh(o.data);U=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[U].uv=((l.vert.index//n)/(len(L)-1),.5+.5*sin(2*pi*(l.vert.index%n)/n))
    bm.to_mesh(o.data);bm.free()
def dome(name,x,z,r,lift,h,n=26):
    for side in(-1,1):
        e=8.;c=np.array([x,Yb(x,z),z]);dx=(Yb(x+e,z)-Yb(x-e,z))/2/e;dz=(Yb(x,z+e)-Yb(x,z-e))/2/e;N=np.array([-dx*.8,1,-dz*.8]);N/=np.linalg.norm(N);A=np.array([1,0,0])-N*N[0];A/=np.linalg.norm(A);B=np.cross(N,A);B=B if B[2]<0 else -B;v=[];uv=[]
        for u,k in((1.,-.9),(1.,0),(.92,.45),(.72,.75),(.42,.94)):
            for i in range(n):t=2*pi*i/n;p=c+N*(lift+h*k)+A*cos(t)*r*u+B*sin(t)*r*u;v.append(P3(p[0],side*p[1],p[2]));uv.append((.5+.5*cos(t)*u,.5+.5*sin(t)*u))
        p=c+N*(lift+h);v.append(P3(p[0],side*p[1],p[2]));uv.append((.5,.5));f=[tuple(range(n))]+[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for j in range(4) for i in range(n)]+[(4*n+i,4*n+(i+1)%n,5*n) for i in range(n)]
        o=mesh(f'{name} {"R" if side<0 else "L"}',v,f);bm=bmesh.new();bm.from_mesh(o.data);U=bm.loops.layers.uv.new('at')
        for fa in bm.faces:
            for l in fa.loops:l[U].uv=uv[l.vert.index]
        bm.to_mesh(o.data);bm.free()
def tube(name,C,n=8):                                            # C: x, y, z, radius
    C=[np.array(c,float) for c in C];v=[];f=[]
    for j,c in enumerate(C):
        g=C[min(j+1,len(C)-1)][:3]-C[max(j-1,0)][:3];g/=np.linalg.norm(g);a=np.cross(g,[0,1,0]) if abs(g[1])<.9 else np.cross(g,[1,0,0]);a/=np.linalg.norm(a);b=np.cross(g,a)
        for i in range(n):p=c[:3]+(a*cos(2*pi*i/n)+b*sin(2*pi*i/n))*c[3];v.append(P3(p[0],p[1],min(p[2],GROUND-1)))
    for j in range(len(C)-1):f+=[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for i in range(n)]
    o=mesh(name,v,f+[tuple(range(n))[::-1],tuple(range(len(v)-n,len(v)))]);bm=bmesh.new();bm.from_mesh(o.data);U=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[U].uv=((l.vert.index//n)/(len(C)-1),abs(((l.vert.index%n)/n*2)-1))
    bm.to_mesh(o.data);bm.free()
def tuft(name,A,B,C,r):tube(name,[(*A,r*.8),(*B,r),((B[0]+C[0])/2,(B[1]+C[1])/2,(B[2]+C[2])/2,r*.6),(*C,1.)],6)
def pillow(name,P,k=.9,cap=90,step=16,y0=0,n=5):                 # closed form in the middle of the item, both sides swelled from one drawn outline: hooked beaks, heads of tools, fruit
    P=curve(P,n);pf=Puff(P,4,600);lo,hi=P.min(0),P.max(0);G=np.array([(a,b) for a in np.arange(lo[0]+5,hi[0],step) for b in np.arange(lo[1]+5,hi[1],step)]);d=dist(P,G[:,0],G[:,1]);G=G[d>step*.4]
    A=np.concatenate([P,G]);m0=len(P);vv,_,ff,_,_,_=delaunay_2d_cdt([V(p) for p in A],[(i,(i+1)%m0) for i in range(m0)],[],1,1e-4);A=np.array([tuple(p) for p in vv]);m=len(A)
    h=pf(A[:,0],A[:,1])*k;h=cap*(1-np.exp(-h/cap));h[:m0]=0;back={i:(i if i<m0 else i+m-m0) for i in range(m)}
    SWELL[name]=lambda x,z:cap*(1-np.exp(-pf(x,z)*k/cap))           # half width of this form at a point of the drawing
    v=[P3(a,y0+q,c) for (a,c),q in zip(A,h)]+[P3(a,y0-q,c) for (a,c),q in zip(A[m0:],h[m0:])];f=[tuple(t) for t in ff]+[tuple(back[i] for i in t[::-1]) for t in ff]
    RIM[name]=(P,np.full(m0,float(y0)),0)
    o=mesh(name,v,f);uu=[((a-lo[0])/(hi[0]-lo[0]),1-(c-lo[1])/(hi[1]-lo[1])) for a,c in A];uu+=uu[m0:];bm=bmesh.new();bm.from_mesh(o.data);L=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[L].uv=uu[l.vert.index]
    bm.to_mesh(o.data);bm.free();FEATHER[name.split(' ')[0]]=(P,lo,hi)
def web(name,x0,y,s,L=172,spread=.58,high=50):                         # flat foot: three toes with skin between them, high at the heel, thin in front
    na,nt=25,8;v=[];uv=[];f=[]
    for lay in(0,1):
        for i in range(na):
            q=i/(na-1)*2-1;toe=abs(cos(pi*q))**1.2;a=.08*s+q*spread
            for j in range(nt):
                t=j/(nt-1);R=L*(.80+.20*toe)*(1-.06*q*q)*t+6;w=1-.0*t;h=(high*(1-t)**1.25+7+10*toe*(1-t*.5))*(1-.86*abs(q)**3)*(1-.6*t**6)*min(1,.35+t*5)+2;v.append(P3(x0-44+R*cos(a)*1.12,y+R*sin(a)+(1-t)*22*q,GROUND-(h if lay==0 else 1)));uv.append((t,i/(na-1)))
    m=na*nt;I=lambda l,i,j:l*m+i*nt+j
    for i in range(na-1):
        for j in range(nt-1):f+=[(I(0,i,j),I(0,i,j+1),I(0,i+1,j+1),I(0,i+1,j)),(I(1,i,j),I(1,i+1,j),I(1,i+1,j+1),I(1,i,j+1))]
        f+=[(I(0,i,nt-1),I(1,i,nt-1),I(1,i+1,nt-1),I(0,i+1,nt-1)),(I(0,i,0),I(0,i+1,0),I(1,i+1,0),I(1,i,0))]
    for i in(0,na-1):
        for j in range(nt-1):f.append((I(0,i,j),I(1,i,j),I(1,i,j+1),I(0,i,j+1)))
    o=mesh(name,v,f);bm=bmesh.new();bm.from_mesh(o.data);U=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[U].uv=uv[l.vert.index]
    bm.to_mesh(o.data);bm.free()
def rod(name,C,n=10,k=4):tube(name,[tuple(q) for q in curve(C,k,False)],n)                  # a tube through few drawn points, rounded between them
def ball(name,x,y,z,r,n=9,m=12):                                 # small ball, uv = (around, up)
    v=[P3(x+r*sin(pi*j/n)*cos(2*pi*i/m),y+r*sin(pi*j/n)*sin(2*pi*i/m),z+r*cos(pi*j/n)) for j in range(n+1) for i in range(m)];uv=[(i/(m-1),1-j/n) for j in range(n+1) for i in range(m)];f=[(j*m+i,j*m+(i+1)%m,j*m+m+(i+1)%m,j*m+m+i) for j in range(n) for i in range(m)]
    o=mesh(name,v,f);bm=bmesh.new();bm.from_mesh(o.data);L=bm.loops.layers.uv.new('at')
    for fa in bm.faces:
        for l in fa.loops:l[L].uv=uv[l.vert.index]
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0002);bm.to_mesh(o.data);bm.free()
def birdfoot(tag,x,y,s=1.,toes=((126,-.46),(148,.02),(118,.76)),back=82,fat=1.):          # three toes forward, one back, each with a claw
    q=-1 if y<0 else 1;G=GROUND;f=s*fat
    for k,(L,ang) in enumerate(toes):
        d=(cos(ang)*s,q*sin(ang)*s)
        tube(f'Toe {tag}{k}',[(x+d[0]*L*t,y+d[1]*L*t,G+z*f,r*f) for t,z,r in((0,-38,25),(.22,-43,23),(.46,-36,23),(.70,-31,21),(.90,-26,20),(1.,-24,17))],10)
        tube(f'Claw {tag}{k}',[(x+d[0]*L*t,y+d[1]*L*t,G+z*f,r*f) for t,z,r in((.92,-30,17),(1.06,-36,16),(1.18,-31,12),(1.27,-15,6),(1.31,-1,1))])
    if back:
        tube(f'Toe {tag}b',[(x-4-t*back*s,y,G+z*f,r*f) for t,z,r in((0,-42,28),(.35,-43,24),(.65,-38,22),(.88,-34,21),(1.,-29,17))],10)
        tube(f'Claw {tag}b',[(x-4-back*s*t,y,G+z*f,r*f) for t,z,r in((.90,-32,17),(1.08,-37,15),(1.24,-28,10),(1.34,-12,5),(1.37,-1,1))])
