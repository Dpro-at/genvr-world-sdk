# Tools for places drawn from above: cut stones and planks, grass, water sheets (exec'd after quad.py and soft.py). Sizes and outlines always come from the item's own drawing.
HARD={};GRASS={};TOPS=[]
def cut(name,P,axis=None):                                       # one stone, block or plank: the convex body round the points P (x, y, z in picture numbers); all of one name share a room
    bm=bmesh.new()
    for p in P:bm.verts.new(V(P3(*p)))
    r=bmesh.ops.convex_hull(bm,input=bm.verts[:]);bmesh.ops.delete(bm,geom=[q for q in set(r['geom_interior']+r['geom_unused']) if isinstance(q,bmesh.types.BMVert)],context='VERTS')
    bmesh.ops.dissolve_limit(bm,angle_limit=.22,verts=bm.verts[:],edges=bm.edges[:]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.verts.index_update()
    HARD.setdefault(name,[]).append(([tuple(q.co) for q in bm.verts],[tuple(q.index for q in f.verts) for f in bm.faces],axis));bm.free()
def boulder(name,cx,bot,w,h,seed=0,deep=.8,lift=0.,top=.60):     # rock drawn w wide and h high whose foot is at row `bot`: flat light top, a few large facets
    r=np.random.RandomState(int(cx*7+bot*13+seed));dy=min(deep*w,.80*h/max(se,.2));H=max((h-dy*se*.72)/ce,h*.45);c=flat_at(cx,bot,lift);c=c+np.array([0,dy*.46,0]);P=[];a0=r.uniform(0,6.28)
    for z,k,n,j in((0,.92,8,.04),(.38,1.,8,.04),(.80,.86,7,.05),(1.,top*.92,5,.08)):
        o=r.uniform(0,6.28)
        for i in range(n):a=o+2*pi*(i+r.uniform(-.22,.22))/n;q=k*(1+r.uniform(-j,j));s=lambda t:np.sign(t)*abs(t)**.86;P.append((c[0]+s(cos(a))*q*w/2,c[1]+s(sin(a))*q*dy/2,c[2]-H*z*(1+(r.uniform(-.10,.0) if z==1 else r.uniform(-.06,.06)*(z>0)))))
    TOPS.append((c,w,dy,H));cut(name,P)
def slab(name,A,B,wide,thick,up=(0,0,-1.),bev=7.,axis=True):     # straight plank or post from A to B; `wide` across, `thick` along `up`
    A=np.array(A,float);B=np.array(B,float);g=B-A;L=np.linalg.norm(g);g/=L;u=np.array(up,float);u=u-g*(u@g);u/=np.linalg.norm(u);w=np.cross(g,u);P=[]
    for s_ in(0,1):
        for i in(-1,1):
            for j in(-1,1):
                c=A+g*L*s_+w*i*wide/2+u*j*thick/2;q=(-1 if s_ else 1)
                P+=[c+g*q*bev-w*i*0,c-w*i*bev,c-u*j*bev]
    cut(name,P,g if axis else None)
def harden(name):                                                # joins the pieces of one name and lays their facets out in the room
    v=[];f=[];who=[];AX=[]
    for k,(a,b,ax) in enumerate(HARD[name]):o=len(v);v+=a;f+=[tuple(i+o for i in q) for q in b];who+=[k]*len(b);AX.append(ax)
    me=bpy.data.meshes.new(name);me.from_pydata([V(p) for p in v],[],f);me.update();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);me.uv_layers.new(name='at');bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=.9,island_margin=.003);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False);SOFT[name]=(o,who,AX);return o
def facets(name,w,h,cols,rnd=.09,up=.62,left=.18,front=.17,base=.21,low=.20,edge=5.,lit='fbdcb8',dark=None,grain=None,patch=.05,seed=3):   # flat painted facets with light edges
    o,who,AX=SOFT[name];a,_,_=room(name,w,h);h_,w_=a.shape[:2];me=o.data;me.calc_loop_triangles();U=me.uv_layers['at'].data;co=np.array([x.co for x in me.vertices]);co=np.stack([(co[:,0]+.75)*1000,co[:,1]*1000,GROUND-co[:,2]*1000],1);uv=np.array([l.uv for l in U])*np.array([w_-4,h_-4])+1.5;r=np.random.RandomState(seed);PO=np.zeros((h_,w_,3));NO=PO.copy();K=np.zeros((h_,w_),bool);ED=np.zeros((h_,w_));RR=np.zeros((h_,w_));ID=np.zeros((h_,w_),int);GR=PO.copy();FZ=np.zeros((h_,w_))
    who=np.array(who);zr={}
    for k in set(who):q=np.concatenate([list(me.polygons[i].vertices) for i in np.where(who==k)[0]]).astype(int);zr[k]=(co[q,2].min(),co[q,2].max())
    rf=r.uniform(-1,1,len(me.polygons));rs=r.uniform(-1,1,len(AX))
    for t in me.loop_triangles:
        p=uv[list(t.loops)];q=co[list(t.vertices)];lo=np.maximum(np.floor(p.min(0)-2).astype(int),0);hi=np.ceil(p.max(0)+2).astype(int);X_,Y_=np.meshgrid(np.arange(lo[0],min(hi[0]+1,w_)),np.arange(lo[1],min(hi[1]+1,h_)));d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-9:continue
        A=((p[1,1]-p[2,1])*(X_-p[2,0])+(p[2,0]-p[1,0])*(Y_-p[2,1]))/d;B=((p[2,1]-p[0,1])*(X_-p[2,0])+(p[0,0]-p[2,0])*(Y_-p[2,1]))/d;C=1-A-B;pg=me.polygons[t.polygon_index]
        k=(A>-1e-3)&(B>-1e-3)&(C>-1e-3);J=Y_[k],X_[k];Q=A[k][:,None]*q[0]+B[k][:,None]*q[1]+C[k][:,None]*q[2];PO[J]=Q;NO[J]=(pg.normal.x,pg.normal.y,-pg.normal.z);K[J]=True;e=np.full(len(Q),1e9);V_=co[list(pg.vertices)]
        for i in range(len(V_)):s0,s1=V_[i],V_[(i+1)%len(V_)];g=s1-s0;L=np.linalg.norm(g)+1e-9;g/=L;m=Q-s0;tt=np.clip(m@g,0,L);e=np.minimum(e,np.linalg.norm(m-tt[:,None]*g,axis=1))
        ED[J]=e;RR[J]=rf[t.polygon_index];n=who[t.polygon_index];ID[J]=n;FZ[J]=(Q[:,2]-zr[n][0])/(zr[n][1]-zr[n][0]+1e-9)
        if AX[n] is not None:GR[J]=AX[n]
    for _ in range(4):
        for ax,st in((0,1),(0,-1),(1,1),(1,-1)):
            k=np.roll(K,st,ax)&~K
            for q in(PO,NO,ED,RR,ID,GR,FZ):q[k]=np.roll(q,st,ax)[k]
            K|=k
    x,y,z=PO[...,0],PO[...,1],PO[...,2];nx,ny,nz=NO[...,0],NO[...,1],NO[...,2];n_=np.sin(x*.045+z*.03+y*.02)+np.sin(z*.07-x*.02+y*.05+1.7);t=base-up*nz-left*nx-front*ny+rnd*RR+.03*rs[ID]-low*FZ*(nz>-.6)+patch*np.sign(n_-.5)
    a[:]=bands(np.clip(t,0,1),cols);T_=nz<-.62
    if grain:s=(PO*GR).sum(-1);c=np.linalg.norm(PO-GR*s[...,None]-0,axis=-1)+x*.6-z*.5;g=np.sin(c*.15+1.6*np.sin(s*.013+rs[ID]*9))+.6*np.sin(c*.37+np.sin(s*.02));mix(a,grain,.55*soft((g-.85)*6,3));mix(a,cols.split()[-1],.35*soft((-g-.95)*6,3))
    mix(a,lit,.8*soft(edge-ED,2.4)*T_);mix(a,cols.split()[-4],.55*soft(edge*.7-ED,2.4)*(~T_)*(nz<.2))
    if dark:mix(a,dark,.6*soft(3.-ED,2)*(nz>-.2))
    return a,x,y,z,NO,ED,FZ,ID
def blade(name,p0,tip,w,bend=.62,n=6,N=None,petal=False):                    # one long leaf: root, tip (points), width; rises first, then leans out
    p0=np.array(p0,float);p2=np.array(tip,float);p1=p0+(p2-p0)*np.array([.22,.22,1.])*np.array([1,1,bend+.35]);v=[];uv=[];N=np.array([0,-.86,-.5]) if N is None else np.array(N,float)
    for i in range(n+1):
        t=i/n;p=(1-t)**2*p0+2*t*(1-t)*p1+t*t*p2;g=2*(1-t)*(p1-p0)+2*t*(p2-p1);g/=np.linalg.norm(g)+1e-9;s_=np.cross(g,N);s_/=np.linalg.norm(s_)+1e-9;m=np.cross(s_,g);k=(w*sin(pi*(.10+.86*t))**.75*(1-t**7) if petal else w*(.62+.38*sin(pi*min(t*1.25,1)))*(1-t**2.6))+.6
        for q,b in((-1,0),(0,-.24),(1,0),(0,.24)):v.append(P3(*(p+s_*k*q*.5+m*k*b)));uv.append((t,.5+.5*q))
    f=[(4*i+j,4*i+(j+1)%4,4*i+4+(j+1)%4,4*i+4+j) for i in range(n) for j in range(4)]+[(3,2,1,0),(4*n,4*n+1,4*n+2,4*n+3)];GRASS.setdefault(name,[]).append((v,f,uv))
def tussock(name,px,row,w,h,n=8,wide=None,lift=0.,deep=.62,seed=0,low=.80):   # clump of grass drawn w wide and h high over its root
    r=np.random.RandomState(int(px*3+row*11+seed));c=flat_at(px,row,lift);wide=wide or 14+h*.21;c0=0
    for i in range(n):
        s_=(i+.5)/n*2-1;s_+=r.uniform(-.5,.5)/n;H=h*(1-low*abs(s_)**1.5)*(1 if i%2==0 else r.uniform(.60,.84));y=r.uniform(-.30,1)*deep*w*.5;up=(H+0*y*se)/ce if ce>.3 else H
        blade(name,c+np.array([s_*w*.16,y*.16,0]),c+np.array([s_*w*.66,y,-max(up-abs(y)*0,20)]),wide*(1-.2*abs(s_)),.36-.44*abs(s_))
def grow(name):
    v=[];f=[];uv=[]
    for a,b,c in GRASS[name]:o=len(v);v+=a;uv+=c;f+=[tuple(i+o for i in q) for q in b]
    o=mesh(name,v,f);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free();U=o.data.uv_layers.new(name='at')
    for l in o.data.loops:U.data[l.index].uv=uv[l.vertex_index]
def lawn(name,cols='3c7c0c 5ca010 94c80e c4e018 e0f030',w=120,h=60):   # colours of the leaves: dark root, light tip, one lit half
    a,u,v=room(name,w,h);a[:]=bands(np.clip(u*1.05+.10*(v<.5)-.10*(v>.56),0,1),cols);mix(a,cols.split()[-1],.7*soft((.07-np.abs(v-.34))*h,2)*sm((u-.15)/.2)*sm((.95-u)/.1));mix(a,cols.split()[0],.55*soft((.05-np.abs(v-.52))*h,2)*sm((.9-u)/.3));return a
def sheet(name,P,h=0.,th=16.,step=60):card(name,P,flat_at(float(np.mean([p[0] for p in P])),float(np.mean([p[1] for p in P])),h),(0,0,-1.),th,0,None,step)   # flat water with the drawn outline, h above the ground
def streak(b,x,z,L,w,col,k=.9):                                  # brush mark that swells and runs out thin
    L=curve(np.array(L,float),4,False);m=(x>L[:,0].min()-w-3)&(x<L[:,0].max()+w+3)&(z>L[:,1].min()-w-3)&(z<L[:,1].max()+w+3)
    if not m.any():return
    X_,Z_=x[m],z[m];s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(L,axis=0).T))]);T_=s[-1]+1e-9;D=np.full(X_.shape,-99.)
    for i in range(len(L)-1):
        g=L[i+1]-L[i];l=np.hypot(*g)+1e-9;q=np.clip(((X_-L[i,0])*g[0]+(Z_-L[i,1])*g[1])/l/l,0,1);d=np.hypot(X_-L[i,0]-q*g[0],Z_-L[i,1]-q*g[1]);D=np.maximum(D,w*np.sin(pi*np.clip((s[i]+q*l)/T_,0.02,.98))**.7-d)
    c=b[m];mix(c,col,k*soft(D,1.8));b[m]=c
def still(b,x,z,n,cols,seed=1,box=None,l=(60,190),w=(3,9),k=.75,slope=0.):   # marks on quiet water: short level strokes
    r=np.random.RandomState(seed);X0,X1,Z0,Z1=box or(x.min(),x.max(),z.min(),z.max())
    for i in range(n):a=r.uniform(X0,X1);c=r.uniform(Z0,Z1);w1=r.uniform(*w)*1.7;q=1.25*r.uniform(*l)*(.55+.45*(c-Z0)/(Z1-Z0));e=r.uniform(-5,5);streak(b,x,z,[(a-q/2,c+slope*-q/2),(a,c+e),(a+q/2,c+slope*q/2)],w1,cols[i%len(cols)],k)
def flow(b,x,z,A,B,n,cols,seed=1,l=(.06,.20),w=(3,8),k=.8,at_=(.04,.96)):    # marks that follow the stream between its two banks A and B (both drawn in the direction of the water)
    r=np.random.RandomState(seed);A=curve(np.array(A,float),8,False);B=curve(np.array(B,float),8,False);R=lambda C,t:np.stack([np.interp(t,np.linspace(0,1,len(C)),C[:,i]) for i in(0,1)],-1)
    for i in range(n):u=r.uniform(*at_);q=r.uniform(*l);t=r.uniform(0,1-q)+np.linspace(0,q,5);u=u+np.linspace(0,1,5)*r.uniform(-.06,.06);streak(b,x,z,R(A,t)*(1-u)[:,None]+R(B,t)*u[:,None],r.uniform(*w),cols[i%len(cols)],k)
def ringmark(b,x,z,px,row,w,h,col='e8f8ff',k=.9,t=4.,part=lambda a:sm((np.sin(a)+.25)/.5)):  # line of light where water touches a stone
    a=np.arctan2(z-row,x-px);q=(np.hypot((x-px)/w,(z-row)/h)-1)*min(w,h);mix(b,col,k*soft(t*(.55+.45*np.sin(a*2+1))-np.abs(q),2)*(1 if part is None else part(a)))
STONE='54465c 6e5a6c 8a7280 a88c90 cca294 e8bc9e f2ccac'
WOOD='5a2a1c 7c3c20 a4542a c87434 e4964a f4b868'

def drape(name,A,B,n=9,th=16.,bulge=0.,k=5):                       # falling sheet between its left edge A and its right edge B (points x, y, z from the lip down)
    A=curve(np.array(A,float),k,False);B=curve(np.array(B,float),k,False);m=len(A);v=[];uv=[];N=lambda j:(lambda g:g/np.linalg.norm(g))(np.cross(B[j]-A[j],A[min(j+1,m-1)]-A[max(j-1,0)]))
    s=1 if N(m//2)@VIEW>0 else -1
    for f_ in(0,1):
        for j in range(m):
            q=N(j)*s
            for i in range(n):u=i/(n-1);p=A[j]*(1-u)+B[j]*u+q*(bulge*sin(pi*u)+6*sin(u*19+j*.2)*(j/m)-f_*th);v.append(P3(*p));uv.append((u,j/(m-1)))
    I=lambda f_,j,i:f_*m*n+j*n+i;f=[]
    for j in range(m-1):
        for i in range(n-1):f+=[(I(0,j,i),I(0,j,i+1),I(0,j+1,i+1),I(0,j+1,i)),(I(1,j,i),I(1,j+1,i),I(1,j+1,i+1),I(1,j,i+1))]
        f+=[(I(0,j,0),I(0,j+1,0),I(1,j+1,0),I(1,j,0)),(I(0,j,n-1),I(1,j,n-1),I(1,j+1,n-1),I(0,j+1,n-1))]
    f+=[tuple(q) for i in range(n-1) for q in((I(0,0,i),I(1,0,i),I(1,0,i+1),I(0,0,i+1)),(I(0,m-1,i),I(0,m-1,i+1),I(1,m-1,i+1),I(1,m-1,i)))]
    o=mesh(name,v,f);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free();U=o.data.uv_layers.new(name='at')
    for l in o.data.loops:U.data[l.index].uv=uv[l.vertex_index]
def falling(name,w,h,cols='2490e0 58b8f2 a4dcfb ffffff',n=60,seed=2,edge='0c5cb0'):   # its colours: long marks that run down with the water
    a,u,v=room(name,w,h);r=np.random.RandomState(seed);C=cols.split();X_=u*w;Z_=v*h;a[:]=rgb(C[1])
    for i in range(n):x0=r.uniform(-.02,1.02)*w;l=r.uniform(.25,.9)*h;t=r.uniform(-.1,1.)*h;streak(a,X_,Z_,[(x0,t),(x0+r.uniform(-4,4),t+l*.5),(x0+r.uniform(-6,6),t+l)],r.uniform(1.5,7)*w/200,C[[0,2,3,2,3,3,1][i%7]],.9)
    mix(a,C[3],.8*sm((v-.80)/.2));mix(a,C[2],.5*soft((.05-np.abs(v-.10))*h,6));mix(a,edge,.55*soft((.025-np.minimum(u,1-u))*w,3)*(v<.9));return a
def puffs(name,L,vox=9.,tri=3800):heap(name,[(lambda p:(p[0],p[2],rx,rz,p[1],min(rx,rz)*1.1))(at(px,row,y)) for px,row,rx,rz,y in L],back=False,out=1.,vox=vox,tri=tri,smooth=1)     # foam: rounds read at their drawn place px, row and depth y
FOAM='ffffff fcfeff ecf4ff d4e6ff b4d4fc 90bcf4'
def pads(n,cx,cy,rx,ry,g,k=.34,h=24):card(n,[(cx+cos(g+k/2+(6.283-k)*i/15)*rx,cy+sin(g+k/2+(6.283-k)*i/15)*ry) for i in range(16)]+[(cx+cos(g)*rx*.12,cy+sin(g)*ry*.12)],flat_at(cx,cy,h),(0,0,-1.),10,2,None,40)   # floating leaf with its notch towards angle g
def padcol(n_,c_,sc=.6,cols='78b414 a0d020 c4e430',line='5c9410',lit='e0f460'):
    def pd(b,x,z,d):b[:]=bands(np.clip(.5+(c_[1]-z)/90,0,1),cols);g=np.arctan2((z-c_[1])*2.1,x-c_[0]);mix(b,line,.6*soft((np.cos(g*8)-.93)*26,2)*(d>8));mix(b,lit,.8*soft(4-np.abs(d-6),2)*(z<c_[1]))
    fins(n_,pd,sc)

def crown(name,k,px,w,h,n=11,wide=46,front=.25,low=.05,seed=0):     # plant that grows on top of boulder number k at column px
    c,bw,dy,H=TOPS[k];r=np.random.RandomState(int(px)+seed);o=np.array([np.clip(px,c[0]-bw*.42,c[0]+bw*.42),c[1]-dy*.5*front,c[2]-H*.93])
    for i in range(n):s_=(i+.5)/n*2-1;blade(name,o+np.array([s_*w*.2,0,0]),o+np.array([s_*w*.56,-abs(r.uniform(-.1,.45))*w*.6,-h*(1-(1+low)*abs(s_)**1.6)*(1 if i%2==0 else .72)]),wide,.36-.3*abs(s_),6,None,True)
def hang(name,k,px,l,wide=30,n=1):                                # shoots that hang down over the front edge of boulder k
    c,bw,dy,H=TOPS[k]
    for i in range(n):p=np.array([px+i*wide*1.1,c[1]-dy*.43,c[2]-H*.90]);blade(name,p,p+np.array([4,-26,l*(1,.55,.8,.45)[(i+int(px))%4]]),wide*1.35,-.5,6,np.array([0,-1.,0]),True)
def arc(name,cx,row,a0,a1,r0,r1,h0,h1,bev=6.):                     # block of a round wall: angles, inner and outer radius, heights
    c=flat_at(cx,row,0);P=[]
    for a in np.linspace(a0,a1,5):
        for r_,h_ in((r0,h0),(r0,h1),(r1,h0),(r1-bev,h1),(r1,h1-bev)):P.append(c+np.array([cos(a)*r_,sin(a)*r_,-h_]))
    cut(name,P)
def ringwall(name,cx,row,n,r0,r1,h0,h1,off=0.,gap=.02,seed=1):
    r=np.random.RandomState(seed);A=np.sort((np.arange(n)+r.uniform(-.16,.16,n))/n)*2*pi+off
    for i in range(n):arc(name,cx,row,A[i]+gap,(A[(i+1)%n]+(2*pi if i==n-1 else 0))-gap,r0,r1+r.uniform(-5,5),h0,h1+r.uniform(-4,4))
def post(name,p,h,r,n=10,lean=(0,0)):                              # round post with a light cut top
    p=np.array(p,float);cut(name,[p+np.array([cos(2*pi*i/n)*q+lean[0]*z/h,sin(2*pi*i/n)*q+lean[1]*z/h,-z]) for i in range(n) for z,q in((0,r*1.02),(h-8,r),(h,r-7))],np.array([0,0,1.]))
