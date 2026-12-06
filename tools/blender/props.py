# BearLoop - 3D engeller ve toplanabilirler (Blender bpy, Cycles CPU)
# Kullanım: python props.py --out <klasör> [--props rock,log,branch,honey] [--samples 64]
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise

def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default

OUT = arg('--out', '/tmp/props')
PROPS = arg('--props', 'rock,log,branch,honey').split(',')
SAMPLES = int(arg('--samples', '64'))
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- sahne
def reset(res):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.render.film_transparent = True
    try:
        sc.cycles.film_transparent_glass = True
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.55, 0.7, 0.95, 1)
    bg.inputs[1].default_value = 0.6
    return sc

def camera_and_lights(target, ortho):
    # ortho > 0: şeritteki nesneler (her şeritte aynı kare); ortho < 0: yolu kaplayan
    # geniş engeller için perspektif, mesafe = -ortho (uç yüzeyler görünsün)
    sc = bpy.context.scene
    elev = math.radians(16)  # ayı renderlarıyla aynı bakış açısı
    t = Vector(target)
    dist = 20 if ortho > 0 else -ortho
    loc = t + Vector((0, -dist * math.cos(elev), dist * math.sin(elev)))
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.active_object
    cam.rotation_euler = (t - loc).to_track_quat('-Z', 'Y').to_euler()
    if ortho > 0:
        cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho
    else:
        cam.data.lens = 30
    sc.camera = cam
    bpy.ops.object.light_add(type='SUN', location=(4, 3, 8))
    sun = bpy.context.active_object; sun.data.energy = 3.2; sun.data.angle = math.radians(6)
    sun.data.color = (1.0, 0.92, 0.8)
    sun.rotation_euler = Vector((-3.0, 2.0, -6.0)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=(3.5, 5.5, 4.5))
    rim = bpy.context.active_object; rim.data.energy = 1400; rim.data.size = 4; rim.data.color = (1.0, 0.95, 0.85)
    rim.rotation_euler = Vector((-3.5, -5.5, -3.0)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=(-5, -9, 3.5))
    fill = bpy.context.active_object; fill.data.energy = 420; fill.data.size = 8; fill.data.color = (0.8, 0.88, 1.0)
    fill.rotation_euler = Vector((5, 9, -2.5)).to_track_quat('-Z', 'Y').to_euler()

# ---------------------------------------------------------------- malzemeler
def principled(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']

def simple(name, rgb, rough=0.6, metal=0.0, coat=0.0, sss=0.0):
    m, nt, p = principled(name)
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if coat and 'Coat Weight' in p.inputs:
        p.inputs['Coat Weight'].default_value = coat
    if sss and 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (1.0, 0.5, 0.15)
    return m

def ramp(nt, fac, stops):
    r = nt.nodes.new('ShaderNodeValToRGB')
    els = r.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], (*stops[0][1], 1)
    els[1].position, els[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, col in stops[1:-1]:
        e = els.new(pos); e.color = (*col, 1)
    nt.links.new(fac, r.inputs['Fac'])
    return r

def moss_mask(nt, lo=0.45, hi=0.75, patch=4.0):
    # yukarı bakan yüzeylerde lekeli yosun
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sep.inputs[0])
    up = ramp(nt, sep.outputs['Z'], [(lo, (0, 0, 0)), (hi, (1, 1, 1))])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = patch; nz.inputs['Detail'].default_value = 5
    pr = ramp(nt, nz.outputs['Fac'], [(0.42, (0, 0, 0)), (0.58, (1, 1, 1))])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    nt.links.new(up.outputs['Color'], mul.inputs[0]); nt.links.new(pr.outputs['Color'], mul.inputs[1])
    return mul.outputs[0]

def with_ao(nt, color_socket, p, dist=0.35):
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = dist
    nt.links.new(color_socket, ao.inputs['Color'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 0.85
    nt.links.new(color_socket, mx.inputs[6])
    ramp_ao = ramp(nt, ao.outputs['AO'], [(0.0, (0.25, 0.22, 0.2)), (1.0, (1, 1, 1))])
    nt.links.new(ramp_ao.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], p.inputs['Base Color'])

def stone_mat():
    m, nt, p = principled('stone')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.5; nz.inputs['Detail'].default_value = 12
    nz.inputs['Roughness'].default_value = 0.65
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    # çatlaklar: gürültüyle bükülmüş voronoi kenarları
    dist = nt.nodes.new('ShaderNodeTexNoise'); dist.inputs['Scale'].default_value = 2.0; dist.inputs['Detail'].default_value = 4
    nt.links.new(tc.outputs['Object'], dist.inputs['Vector'])
    mixv = nt.nodes.new('ShaderNodeMix'); mixv.data_type = 'VECTOR'; mixv.inputs['Factor'].default_value = 0.25
    nt.links.new(tc.outputs['Object'], mixv.inputs[4]); nt.links.new(dist.outputs['Color'], mixv.inputs[5])
    vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 1.6
    if hasattr(vor, 'feature'):
        vor.feature = 'DISTANCE_TO_EDGE'
    nt.links.new(mixv.outputs[1], vor.inputs['Vector'])
    col = ramp(nt, nz.outputs['Fac'], [(0.3, (0.12, 0.11, 0.1)), (0.5, (0.23, 0.21, 0.19)), (0.7, (0.36, 0.33, 0.29))])
    cur = col.outputs['Color']
    def layer(cur, mask, rgb):
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        nt.links.new(mask, mx.inputs['Factor']); nt.links.new(cur, mx.inputs[6])
        mx.inputs[7].default_value = (*rgb, 1)
        return mx.outputs[2]
    cur = layer(cur, moss_mask(nt, 0.35, 0.7, 2.2), (0.1, 0.26, 0.03))
    # liken lekeleri (açık sarı-yeşil ve turuncu)
    for sc_, off, rgb in ((9.0, 0.0, (0.62, 0.64, 0.4)), (12.0, 5.0, (0.8, 0.5, 0.18))):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (off, off, off)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        ln = nt.nodes.new('ShaderNodeTexNoise'); ln.inputs['Scale'].default_value = sc_; ln.inputs['Detail'].default_value = 3
        nt.links.new(mp.outputs['Vector'], ln.inputs['Vector'])
        lm = ramp(nt, ln.outputs['Fac'], [(0.68, (0, 0, 0)), (0.72, (0.85, 0.85, 0.85))])
        cur = layer(cur, lm.outputs['Color'], rgb)
    crack = ramp(nt, vor.outputs['Distance'], [(0.0, (0, 0, 0)), (0.025, (1, 1, 1))])
    cm = nt.nodes.new('ShaderNodeMix'); cm.data_type = 'RGBA'; cm.blend_type = 'MULTIPLY'; cm.inputs['Factor'].default_value = 0.7
    nt.links.new(cur, cm.inputs[6]); nt.links.new(crack.outputs['Color'], cm.inputs[7])
    with_ao(nt, cm.outputs[2], p)
    p.inputs['Roughness'].default_value = 0.85
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'
    nt.links.new(nz.outputs['Fac'], add.inputs[0]); add.inputs[1].default_value = 0.5
    nt.links.new(crack.outputs['Color'], add.inputs[2])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.8
    nt.links.new(add.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def bark_mat(name='bark', moss=True, axis='z'):
    m, nt, p = principled(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.5, 7.0, 7.0) if axis == 'x' else (7.0, 7.0, 0.5)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 8
    nz.inputs['Distortion'].default_value = 0.4
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    # kabuk plakaları: uzatılmış voronoi kenarları derin oluk olur
    mp2 = nt.nodes.new('ShaderNodeMapping')
    mp2.inputs['Scale'].default_value = (0.25, 4.0, 4.0) if axis == 'x' else (4.0, 4.0, 0.25)
    nt.links.new(tc.outputs['Object'], mp2.inputs['Vector'])
    vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 2.0
    if hasattr(vor, 'feature'):
        vor.feature = 'DISTANCE_TO_EDGE'
    nt.links.new(mp2.outputs['Vector'], vor.inputs['Vector'])
    groove = ramp(nt, vor.outputs['Distance'], [(0.0, (0.15, 0.15, 0.15)), (0.06, (1, 1, 1))])
    col = ramp(nt, nz.outputs['Fac'], [(0.38, (0.07, 0.035, 0.015)), (0.5, (0.26, 0.14, 0.06)), (0.68, (0.45, 0.27, 0.12))])
    gm = nt.nodes.new('ShaderNodeMix'); gm.data_type = 'RGBA'; gm.blend_type = 'MULTIPLY'; gm.inputs['Factor'].default_value = 0.75
    nt.links.new(col.outputs['Color'], gm.inputs[6]); nt.links.new(groove.outputs['Color'], gm.inputs[7])
    base = gm.outputs[2]
    if moss:
        mk = moss_mask(nt, 0.55, 0.85, 2.5)
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        nt.links.new(mk, mix.inputs['Factor']); nt.links.new(base, mix.inputs[6])
        mix.inputs[7].default_value = (0.12, 0.32, 0.04, 1)
        base = mix.outputs[2]
    with_ao(nt, base, p, 0.25)
    p.inputs['Roughness'].default_value = 0.88
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'
    nt.links.new(nz.outputs['Fac'], add.inputs[0]); add.inputs[1].default_value = 0.6
    nt.links.new(groove.outputs['Color'], add.inputs[2])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 1.0; bump.inputs['Distance'].default_value = 0.06
    nt.links.new(add.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def rings_mat():
    m, nt, p = principled('rings')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.0, 1.0, 1.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'
    wv.inputs['Scale'].default_value = 3.0; wv.inputs['Distortion'].default_value = 2.0
    wv.inputs['Detail'].default_value = 3
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    col = ramp(nt, wv.outputs['Fac'], [(0.2, (0.62, 0.42, 0.2)), (0.8, (0.86, 0.66, 0.4))])
    nt.links.new(col.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.75
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.3
    nt.links.new(wv.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def leaf_mat(name, rgb):
    m, nt, p = principled(name)
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = 0.45
    if 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = 0.25
    if 'Coat Weight' in p.inputs:
        p.inputs['Coat Weight'].default_value = 0.2
    return m

def gingham_mat():
    m, nt, p = principled('cloth')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 12.0
    ck.inputs['Color1'].default_value = (0.85, 0.06, 0.05, 1); ck.inputs['Color2'].default_value = (0.98, 0.95, 0.9, 1)
    nt.links.new(tc.outputs['Object'], ck.inputs['Vector'])
    nt.links.new(ck.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.8
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = 0.6
    return m

def honey_mat():
    m, nt, p = principled('honey')
    p.inputs['Base Color'].default_value = (1.0, 0.58, 0.03, 1)
    p.inputs['Roughness'].default_value = 0.08
    if 'Coat Weight' in p.inputs:
        p.inputs['Coat Weight'].default_value = 1.0
        p.inputs['Coat Roughness'].default_value = 0.02
    if 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = 0.7
        p.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.1)
    if 'Emission Color' in p.inputs:
        p.inputs['Emission Color'].default_value = (1.0, 0.5, 0.0, 1)
        p.inputs['Emission Strength'].default_value = 0.25
    return m

def bee_mat():
    m, nt, p = principled('bee')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 9.5
    nt.links.new(sep.outputs['Y'], mul.inputs[0])
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'; nt.links.new(mul.outputs[0], sn.inputs[0])
    col = ramp(nt, sn.outputs[0], [(0.45, (1.0, 0.7, 0.05)), (0.55, (0.06, 0.04, 0.02))])
    col.color_ramp.interpolation = 'CONSTANT'
    col.color_ramp.elements[0].position = 0.0
    col.color_ramp.elements[1].position = 0.5
    nt.links.new(col.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.5
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = 0.8
    return m

def wing_mat():
    m, nt, p = principled('wing')
    p.inputs['Base Color'].default_value = (0.9, 0.97, 1.0, 1)
    p.inputs['Roughness'].default_value = 0.1
    p.inputs['Alpha'].default_value = 0.55
    try:
        m.blend_method = 'BLEND'
    except Exception:
        pass
    return m

def moss_mat():
    m, nt, p = principled('moss')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 40; nz.inputs['Detail'].default_value = 6
    col = ramp(nt, nz.outputs['Fac'], [(0.35, (0.03, 0.12, 0.01)), (0.65, (0.14, 0.34, 0.03))])
    nt.links.new(col.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.9
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = 1.0
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.8
    nt.links.new(nz.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def glow_mat():
    m, nt, p = principled('glow')
    p.inputs['Base Color'].default_value = (1, 0.95, 0.7, 1)
    if 'Emission Color' in p.inputs:
        p.inputs['Emission Color'].default_value = (1.0, 0.92, 0.6, 1)
        p.inputs['Emission Strength'].default_value = 6.0
    return m

def glass_mat():
    m, nt, p = principled('glass')
    p.inputs['Base Color'].default_value = (1.0, 0.92, 0.75, 1)
    p.inputs['Roughness'].default_value = 0.04
    p.inputs['IOR'].default_value = 1.45
    if 'Transmission Weight' in p.inputs:
        p.inputs['Transmission Weight'].default_value = 1.0
    return m

# ---------------------------------------------------------------- geometri yardımcıları
def smooth(o):
    for f in o.data.polygons:
        f.use_smooth = True

def link_mesh(name, me):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def bake(o):
    # değiştiricileri uygula
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o

def ellipsoid(loc, scale, m, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.active_object; o.scale = scale; o.rotation_euler = rot
    o.data.materials.append(m); smooth(o); return o

def cyl(loc, r, depth, m, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object; o.data.materials.append(m); smooth(o); return o

def tube(points, r0, r1, m, verts=10, rfun=None, cap_mat=None):
    # noktalar boyunca incelen boru (dal, sarmaşık)
    bm = bmesh.new(); rings = []
    n = len(points)
    for i, pt in enumerate(points):
        pt = Vector(pt)
        d = (Vector(points[min(i + 1, n - 1)]) - Vector(points[max(i - 1, 0)])).normalized()
        a = d.orthogonal().normalized(); b = d.cross(a)
        r = r0 + (r1 - r0) * i / (n - 1)
        if rfun:
            r *= rfun(i / (n - 1))
        rings.append([bm.verts.new(pt + (a * math.cos(t) + b * math.sin(t)) * r)
                      for t in [2 * math.pi * k / verts for k in range(verts)]])
    for i in range(n - 1):
        for k in range(verts):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % verts], rings[i + 1][(k + 1) % verts], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    me = bpy.data.meshes.new('tube'); bm.to_mesh(me); bm.free()
    o = link_mesh('tube', me); o.data.materials.append(m); smooth(o)
    caps = o.data.polygons[-2:]
    for f in caps:
        f.use_smooth = False
    if cap_mat:
        o.data.materials.append(cap_mat)
        for f in caps:
            f.material_index = 1
    return o

LEAF_MESH = {}
def leaf_mesh(m):
    # sivri uçlu, ortası katlı yaprak (uzunluk 1, taban orijinde)
    if m.name in LEAF_MESH:
        return LEAF_MESH[m.name]
    bm = bmesh.new(); n = 8
    base = bm.verts.new((0, 0, 0)); tip = bm.verts.new((0, 0, 1))
    mid, lft, rgt = [base], [base], [base]
    for i in range(1, n):
        t = i / n; w = 0.42 * math.sin(math.pi * t) ** 0.9 * (1 - 0.3 * t)
        mid.append(bm.verts.new((0, 0.04 * math.sin(math.pi * t), t)))
        lft.append(bm.verts.new((-w, -0.08 * w, t)))
        rgt.append(bm.verts.new((w, -0.08 * w, t)))
    mid.append(tip); lft.append(tip); rgt.append(tip)
    for side in (lft, rgt):
        for i in range(n):
            q = [mid[i], mid[i + 1], side[i + 1], side[i]]
            q2 = []
            for v in q:
                if v not in q2:
                    q2.append(v)
            if len(q2) >= 3:
                bm.faces.new(q2 if side is rgt else list(reversed(q2)))
    me = bpy.data.meshes.new('leaf'); bm.to_mesh(me); bm.free()
    me.materials.append(m)
    for f in me.polygons:
        f.use_smooth = True
    LEAF_MESH[m.name] = me
    return me

def leaf(loc, size, m, rot):
    o = bpy.data.objects.new('leaf', leaf_mesh(m)); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.scale = (1.7 * size, 1.7 * size, 1.9 * size)
    return o

def flower(loc, size, petal_m, center_m, tilt=0.5):
    x, y, z = loc
    tube([(x, y, 0), (x + 0.01, y, z * 0.5), (x, y, z)], 0.012, 0.008, MAT['vine'], verts=5)
    ellipsoid((x, y - 0.01, z + 0.01), (size * 0.35, size * 0.2, size * 0.35), center_m, rot=(tilt, 0, 0))
    for k in range(6):
        a = k * math.pi / 3
        px, pz = math.cos(a) * size * 0.7, math.sin(a) * size * 0.7
        ellipsoid((x + px, y + pz * math.sin(tilt) * 0.3, z + pz * math.cos(tilt) * 0.6), (size * 0.38, size * 0.08, size * 0.22),
                  petal_m, rot=(tilt, a, 0))

def moss_clump(loc, size):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1, location=loc)
    o = bpy.context.active_object; o.scale = (size, size * 0.8, size * 0.5)
    t = bpy.data.textures.new('mc', 'VORONOI'); t.noise_scale = 0.22
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.45; d.mid_level = 0.3
    o.data.materials.append(MAT['moss']); smooth(o)
    return o

def bracket(loc, size, n=3):
    # ağaç mantarı: üst üste yarım diskler
    x, y, z = loc
    for k in range(n):
        s_ = size * (1 - k * 0.22)
        ellipsoid((x + k * size * 0.25, y - s_ * 0.35, z - k * size * 0.55), (s_, s_ * 0.7, s_ * 0.2),
                  MAT['fung'] if k % 2 == 0 else MAT['fung2'], rot=(math.radians(-8), 0, 0))
        ellipsoid((x + k * size * 0.25, y - s_ * 0.38, z - k * size * 0.55 - s_ * 0.06), (s_ * 0.96, s_ * 0.68, s_ * 0.12),
                  MAT['stem'], rot=(math.radians(-8), 0, 0))

def knot_hole(loc, size):
    x, y, z = loc
    bpy.ops.mesh.primitive_torus_add(major_radius=size, minor_radius=size * 0.35, location=(x, y, z),
                                     rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object; o.scale = (1.0, 1.35, 1.0); o.data.materials.append(MAT['bark2']); smooth(o)
    ellipsoid((x, y + 0.01, z), (size * 0.85, size * 0.3, size * 1.15), MAT['hole'])

def fern(loc, size, fronds=4):
    x, y, z = loc
    for k in range(fronds):
        a = math.radians(-60 + k * 120 / max(1, fronds - 1)) + random.uniform(-0.15, 0.15)
        pts = []
        for i in range(6):
            t = i / 5
            pts.append((x + math.sin(a) * size * 0.6 * t, y - size * 0.2 * t, z + size * (1.3 * t - 0.6 * t * t)))
        tube(pts, 0.014, 0.004, MAT['leaf3'], verts=5)
        for i in range(1, 6):
            t = i / 5; px, py, pz = pts[i]
            for sd in (-1, 1):
                leaf((px, py, pz), size * 0.16 * (1.1 - t * 0.6), MAT['leaf3'] if i % 2 else MAT['leaf'],
                     (0.3, 0, a + sd * 1.2))

def sparkle(loc, size):
    pts = []
    for i in range(8):
        r = size if i % 2 == 0 else size * 0.22
        a = i * math.pi / 4 + math.pi / 2
        pts.append((loc[0] + math.cos(a) * r, loc[2] + math.sin(a) * r))
    extrude_outline(pts, 0.01, MAT['glow'], y=loc[1], bevel=0.003)


def mushroom(loc, h, r, cap_m, stem_m, tilt=(0, 0, 0)):
    x, y, z = loc
    cyl((x, y, z + h / 2), r * 0.32, h, stem_m, tilt, verts=16)
    ellipsoid((x, y, z + h), (r, r, r * 0.55), cap_m, tilt)
    # şapka üstünde açık benekler
    for k in range(4):
        a = k * 1.7
        ellipsoid((x + math.cos(a) * r * 0.5, y + math.sin(a) * r * 0.5, z + h + r * 0.42),
                  (r * 0.16, r * 0.16, r * 0.06), MAT['spot'])

# ---------------------------------------------------------------- nesneler
def boulder(loc, size, rot, seed, stretch=(1.0, 0.9, 1.35)):
    random.seed(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(0, 0, 0))
    o = bpy.context.active_object
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in o.data.vertices:
        n = noise.noise(v.co * 1.3 + off)
        v.co *= 1.0 + 0.28 * n + random.uniform(-0.05, 0.05)
        v.co.x *= stretch[0]; v.co.y *= stretch[1]; v.co.z *= stretch[2]
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.08; bv.segments = 3; bv.limit_method = 'ANGLE'
    bv.angle_limit = math.radians(28)
    bake(o)
    zmin = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:  # taban: zemine gömülü
        if v.co.z < zmin * 0.75:
            v.co.z = zmin * 0.75
    o.scale = (size, size, size); o.rotation_euler = rot
    o.location = (loc[0], loc[1], -zmin * 0.75 * size)
    o.data.materials.append(MAT['stone'])
    for f in o.data.polygons:
        f.use_smooth = False
    return o

def build_rock():
    boulder((0.1, 0.05, 0), 1.0, (0, 0, 0.5), 3)
    boulder((-0.75, -0.45, 0), 0.55, (0.2, 0.1, 1.9), 8, (1.2, 1.0, 1.0))
    random.seed(4)
    for (x, y, sz) in ((1.1, -0.5, 0.22), (0.55, -0.95, 0.13), (-1.35, -0.75, 0.12)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=sz, location=(x, y, sz * 0.5))
        p = bpy.context.active_object; p.scale = (1.3, 1.0, 0.75)
        for v in p.data.vertices:
            v.co *= 1 + random.uniform(-0.15, 0.15)
        bb = p.modifiers.new('b', 'BEVEL'); bb.width = sz * 0.15; bb.segments = 2
        p.data.materials.append(MAT['stone']); smooth(p)
    # tepede ve dibinde yosun öbekleri
    for (x, y, z, s_) in ((0.25, -0.1, 1.95, 0.22), (-0.15, -0.3, 1.8, 0.16), (-0.85, -0.6, 0.98, 0.15), (0.75, -0.55, 0.12, 0.2)):
        moss_clump((x, y, z), s_)
    grass_tufts([(-0.85, -0.8), (0.95, -0.8), (0.2, -1.0), (-0.4, -0.95), (1.35, -0.3)], 0.45)
    flower((-0.15, -1.05, 0.28), 0.09, MAT['petal'], MAT['beeh'])
    flower((0.42, -1.0, 0.36), 0.08, MAT['petal2'], MAT['beeh'])
    flower((1.3, -0.75, 0.3), 0.08, MAT['petal'], MAT['beeh'])
    fern((-1.15, -0.35, 0.0), 0.75, 4)


def grass_tufts(spots, h):
    for (x, y) in spots:
        for k in range(9):
            a = random.uniform(-0.6, 0.6); b = random.uniform(-0.5, 0.5)
            L = h * random.uniform(0.6, 1.1)
            pts = [(x, y, 0), (x + a * L * 0.3, y + b * L * 0.3, L * 0.5), (x + a * L * 0.8, y + b * L * 0.8, L)]
            tube(pts, 0.035, 0.004, random.choice([MAT['grass'], MAT['grass2']]), verts=5)

def build_log():
    random.seed(7)
    L, R = 6.6, 0.42
    n = 40
    pts = [(-L / 2 + L * i / (n - 1), 0, 0) for i in range(n)]
    o = tube(pts, R, R * 0.94, MAT['barkx'], verts=48,
             rfun=lambda t: 1 + 0.035 * math.sin(t * 17) + 0.02 * math.sin(t * 41), cap_mat=MAT['rings'])
    o.location.z = R
    t = bpy.data.textures.new('lc', 'CLOUDS'); t.noise_scale = 0.5
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.05; d.mid_level = 0.5
    # kırık dal çıkıntıları
    tube([(-1.6, 0.05, R * 1.7), (-1.75, 0.0, R * 2.5), (-1.95, -0.05, R * 2.9)], 0.11, 0.05, MAT['bark2'])
    tube([(1.9, -0.25, R * 1.5), (2.1, -0.6, R * 1.9)], 0.09, 0.04, MAT['bark2'])
    # oyuklar
    knot_hole((-0.55, -R * 0.98, R * 1.05), 0.1)
    knot_hole((2.95, -R * 0.97, R * 0.9), 0.075)
    # ağaç mantarları (önde) ve şapkalı mantar kümeleri (üstte)
    bracket((-2.35, -R * 0.85, R * 1.25), 0.17)
    bracket((0.95, -R * 0.9, R * 0.95), 0.13, 2)
    for (x, h, r) in ((2.55, 0.16, 0.14), (2.75, 0.11, 0.1), (2.4, 0.09, 0.08)):
        mushroom((x, -R * 0.55, R * 1.8), h, r, MAT['cap'], MAT['stem'])
    for (x, h, r) in ((-1.05, 0.2, 0.13), (-0.88, 0.13, 0.09), (-1.2, 0.1, 0.07)):
        mushroom((x, -R * 0.5, R * 1.82), h, r, MAT['cap2'], MAT['stem'])
    # yosun öbekleri
    for (x, s_) in ((-2.8, 0.2), (-0.2, 0.17), (0.4, 0.15), (1.6, 0.2), (3.0, 0.16)):
        moss_clump((x, -0.08, R * 1.95), s_)
    # sarmaşık yaprakları
    for k in range(26):
        x = random.uniform(-3.0, -1.7) if k < 14 else random.uniform(0.2, 1.4)
        a = random.uniform(math.radians(200), math.radians(340))
        loc = (x, math.cos(a) * R * 1.02, R + math.sin(a) * -R * 1.02)
        leaf(loc, 0.09, random.choice([MAT['leaf'], MAT['leaf2']]), (random.uniform(0, 3), random.uniform(0, 3), random.uniform(0, 3)))
    grass_tufts([(-3.2, -0.45), (3.25, -0.45), (0.0, -0.5), (-1.5, -0.5), (1.9, -0.55)], 0.35)
    fern((-3.35, -0.2, 0.0), 0.65, 3)
    fern((3.4, -0.2, 0.0), 0.6, 3)
    flower((-1.75, -0.6, 0.22), 0.07, MAT['petal'], MAT['beeh'])
    flower((2.2, -0.62, 0.25), 0.07, MAT['petal2'], MAT['beeh'])


def build_branch():
    random.seed(11)
    H, W = 2.25, 3.1
    LEAVES = [MAT['leaf'], MAT['leaf2'], MAT['leaf3']]
    for sx in (-1, 1):
        x = sx * W
        o = tube([(x, 0, H * i / 11 - 0.05) for i in range(12)], 0.32, 0.27, MAT['bark'], verts=32,
                 rfun=lambda t: 1 + 0.25 * max(0, 0.25 - t) * 4)
        t = bpy.data.textures.new('pc', 'CLOUDS'); t.noise_scale = 0.4
        d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.06
        for k in range(4):
            a = k * math.pi / 2 + 0.4
            tube([(x + math.cos(a) * 0.2, math.sin(a) * 0.2, 0.35),
                  (x + math.cos(a) * 0.45, math.sin(a) * 0.45, 0.05)], 0.12, 0.05, MAT['bark2'])
        # direğe sarılan sarmaşık
        for k in range(16):
            tz = 0.2 + k * 0.12; a = k * 0.9 + (0 if sx < 0 else 1.5)
            leaf((x + math.cos(a) * 0.3, math.sin(a) * 0.3 - 0.02, tz), random.uniform(0.07, 0.1), random.choice(LEAVES),
                 (random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), a + math.pi / 2))
        knot_hole((x + sx * -0.05, -0.3, 1.0), 0.07)
    bracket((-W + 0.22, -0.28, 1.45), 0.12, 3)
    pts = [(-W - 0.35, 0, H + 0.05), (-W * 0.5, 0.02, H + 0.14), (0, 0, H + 0.18), (W * 0.5, -0.02, H + 0.13), (W + 0.35, 0, H + 0.04)]
    tube(pts, 0.34, 0.3, MAT['barkx'], verts=28, cap_mat=MAT['rings'])
    # sarkan sarmaşıklar (gür)
    for i in range(22):
        x = -W + 0.35 + i * (2 * W - 0.7) / 21 + random.uniform(-0.08, 0.08)
        top = H + 0.05
        Ln = random.uniform(0.35, 1.0)
        pts = [(x, -0.05, top), (x + random.uniform(-0.06, 0.06), -0.1, top - Ln * 0.5), (x + random.uniform(-0.08, 0.08), -0.12, top - Ln)]
        tube(pts, 0.02, 0.01, MAT['vine'], verts=6)
        nleaf = int(5 + Ln * 8)
        for k in range(nleaf):
            f = (k + 0.5) / nleaf
            px = pts[0][0] + (pts[2][0] - pts[0][0]) * f
            pz = top - Ln * f
            leaf((px + random.uniform(-0.05, 0.05), -0.15, pz), random.uniform(0.06, 0.1), random.choice(LEAVES),
                 (math.pi + random.uniform(-0.6, 0.6), random.uniform(-0.8, 0.8), random.uniform(-0.6, 0.6)))
        if i % 3 == 1:  # küçük beyaz çiçek
            ellipsoid((pts[2][0], -0.17, top - Ln - 0.02), (0.045, 0.03, 0.045), MAT['petal'])
            ellipsoid((pts[2][0], -0.2, top - Ln - 0.02), (0.018, 0.012, 0.018), MAT['beeh'])
    # dalın üstünde yaprak kümeleri ve yosun
    for k in range(34):
        x = random.uniform(-W + 0.1, W - 0.1)
        a = random.uniform(math.radians(200), math.radians(300))
        leaf((x, math.cos(a) * 0.34, H + 0.15 - math.sin(a) * 0.34), random.uniform(0.08, 0.12), random.choice(LEAVES),
             (math.radians(100) + random.uniform(-0.3, 0.3), random.uniform(-0.4, 0.4), random.uniform(-0.5, 0.5)))
    for (x, s_) in ((-2.2, 0.2), (-0.6, 0.16), (0.9, 0.19), (2.4, 0.17)):
        moss_clump((x, -0.06, H + 0.48), s_)
    grass_tufts([(-W, -0.4), (W, -0.4), (-W + 0.5, -0.5), (W - 0.5, -0.5)], 0.4)
    fern((-W - 0.45, -0.25, 0.0), 0.6, 3)
    fern((W + 0.45, -0.25, 0.0), 0.6, 3)


def jar_r(z):
    # kavanoz yarıçapı (etiket bölgesinde etiket kalınlığı dahil)
    if 0.31 <= z <= 0.53:
        return 0.538
    if z > 0.72:
        return max(0.4, 0.53 - (z - 0.72) * 0.45)
    return 0.53

def build_honey():
    # kavanoz profili döndürülerek (screw) oluşturulur
    prof = [(0.0, 0.0), (0.4, 0.0), (0.5, 0.06), (0.53, 0.25), (0.53, 0.72), (0.48, 0.86), (0.39, 0.93), (0.39, 1.02)]
    def lathe(points, m, name, steps=64):
        me = bpy.data.meshes.new(name)
        verts = [(r, 0, z) for r, z in points]
        edges = [(i, i + 1) for i in range(len(points) - 1)]
        me.from_pydata(verts, edges, []); o = link_mesh(name, me)
        sc = o.modifiers.new('sc', 'SCREW'); sc.steps = steps; sc.render_steps = steps; sc.use_merge_vertices = True
        sb = o.modifiers.new('sb', 'SUBSURF'); sb.levels = 2; sb.render_levels = 2
        o.data.materials.append(m)
        bake(o); smooth(o)
        return o
    lathe(prof, MAT['honey'], 'jar')
    # kapak + bez örtü
    cyl((0, 0, 1.05), 0.42, 0.12, MAT['lid'])
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=64, y_segments=64, size=0.72)
    me = bpy.data.meshes.new('cloth'); bm.to_mesh(me); bm.free()
    cl = link_mesh('cloth', me)
    for v in cl.data.vertices:
        x, y = v.co.x, v.co.y
        r = math.hypot(x, y); a = math.atan2(y, x)
        u = max(0.0, min(r, 0.78) - 0.43)
        if u <= 0:
            z = 1.13 + 0.015 * (1 - r / 0.43); s_ = r
        elif u <= 0.12:  # ipe doğru büzülme
            z = 1.13 - u * 1.25; s_ = 0.43 + u * 0.12
        else:  # ipin altında dalgalı etek
            k = (u - 0.12) / 0.23
            z = 0.98 - (u - 0.12) * 0.9
            s_ = 0.444 + (u - 0.12) * 0.6 + 0.03 * math.sin(a * 9) * k
        if r > 0.78:
            z -= (r - 0.78) * 0.9
            s_ += (r - 0.78) * 0.2
        v.co.x, v.co.y, v.co.z = math.cos(a) * s_, math.sin(a) * s_, z
    so = cl.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.015
    cl.data.materials.append(MAT['cloth']); bake(cl); smooth(cl)
    # ip
    bpy.ops.mesh.primitive_torus_add(major_radius=0.452, minor_radius=0.03, location=(0, 0, 0.98))
    tw = bpy.context.active_object; tw.data.materials.append(MAT['twine']); smooth(tw)
    tube([(0.1, -0.45, 0.98), (0.17, -0.56, 0.88), (0.21, -0.6, 0.74)], 0.02, 0.016, MAT['twine'], verts=6)
    tube([(0.1, -0.45, 0.98), (0.03, -0.56, 0.86), (-0.01, -0.6, 0.7)], 0.02, 0.016, MAT['twine'], verts=6)
    # etiket: krem şerit + petek altıgeni
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.537, depth=0.22, location=(0, 0, 0.42))
    lb = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(lb.data)
    for f in list(bm.faces):  # yalnızca ön yarı kalsın
        c = f.calc_center_median()
        if c.y > -0.12 or abs(f.normal.z) > 0.5:
            bm.faces.remove(f)
    bm.to_mesh(lb.data); bm.free()
    lb.data.materials.append(MAT['label']); smooth(lb)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.13, depth=0.03, location=(0, -0.548, 0.42),
                                        rotation=(math.radians(90), 0, 0))
    hx = bpy.context.active_object; hx.data.materials.append(MAT['hex'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.158, depth=0.02, location=(0, -0.542, 0.42),
                                        rotation=(math.radians(90), 0, 0))
    hb = bpy.context.active_object; hb.data.materials.append(MAT['hexb'])
    # bezin altından süzülen bal damlaları
    def drip(x, z0, z1, r):
        n = 8; pts = []
        for i in range(n):
            t = i / (n - 1); z = z0 + (z1 - z0) * t
            rr = jar_r(z) + 0.012
            a = math.atan2(-0.55, x)
            pts.append((math.cos(a) * rr * (1 if x >= 0 else 1), -abs(math.sin(a) * rr), z))
        tube(pts, r, r * 0.8, MAT['honey'], verts=14, rfun=lambda t: 1.0 - 0.3 * t)
        x2, y2, z2 = pts[-1]
        ellipsoid((x2, y2 - 0.005, z2 - r * 0.6), (r * 1.25, r * 0.8, r * 1.5), MAT['honey'])
    drip(-0.2, 0.84, 0.4, 0.05)
    drip(0.33, 0.83, 0.58, 0.04)
    drip(0.06, 0.82, 0.7, 0.03)
    # parıltılar
    sparkle((0.47, -0.62, 0.62), 0.09)
    sparkle((-0.42, -0.62, 0.22), 0.06)
    sparkle((0.36, -0.62, 0.15), 0.045)
    # kapağın üstüne konmuş küçük arı
    bee((0.18, -0.05, 1.2), -150, 0, 21, scale=0.42)


# ---------------------------------------------------------------- güç artırıcılar ve arılar
def extrude_outline(pts2d, depth, m, y=0.0, bevel=0.03):
    # XZ düzleminde (kameraya bakan) çizilmiş anahattan kalınlıklı rozet
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, z in pts2d]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    nv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=nv, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('badge'); bm.to_mesh(me); bm.free()
    o = link_mesh('badge', me)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 4; bv.limit_method = 'ANGLE'
    bv.angle_limit = math.radians(40)
    o.data.materials.append(m); bake(o); smooth(o)
    return o

def shield_outline(sc):
    pts = []
    for i in range(9):  # üst kenar hafif kavisli
        x = -0.5 + i / 8
        pts.append((x * sc, (0.56 + 0.04 * math.cos(x * math.pi)) * sc))
    for i in range(1, 17):  # sağ kenar aşağı, sonra uca kıvrılır
        t = i / 16
        x = 0.5 * (1 - t ** 2.2)
        z = 0.56 - t * 1.2
        pts.append((x * sc, z * sc))
    right = pts[9:]
    for x, z in reversed(right[:-1]):
        pts.append((-x, z))
    return pts

def build_pu_shield():
    extrude_outline(shield_outline(1.0), 0.14, MAT['gold'], y=0.0, bevel=0.04)
    extrude_outline(shield_outline(0.8), 0.14, MAT['blue'], y=-0.06, bevel=0.035)
    # pati izi arması
    ellipsoid((0, -0.1, -0.12), (0.17, 0.05, 0.14), MAT['cream'])
    for (x, z, s_) in ((-0.17, 0.08, 0.065), (-0.06, 0.16, 0.07), (0.06, 0.16, 0.07), (0.17, 0.08, 0.065)):
        ellipsoid((x, -0.1, z), (s_, 0.04, s_ * 1.2), MAT['cream'])

def build_pu_magnet():
    bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.15, major_segments=48, minor_segments=20)
    o = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.001], context='VERTS')
    bm.to_mesh(o.data); bm.free()
    o.rotation_euler = (math.radians(90), 0, 0)  # yay yukarıda, kameraya bakar
    o.data.materials.append(MAT['red']); smooth(o)
    for sx in (-1, 1):
        cyl((sx * 0.36, 0, -0.17), 0.15, 0.34, MAT['red'], verts=32)
        cyl((sx * 0.36, 0, -0.43), 0.152, 0.18, MAT['silver'], verts=32)
    # parlak şerit
    bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.03, major_segments=48, minor_segments=8,
                                     location=(0, -0.13, 0.0))
    h = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(h.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < 0.12], context='VERTS')
    bm.to_mesh(h.data); bm.free()
    h.rotation_euler = (math.radians(90), 0, 0); h.data.materials.append(MAT['shine']); smooth(h)
    for o2 in bpy.context.scene.objects:
        if o2.type == 'MESH':
            o2.rotation_euler.y += math.radians(-30)
            x, z = o2.location.x, o2.location.z
            a = math.radians(30)
            o2.location.x, o2.location.z = x * math.cos(a) - z * math.sin(a), x * math.sin(a) + z * math.cos(a)

def build_pu_x2():
    cyl((0, 0, 0), 0.56, 0.14, MAT['gold'], rot=(math.radians(90), 0, 0), verts=64)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.035, major_segments=64, location=(0, -0.07, 0),
                                     rotation=(math.radians(90), 0, 0))
    r = bpy.context.active_object; r.data.materials.append(MAT['gold2']); smooth(r)
    bpy.ops.object.text_add(location=(0, -0.075, -0.2), rotation=(math.radians(90), 0, 0))
    t = bpy.context.active_object
    t.data.body = 'x2'; t.data.align_x = 'CENTER'; t.data.size = 0.62
    t.data.extrude = 0.045; t.data.bevel_depth = 0.012; t.data.bevel_resolution = 3
    t.data.materials.append(MAT['red'])

def bee(loc, yaw, flap, seed, scale=1.0):
    random.seed(seed)
    x, y, z = loc
    parts = []
    body = ellipsoid((0, 0, 0), (0.17, 0.25, 0.17), MAT['bee'])
    head = ellipsoid((0, 0.27, 0.03), (0.13, 0.12, 0.13), MAT['beeh'])
    parts += [body, head]
    for sx in (-1, 1):
        parts.append(ellipsoid((sx * 0.065, 0.36, 0.07), (0.035, 0.03, 0.045), MAT['eye']))
        parts.append(ellipsoid((sx * 0.07, 0.385, 0.09), (0.012, 0.01, 0.012), MAT['shine']))
        parts.append(tube([(sx * 0.04, 0.32, 0.14), (sx * 0.08, 0.38, 0.26), (sx * 0.12, 0.42, 0.3)], 0.012, 0.008, MAT['eye'], verts=6))
        parts.append(ellipsoid((sx * 0.12, 0.42, 0.3), (0.025, 0.025, 0.025), MAT['eye']))
        a = math.radians(55 if flap == 0 else -10) * sx
        w = ellipsoid((sx * 0.17, -0.02, 0.15), (0.19, 0.08, 0.012), MAT['wing'], rot=(0, a, math.radians(-15) * sx))
        parts.append(w)
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.05, depth=0.12, location=(0, -0.29, -0.01),
                                    rotation=(math.radians(90), 0, 0))
    st = bpy.context.active_object; st.data.materials.append(MAT['eye']); parts.append(st)
    # hepsini tek boşluğa bağla ve konumlandır
    bpy.ops.object.empty_add(location=(x, y, z)); e = bpy.context.active_object
    e.rotation_euler = (math.radians(random.uniform(-10, 10)), 0, math.radians(yaw)); e.scale = (scale, scale, scale)
    for p_ in parts:
        p_.parent = e

def build_bees(flap):
    for i, (x, z, yaw) in enumerate(((-1.25, 0.25, -35), (-0.6, 0.62, 20), (0.05, 0.18, 160), (0.7, 0.58, -150), (1.3, 0.22, 40))):
        bee((x, 0.0, z), yaw, (flap + i) % 2, i + 3)

def build_bee1(flap):
    # şerit değiştiren tek arı: ayıya doğru uçuyor, hafif yan dönük
    for n in MAT['bee'].node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED' and 'Sheen Weight' in n.inputs:
            n.inputs['Sheen Weight'].default_value = 0.1   # yakından çizgiler koyu görünsün
    bee((0.0, 0.0, 0.0), 145, flap, 7, 2.0)

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fonts', 'Fredoka-TR.ttf')

def build_ltr(ch):
    # B-A-L harfi: kalın, bal renginde 3D harf, kahve kenar; altında küçük parıltılı halka
    bpy.ops.object.text_add(location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
    t = bpy.context.active_object
    t.data.body = ch
    try:
        f = bpy.data.fonts.load(FONT)
        t.data.font = f
        t.data.font_bold = f
    except Exception as e:
        print('font', e)
    t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
    t.data.extrude = 0.16; t.data.bevel_depth = 0.06; t.data.bevel_resolution = 4
    t.data.size = 1.3
    t.data.materials.append(MAT['hex'])
    sparkle((0.42, -0.25, 0.45), 0.12)

def build_gold():
    # nadir altın petek: yedi altıgen gözlü parlak altın petek parçası
    for i, (x, z) in enumerate([(0, 0)] + [(0.53 * math.cos(math.radians(60 * k)), 0.53 * math.sin(math.radians(60 * k))) for k in range(6)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.3, depth=0.28, location=(x, 0, z), rotation=(math.radians(90), 0, 0))
        c = bpy.context.active_object; c.data.materials.append(MAT['hex'])
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.22, depth=0.1, location=(x, -0.11, z), rotation=(math.radians(90), 0, 0))
        h = bpy.context.active_object; h.data.materials.append(MAT['honey'])
    for k, (x, z, sz) in enumerate([(0.75, 0.6, 0.16), (-0.7, -0.5, 0.11), (0.1, 0.85, 0.09)]):
        sparkle((x, -0.3, z), sz)

def water_mat():
    # dere suyu: koyu turkuaz, dalgacık kabartması, parlak
    m, nt, p = principled('water')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7.0; nz.inputs['Detail'].default_value = 6
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 3.0, 1.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    col = ramp(nt, nz.outputs['Fac'], [(0.35, (0.01, 0.07, 0.1)), (0.6, (0.02, 0.16, 0.2)), (0.78, (0.35, 0.6, 0.62))])
    nt.links.new(col.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.08
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35
    nt.links.new(nz.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def build_stream():
    # dere: tüm yolu keser, yalnız orta şeritte tahta köprü var
    random.seed(19)
    L, D = 6.6, 1.5
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.04))
    w = bpy.context.active_object; w.scale = (L, D, 1); w.data.materials.append(MAT['water'])
    # çamurlu kıyılar ve kıyı taşları (önde ve arkada)
    for yb in (-D / 2, D / 2):
        for xs in (-1, 1):   # köprünün altında kıyı yok, kalaslar kıyıya basar
            bpy.ops.mesh.primitive_cube_add(size=1, location=(xs * (L / 4 + 0.45), yb, 0.02))
            b = bpy.context.active_object; b.scale = (L / 2 - 0.9, 0.3, 0.05); b.data.materials.append(MAT['mud'])
        x = -L / 2 + 0.15
        while x < L / 2 - 0.1:
            r = random.uniform(0.09, 0.17)
            if abs(x) < 1.0:
                x += r * 1.7
                continue
            ellipsoid((x, yb + random.uniform(-0.08, 0.08), r * 0.45), (r, r * 0.85, r * 0.6), MAT['stone'],
                      rot=(0, 0, random.uniform(0, 3)), seg=12)
            x += r * 1.7
    # suda birkaç taş ve köpük
    for (x, y) in ((-2.6, 0.2), (-1.7, -0.3), (2.0, 0.25), (2.9, -0.2), (-2.9, -0.35)):
        ellipsoid((x, y, 0.05), (0.16, 0.12, 0.1), MAT['stone'], seg=12)
        ellipsoid((x - 0.05, y - 0.13, 0.045), (0.2, 0.05, 0.01), MAT['foam'], seg=12)
    # köprü: orta şerit, kalaslar, iki yan kiriş, babalar ve halat korkuluk
    BW = 1.8
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(side * BW / 2, 0, 0.16))
        k = bpy.context.active_object; k.scale = (0.12, D + 0.5, 0.12); k.data.materials.append(MAT['bark2'])
    n = 9
    for i in range(n):
        y = -(D + 0.4) / 2 + (D + 0.4) * i / (n - 1)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(random.uniform(-0.03, 0.03), y, 0.25))
        pl = bpy.context.active_object; pl.scale = (BW + 0.15, 0.19, 0.06)
        pl.rotation_euler = (0, random.uniform(-0.03, 0.03), random.uniform(-0.04, 0.04))
        pl.data.materials.append(MAT['plank'])
    for side in (-1, 1):
        posts = []
        for y in (-(D + 0.4) / 2, 0.0, (D + 0.4) / 2):
            cyl((side * (BW / 2 + 0.05), y, 0.5), 0.07, 0.75, MAT['bark2'])
            posts.append((side * (BW / 2 + 0.05), y, 0.82))
        tube([posts[0], (posts[0][0], -0.4, 0.74), posts[1], (posts[1][0], 0.4, 0.74), posts[2]], 0.025, 0.025, MAT['twine'])
    grass_tufts([(-3.2, -0.95), (3.2, -0.95), (-1.3, -0.95), (1.3, -0.95), (0.0, 0.95), (-2.2, 0.95), (2.4, 0.95)], 0.3)
    fern((-3.35, 0.9, 0.0), 0.55, 3)
    fern((3.35, 0.9, 0.0), 0.5, 3)


BUILD = {
    'rock': (build_rock, (800, 800), (0, 0, 0.9), 3.4),
    'log': (build_log, (1800, 560), (0, 0, 0.45), -7.4),
    'stream': (build_stream, (1800, 640), (0, 0, 0.2), -7.4),
    'branch': (build_branch, (1700, 900), (0, 0, 1.3), -7.6),
    'honey': (build_honey, (700, 760), (0, 0, 0.6), 1.65),
    'pu_shield': (build_pu_shield, (600, 600), (0, 0, 0.0), 1.5),
    'pu_magnet': (build_pu_magnet, (600, 600), (0, 0, -0.05), 1.5),
    'pu_x2': (build_pu_x2, (600, 600), (0, 0, 0.0), 1.4),
    'bees_0': (lambda: build_bees(0), (1200, 520), (0, 0, 0.4), 3.4),
    'bees_1': (lambda: build_bees(1), (1200, 520), (0, 0, 0.4), 3.4),
    'ltr_b': (lambda: build_ltr('B'), (600, 600), (0, 0, 0.0), 1.9),
    'ltr_a': (lambda: build_ltr('A'), (600, 600), (0, 0, 0.0), 1.9),
    'ltr_l': (lambda: build_ltr('L'), (600, 600), (0, 0, 0.0), 1.9),
    'gold': (build_gold, (600, 600), (0, 0, 0.0), 1.9),
    'bee_0': (lambda: build_bee1(0), (640, 640), (0, 0, 0.05), 1.9),
    'bee_1': (lambda: build_bee1(1), (640, 640), (0, 0, 0.05), 1.9),
}

for name in PROPS:
    fn, res, target, ortho = BUILD[name]
    reset(res)
    LEAF_MESH.clear()  # fabrika ayarına dönünce eski yaprak ağları silinir
    MAT = {
        'stone': stone_mat(),
        'water': water_mat(),
        'mud': simple('mud', (0.22, 0.15, 0.08), 0.9),
        'plank': bark_mat('plank', moss=False, axis='x'),
        'foam': simple('foam', (0.9, 0.95, 0.95), 0.4),
        'bark': bark_mat('bark'),
        'barkx': bark_mat('barkx', axis='x'),
        'bark2': bark_mat('bark2', moss=False),
        'rings': rings_mat(),
        'leaf': leaf_mat('leaf', (0.16, 0.5, 0.08)),
        'leaf2': leaf_mat('leaf2', (0.3, 0.62, 0.1)),
        'leaf3': leaf_mat('leaf3', (0.1, 0.38, 0.07)),
        'vine': simple('vine', (0.18, 0.3, 0.07), 0.6),
        'grass': leaf_mat('grass', (0.22, 0.55, 0.08)),
        'grass2': leaf_mat('grass2', (0.35, 0.65, 0.12)),
        'cap': simple('cap', (0.78, 0.32, 0.08), 0.45, coat=0.3),
        'stem': simple('stem', (0.93, 0.87, 0.74), 0.6),
        'spot': simple('spot', (0.98, 0.92, 0.8), 0.6),
        'glass': glass_mat(),
        'honey': honey_mat(),
        'lid': simple('lid', (0.85, 0.65, 0.2), 0.3, metal=1.0),
        'cloth': gingham_mat(),
        'twine': simple('twine', (0.72, 0.56, 0.32), 0.85),
        'label': simple('label', (0.86, 0.7, 0.45), 0.75),
        'hex': simple('hex', (1.0, 0.68, 0.0), 0.35, coat=0.5),
        'hexb': simple('hexb', (0.45, 0.22, 0.04), 0.6),
        'gold': simple('gold', (1.0, 0.72, 0.18), 0.25, metal=1.0),
        'gold2': simple('gold2', (1.0, 0.82, 0.35), 0.2, metal=1.0),
        'blue': simple('blue', (0.05, 0.35, 0.95), 0.25, coat=0.8),
        'cream': simple('cream', (0.98, 0.95, 0.88), 0.4, coat=0.4),
        'red': simple('red', (0.85, 0.05, 0.04), 0.3, coat=0.7),
        'silver': simple('silver', (0.85, 0.87, 0.9), 0.2, metal=1.0),
        'shine': simple('shine', (1, 1, 1), 0.1),
        'eye': simple('eye', (0.03, 0.02, 0.015), 0.15, coat=0.5),
        'bee': bee_mat(),
        'beeh': simple('beeh', (1.0, 0.72, 0.08), 0.45),
        'wing': wing_mat(),
        'moss': moss_mat(),
        'fung': simple('fung', (0.5, 0.3, 0.13), 0.6),
        'fung2': simple('fung2', (0.72, 0.52, 0.28), 0.6),
        'hole': simple('hole', (0.03, 0.018, 0.01), 0.9),
        'cap2': simple('cap2', (0.8, 0.07, 0.05), 0.4, coat=0.4),
        'petal': simple('petal', (0.97, 0.96, 0.93), 0.5),
        'petal2': simple('petal2', (0.75, 0.55, 0.95), 0.5),
        'glow': glow_mat(),
    }
    fn()
    camera_and_lights(target, ortho)
    bpy.context.scene.render.filepath = os.path.join(OUT, '%s.png' % name)
    bpy.ops.render.render(write_still=True)
    print('RENDERED', name)
