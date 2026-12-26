# Painting tools shared by the one-by-one items (exec'd after the item's shape).
T=1024;atlas=np.zeros((T,T,3));tiles={};shelf=[0,0,0];rn=np.random.default_rng(4);X=Z=Y=None
rgb=lambda h:np.array(list(bytes.fromhex(h)))/255.
def mix(a,c,k):a[:]=a+((rgb(c) if type(c)==str else c)-a)*np.clip(k,0,1)[...,None]
def bands(t,cols):c=cols.split();return np.stack([np.interp(t,np.linspace(0,1,len(c)),[rgb(q)[i] for q in c]) for i in range(3)],-1)
def room(name,w,h):
    w,h=int(w),int(h)
    top=np.zeros(T+3,int)
    for X_,Y_,W_,H_ in tiles.values():top[X_:X_+W_+3]=np.maximum(top[X_:X_+W_+3],Y_+H_+3)
    y,x=min((int(top[q:q+w].max()),q) for q in range(0,T-w+1,2));assert y+h<=T,(name,y+h);tiles[name]=(x,y,w,h);yy,xx=np.mgrid[0:h,0:w];return atlas[y:y+h,x:x+w],xx/(w-1),yy/(h-1)
def wob(x,z,a):return a*(np.sin(x*.051+z*.023)+.6*np.sin(x*.017-z*.071+2)+.4*np.sin(x*.13+z*.09))
soft=lambda d,w=2.5:sm(d/w/2+.5)
def tongue(a,x,z,l,w,ang,col,rim,k=.9,y=None):                     # one drawn breast feather: soft tip downwards, darker lower rim
    y0=float(Yb(x,z)) if y is None else y;dx,dz=X-x,Z-z;dy=Y-y0;ca,sa=np.cos(ang),np.sin(ang);p=dx*ca+dz*sa;b=np.sqrt(((-dx*sa+dz*ca))**2+dy*dy)
    w_=w*np.sqrt(np.clip(1-np.clip(p/l,0,1)**2.4,0,1));ins=np.where((p>-l*.4)&(p<l),w_-b,-99);fade=sm((p+l*.25)/(l*.7));mix(a,rim,k*soft(ins+7)*fade);mix(a,col,k*soft(ins)*fade)
def chest(a,y,z,l,w,col,rim,k=.9,back=False,lean=0.,reach=62):             # the same feather on the front (or back), where the side view sees nothing: laid out over width and height
    e=edge_x(z+l*.4,0,not back);p=Z-z;q=Y-y-p*lean;w_=w*np.sqrt(np.clip(1-np.clip(p/l,0,1)**2.4,0,1));ins=np.where((p>-l*.4)&(p<l)&(np.abs(X-e)<reach),w_-np.abs(q),-99)*1.;fade=sm((p+l*.25)/(l*.7))*sm((reach-np.abs(X-e))/(reach*.6));mix(a,rim,k*soft(ins+7)*fade);mix(a,col,k*soft(ins)*fade)
def edge_x(z,y,front=True):                                      # where the front (or back) of the bird has half width y at height z
    xs=np.arange(BODY[:,0].max(),BODY[:,0].min(),-3.) if front else np.arange(BODY[:,0].min(),BODY[:,0].max(),3.);h=np.asarray(Yb(xs,np.full(xs.shape,float(z))));i=np.argmax(h>=max(y,1));return float(xs[i])
def feather(n,cols,ang,line='451a1e',light='ffc98a',shaft=True,sc=.48,k_=1):
    P,lo,hi=FEATHER[n];w=(hi-lo)*sc;a,u,v=room(n,max(14,w[0]),max(14,w[1]));x=lo[0]+u*(hi[0]-lo[0]);z=lo[1]+(1-v)*(hi[1]-lo[1]);d=dist(P,x,z);c=(lo+hi)/2;p=(x-c[0])*np.cos(ang)+(z-c[1])*np.sin(ang);q=-(x-c[0])*np.sin(ang)+(z-c[1])*np.cos(ang);L=np.hypot(*(hi-lo))/2;W=max(8,d.max())
    a[:]=bands(np.clip(.5-.42*q/W/1.6+.12*np.sin(p*.05)+(.05 if shaft else 0)*np.sin(q*.55+p*.03),0,1),cols)
    if shaft:mix(a,light,.8*k_*soft(W*.20*np.sqrt(np.clip(1-((p+L*.05)/(L*.72))**2,0,1))-np.abs(q+W*.28+p*p*.0004),3)*(np.abs(p+L*.05)<L*.72));mix(a,cols.split()[0],.8*soft(W*.12*np.sqrt(np.clip(1-((p)/(L*.8))**2,0,1))-np.abs(q-W*.25),2.5)*(np.abs(p)<L*.8))
    mix(a,line,.95*soft(4.2-d,2.2));return a,x,z,d
def plume(n,cols,ang,root=None,light=None,sc=.40,seam=.75,tip=.0):   # one feather of a group: same colours as its neighbours, soft seam in its own hue, no frame
    P,lo,hi=FEATHER[n];w=(hi-lo)*sc;a,u,v=room(n,max(14,w[0]),max(14,w[1]));x=lo[0]+u*(hi[0]-lo[0]);z=lo[1]+(1-v)*(hi[1]-lo[1]);d=dist(P,x,z);c=(lo+hi)/2;ca,sa=np.cos(ang),np.sin(ang);p=(x-c[0])*ca+(z-c[1])*sa;q=-(x-c[0])*sa+(z-c[1])*ca;pp=(P-c)@np.array([ca,sa]);L=(pp.max()-pp.min())/2;p=p-(pp.max()+pp.min())/2;W=max(8,d.max());C=cols.split()
    r_=np.clip(p/L*.5+.5,0,1)                                    # 0 at the tip, 1 at the root
    a[:]=bands(np.clip(.66-.17*q/W-.40*sm((r_-.62)/.38)+tip*(1-r_)+.03*np.sin(p*.035+q*.05),0,1),cols)
    fine=np.sin((q+p*p*.0006)*.42+np.sin(p*.02))*sm((d-7)/8)*(1-r_);mix(a,C[0],.10*np.clip(fine,0,1));mix(a,C[-1],.10*np.clip(-fine,0,1))
    mix(a,light or C[-1],.60*soft(W*.13-np.abs(q+W*.50+p*p*.0004),3)*sm((.80-r_)/.25)*sm((r_-.06)/.12))     # one light along the upper edge
    dark=rgb(C[0])*np.array([.62,.55,.62]);low=sm((q+W*.35)/(W*.6));mix(a,C[0],.55*sm((13-d)/11)*low*sm((.97-r_)/.2));mix(a,dark,seam*soft(4.6-d,3)*(.45+.55*low)*sm((.90-r_)/.18))
    return a,x,z,d
def rim(name,k,back,INK):                                        # flat line along the outline of a plate, pushed under its whole group: neighbours hide it, only the outer contour of the group shows
    P,y,side=RIM[name];t=np.roll(P,-1,0)-np.roll(P,1,0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9;N=np.stack([t[:,1],-t[:,0]],1);area=np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]);N*=1 if area>0 else -1
    m=len(P);O=P+N*k*1000;I=P-N*k*500;y=y*0 if back>=1 else y-side*back*1000;   # back >= 1: on the middle plane, for tufts that only break the outline
    v=[P3(a,q,c) for (a,c),q in zip(O,y)]+[P3(a,q,c) for (a,c),q in zip(I,y)];f=[(i,(i+1)%m,m+(i+1)%m,m+i) for i in range(m)]
    me=bpy.data.meshes.new('Rim');me.from_pydata([V(p) for p in v],[],f);me.update();want=side or -1
    if me.polygons[0].normal.y*want<0:me.flip_normals()
    if not side:
        q=me.copy();q.flip_normals();o=bpy.data.objects.new('Rim '+name+' back',q);q.materials.append(INK);S.collection.objects.link(o)
    me.materials.append(INK);S.collection.objects.link(bpy.data.objects.new('Rim '+name,me))
class Under:                                                     # colours of a painted room at points of the drawing: roots of feathers take the colour they grow out of
    def __init__(s,a,x,z,ok=True,h=4.):
        s.h=h;s.o=np.array([x.min(),z.min()]);n=((np.array([x.max(),z.max()])-s.o)/h+2).astype(int);s.g=np.zeros((n[1],n[0],3));c=np.zeros((n[1],n[0]));i=((x-s.o[0])/h).astype(int);j=((z-s.o[1])/h).astype(int);m=np.broadcast_to(ok,x.shape);np.add.at(s.g,(j[m],i[m]),a[m]);np.add.at(c,(j[m],i[m]),1);w=c>0;s.g[w]/=c[w][:,None]
        for _ in range(60):
            if w.all():break
            p=np.pad(s.g*w[...,None],((1,1),(1,1),(0,0)));q=np.pad(w*1.,1);t=p[2:,1:-1]+p[:-2,1:-1]+p[1:-1,2:]+p[1:-1,:-2];k=q[2:,1:-1]+q[:-2,1:-1]+q[1:-1,2:]+q[1:-1,:-2];f=(~w)&(k>0);s.g[f]=t[f]/k[f][:,None];w=w|f
    def __call__(s,x,z):return s.g[np.clip(((z-s.o[1])/s.h).astype(int),0,s.g.shape[0]-1),np.clip(((x-s.o[0])/s.h).astype(int),0,s.g.shape[1]-1)]
def finish(name,LINE,ink=(.020,.006,.014)):                       # picture, materials, outlines, file
    im=bpy.data.images.new(name,T,T,alpha=False);im.pixels.foreach_set(np.concatenate((atlas,np.ones((T,T,1))),2).astype('f').ravel());im.update();im.filepath_raw=HERE+'/livery.png';im.file_format='PNG';im.save();im.pack()
    def material(name,col=None):
        m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;N.clear();o=N.new('ShaderNodeOutputMaterial');e=N.new('ShaderNodeEmission');m.node_tree.links.new(e.outputs[0],o.inputs[0]);m.use_backface_culling=True
        if col:e.inputs[0].default_value=(*col,1)
        else:t=N.new('ShaderNodeTexImage');t.image=im;m.node_tree.links.new(t.outputs[0],e.inputs[0])
        return m
    PAINTED,INK=material(name),material('Ink',ink)
    for o in list(S.objects):
        n0=o.name;n=n0.split()[0];x,y,w,h=tiles[n];U=o.data.uv_layers['at']
        for l in U.data:l.uv=((x+1.5+np.clip(l.uv[0],0,1)*(w-3))/T,(y+1.5+np.clip(l.uv[1],0,1)*(h-3))/T)
        o.data.materials.append(PAINTED);k=LINE.get(n,LINE.get('*',0))
        back=0;k,back=k if type(k)==tuple else (k,0);o['line']=k;o['back']=back
        if n0 in RIM and (back or RIM[n0][2]==0) and k:rim(n0,k,back,INK)
        if k and not back:
            m=o.data.copy();bm=bmesh.new();bm.from_mesh(m);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0003);bm.normal_update();Q=[(q,q.normal.copy()) for q in bm.verts]
            for q,g in Q:q.co+=g*k
            bmesh.ops.reverse_faces(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free();m.materials.clear();m.materials.append(INK);S.collection.objects.link(bpy.data.objects.new('Ink '+o.name,m))
    print('TRI',sum(len(q.vertices)-2 for o in S.objects for q in o.data.polygons),'picture used',shelf)
    bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=HERE+'/colour.blend',compress=True)
def leaf_(n,stem,tip,cols='3f7a08 6fae10 a4d21c d0ee4a',sc=.55):          # green leaf (a pillow): middle vein from its stem to its tip, side veins, light half
    P,lo,hi=FEATHER[n];w=(hi-lo)*sc;a,u,v=room(n,max(14,w[0]),max(14,w[1]));x=lo[0]+u*(hi[0]-lo[0]);z=lo[1]+(1-v)*(hi[1]-lo[1]);d=dist(P,x,z);t=np.array(tip,float)-np.array(stem,float);L=np.hypot(*t);t/=L;p=((x-stem[0])*t[0]+(z-stem[1])*t[1])/L;q=-(x-stem[0])*t[1]+(z-stem[1])*t[0];q=q+18*np.sin(p*np.pi)
    s=np.sign(t[0]) or 1;a[:]=bands(np.clip(.60-.012*q*s-.10*sm((8-d)/8),0,1),cols);mix(a,cols.split()[0],.75*soft(2.6*(1.15-p)-np.abs(q),1.6)*(p<1));mix(a,cols.split()[0],.35*soft(1.6-np.abs(((p*5-np.abs(q)/L*4)%1)-.5)*L/5,1.6)*sm((d-4)/6));mix(a,cols.split()[-1],.6*soft(3-np.abs(q+10*s),3)*sm((p-.1)/.2)*sm((.85-p)/.2));return a,x,z,d
