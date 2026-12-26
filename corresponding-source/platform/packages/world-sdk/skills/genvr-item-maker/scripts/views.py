# Drawing beside the model from the same side, and seven other sides below, in one picture.
# blender -b colour.blend -P views.py -- <drawing> <ground row> <out.png>
import bpy, sys, os, math, tempfile
import numpy as np
from mathutils import Vector as V
drawing, ground, out = sys.argv[sys.argv.index('--') + 1:][:3]; ground = float(ground); S = bpy.context.scene; tmp = tempfile.mkdtemp()
names = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]; S.render.engine = next(n for n in names if 'EEVEE' in n)
S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.world = bpy.data.worlds.new('paper'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .87, 1)
def load(path, w=None):
    im = bpy.data.images.load(os.path.abspath(path))
    if w: im.scale(w, round(im.size[1] * w / im.size[0]))
    a = np.empty(im.size[0] * im.size[1] * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4); return a[..., :3] * a[..., 3:] + (1 - a[..., 3:])
pic = load(drawing, 1400); H = pic.shape[0]
cam = bpy.data.objects.new('view', bpy.data.cameras.new('view')); cam.data.type = 'ORTHO'; S.collection.objects.link(cam); S.camera = cam
P = [o.matrix_world @ V(c) for o in S.objects if o.type == 'MESH' for c in o.bound_box]; lo = V([min(p[k] for p in P) for k in range(3)]); hi = V([max(p[k] for p in P) for k in range(3)])
def shot(look, up, target, scale, w, h):
    cam.location = target + V(look) * 5; q = (-V(look)).to_track_quat('-Z', up); cam.rotation_euler = q.to_euler(); cam.data.ortho_scale = scale; S.render.resolution_x, S.render.resolution_y = w, h; S.render.filepath = tmp + '/v.png'; bpy.ops.render.render(write_still=True); a = load(tmp + '/v.png'); os.rename(tmp + '/v.png', f'{tmp}/{len(os.listdir(tmp))}.png'); return a
side = shot((0, -1, 0), 'Y', V((-.05, 0, (ground - H / 2) / 1000)), 1.4 * max(1, H / 1400), 1400, H)
mid = (lo + hi) / 2; r = (hi - lo).length * 1.04; rows = []
def turn(a, e): a, e = math.radians(a), math.radians(e); return (math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
small = [shot(turn(a, e), 'Y', mid, r, 700, 620) for a, e in ((45, 8), (90, 4), (135, 8), (180, 6), (-45, 18), (-90, 14), (-90, 88))] + [np.ones((620, 700, 3), "f") * (1, .973, .925)]
sheet = np.concatenate([np.concatenate(small[4:], 1), np.concatenate(small[:4], 1), np.concatenate([pic, side], 1)], 0)      # rows run upwards
im = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0]); im.pixels.foreach_set(np.concatenate([sheet, np.ones((*sheet.shape[:2], 1), 'f')], 2).astype('f').ravel()); im.filepath_raw = os.path.abspath(out); im.file_format = 'PNG'; im.save(); print('wrote', out)
