# Turns <item>/colour.blend into three levels: NN.glb, middle/NN.glb, far/NN.glb.  blender -b <item>/colour.blend -P export.py -- <NN> <metres per 1000 picture pixels> <near> <middle> <far share of triangles> [degrees to turn: 180 when the drawing faces left, 90 when it faces the viewer]
import bpy,sys,os,bmesh,math
from mathutils import Matrix,Vector
a=sys.argv[sys.argv.index('--')+1:];nn=a[0];size=float(a[1]);share=[float(v) for v in a[2:5]];turn=math.radians(float(a[5])) if len(a)>5 else 0;here=os.path.dirname(bpy.data.filepath);S=bpy.context.scene
base=[o for o in S.objects if o.type=='MESH' and not o.name.startswith(('Ink ','Rim '))];rims=[(o,o.data.copy()) for o in S.objects if o.name.startswith('Rim ')];ink={o.name[4:]:o for o in S.objects if o.name.startswith('Ink ')};line=next((q.data.materials[0] for q in ink.values()),None)
src={o.name:o.data.copy() for o in base}
for level,f in enumerate(share):
    tri=0
    for o in list(S.objects):
        if o.name.startswith('Ink '):bpy.data.objects.remove(o)
    for o in base:
        o.data=src[o.name].copy();o.matrix_world=Matrix();o.modifiers.clear()
        if f<1 and len(o.data.polygons)>40:
            m=o.modifiers.new('d','DECIMATE');m.ratio=f;m.use_collapse_triangulate=True;bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=me
        k=o.get('line',0.);back=o.get('back',0.)
        if k and not back and not(level==2 and k<.002):
            m=o.data.copy();bm=bmesh.new();bm.from_mesh(m);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0003);bm.normal_update();Q=[(q,q.normal.copy()) for q in bm.verts]
            for q,g in Q:q.co+=g*k
            bmesh.ops.reverse_faces(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free();m.materials.clear();m.materials.append(line);S.collection.objects.link(bpy.data.objects.new('Ink '+o.name,m))
    for o,m in rims:
        o.data=m.copy()
        if level:
            n=len(m.vertices)//2;keep=list(range(0,n,2 if level==1 else 3));c=len(keep);w=[m.vertices[i].co for i in keep]+[m.vertices[n+i].co for i in keep];d=m.polygons[0].normal.y;q=bpy.data.meshes.new('Rim');q.from_pydata(w,[],[(i,(i+1)%c,c+(i+1)%c,c+i) for i in range(c)]);q.update();q.materials.append(m.materials[0])
            if q.polygons[0].normal.y*d<0:q.flip_normals()
            o.data=q
    M=Matrix.Rotation(math.pi/2+turn,4,'Z')@Matrix.Scale(size,4)
    for o in S.objects:
        if o.type=='MESH':o.matrix_world=M;tri+=sum(len(p.vertices)-2 for p in o.data.polygons)
    out=os.path.join(here,['','middle','far'][level]);os.makedirs(out,exist_ok=True);bpy.ops.export_scene.gltf(filepath=os.path.join(out,nn+'.glb'),export_apply=True,export_animations=False,export_yup=True);print('TRI',level,tri)
