# Tools for items drawn in three-quarter view (exec'd after draw.py). The item is built in its own frame: x forward, y to the side
# (negative: towards the viewer), z = row downwards. Set AZ, EL (degrees) and GROUND first. No shape in here belongs to any item.
ca,sa,ce,se=cos(AZ*pi/180),sin(AZ*pi/180),cos(EL*pi/180),sin(EL*pi/180)
def pic(x,y,z):return 700+(x-700)*ca+y*sa,GROUND-(GROUND-z)*ce+((x-700)*sa-y*ca)*se          # where a point stands in the drawing
def at(px,row,y=0.):                                             # the point at depth y that is drawn at px, row
    x=700+(px-700-y*sa)/ca;return np.array([x,y,GROUND-(GROUND-row+((x-700)*sa-y*ca)*se)/ce])
GRID={}
def loft3(name,R,sym=False,n=20,k=3,sq=1.):                      # rings (centre, A, B): points centre+A*cos+B*sin; sym: A in the middle plane, both halves share one half of the picture
    R=np.array([np.concatenate([np.asarray(q,float) for q in r]) for r in R]);R=curve(R,k,False) if k>1 else R;t=np.arange(n)*2*pi/n;c_,s_=np.cos(t),np.sin(t)
    if sq!=1.:c_,s_=np.sign(c_)*np.abs(c_)**sq,np.sign(s_)*np.abs(s_)**sq
    G=R[:,None,:3]+R[:,None,3:6]*c_[None,:,None]+R[:,None,6:9]*s_[None,:,None];h=len(G);v=[P3(p[0],p[1],min(p[2],GROUND-1)) for p in G.reshape(-1,3)]
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(h-1) for i in range(n)]+[tuple(range(n))[::-1],tuple(range((h-1)*n,h*n))]
    o=mesh(name,v,f);U=o.data.uv_layers.new(name='at')
    for p in o.data.polygons:
        ii=[q%n for q in p.vertices];wrap=len(ii)==4 and max(ii)-min(ii)>1
        for l,i in zip(p.loop_indices,ii):r=1. if wrap and i==0 else i/n;U.data[l].uv=(1-abs(2*r-1) if sym else r,min(max((o.data.loops[l].vertex_index//n)/(h-1),.012),.985))
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])                # a flat end can turn the whole part inside out
    bm.to_mesh(o.data);bm.free();GRID.setdefault(name.split(' ')[0],(G,sym));return o
VIEW=np.array([sa*ce,-ca*ce,-se])                                # from the item towards the eye of the drawing (z counts downwards)
class Frame:                                                     # own frame of a turned head: u forward, v to the far side, w down, origin drawn at px, row in the middle plane; yaw towards the viewer, pitch up, roll lifts the far side
    def __init__(s,px,row,yaw=0,pitch=0,roll=0,y=0.):
        s.o=at(px,row,y);a,b,r=yaw*pi/180,pitch*pi/180,roll*pi/180;s.f=np.array([cos(a)*cos(b),-sin(a)*cos(b),-sin(b)]);q=np.array([sin(a),cos(a),0.]);d=np.cross(s.f,q);d=d if d[2]>0 else -d;s.s=q*cos(r)-d*sin(r);s.d=d*cos(r)+q*sin(r)
    def __call__(s,u,v,w):return s.o+s.f*u+s.s*v+s.d*w
    def own(s,p):q=np.asarray(p)-s.o;return q@s.f,q@s.s,q@s.d
    def mir(s,p):u,v,w=s.own(p);return s.o+np.multiply.outer(u,s.f)-np.multiply.outer(v,s.s)+np.multiply.outer(w,s.d)
    def at(s,px,row,v=0.):                                       # point with side distance v drawn at px, row
        o=np.array(pic(*s(0,v,0)));A=np.array(pic(*s(1,v,0)))-o;B=np.array(pic(*s(0,v,1)))-o;return s(*(lambda q:(q[0],v,q[1]))(np.linalg.solve(np.array([A,B]).T,np.array([px,row])-o)))
class Middle:                                                    # the item itself: its middle plane is y = 0
    @staticmethod
    def mir(p):return np.asarray(p)*np.array([1,-1,1])
def skull(name,H,R,n=24,k=3,sq=1.):                              # rings along u: u, top w, bottom w, half width, (how much the widest place sits below the middle)
    return loft3(name,[(H(u,0,(a+b)/2),H.d*(a-b)/2,-H.s*w) for u,a,b,w in R],True,n,k,sq)
def trunk(name,C,n=22,k=3,sq=1.):                                # body, neck, tail along a line in the middle plane: px, row, half height across the line, half width
    q=curve(np.array(C,float),k,False);p=np.array([at(a,b) for a,b in q[:,:2]]);R=[]
    for j in range(len(q)):
        g=p[min(j+1,len(q)-1)]-p[max(j-1,0)];g/=np.linalg.norm(g);a=np.array([g[2],0,-g[0]]);R.append((p[j],a*q[j,2],(0,-q[j,3],0)))
    return loft3(name,R,True,n,1,sq)
def limb(name,C,n=14,k=3,flat=1.,face=(0,1,0)):return swept(name,[(*at(a,b,y),r) for a,b,y,r in C],flat,n,k,face)       # px, row, y, radius
def hold(g,px,row):                                              # point and outward normal of a lofted part (viewer half) that is drawn at px, row
    G,_=GRID[g];h,n,_=G.shape;q=np.stack(pic(G[...,0],G[...,1],G[...,2]),-1);best=None
    for j in range(h-1):
        for i in range(n):
            a,b,c=G[j,i],G[j,(i+1)%n],G[j+1,i];N=np.cross(b-a,c-a);L=np.linalg.norm(N)
            if L<1e-6:continue
            N/=L;m=(a+b+c+G[j+1,(i+1)%n])/4;N=N if N@(m-G[j].mean(0))>0 else -N
            if N@VIEW<.03:continue
            e=pic(*m);t=np.hypot(e[0]-px,e[1]-row)-.02*(m@VIEW)
            if best is None or t<best[0]:best=(t,m,N)
    _,m,N=best;p=at(px,row);t=((m-p)@N)/(VIEW@N);return p+VIEW*t,N
def card(name,P,q0,N,th,puffy=.0,mir=None,step=22,hollow=0.):    # flat drawn piece (ear, tuft) on the plane through q0 with normal N; front `name`, back `name`b; mir makes the other side
    N=np.array(N,float);N/=np.linalg.norm(N);N=N if N@VIEW>0 else -N;P=curve(P,5);pf=Puff(P,4,500);lo,hi=P.min(0),P.max(0);g=np.array([(a,b) for a in np.arange(lo[0]+7,hi[0],step) for b in np.arange(lo[1]+7,hi[1],step)]);g=g[dist(P,g[:,0],g[:,1])>step*.45];n=len(P)
    vv,_,ff,_,_,_=delaunay_2d_cdt([V(p) for p in np.concatenate([P,g])],[(i,(i+1)%n) for i in range(n)],[],1,1e-4);A=np.array([tuple(p) for p in vv]);m=len(A);h=pf(A[:,0],A[:,1]);h[:n]=0;h=h/max(h.max(),1)
    M=np.array([at(a,b) for a,b in A]);M=M+np.multiply.outer(((q0-M)@N)/(VIEW@N),VIEW);u=[((a-lo[0])/(hi[0]-lo[0]),1-(c-lo[1])/(hi[1]-lo[1])) for a,c in A]*2;first=name.split(' ')[0]
    for tag,E in((first,M+np.multiply.outer(th*.5-hollow*h,N)),(first+'b',M-np.multiply.outer(th*.5+puffy*h,N))):
        for s_ in(0,1) if mir else(0,):
            W=M-N*hollow*1.05*h[:,None];a,b=(mir(E),mir(W)) if s_ else (E,W)
            o=mesh(f"{tag}{name[len(first):]} {'L' if s_ else 'R'}",[P3(*p) for p in np.concatenate([a,b])],[tuple(t) for t in ff]+[tuple(m+i for i in t[::-1]) for t in ff]+[(i,(i+1)%n,m+(i+1)%n,m+i) for i in range(n)]);U=o.data.uv_layers.new(name='at')
            for l in o.data.loops:U.data[l.index].uv=u[l.vertex_index]
        FEATHER[tag]=(P,lo,hi)
def swept(name,C,flat=1.,n=14,k=3,face=(1,0,0),sym=False):       # limb, ear, tuft: centre points x, y, z, radius; `flat` squeezes it along `face`
    C=curve(np.array(C,float),k,False);R=[];face=np.array(face,float)
    for j,c in enumerate(C):
        g=C[min(j+1,len(C)-1)][:3]-C[max(j-1,0)][:3];g/=np.linalg.norm(g)+1e-9;a=face-g*(face@g);a/=np.linalg.norm(a)+1e-9;b=np.cross(g,a);R.append((c[:3],a*c[3]*flat,b*c[3]))
    return loft3(name,R,sym,n,1)
def eye3(name,g,px,row,r,h,mir=None,n=26,squash=1.,lift=0.,look=None):     # round eye on the skin of part g, drawn at px, row; r: half height, squash: width as part of it
    p,N=g if isinstance(g,tuple) else hold(g,px,row)          # g: a part, or (point, normal)
    if look is not None:N=N+look;N/=np.linalg.norm(N)                # look: turns the eye a little, e.g. .4*H.f so that the far one is seen too
    B=np.array([0,0,-1.])-N*(-N[2]);B/=np.linalg.norm(B);A=np.cross(N,B);A=A if pic(*(p+A))[0]>pic(*p)[0] else -A;p=p+N*lift;v=[];uv=[]
    for q,k in((1.,-.9),(1.,0),(.92,.45),(.72,.75),(.42,.94),(.02,1.)):
        for i in range(n):t=2*pi*i/n;v.append(p+N*h*k+A*cos(t)*r*q*squash+B*sin(t)*r*q);uv.append((.5+.5*cos(t)*q,.5+.5*sin(t)*q))
    for s_ in(0,1) if mir else(0,):
        o=mesh(name+(' L' if s_ else ' R'),[P3(*(mir(q) if s_ else q)) for q in v],[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for j in range(5) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(5*n,6*n))]);U=o.data.uv_layers.new(name='at')
        for l in o.data.loops:U.data[l.index].uv=uv[l.vertex_index]
def stroke(a,x,z,P,w,col,k=1.,taper=True,e=2.2):                 # drawn line through points, thin at both ends
    P=curve(np.array(P,float),6,False);d=np.full(x.shape,1e9);n=len(P)-1
    for i in range(n):
        p,q=P[i],P[i+1];g=q-p;t=np.clip(((x-p[0])*g[0]+(z-p[1])*g[1])/(g@g+1e-9),0,1);w_=w*(np.sqrt(np.clip(1-(2*(i+t)/n-1)**4,0,1)) if taper else 1);d=np.minimum(d,np.hypot(x-p[0]-t*g[0],z-p[1]-t*g[1])-w_)
    mix(a,col,k*soft(-d,e))
def fur(a,x,z,P,c,k=1.,e=2.5,jag=0,every=40,flow=None,seed=3):    # region with a drawn edge; jag: length of the locks of fur that cross it; flow: direction the fur lies (px, row)
    P=curve(np.array(P,float),6);d=dist(P,x,z)
    if jag:
        r=np.random.RandomState(seed);s=np.concatenate([[0],np.cumsum(np.hypot(*(np.roll(P,-1,0)-P).T))]);m=max(3,int(s[-1]/every));Q=np.vstack([P,P[:1]]);f=lambda t:np.array([np.interp((t%1)*s[-1],s,Q[:,i]) for i in(0,1)]);ar=np.sign(np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]))
        for i in range(m):
            t=(i+r.uniform(-.3,.3))/m;p=f(t);g=f(t+.004)-f(t-.004);g/=np.linalg.norm(g)+1e-9;N=np.array([g[1],-g[0]])*ar;w=every*r.uniform(.30,.52);L=jag*r.uniform(.45,1.35)
            if flow is None:D=N+g*r.uniform(.2,.7)
            else:D=np.array(flow,float)/np.hypot(*flow);D=D+g*r.uniform(-.12,.12);D=D if abs(D@N)>.25 else D*.0+N*.35+D
            D/=np.linalg.norm(D);b=p-D*w*.9;q=(x-b[0])*D[0]+(z-b[1])*D[1];o=-(x-b[0])*D[1]+(z-b[1])*D[0];T=L+w;u=np.clip(q/T,0,1);lock=np.where((q>-w)&(q<T),w*(1-u**1.4)-np.abs(o+w*.35*u*u),-99.)
            d=np.maximum(d,lock) if D@N>0 else np.minimum(d,-lock)            # locks of the region that reach out, or locks of the neighbour that reach in
    mix(a,c,k*soft(d,e))
def hair(a,x,z,L,c,k=.5,w=3.2):                                  # few drawn strokes of fur
    for P in L:stroke(a,x,z,P,w,c,k)
def tufts(PT,H=None):                                            # locks that break the outline: name, px, row, y, tip px, row, y, radius; c..: both sides of the head, s..: both sides of the body, others in the middle plane
    for n,px,row,y,qx,qz,y2,r in PT:
        p,q=(H.at(px,row,y),H.at(qx,qz,y2)) if n[0]=='m' else (at(px,row,y),at(qx,qz,y2))        # m..: on the head, y counts across it
        for s_ in(0,1) if n[0] in 'cs' else(0,):
            m=(H.mir if n[0]=='c' else Middle.mir) if s_ else (lambda t:t);a,b=m(p),m(q);swept(f"Tuft{n} {'L' if s_ else 'R'}",[(*a,r),(*(a*.55+b*.45),r*.72),(*b,1.5)],.8,8,2,(0,1,0))
def paint_tufts(PT,U,own={}):                                    # they take the colour of the place they grow from
    for n,px,row,*_ in PT:
        a,t,v,*_=tex('Tuft'+n,34,26);a[:]=U[n[0]](np.full(v.shape,px*1.),np.full(v.shape,row*1.))
        if n in own or n[0] in own:a[:]=bands(np.clip(.5+.5*np.cos(t*pi/180),0,1),own.get(n) or own[n[0]])
def paw(name,px,y,L,r,wide=1.15,claws=None):                     # foot on the ground, pointing forward; px: middle of the foot in the drawing
    x=700+(px-700-y*sa)/ca;z=GROUND-r*.92;swept('Paw '+name,[(x+L*a,y,z+r*b,r*k) for a,b,k in((-.50,.10,.62),(-.32,0,.94),(0,-.02,1.),(.28,.06,.92),(.43,.18,.66),(.50,.28,.14))],1/wide,14,3,(0,0,1))
    if claws:
        n,l,q=claws
        for i in range(n):o=(i-(n-1)/2)*r*wide*1.25/max(n-1,1)*(1.3 if n==2 else 1);X=x+L*(.43-.10*abs(i-(n-1)/2));swept(f'Claw {name}{i}',[(X,y+o,GROUND-r*.62,q*.8),(X+l*.45,y+o,GROUND-r*.52,q),(X+l,y+o,GROUND-r*.16,2.)],1.,8,2)
def hoof(name,px,y,r,h,lean=0.):                                 # hoof on the ground, longer in front; px: middle of its lower edge in the drawing
    x=700+(px-700-y*sa)/ca;loft3('Hoof '+name,[((x+a*r+lean*t*h,y,GROUND-1-t*h),(b*r,0,0),(0,c*r,0)) for t,a,b,c in((1.08,-.30,.50,.50),(1.,-.28,.80,.78),(.55,-.10,.95,.86),(.12,.04,1.10,.94),(0,.06,1.10,.94))],False,14,2)
def paint_hoof(cols='2c1820 4a2c32 74484a',line='1c0e16'):
    a,t,v,x,z,gx,gy,gz=tex('Hoof',110,60);c=(gy.max()+gy.min())/2;a[:]=bands(np.clip(.55+.45*np.cos((t-310)*pi/180),0,1),cols);mix(a,line,.95*soft(3.2-np.abs(gy-c),2)*(gx>(gx.max()+gx.min())/2));mix(a,'c89890',.6*soft(5-np.abs(t-318),4)*sm((v-.3)/.2))
def spots(a,x,z,L,c,k=1.,e=2.2):                                 # drawn spots: px, row, half length, half height, turn in degrees
    for px,r,w,h,g in L:q=g*pi/180;u=(x-px)*np.cos(q)+(z-r)*np.sin(q);o=-(x-px)*np.sin(q)+(z-r)*np.cos(q);mix(a,c,k*soft((1-(np.abs(u/w)**2.4+np.abs(o/h)**2.4)**(1/2.4))*min(w,h),e))
def paint_paw(cols,line,toes=2,start=.52,w=150,h=100,k=.95):     # light from above, drawn gaps between the toes
    a,t,v,x,z,gx,gy,gz=tex('Paw',w,h);c=(gy.max()+gy.min())/2;W=(gy.max()-gy.min())/2;a[:]=bands(np.clip((GROUND-gz)/(GROUND-gz.min()+1),0,1),cols)
    for i in range(toes):mix(a,line,k*sm((v-start)/.10)*soft(W*.045+1.4-np.abs(gy-c-(i-(toes-1)/2)*W*2/(toes+1)),2)*sm((GROUND-gz)/14))
    return a,t,v,gx,gy,gz
def eyes(cols='2a1018 fffaf0 241820',iris=None,at_=(.62,.52),r=.56,shine=(.50,.72),w=150):       # drawn eye: rim, white, pupil placed towards the look, iris, shine
    c=cols.split();a,u,v=room('Eye',w,w);q=np.hypot(u-.5,v-.5)*2;a[:]=rgb(c[0]);mix(a,c[1],soft((.88-q)*w/2,2.5));m=soft((.88-q)*w/2,2.5);d=np.hypot(u-at_[0],v-at_[1])*2
    if iris:mix(a,c[0],m*soft((r+.09-d)*w/2,2));mix(a,iris,m*soft((r-d)*w/2,2));mix(a,c[2],m*soft((r*.72-d)*w/2,2))
    else:mix(a,c[2],m*soft((r-d)*w/2,2));mix(a,'6a5c60',.75*m*soft((r*.86-d)*w/2,4)*sm((at_[1]-.06-v)/.14))
    mix(a,'ffffff',soft((.15-np.hypot(u-shine[0],v-shine[1]))*w,2.5));mix(a,'ffffff',.8*soft((.05-np.hypot(u-at_[0]-.12,v-at_[1]+.14))*w,2.5))
def tex(name,w,h):                                               # room of a lofted part: colours, angle in degrees from A, share along, drawn place (PX, PY), own place
    G,sym=GRID[name];a,u,v=room(name,w,h);H_,N_,_=G.shape;r=u/2 if sym else u;i=r*N_;j=np.clip(v,0,1)*(H_-1);i0=np.floor(i).astype(int);j0=np.minimum(j.astype(int),H_-2);fi=(i-i0)[...,None];fj=(j-j0)[...,None]
    p=(G[j0,i0%N_]*(1-fi)+G[j0,(i0+1)%N_]*fi)*(1-fj)+(G[j0+1,i0%N_]*(1-fi)+G[j0+1,(i0+1)%N_]*fi)*fj;x,y,z=p[...,0],p[...,1],p[...,2];q=pic(x,y,z);return a,r*360,v,q[0],q[1],x,y,z
def lock(name,b,d,N,L,r,bend=(0,0,0),flat=.45,n=7,k=2,sink=.2,root=.6):   # one thick pointed lock or spine: base point, direction, normal of the skin, length, half width, where the tip hangs to
    b,d,N,q=(np.asarray(t,float) for t in(b,d,N,bend));d=d/np.linalg.norm(d);return swept(name,[(*(b-d*L*sink),r*root),(*(b+d*L*.22),r),(*(b+d*L*.62+q*L*.22),r*.68),(*(b+d*L+q*L*.6),1.)],flat,n,k,N)
def ball(name,c,r,ax=(0,0,-1.),n=14):                            # round knob; r: one number or half sizes along ax and across
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);u=np.cross(ax,(0,1.,0));u/=np.linalg.norm(u);w=np.cross(ax,u);r=(r,r,r) if np.isscalar(r) else r;return loft3(name,[(c+ax*r[0]*cos(t),u*r[1]*sin(t),w*r[2]*sin(t)) for t in np.linspace(.06,pi-.06,9)],False,n,1)
def nails(name,px,y,r,w,h,A=(-62,-28,8,42),out=.30):             # drawn toe nails round the front of a heavy foot; angles: 0 straight ahead, negative towards the viewer
    x=700+(px-700-y*sa)/ca
    for i,a in enumerate(A):
        c,s_=cos(a*pi/180),sin(a*pi/180);R=np.array([c,s_,0.]);T=np.array([-s_,c,0.]);o=np.array([x,y,GROUND-h*1.02])+R*r*.97;loft3(f'Nail {name}{i}',[(o+np.array([0,0,h*t]),R*h*out*(1-t*t)**.5,T*w*(1-t*t)**.5) for t in(-.99,-.85,-.5,0,.5,.85,.99)],False,10,1)
def flat_at(px,row,h):                                           # point at height h over the ground that is drawn at px, row (for things that lie on the ground)
    a=px-700;b=(row-GROUND+h*ce)/se;return np.array([700+a*ca+b*sa,a*sa-b*ca,GROUND-h])
def snake(name,L,n=16,k=4):                                      # long body along any path: (point, radius, direction of the belly); angle 0 back, 180 belly
    C=curve(np.array([np.concatenate([p,[r],D]) for p,r,D in L],float),k,False);R=[]
    for j,c in enumerate(C):
        g=C[min(j+1,len(C)-1)][:3]-C[max(j-1,0)][:3];g/=np.linalg.norm(g)+1e-9;a=-c[4:7];a=a-g*(a@g);a/=np.linalg.norm(a)+1e-9;R.append((c[:3],a*c[3],np.cross(g,a)*c[3]))
    return loft3(name,R,False,n,1)
def skirt(name,H,u0,c,W,Hh,L,m=13,off=0.,seed=1,back=.85,out=.38,per=6):   # one layer of a mane or ruff: closed collar whose rear edge ends in m pointed locks; W, Hh half width and height at the front ring, c its middle below the head origin
    r_=np.random.RandomState(seed);w=r_.uniform(.75,1.2,m);n=m*per;rows=[(s,1.) for s in(0,.12,.3,.5,.7,.87,1.)]+[(s,.0) for s in(.86,.6,.3,0)];G=[]
    for s,top in rows:
        g=[]
        for i in range(n):
            q=(i/per+off);k=int(i//per);f=(i%per)/per;tip=(1-abs(2*f-1))**.75;a=2*pi*(i/n+off/m);a+=.22*s*np.sin(a);e=H.s*sin(a)-H.d*cos(a);low=max(0,-cos(a));len_=L*w[k]*(.42+.58*tip)*(1+.30*low-.38*max(0,cos(a))**2)
            b=H(u0,W*sin(a),c-Hh*cos(a));bulge=sin(pi*min(s*.9+.08,1))*L*.10+(tip-.5)*L*.07*s
            g.append(b+(-H.f*(back-.5*low)+e*(out+.5*low))*s*len_+e*(bulge if top else -L*.10*(1-s*.75)-6))
        G.append(g)
    G=np.array(G);h=len(G);v=[P3(p[0],p[1],min(p[2],GROUND-1)) for p in G.reshape(-1,3)]
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(h-1) for i in range(n)]+[((h-1)*n+i,(h-1)*n+(i+1)%n,(i+1)%n,i) for i in range(n)]
    o=mesh(name,v,f);U=o.data.uv_layers.new(name='at')
    for p in o.data.polygons:
        ii=[q%n for q in p.vertices];wrap=max(ii)-min(ii)>1;last=p.index>=(h-1)*n
        for l,i in zip(p.loop_indices,ii):j=o.data.loops[l].vertex_index//n;U.data[l].uv=(1. if wrap and i==0 else i/n,min(max((h-1 if last else j)/(h-1),.012),.985))
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])                # a flat end can turn the whole part inside out
    bm.to_mesh(o.data);bm.free();GRID.setdefault(name.split(' ')[0],(G,False));o['locks']=m;return o
def paint_skirt(name,m,cols,line,shine,w=360,h=90,per=6):        # one colour run for the whole layer, darker towards the tips, thin lines between the locks
    a,t,v,*_=tex(name,w,h);s=np.clip(v/.6,0,1);a[:]=bands(s,cols);f=(t/360*m)%1;mix(a,line,.85*soft(2.2-np.minimum(f,1-f)*w/m,1.5)*sm((s-.25)/.25));mix(a,line,.45*soft(1.5-np.abs(f-.36-.08*s)*w/m,1.3)*sm((s-.35)/.2)*sm((1-s)/.2));mix(a,shine,.6*soft(2.4-np.abs(f-.62)*w/m,2)*sm((s-.1)/.2)*sm((.8-s)/.25));mix(a,line,.6*sm((v-.6)/.04));return a
def fins(name,fn,sc=.6):                                         # paints both faces of a card the same way: fn(colours, px, row, distance to the edge)
    for n in(name,name+'b'):b,x,z,d=feather(n,'ffffff',0,shaft=False,sc=sc);fn(b,x,z,d)
def across(cx):return lambda p:np.asarray(p)*np.array([-1.,1,1])+np.array([2*cx,0,0])      # mirror for items drawn from the front (AZ 0): left and right of px cx
def swell(P,H_):                                                 # height function of a pillow card: how far its front stands out at px, row
    Q=curve(np.array(P,float),5);pf=Puff(Q,4,500);lo,hi=Q.min(0),Q.max(0);g=np.array([(a,b) for a in np.arange(lo[0]+7,hi[0],30) for b in np.arange(lo[1]+7,hi[1],30)]);g=g[dist(Q,g[:,0],g[:,1])>10];m=pf(g[:,0],g[:,1]).max();return lambda a,b:H_*float(pf(np.array([a*1.]),np.array([b*1.]))[0])/m
def nape(a,H,xyz,back,u0=20.,w=60.):                              # colours painted from the drawing also land on the back of a head: put `back` (colours or a painter) where the point lies behind u0
    p=np.stack(xyz,-1)-H.o;k=sm((u0-p@H.f)/w+.5);b=np.empty_like(a);b[:]=rgb(back) if type(back)==str else back;mix(a,b,k);return np.abs(p@H.s),p@H.d
