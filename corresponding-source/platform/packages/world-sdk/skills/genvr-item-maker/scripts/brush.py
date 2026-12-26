# Ways to paint, run with exec() from paint.py after the shape of item.py.
T=1024;atlas=np.zeros((T,T,3));tiles={};shelf=[0,0,0];rn=np.random.default_rng(4);X=Z=Y=None
rgb=lambda h:np.array(list(bytes.fromhex(h)))/255.
def mix(a,c,k):a[:]=a+((rgb(c) if type(c)==str else c)-a)*np.clip(k,0,1)[...,None]
def bands(t,cols):c=cols.split();return np.stack([np.interp(t,np.linspace(0,1,len(c)),[rgb(q)[i] for q in c]) for i in range(3)],-1)
def room(name,w,h):
    w,h=int(w),int(h)
    if shelf[0]+w>T:shelf[:]=[0,shelf[1]+shelf[2]+3,0]
    x,y=shelf[0],shelf[1];assert y+h<=T,(name,y+h);shelf[0]+=w+3;shelf[2]=max(shelf[2],h);tiles[name]=(x,y,w,h);yy,xx=np.mgrid[0:h,0:w];return atlas[y:y+h,x:x+w],xx/(w-1),yy/(h-1)
def wob(x,z,a):return a*(np.sin(x*.051+z*.023)+.6*np.sin(x*.017-z*.071+2)+.4*np.sin(x*.13+z*.09))
soft=lambda d,w=2.5:sm(d/w/2+.5)
def tongue(a,x,z,l,w,ang,col,rim,k=.9,y=None):                     # one drawn breast feather: soft tip downwards, darker lower rim
    y0=float(Yb(x,z)) if y is None else y;dx,dz=X-x,Z-z;dy=Y-y0;ca,sa=np.cos(ang),np.sin(ang);p=dx*ca+dz*sa;b=np.sqrt(((-dx*sa+dz*ca))**2+dy*dy)
    w_=w*np.sqrt(np.clip(1-np.clip(p/l,0,1)**2.4,0,1));ins=np.where((p>-l*.4)&(p<l),w_-b,-99);fade=sm((p+l*.25)/(l*.7));mix(a,rim,k*soft(ins+7)*fade);mix(a,col,k*soft(ins)*fade)
def chest(a,y,z,l,w,col,rim,k=.9,back=False,lean=0.,reach=62):             # the same feather on the front (or back), where the side view sees nothing: laid out over width and height
    e=edge_x(z+l*.4,0,not back);p=Z-z;q=Y-y-p*lean;w_=w*np.sqrt(np.clip(1-np.clip(p/l,0,1)**2.4,0,1));ins=np.where((p>-l*.4)&(p<l)&(np.abs(X-e)<reach),w_-np.abs(q),-99)*1.;fade=sm((p+l*.25)/(l*.7));mix(a,rim,k*soft(ins+7)*fade);mix(a,col,k*soft(ins)*fade)
def edge_x(z,y,front=True):                                      # where the front (or back) of the bird has half width y at height z
    xs=np.arange(BODY[:,0].max(),BODY[:,0].min(),-3.) if front else np.arange(BODY[:,0].min(),BODY[:,0].max(),3.);h=np.asarray(Yb(xs,np.full(xs.shape,float(z))));i=np.argmax(h>=max(y,1));return float(xs[i])
def feather(n,cols,ang,line='451a1e',light='ffc98a',shaft=True,sc=.48,k_=1):
    P,lo,hi=FEATHER[n];w=(hi-lo)*sc;a,u,v=room(n,max(14,w[0]),max(14,w[1]));x=lo[0]+u*(hi[0]-lo[0]);z=lo[1]+(1-v)*(hi[1]-lo[1]);d=dist(P,x,z);c=(lo+hi)/2;p=(x-c[0])*np.cos(ang)+(z-c[1])*np.sin(ang);q=-(x-c[0])*np.sin(ang)+(z-c[1])*np.cos(ang);L=np.hypot(*(hi-lo))/2;W=max(8,d.max())
    a[:]=bands(np.clip(.5-.42*q/W/1.6+.12*np.sin(p*.05)+(.05 if shaft else 0)*np.sin(q*.55+p*.03),0,1),cols)
    if shaft:mix(a,light,.8*k_*soft(W*.20*np.sqrt(np.clip(1-((p+L*.05)/(L*.72))**2,0,1))-np.abs(q+W*.28+p*p*.0004),3)*(np.abs(p+L*.05)<L*.72));mix(a,cols.split()[0],.8*soft(W*.12*np.sqrt(np.clip(1-((p)/(L*.8))**2,0,1))-np.abs(q-W*.25),2.5)*(np.abs(p)<L*.8))
    mix(a,line,.95*soft(4.2-d,2.2));return a,x,z,d
def finish(name,LINE,ink=(.020,.006,.014)):                       # picture, materials, outlines, file
    im=bpy.data.images.new(name,T,T,alpha=False);im.pixels.foreach_set(np.concatenate((atlas,np.ones((T,T,1))),2).astype('f').ravel());im.update();im.filepath_raw=HERE+'/livery.png';im.file_format='PNG';im.save();im.pack()
    def material(name,col=None):
        m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;N.clear();o=N.new('ShaderNodeOutputMaterial');e=N.new('ShaderNodeEmission');m.node_tree.links.new(e.outputs[0],o.inputs[0]);m.use_backface_culling=True
        if col:e.inputs[0].default_value=(*col,1)
        else:t=N.new('ShaderNodeTexImage');t.image=im;m.node_tree.links.new(t.outputs[0],e.inputs[0])
        return m
    PAINTED,INK=material(name),material('Ink',ink)
    for o in list(S.objects):
        n=o.name.split()[0];x,y,w,h=tiles[n];U=o.data.uv_layers['at']
        for l in U.data:l.uv=((x+1.5+np.clip(l.uv[0],0,1)*(w-3))/T,(y+1.5+np.clip(l.uv[1],0,1)*(h-3))/T)
        o.data.materials.append(PAINTED);k=LINE.get(n,LINE.get('*',0))
        o['line']=k
        if k:
            m=o.data.copy();bm=bmesh.new();bm.from_mesh(m);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0003);bm.normal_update();Q=[(q,q.normal.copy()) for q in bm.verts]
            for q,g in Q:q.co+=g*k
            bmesh.ops.reverse_faces(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free();m.materials.clear();m.materials.append(INK);S.collection.objects.link(bpy.data.objects.new('Ink '+o.name,m))
    print('TRI',sum(len(q.vertices)-2 for o in S.objects for q in o.data.polygons),'picture used',shelf)
    bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=HERE+'/colour.blend',compress=True)
