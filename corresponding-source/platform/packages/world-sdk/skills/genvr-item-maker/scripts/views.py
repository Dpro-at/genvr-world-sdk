# Drawing beside the model from the same side, and eight other sides below, in one picture.
# blender -b colour.blend -P views.py -- <drawing> <ground row> <out.png> [--azimuth degrees] [--elevation degrees] [--clay | --cpu]
import bpy, sys, os, math, tempfile, argparse
import numpy as np
from mathutils import Vector as V
args = argparse.ArgumentParser()
args.add_argument("drawing")
args.add_argument("ground", type=float)
args.add_argument("out")
args.add_argument("--azimuth", type=float, default=0.)
args.add_argument("--elevation", type=float, default=0.)
mode = args.add_mutually_exclusive_group()
mode.add_argument("--clay", action="store_true")
mode.add_argument("--cpu", action="store_true")
opt = args.parse_args(sys.argv[sys.argv.index("--") + 1:])
drawing, ground, out = opt.drawing, opt.ground, opt.out
S = bpy.context.scene
tmp = tempfile.mkdtemp()
S.render.resolution_percentage = 100
S.view_settings.view_transform = 'Standard'
S.render.image_settings.file_format = 'PNG'
S.world = bpy.data.worlds.new('paper')
S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .87, 1)
if opt.clay:
    S.render.engine = 'BLENDER_WORKBENCH'
    shading = S.display.shading
    shading.light = 'STUDIO'
    shading.studio_light = 'paint.sl'
    shading.color_type = 'SINGLE'
    shading.single_color = (.66,.66,.66)
    shading.show_cavity = True
    shading.cavity_type = 'BOTH'
    shading.show_specular_highlight = False
    for obj in S.objects:
        if obj.name.startswith('Ink '): obj.hide_render = True
elif opt.cpu:
    # Cycles ignores material culling. Cull the back of each ink shell in the render only.
    S.render.engine = 'CYCLES'
    S.cycles.device = 'CPU'
    S.cycles.samples = 4
    S.cycles.max_bounces = 1
    S.cycles.use_denoising = False
    for m in bpy.data.materials:
        if m.use_backface_culling and m.use_nodes:
            nt = m.node_tree
            output = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
            if output and output.inputs[0].is_linked:
                shader = output.inputs[0].links[0].from_socket
                mix = nt.nodes.new('ShaderNodeMixShader')
                nt.links.new(nt.nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'], mix.inputs[0])
                nt.links.new(shader, mix.inputs[1])
                nt.links.new(nt.nodes.new('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[2])
                nt.links.new(mix.outputs[0],output.inputs[0])
else:
    S.render.engine = ('BLENDER_EEVEE' if bpy.app.version >= (5,0,0) else 'BLENDER_EEVEE_NEXT')
def load(path, w=None):
    im = bpy.data.images.load(os.path.abspath(path))
    if w: im.scale(w, round(im.size[1] * w / im.size[0]))
    a = np.empty(im.size[0] * im.size[1] * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4); return a[..., :3] * a[..., 3:] + (1 - a[..., 3:])
pic = load(drawing, 1400); H = pic.shape[0]
cam = bpy.data.objects.new('view', bpy.data.cameras.new('view')); cam.data.type = 'ORTHO'; S.collection.objects.link(cam); S.camera = cam
P = [o.matrix_world @ V(c) for o in S.objects if o.type == 'MESH' for c in o.bound_box]; lo = V([min(p[k] for p in P) for k in range(3)]); hi = V([max(p[k] for p in P) for k in range(3)])
views = []
def shot(look, up, target, scale, w, h):
    cam.location = target + V(look) * 5; q = (-V(look)).to_track_quat('-Z', up); cam.rotation_euler = q.to_euler(); cam.data.ortho_scale = scale; S.render.resolution_x, S.render.resolution_y = w, h; S.render.filepath = tmp + f'/v{len(views)}.png'; bpy.ops.render.render(write_still=True); a = load(tmp + f'/v{len(views)}.png'); views.append(a); return a
def turn(a, e):
    a,e = math.radians(a), math.radians(e)
    return (math.sin(a)*math.cos(e), -math.cos(a)*math.cos(e), math.sin(e))
# Keep the ground anchor on its pixel row as the camera rises.
look = V(turn(opt.azimuth,opt.elevation))
up = (-look).to_track_quat('-Z','Y') @ V((0,1,0))
side = shot(look, 'Y', V((-.05,0,0)) + up*((ground-H/2)/1000), 1.4 * max(1, H / 1400), 1400, H)
mid = (lo + hi) / 2; r = (hi - lo).length * 1.04; rows = []
small = [shot(turn(a, e), 'Y', mid, r, 700, 620) for a, e in ((45, 8), (90, 4), (135, 8), (180, 6), (-45, 18), (-90, 14), (-90, 88), (90, -88))]
sheet = np.concatenate([np.concatenate(small[4:], 1), np.concatenate(small[:4], 1), np.concatenate([pic, side], 1)], 0)      # rows run upwards
im = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0]); im.pixels.foreach_set(np.concatenate([sheet, np.ones((*sheet.shape[:2], 1), 'f')], 2).astype('f').ravel()); im.filepath_raw = os.path.abspath(out); im.file_format = 'PNG'; im.save(); print('wrote', out)
