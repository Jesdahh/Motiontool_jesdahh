# Logo 3D -> Blender
# Made by the Logo 3D tool (PSD to Motion Poster). Works with Blender 4.2 or newer.
#
# HOW TO USE
#   1. Unzip. Keep logo.glb, studio.hdr and this file together in one folder.
#   2. Open Blender, go to the Scripting tab, press Open, choose setup_blender.py and press
#      Run Script (the play button).
#      Or from a terminal:            blender --python setup_blender.py
#      Render without opening Blender: blender -b --python setup_blender.py -- --render
#   3. The script builds the scene and saves logo3d.blend next to this file.
#      Render > Render Animation (Ctrl+F12) writes the video into the "render" folder.
#
# What you get: every logo part as its own object with its materials, the camera and the
# animation from the web tool (baked frame by frame, so it loops the same way), the same studio
# reflections (studio.hdr), key and rim lights, the floor, glow and the render settings.

# ---- settings you can change -------------------------------------------------------------
ENGINE = 'CYCLES'     # 'CYCLES' (real reflections, slower) or 'EEVEE' (fast)
SAMPLES = 128         # Cycles samples per pixel (EEVEE uses 64)
USE_GPU = True        # render Cycles on the graphics card when Blender finds one
OUTPUT = 'MP4'        # 'MP4' (H.264 video) or 'PNG' (image sequence; transparent videos always use PNG)
SAVE_BLEND = True     # save logo3d.blend next to this script
# ------------------------------------------------------------------------------------------

import bpy
import json
import math
import os
import sys
from mathutils import Vector

CONFIG = json.loads(r'''__LOGO3D_CONFIG__''')


def log(*a):
    print('[Logo 3D]', *a)


def find_folder():
    """The folder with logo.glb: next to this script, the Text editor's file, the .blend or the current folder."""
    places = []
    try:
        places.append(os.path.dirname(os.path.abspath(__file__)))
    except NameError:
        pass
    for t in bpy.data.texts:
        if t.filepath:
            places.append(os.path.dirname(bpy.path.abspath(t.filepath)))
    if bpy.data.filepath:
        places.append(os.path.dirname(bpy.data.filepath))
    places.append(os.getcwd())
    for d in places:
        if d and os.path.isfile(os.path.join(d, 'logo.glb')):
            return d
    raise RuntimeError('logo.glb was not found. Keep logo.glb, studio.hdr and setup_blender.py in the same folder, '
                       'then open setup_blender.py from that folder.')


def srgb(hex_color):
    """'#rrggbb' to linear RGB, like three.js does."""
    h = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def seen_color(hex_color):
    """A background colour that still looks like the picked colour after the Khronos PBR Neutral view and the exposure."""
    c = srgb(hex_color)
    try:
        bpy.context.scene.view_settings.view_transform = 'Khronos PBR Neutral'
    except TypeError:
        return c
    peak = max(c)
    if peak > 0.76:
        k = (0.0576 / (1 - min(peak, 0.9)) + 0.52) / peak
        c = [v * k for v in c]
    low = min(c)
    off = 0.4 * math.sqrt(low) - low if low < 0.04 else 0.04
    ex = max(0.05, float(CONFIG['effects'].get('exposure', 1.0)))
    return [(v + off) / ex for v in c]


def b_vec(p):
    """three.js is Y-up, Blender is Z-up (the same turn the glTF importer makes)."""
    return Vector((p[0], -p[2], p[1]))


def new_scene():
    win = bpy.context.window
    if win is not None:
        sc = bpy.data.scenes.new('Logo 3D')
        win.scene = sc
    else:
        sc = bpy.context.scene
        for o in list(sc.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    return sc


def link(sc, ob):
    sc.collection.objects.link(ob)
    return ob


def import_logo(sc, folder):
    sc.render.fps = int(CONFIG['fps'])
    sc.render.fps_base = 1.0
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(folder, 'logo.glb'))
    objs = [o for o in bpy.data.objects if o not in before]
    for o in objs:
        if o.name not in sc.objects:
            sc.collection.objects.link(o)
    return objs


def frame_range(sc, objs):
    starts = []
    for o in objs:
        ad = o.animation_data
        if ad and ad.action:
            starts.append(ad.action.frame_range[0])
    start = int(round(min(starts))) if starts else 1
    sc.frame_start = start
    sc.frame_end = start + int(CONFIG['frames']) - 1
    sc.frame_current = start
    return start


def setup_camera(sc, objs, start):
    cams = [o for o in objs if o.type == 'CAMERA']
    if cams:
        cam = cams[0]
    else:
        cam = link(sc, bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')))
    sc.camera = cam
    cam.name = 'Logo 3D camera'
    cd = cam.data
    cd.sensor_fit = 'VERTICAL'
    cd.angle_y = math.radians(CONFIG['fov'])
    cd.clip_start, cd.clip_end = 0.05, 200
    if CONFIG.get('fovs'):
        for i, f in enumerate(CONFIG['fovs']):
            cd.angle_y = math.radians(f)
            cd.keyframe_insert('lens', frame=start + i)
    fx = CONFIG['effects']
    root = next((o for o in objs if o.name.startswith('Logo 3D') and o.parent is None), None)
    if fx.get('dof', 0) > 0.02 and root is not None:
        cd.dof.use_dof = True
        cd.dof.focus_object = root
        cd.dof.aperture_fstop = max(0.8, 8.0 - 7.0 * fx['dof'])
    return cam


def setup_world(sc, folder, transparent):
    bg = CONFIG['background']
    w = bpy.data.worlds.new('Logo 3D studio')
    sc.world = w
    if getattr(w, 'node_tree', None) is None:
        w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    N, L = nt.nodes, nt.links
    out = N.new('ShaderNodeOutputWorld')
    out.location = (600, 0)
    env = N.new('ShaderNodeTexEnvironment')
    env.location = (-400, 200)
    hdr = os.path.join(folder, 'studio.hdr')
    if os.path.isfile(hdr):
        env.image = bpy.data.images.load(hdr, check_existing=True)
    else:
        log('studio.hdr is missing: using a plain grey studio')
    light = N.new('ShaderNodeBackground')
    light.location = (-100, 200)
    light.inputs['Strength'].default_value = float(CONFIG['light'].get('amount', 1.0))
    if env.image:
        L.new(env.outputs['Color'], light.inputs['Color'])
    else:
        light.inputs['Color'].default_value = (0.3, 0.3, 0.32, 1)
    if transparent or bg['type'] == 'env':
        # the camera sees the studio itself (LED sets) or nothing (transparent film)
        L.new(light.outputs[0], out.inputs['Surface'])
        return
    # the camera sees the background colour or gradient; reflections and light come from the studio
    seen = N.new('ShaderNodeBackground')
    seen.location = (-100, -150)
    if bg['type'] == 'gradient':
        tc = N.new('ShaderNodeTexCoord')
        tc.location = (-1100, -150)
        ramp = N.new('ShaderNodeValToRGB')
        ramp.location = (-450, -150)
        ramp.color_ramp.elements[0].color = (*seen_color(bg['g1']), 1)
        ramp.color_ramp.elements[1].color = (*seen_color(bg['g2']), 1)
        if bg.get('gradient') == 'radial':
            sub = N.new('ShaderNodeVectorMath')
            sub.operation = 'SUBTRACT'
            sub.location = (-900, -150)
            sub.inputs[1].default_value = (0.5, 1 - 220 / 512, 0)
            ln = N.new('ShaderNodeVectorMath')
            ln.operation = 'LENGTH'
            ln.location = (-600, -150)
            div = N.new('ShaderNodeMath')
            div.operation = 'DIVIDE'
            div.location = (-600, -300)
            div.inputs[1].default_value = 380 / 512
            L.new(tc.outputs['Window'], sub.inputs[0])
            L.new(sub.outputs[0], ln.inputs[0])
            L.new(ln.outputs['Value'], div.inputs[0])
            L.new(div.outputs[0], ramp.inputs['Fac'])
        else:
            sep = N.new('ShaderNodeSeparateXYZ')
            sep.location = (-900, -150)
            inv = N.new('ShaderNodeMath')
            inv.operation = 'SUBTRACT'
            inv.location = (-700, -150)
            inv.inputs[0].default_value = 1.0
            L.new(tc.outputs['Window'], sep.inputs[0])
            L.new(sep.outputs['Y'], inv.inputs[1])
            L.new(inv.outputs[0], ramp.inputs['Fac'])
        L.new(ramp.outputs['Color'], seen.inputs['Color'])
    else:
        seen.inputs['Color'].default_value = (*seen_color(bg.get('color') or '#15161b'), 1)
    path = N.new('ShaderNodeLightPath')
    path.location = (-100, 450)
    mix = N.new('ShaderNodeMixShader')
    mix.location = (300, 0)
    L.new(path.outputs['Is Camera Ray'], mix.inputs['Fac'])
    L.new(light.outputs[0], mix.inputs[1])
    L.new(seen.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs['Surface'])


def aim(ob, at=Vector((0, 0, 0))):
    d = at - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def setup_lights(sc):
    li = CONFIG['light']
    made = []
    for name, (col, strength), pos in (('Key light', li['key'], li['keyPos']), ('Rim light', li['rim'], li['rimPos'])):
        if strength <= 0:
            continue
        ld = bpy.data.lights.new(name, 'SUN')
        ld.energy = strength
        ld.color = srgb(col)
        ld.angle = math.radians(6)
        ob = link(sc, bpy.data.objects.new(name, ld))
        ob.location = b_vec(pos).normalized() * 6
        aim(ob)
        made.append(ob)
    if li.get('spot', 0) > 0:
        ld = bpy.data.lights.new('Spot light', 'SPOT')
        ld.energy = 4 * math.pi * li['spot']
        ld.spot_size = 0.84
        ld.spot_blend = 0.6
        ob = link(sc, bpy.data.objects.new('Spot light', ld))
        ob.location = b_vec(li['spotPos'])
        aim(ob)
        made.append(ob)
    return made


def setup_floor(sc, transparent, cycles):
    """Like the web floor: it shows the background and adds only the logo's reflection and shadow.
    In Cycles a shadow catcher does exactly that; EEVEE has none, so there the logo floats."""
    bg = CONFIG['background']
    if not cycles or not (bg.get('reflect') or bg.get('shadow')):
        return None
    me = bpy.data.meshes.new('Floor')
    me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    ob = link(sc, bpy.data.objects.new('Floor', me))
    ob.location.z = bg['floorY']
    ob.is_shadow_catcher = True
    m = bpy.data.materials.new('Floor')
    if getattr(m, 'node_tree', None) is None:
        m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (0.5, 0.5, 0.5, 1)
    if bg.get('reflect'):
        p.inputs['Roughness'].default_value = 0.03 + 0.35 * bg.get('reflectBlur', 0.3)
        p.inputs['Metallic'].default_value = min(1.0, 0.15 + 0.9 * bg.get('reflectAmount', 0.45))
    else:
        p.inputs['Roughness'].default_value = 1.0
        spec = p.inputs.get('Specular IOR Level')
        if spec is not None:
            spec.default_value = 0.0
    me.materials.append(m)
    return ob


def set_engine(sc):
    if ENGINE.upper() == 'CYCLES':
        try:
            sc.render.engine = 'CYCLES'
        except TypeError:
            log('Cycles is not available: using EEVEE')
    if sc.render.engine != 'CYCLES':
        for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
            try:
                sc.render.engine = e
                break
            except TypeError:
                pass
        try:
            sc.eevee.taa_render_samples = 64
            sc.eevee.use_raytracing = True
        except AttributeError:
            pass
        return False
    cy = sc.cycles
    cy.samples = SAMPLES
    cy.use_denoising = True
    try:
        cy.use_adaptive_sampling = True
    except AttributeError:
        pass
    if USE_GPU:
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
                try:
                    prefs.compute_device_type = kind
                except TypeError:
                    continue
                prefs.get_devices()
                devs = [d for d in prefs.devices if d.type == kind]
                if devs:
                    for d in devs:
                        d.use = True
                    cy.device = 'GPU'
                    log('Cycles renders on the GPU (%s)' % kind)
                    break
        except Exception as e:  # no GPU: the CPU is fine
            log('GPU not used:', e)
    return True


def set_input(node, names, value):
    for n in names:
        s = node.inputs.get(n)
        if s is not None:
            try:
                s.default_value = value
                return True
            except (TypeError, ValueError):
                pass
    return False


def setup_glow(sc):
    amount = float(CONFIG['effects'].get('glow', 0))
    if amount <= 0.01:
        return
    # LED sets: the walls are bright everywhere, so only the hottest highlights should glow
    hot = 1.6 if CONFIG.get('led') else 0.8
    if CONFIG.get('led'):
        amount *= 0.35
    try:
        if hasattr(sc, 'compositing_node_group'):  # Blender 5.0 and newer
            tree = bpy.data.node_groups.new('Logo 3D glow', 'CompositorNodeTree')
            sc.compositing_node_group = tree
            tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
            out = tree.nodes.new('NodeGroupOutput')
        else:
            sc.use_nodes = True
            tree = sc.node_tree
            tree.nodes.clear()
            out = tree.nodes.new('CompositorNodeComposite')
        rl = tree.nodes.new('CompositorNodeRLayers')
        gl = tree.nodes.new('CompositorNodeGlare')
        rl.location, gl.location, out.location = (-400, 0), (-50, 0), (300, 0)
        if gl.inputs.get('Type') is not None:  # Blender 4.4 and newer: settings are inputs
            for t in ('Bloom', 'Fog Glow'):
                if set_input(gl, ['Type'], t):
                    break
            set_input(gl, ['Quality'], 'High')
            set_input(gl, ['Threshold'], hot)
            set_input(gl, ['Strength'], min(4.0, 0.8 + 5.0 * amount))
            set_input(gl, ['Size'], min(1.0, 0.7 + 0.25 * amount))
        else:  # Blender 4.2 / 4.3
            for t in ('BLOOM', 'FOG_GLOW'):
                try:
                    gl.glare_type = t
                    break
                except TypeError:
                    pass
            gl.quality = 'HIGH'
            gl.threshold = hot
            gl.mix = max(-1.0, min(0.5, -0.2 + 0.8 * amount))
            try:
                gl.size = 9 if amount > 0.6 else 8
            except (AttributeError, TypeError):
                pass
        tree.links.new(rl.outputs['Image'], gl.inputs['Image'])
        tree.links.new(gl.outputs['Image'], out.inputs[0])
        if out.bl_idname == 'CompositorNodeComposite' and 'Alpha' in out.inputs:
            tree.links.new(rl.outputs['Alpha'], out.inputs['Alpha'])
    except Exception as e:
        log('Glow skipped:', e)


def setup_output(sc, folder, transparent):
    r = sc.render
    r.resolution_x, r.resolution_y = int(CONFIG['width']), int(CONFIG['height'])
    r.resolution_percentage = 100
    r.film_transparent = transparent
    fx = CONFIG['effects']
    for vt in ('Khronos PBR Neutral', 'AgX', 'Filmic'):
        try:
            sc.view_settings.view_transform = vt
            break
        except TypeError:
            pass
    sc.view_settings.exposure = math.log2(max(0.05, float(fx.get('exposure', 1.0))))
    mb = float(fx.get('motionBlur', 0))
    r.use_motion_blur = mb > 0.02
    if r.use_motion_blur:
        r.motion_blur_shutter = mb          # the same trailing shutter as the web export
        try:
            r.motion_blur_position = 'END'
        except (AttributeError, TypeError):
            pass
    out_dir = os.path.join(folder, 'render')
    video = OUTPUT.upper() == 'MP4' and not transparent
    ims = r.image_settings
    if video:
        try:
            if hasattr(ims, 'media_type'):
                ims.media_type = 'VIDEO'
            ims.file_format = 'FFMPEG'
            r.ffmpeg.format = 'MPEG4'
            r.ffmpeg.codec = 'H264'
            r.ffmpeg.constant_rate_factor = 'HIGH'
            r.ffmpeg.ffmpeg_preset = 'GOOD'
            r.ffmpeg.gopsize = int(CONFIG['fps'])
            r.filepath = os.path.join(out_dir, 'logo3d_')
            return 'MP4 video'
        except (TypeError, AttributeError) as e:
            log('MP4 output not available (%s): writing PNG frames' % e)
    if hasattr(ims, 'media_type'):
        ims.media_type = 'IMAGE'
    ims.file_format = 'PNG'
    ims.color_mode = 'RGBA' if transparent else 'RGB'
    ims.color_depth = '8'
    r.filepath = os.path.join(out_dir, 'frame_')
    return 'PNG frames'


def tidy_animation(objs):
    """Baked keys: linear in between, so motion blur follows the same path as the web tool."""
    for o in objs:
        ad = o.animation_data
        if not (ad and ad.action):
            continue
        curves = []
        act = ad.action
        if hasattr(act, 'layers') and len(act.layers):  # Blender 4.4+ layered actions
            for layer in act.layers:
                for strip in layer.strips:
                    for bag in getattr(strip, 'channelbags', []):
                        curves.extend(bag.fcurves)
        elif hasattr(act, 'fcurves'):
            curves = act.fcurves
        for fc in curves:
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'


def main():
    folder = find_folder()
    log('Building the scene from', folder)
    sc = new_scene()
    transparent = CONFIG['background']['type'] == 'transparent'
    objs = import_logo(sc, folder)
    start = frame_range(sc, objs)
    tidy_animation(objs)
    setup_camera(sc, objs, start)
    cycles = set_engine(sc)
    setup_world(sc, folder, transparent)
    setup_lights(sc)
    setup_floor(sc, transparent, cycles)
    setup_glow(sc)
    out = setup_output(sc, folder, transparent)
    log('%d x %d, %d frames at %d fps (%s), %s, output: %s' % (CONFIG['width'], CONFIG['height'], CONFIG['frames'], CONFIG['fps'],
        'loops' if CONFIG.get('loop') else 'plays once', sc.render.engine, out))
    for n in CONFIG.get('notes', []):
        log(n)
    if SAVE_BLEND:
        path = os.path.join(folder, 'logo3d.blend')
        bpy.ops.wm.save_as_mainfile(filepath=path)
        try:
            bpy.ops.file.make_paths_relative()
            bpy.ops.wm.save_mainfile()
        except RuntimeError:
            pass
        log('Saved', path)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--render' in argv:
        log('Rendering…')
        bpy.ops.render.render(animation=True)
        log('Done. Look in', os.path.join(folder, 'render'))
    else:
        log('Ready. Render > Render Animation (Ctrl+F12) to make the video.')


main()
