# Tools for soft heaped forms: clouds, smoke, foam, bushes (exec'd after draw.py and quad.py). No shape in here belongs to any item.
SOFT={}
def heap(name,L,front=(),mass=(),vox=13.,tri=13000,smooth=1,back=True,out=1.22):   # rounds read from the drawing: px, row, half width, half height, (y, half depth); `front`: those drawn inside the outline, they come out towards the viewer and once more, shifted, at the back
    E=[]
    for i,q in enumerate(list(L)+list(front)):
        px,row,rx,rz=q[:4];y=q[4]*out if len(q)>4 else 0.;ry=q[5] if len(q)>5 else min(rx,rz*1.5)*.88;E.append((px,y,row,rx,ry,rz,1,0))
        if back and y<0:E.append((px+(-1)**i*rx*.22,-y,row+rz*.06,rx,ry,rz,1,0))
    for lay,(R,y,base) in enumerate(mass):                                         # a bank in front: rounds along its upper edge (px, row, radius); below them it runs down to row `base` and melts into the foot
        for s_ in(1,-1) if back else(1,):
            for i,(px,row,q) in enumerate([w for px,row,q in R for w in((px,row,q),(px-q*.62,row-q*.30,q*.50),(px+q*.05,row-q*.62,q*.52),(px+q*.66,row-q*.22,q*.48))]):
                p=px if s_>0 else px+(-1)**i*q*.25;Y=s_*(y-(q*.25 if i%4 else 0));E.append((p,Y,row,q*1.04,q*.85,q,1,lay+1))
                if i%4==0:h=max(base-row,q);E.append((p,s_*y*.94,(row+base)/2+q*.12,q*1.22,q*.80,h/2+q*.10,0,lay+1))
    v=[];f=[];n,m=20,11
    for a,b,c,rx,ry,rz,*_ in E:
        o=len(v);v+=[P3(a+rx*sin(pi*j/m)*cos(2*pi*i/n),b+ry*sin(pi*j/m)*sin(2*pi*i/n),c-rz*cos(pi*j/m)) for j in range(1,m) for i in range(n)]+[P3(a,b,c-rz),P3(a,b,c+rz)];t=o+(m-1)*n
        f+=[(o+j*n+i,o+j*n+(i+1)%n,o+j*n+n+(i+1)%n,o+j*n+n+i) for j in range(m-2) for i in range(n)]+[(t,o+(i+1)%n,o+i) for i in range(n)]+[(t+1,o+(m-2)*n+i,o+(m-2)*n+(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new(name);me.from_pydata([V(p) for p in v],[],f);me.update();o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    def bake():
        d=bpy.context.evaluated_depsgraph_get();k=bpy.data.meshes.new_from_object(o.evaluated_get(d));o.modifiers.clear();o.data=k
    # the signed solids are joined on a fine grid, so there are no hidden walls inside
    q=o.modifiers.new('a','REMESH');q.mode='VOXEL';q.voxel_size=vox/1000;bake()
    if smooth:q=o.modifiers.new('b','SMOOTH');q.factor=.5;q.iterations=smooth;bake()
    t=sum(len(p.vertices)-2 for p in o.data.polygons)
    if t>tri:q=o.modifiers.new('c','DECIMATE');q.ratio=tri/t;bake()
    for l in list(o.data.uv_layers):o.data.uv_layers.remove(l)
    o.data.uv_layers.new(name='at');bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.006);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    for p in o.data.polygons:p.use_smooth=True
    SOFT.setdefault(name.split(' ')[0],(o,np.array(E,float)));return o
def place(name,w,h):                                             # room of any unwrapped part: colours and, for every dot, its place x, y, z (picture numbers) and direction
    o,E=SOFT[name];a,_,_=room(name,w,h);me=o.data;me.calc_loop_triangles();U=me.uv_layers['at'].data;G=np.zeros((int(h),int(w),6));K=np.zeros((int(h),int(w)),bool);co=np.array([x.co for x in me.vertices]);no=np.array([x.normal for x in me.vertices])
    Q=np.concatenate([(co[:,:1]+.75)*1000,co[:,1:2]*1000,GROUND-co[:,2:]*1000,no[:,:1],no[:,1:2],-no[:,2:]],1);uv=np.array([l.uv for l in U]);s=np.array([w-4,h-4]);uv=uv*s+1.5
    for t in me.loop_triangles:
        p=uv[list(t.loops)];q=Q[list(t.vertices)];lo=np.floor(p.min(0)-1).astype(int);hi=np.ceil(p.max(0)+1).astype(int);lo=np.maximum(lo,0);X_,Y_=np.meshgrid(np.arange(lo[0],min(hi[0]+1,w)),np.arange(lo[1],min(hi[1]+1,h)))
        d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-9:continue
        A=((p[1,1]-p[2,1])*(X_-p[2,0])+(p[2,0]-p[1,0])*(Y_-p[2,1]))/d;B=((p[2,1]-p[0,1])*(X_-p[2,0])+(p[0,0]-p[2,0])*(Y_-p[2,1]))/d;C=1-A-B;k=(A>-.02)&(B>-.02)&(C>-.02);J=Y_[k],X_[k];G[J]=A[k][:,None]*q[0]+B[k][:,None]*q[1]+C[k][:,None]*q[2];K[J]=True
    for _ in range(7):                                            # let the colours run a little over the seams
        for ax,st in((0,1),(0,-1),(1,1),(1,-1)):r=np.roll(G,st,ax);k=np.roll(K,st,ax)&~K;G[k]=r[k];K|=k
    return a,*[G[...,i] for i in range(6)]
def billow(name,w,h,cols,base=.58,up=.46,left=.20,fall=.40,mid=.44,steps=6,cell=95.,k=.24,seed=5,hard=.30,seam=.32,cast=.50,reach=46.):   # painted light on a heap: every round has its own light top left, steps with scalloped edges, darker towards the foot
    a,x,y,z,nx,ny,nz=place(name,w,h);E=SOFT[name][1];f1=np.full(x.shape,1e9);f2=f1.copy();M=np.zeros(x.shape+(3,))
    for c in E:
        d=(np.sqrt(((x-c[0])/c[3])**2+((y-c[1])/c[4])**2+((z-c[2])/c[5])**2)-1)*min(c[3:6]);b=d<f1;f2=np.where(b,f1,np.minimum(f2,d));f1=np.where(b,d,f1);n=np.stack([(x-c[0])/c[3]**2,(y-c[1])/c[4]**2,(z-c[2])/c[5]**2],-1);n/=np.linalg.norm(n,axis=-1)[...,None]+1e-9;M+=n*np.exp(-np.clip(d,-60,400)/6)[...,None]   # neighbours melt into each other, no hard cells
    M/=np.linalg.norm(M,axis=-1)[...,None]+1e-9;zz=E[:,2];lo,hi=(zz-E[:,5]).min(),(zz+E[:,5]).max();g=(z-lo)/(hi-lo);r_=np.random.RandomState(seed);xl,xh=(E[:,0]-E[:,3]).min(),(E[:,0]+E[:,3]).max();yl,yh=(E[:,1]-E[:,4]).min(),(E[:,1]+E[:,4]).max()
    N_=int(min(260,max(20,2.2*(xh-xl)*(hi-lo)*(yh-yl)/cell**3)));C=np.stack([r_.uniform(xl,xh,N_),r_.uniform(yl,yh,N_),r_.uniform(lo,hi,N_)],1);D=np.full(x.shape,1e9)
    for c in C:D=np.minimum(D,(x-c[0])**2+(y-c[1])**2+(1.5*(z-c[2]))**2)
    H_=np.zeros(x.shape)                                          # shade that a round further out throws on what lies behind its upper edge
    for c in E:
        if abs(c[1])<1 or not c[6]:continue
        e=(np.sqrt(((x-c[0])/c[3])**2+((z-c[2])/c[5])**2)-1)*min(c[3],c[5]);H_=np.maximum(H_,np.exp(-np.maximum(e,0)/reach)*(e>-6)*(y*np.sign(c[1])<abs(c[1])+c[4]*.35)*(y*np.sign(c[1])>-20)*sm((c[2]+c[5]*.3-z)/(c[5]*.6))*np.exp(-np.maximum(abs(c[1])-np.abs(y),0)/170))
    t=base-cast*H_-up*M[...,2]-left*M[...,0]-fall*(g-mid)+k*(1-np.sqrt(D)/cell*1.35);t=np.clip(t,0,.999);q=(1-t)*steps;i=np.floor(q);fr=q-i;t=(i+sm((fr-.5+hard/2)/hard))/steps
    a[:]=bands(np.clip(t,0,1),cols);mix(a,cols.split()[-1],seam*np.exp(-(f2-f1)/9)*(M[...,2]>-.2)*.5);return a,x,y,z,M,g,f2-f1
def heaped(name,w,h,cols,up=.40,left=.17,base=.60,fall=.34,mid=.46,steps=6,cell=80.,k=.16,seed=5,hard=.34,cast=.30,reach=30.,edge=5.):   # light laid on in the order a painter works: rounds from the top of the picture downwards, then every bank; each has a light upper edge and throws shade on what lies behind it
    a,x,y,z,nx,ny,nz=place(name,w,h);E=SOFT[name][1];zz=E[:,2];lo,hi=(zz-E[:,5]).min(),(zz+E[:,5]).max();g=(z-lo)/(hi-lo);xl,xh=(E[:,0]-E[:,3]).min(),(E[:,0]+E[:,3]).max();r_=np.random.RandomState(seed)
    N_=int(min(420,max(24,2.6*(xh-xl)*(hi-lo)/cell**2)));C=np.stack([r_.uniform(xl,xh,N_),r_.uniform(lo,hi,N_)],1);D=np.full(x.shape,1e9)
    for c in C:D=np.minimum(D,(x-c[0])**2+(1.4*(z-c[1]))**2)
    dot=k*(1-np.sqrt(D)/cell*1.5);t=np.full(x.shape,.5)
    def lay(G):
        nonlocal t
        d=np.full(x.shape,1e9);v=np.zeros(x.shape)
        for c in G:
            u,q=(x-c[0])/c[3],(z-c[2])/c[5];e=(np.sqrt(u*u+q*q)-1)*min(c[3],c[5]);b=e<d;d=np.where(b,e,d);v=np.where(b,base-up*q-left*u if c[6] else base-up*.75-.10*q,v)
        t=np.minimum(t,np.maximum(.10,t-cast*np.exp(-np.maximum(d,0)/reach)*(d>-edge)*sm((d+edge)/edge)));m=sm(-d/edge+.5);t=t*(1-m)+v*m
    B=[c for c in E if c[7]==0 and not(c[3]>=230 and c[3]/c[5]>1.45)]
    for c in E:
        if c[7]==0 and c[3]>=230 and c[3]/c[5]>1.45:lay([c])       # the big filling rounds first
    for c in sorted(B,key=lambda c:c[2]-c[5]):lay([c])
    for i in range(1,int(E[:,7].max())+1):lay([c for c in E if c[7]==i])
    t=np.clip(t-fall*(g-mid)+dot,0,.999);q=(1-t)*steps;i=np.floor(q);fr=q-i;a[:]=bands(np.clip((i+sm((fr-.5+hard/2)/hard))/steps,0,1),cols);M=np.stack([nx,ny,nz],-1);return a,x,y,z,M,g,t
def globe(name,c,r,n=64,m=30):                                   # large smooth ball (sun, moon, planet); colours with tex(name,…) like any lofted part
    c=np.array(c,float);return loft3(name,[(c+np.array([0,0,-r*cos(t)]),np.array([r*sin(t),0,0]),np.array([0,r*sin(t),0])) for t in np.linspace(.03,pi-.03,m)],False,n,1)
def knobs(L,k=.52,at_=.60,big=84,n=3):                           # smaller rounds sitting on the upper half of the large ones, for scalloped clouds
    R=[]
    for px,row,rx,rz,*y in L:
        y=y[0] if y else 0
        if min(rx,rz)>big:
            for i in range(n):a=pi*(i+.5)/n;R.append((px+cos(a)*rx*at_,row-sin(a)*rz*at_,rx*k,rz*k,y+(-1)**i*rx*.20))
    return list(L)+R

def wool(name,c0,R,n,r,ax=None,keep=None,p=2.5,seed=3,sink=.55,extra=(),**k):   # a fleece: rounds spread evenly over a rounded box (centre, three half sizes along `ax`), a solid core below; `keep(unit)` leaves places bare, `extra` = more rounds (point, radius)
    ax=np.eye(3) if ax is None else np.array(ax,float);R=np.array(R,float);w=np.random.RandomState(seed);L=[]
    for i in range(n):
        z=1-2*(i+.5)/n;a=i*2.39996323;q=np.array([(1-z*z)**.5*cos(a),(1-z*z)**.5*sin(a),z]);s_=q/((np.abs(q)**p).sum()**(1/p));e=r*w.uniform(.82,1.2)
        if keep is not None and not keep(s_):continue
        c=np.array(c0)+(s_*(R-e*sink))@ax;L.append((c[0],c[2],e,e*.92,c[1],e))
    for c,e in extra:L.append((c[0],c[2],e,e*.92,c[1],e))
    C=R-r*.62;m=C if np.allclose(ax,np.eye(3)) else np.full(3,C.min());L.append((c0[0],c0[2],m[0],m[2],c0[1],m[1]))
    return heap(name,L,back=False,out=1.,**k)
