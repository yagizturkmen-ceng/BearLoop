# BearLoop - 3D dünya arka planları (sabah / sonbahar / gece), Blender bpy, Cycles CPU
# Kamera oyunun perspektifiyle eşleşir: logic/core.js'deki yAt/scaleAt gerçek bir perspektife
# karşılık gelir (kaybolma noktası y=101.3, z=1'de şerit aralığı 105 px). Yol, oyunun z=0
# noktasında (y=150) bir tepenin ardında kaybolur; nesneler tepeden çıkar.
# Kullanım: python world.py --out DIR [--biomes a,b,c] [--samples 48] [--res 932]
import bpy, math, sys, os, random
from mathutils import Vector

def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default

OUT = arg('--out', '/tmp/world')
BIOMES = arg('--biomes', 'a,b,c').split(',')
SAMPLES = int(arg('--samples', '48'))
RES = int(arg('--res', '932'))
os.makedirs(OUT, exist_ok=True)

# oyunun perspektifi (şerit genişliği = 1 birim)
VP_Y = 150 - 0.18 * 222 / 0.82          # gerçek ufuk (kaybolma noktası) ~101.3 px
CAM_H = (372 - VP_Y) / 105.0            # kamera yüksekliği ~2.58
LENS = 30.0
F_PX = LENS / 36.0 * 466
D1 = F_PX / 105.0                       # z=1 mesafesi
CREST = D1 / 0.18                       # z=0 mesafesi: tepe
ROAD_W = 1.85
import os
EXPO = float(os.environ.get('EXPO', '0'))
FOGK = float(os.environ.get('FOGK', '4'))
VT = os.environ.get('VT', 'Standard')

PAL = {
    'a': dict(sky_top=(0.18, 0.42, 0.85), sky_hor=(0.78, 0.86, 0.95), fog=(0.72, 0.82, 0.92), sun=(1.0, 0.95, 0.85),
              sun_e=4.0, sun_dir=(-0.5, 1.0, -0.55), grass=(0.20, 0.42, 0.10), grass2=(0.35, 0.55, 0.14),
              dirt=(0.42, 0.28, 0.16), mount=(0.35, 0.45, 0.60), tree='pine', leaf=(0.10, 0.30, 0.12),
              world_e=0.9, disc=(1.0, 0.95, 0.7), disc_pos=(18, 260, 55), clouds=0.55, stars=0),
    'b': dict(sky_top=(0.30, 0.25, 0.55), sky_hor=(1.0, 0.62, 0.35), fog=(0.95, 0.65, 0.45), sun=(1.0, 0.70, 0.45),
              sun_e=3.2, sun_dir=(-0.6, 1.0, -0.28), grass=(0.42, 0.40, 0.12), grass2=(0.62, 0.48, 0.14),
              dirt=(0.45, 0.28, 0.15), mount=(0.55, 0.38, 0.45), tree='round', leaf=(0.85, 0.35, 0.06),
              world_e=0.8, disc=(1.0, 0.75, 0.4), disc_pos=(-30, 260, 22), clouds=0.45, stars=0),
    'c': dict(sky_top=(0.01, 0.015, 0.06), sky_hor=(0.08, 0.10, 0.28), fog=(0.06, 0.08, 0.20), sun=(0.55, 0.65, 1.0),
              sun_e=1.8, sun_dir=(0.5, 1.0, -0.6), grass=(0.05, 0.14, 0.09), grass2=(0.08, 0.20, 0.11),
              dirt=(0.36, 0.27, 0.21), mount=(0.07, 0.08, 0.18), tree='pine', leaf=(0.03, 0.12, 0.08),
              world_e=0.5, disc=(0.95, 0.95, 0.85), disc_pos=(60, 260, 80), clouds=0.15, stars=1),
    # kış: karlı orman, soluk mavi gökyüzü
    'd': dict(sky_top=(0.22, 0.40, 0.75), sky_hor=(0.80, 0.86, 0.95), fog=(0.78, 0.84, 0.93), sun=(1.0, 0.94, 0.86),
              sun_e=2.4, sun_dir=(-0.45, 1.0, -0.40), grass=(0.70, 0.76, 0.86), grass2=(0.90, 0.93, 0.98),
              dirt=(0.46, 0.36, 0.28), mount=(0.78, 0.84, 0.94), tree='pine', leaf=(0.07, 0.22, 0.13),
              world_e=0.7, disc=(1.0, 0.97, 0.85), disc_pos=(25, 260, 40), clouds=0.6, stars=0, snow=1),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.render.resolution_x = sc.render.resolution_y = RES
    sc.render.image_settings.file_format = 'PNG'
    try:
        sc.view_settings.view_transform = VT
        sc.view_settings.look = 'AgX - Punchy' if VT == 'AgX' else 'Medium High Contrast'
    except Exception:
        sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = EXPO
    return sc

# ---------------------------------------------------------------- malzemeler
FOG = {}
def node(nt, kind, loc=None):
    n = nt.nodes.new(kind)
    return n

def fogged(m, shader_out):
    # uzaklaştıkça sis rengine karışır (atmosfer)
    nt = m.node_tree
    cam = node(nt, 'ShaderNodeCameraData')
    div = node(nt, 'ShaderNodeMath'); div.operation = 'DIVIDE'
    nt.links.new(cam.outputs['View Distance'], div.inputs[0]); div.inputs[1].default_value = FOG['dist']
    ex = node(nt, 'ShaderNodeMath'); ex.operation = 'EXPONENT'
    neg = node(nt, 'ShaderNodeMath'); neg.operation = 'MULTIPLY'; neg.inputs[1].default_value = -1
    nt.links.new(div.outputs[0], neg.inputs[0]); nt.links.new(neg.outputs[0], ex.inputs[0])
    inv = node(nt, 'ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    nt.links.new(ex.outputs[0], inv.inputs[1])
    em = node(nt, 'ShaderNodeEmission'); em.inputs[0].default_value = FOG['color'] + (1,); em.inputs[1].default_value = FOG['e']
    mix = node(nt, 'ShaderNodeMixShader')
    nt.links.new(inv.outputs[0], mix.inputs[0]); nt.links.new(shader_out, mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    out = nt.nodes.get('Material Output')
    nt.links.new(mix.outputs[0], out.inputs['Surface'])

def mat_snowleaf(P):
    # karlı çam: yukarı bakan yüzler kar, yanlar ve altlar koyu yeşil
    m = bpy.data.materials.new('snowleaf'); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    geo = node(nt, 'ShaderNodeNewGeometry')
    sep = node(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sep.inputs[0])
    nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6
    add = node(nt, 'ShaderNodeMath'); add.operation = 'ADD'
    mul = node(nt, 'ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 0.35
    nt.links.new(nz.outputs['Fac'], mul.inputs[0])
    nt.links.new(sep.outputs['Z'], add.inputs[0]); nt.links.new(mul.outputs[0], add.inputs[1])
    rp = node(nt, 'ShaderNodeValToRGB'); rp.color_ramp.interpolation = 'CONSTANT'
    g = P['leaf']
    rp.color_ramp.elements[0].color = g + (1,); rp.color_ramp.elements[0].position = 0.0
    rp.color_ramp.elements[1].color = (0.9, 0.94, 1.0, 1); rp.color_ramp.elements[1].position = 0.7
    nt.links.new(add.outputs[0], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.8
    fogged(m, p.outputs[0])
    return m

def mat_noise(name, c1, c2, scale=4.0, rough=0.9, detail=6, bump=0.3, extra=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord')
    nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    rp = node(nt, 'ShaderNodeValToRGB')
    rp.color_ramp.elements[0].color = c1 + (1,); rp.color_ramp.elements[1].color = c2 + (1,)
    nt.links.new(nz.outputs['Fac'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    bm = node(nt, 'ShaderNodeBump'); bm.inputs['Strength'].default_value = bump
    nt.links.new(nz.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], p.inputs['Normal'])
    fogged(m, p.outputs[0])
    return m

def mat_emit(name, rgb, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    e = node(nt, 'ShaderNodeEmission'); e.inputs[0].default_value = rgb + (1,); e.inputs[1].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m

def mat_flat(name, rgb, rough=0.8, fog=True):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb + (1,); p.inputs['Roughness'].default_value = rough
    if fog:
        fogged(m, p.outputs[0])
    return m

def mat_blade(P):
    # ot teli: dibi koyu, ucu açık; tel başına rastgele ton
    m = bpy.data.materials.new('blade'); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    hi = node(nt, 'ShaderNodeHairInfo')
    rp = node(nt, 'ShaderNodeValToRGB')
    g, g2 = P['grass'], P['grass2']
    rp.color_ramp.elements[0].color = (g[0] * 0.35, g[1] * 0.4, g[2] * 0.35, 1)
    rp.color_ramp.elements[1].color = tuple(min(1, c * 1.45) for c in g2) + (1,)
    nt.links.new(hi.outputs['Intercept'], rp.inputs['Fac'])
    rnd = node(nt, 'ShaderNodeValToRGB')
    rnd.color_ramp.elements[0].color = (0.85, 0.9, 0.7, 1); rnd.color_ramp.elements[1].color = (1.15, 1.05, 0.75, 1)
    nt.links.new(hi.outputs['Random'], rnd.inputs['Fac'])
    mx = node(nt, 'ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    nt.links.new(rp.outputs['Color'], mx.inputs[6]); nt.links.new(rnd.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.6
    fogged(m, p.outputs[0])
    return m

def mat_dirt(P):
    # yol: toprak, iki tekerlek izi, kenarlara doğru çimen karışımı
    m = bpy.data.materials.new('dirt'); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord')
    sep = node(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.0; nz.inputs['Detail'].default_value = 12
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    vo = node(nt, 'ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 14.0
    nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
    base = node(nt, 'ShaderNodeValToRGB')
    d = P['dirt']
    base.color_ramp.elements[0].color = (d[0] * 0.55, d[1] * 0.55, d[2] * 0.55, 1)
    base.color_ramp.elements[1].color = (min(1, d[0] * 1.35), min(1, d[1] * 1.3), min(1, d[2] * 1.25), 1)
    nt.links.new(nz.outputs['Fac'], base.inputs['Fac'])
    # kenar: |x| ROAD_W'ye yaklaştıkça çimen
    ab = node(nt, 'ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(sep.outputs['X'], ab.inputs[0])
    edge = node(nt, 'ShaderNodeMapRange'); edge.inputs[1].default_value = ROAD_W - 0.35; edge.inputs[2].default_value = ROAD_W
    nt.links.new(ab.outputs[0], edge.inputs[0])
    wob = node(nt, 'ShaderNodeMath'); wob.operation = 'MULTIPLY'; wob.inputs[1].default_value = 1.2
    nt.links.new(nz.outputs['Fac'], wob.inputs[0])
    e2 = node(nt, 'ShaderNodeMath'); e2.operation = 'MULTIPLY'; nt.links.new(edge.outputs[0], e2.inputs[0]); nt.links.new(wob.outputs[0], e2.inputs[1])
    mix = node(nt, 'ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(e2.outputs[0], mix.inputs[0]); nt.links.new(base.outputs['Color'], mix.inputs[6])
    mix.inputs[7].default_value = P['grass'] + (1,)
    # tekerlek izleri: x = ±0.95 civarı koyu
    tr = node(nt, 'ShaderNodeMapRange'); tr.inputs[1].default_value = 0.0; tr.inputs[2].default_value = 0.22
    sub = node(nt, 'ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = 0.95
    nt.links.new(ab.outputs[0], sub.inputs[0])
    ab2 = node(nt, 'ShaderNodeMath'); ab2.operation = 'ABSOLUTE'; nt.links.new(sub.outputs[0], ab2.inputs[0])
    nt.links.new(ab2.outputs[0], tr.inputs[0])
    dark = node(nt, 'ShaderNodeMix'); dark.data_type = 'RGBA'; dark.blend_type = 'MULTIPLY'
    inv = node(nt, 'ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    nt.links.new(tr.outputs[0], inv.inputs[1])
    k = node(nt, 'ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.35
    nt.links.new(inv.outputs[0], k.inputs[0])
    nt.links.new(k.outputs[0], dark.inputs[0]); nt.links.new(mix.outputs[2], dark.inputs[6])
    dark.inputs[7].default_value = (0.55, 0.45, 0.38, 1)
    nt.links.new(dark.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.95
    bm = node(nt, 'ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.8
    nt.links.new(vo.outputs['Distance'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], p.inputs['Normal'])
    fogged(m, p.outputs[0])
    return m

# ---------------------------------------------------------------- gökyüzü
def world(P):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = node(nt, 'ShaderNodeTexCoord')
    sep = node(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    rp = node(nt, 'ShaderNodeValToRGB')
    rp.color_ramp.elements[0].position = 0.0; rp.color_ramp.elements[0].color = P['sky_hor'] + (1,)
    rp.color_ramp.elements[1].position = 0.45; rp.color_ramp.elements[1].color = P['sky_top'] + (1,)
    nt.links.new(sep.outputs['Z'], rp.inputs['Fac'])
    col = rp.outputs['Color']
    if P['clouds'] > 0:
        nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 7
        mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 1.0, 4.0)
        nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs['Vector'])
        cr = node(nt, 'ShaderNodeMapRange'); cr.inputs[1].default_value = 0.55; cr.inputs[2].default_value = 0.75
        nt.links.new(nz.outputs['Fac'], cr.inputs[0])
        hm = node(nt, 'ShaderNodeMapRange'); hm.inputs[1].default_value = 0.02; hm.inputs[2].default_value = 0.12
        nt.links.new(sep.outputs['Z'], hm.inputs[0])
        k = node(nt, 'ShaderNodeMath'); k.operation = 'MULTIPLY'
        nt.links.new(cr.outputs[0], k.inputs[0]); nt.links.new(hm.outputs[0], k.inputs[1])
        k2 = node(nt, 'ShaderNodeMath'); k2.operation = 'MULTIPLY'; k2.inputs[1].default_value = P['clouds']
        nt.links.new(k.outputs[0], k2.inputs[0])
        mx = node(nt, 'ShaderNodeMix'); mx.data_type = 'RGBA'
        nt.links.new(k2.outputs[0], mx.inputs[0]); nt.links.new(col, mx.inputs[6])
        cc = tuple(min(1, c * 0.5 + 0.55) for c in P['sky_hor'])
        mx.inputs[7].default_value = cc + (1,)
        col = mx.outputs[2]
    if P['stars']:
        vo = node(nt, 'ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 140.0
        nt.links.new(tc.outputs['Generated'], vo.inputs['Vector'])
        st = node(nt, 'ShaderNodeMapRange'); st.inputs[1].default_value = 0.06; st.inputs[2].default_value = 0.0
        nt.links.new(vo.outputs['Distance'], st.inputs[0])
        rnd = node(nt, 'ShaderNodeMath'); rnd.operation = 'GREATER_THAN'; rnd.inputs[1].default_value = 0.82
        sepc = node(nt, 'ShaderNodeSeparateColor'); nt.links.new(vo.outputs['Color'], sepc.inputs[0])
        nt.links.new(sepc.outputs[0], rnd.inputs[0])
        k = node(nt, 'ShaderNodeMath'); k.operation = 'MULTIPLY'
        nt.links.new(st.outputs[0], k.inputs[0]); nt.links.new(rnd.outputs[0], k.inputs[1])
        hm = node(nt, 'ShaderNodeMapRange'); hm.inputs[1].default_value = 0.03; hm.inputs[2].default_value = 0.15
        nt.links.new(sep.outputs['Z'], hm.inputs[0])
        k3 = node(nt, 'ShaderNodeMath'); k3.operation = 'MULTIPLY'
        nt.links.new(k.outputs[0], k3.inputs[0]); nt.links.new(hm.outputs[0], k3.inputs[1])
        mx = node(nt, 'ShaderNodeMix'); mx.data_type = 'RGBA'
        nt.links.new(k3.outputs[0], mx.inputs[0]); nt.links.new(col, mx.inputs[6])
        mx.inputs[7].default_value = (1, 1, 0.9, 1)
        col = mx.outputs[2]
    nt.links.new(col, bg.inputs['Color'])
    bg.inputs['Strength'].default_value = P['world_e']

# ---------------------------------------------------------------- yardımcılar
def obj_from(me_name, verts, faces, m):
    me = bpy.data.meshes.new(me_name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(me_name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    return o

def terrain(x0, x1, y0, y1, nx, ny, hfun, m, name):
    verts = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; y = y0 + (y1 - y0) * j / ny
            verts.append((x, y, hfun(x, y)))
    faces = []
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    o = obj_from(name, verts, faces, m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o

def ground_h(x, y):
    # yol düz; tepe CREST'te, ardında yer alçalır; yol dışı hafif dalgalı
    h = 0.0
    if y > CREST:
        h -= ((y - CREST) / 9.0) ** 2 * 2.2
    ax = abs(x)
    if ax > ROAD_W + 0.3:
        k = min(1.0, (ax - ROAD_W - 0.3) / 3.0)
        h += k * (0.25 * math.sin(x * 0.7 + y * 0.3) + 0.18 * math.sin(y * 0.9 - x * 0.2) + 0.15)
        if ax > 8:
            h += (ax - 8) * 0.12
    return h

def cone(loc, r, h, m, seg=10):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    o = bpy.context.active_object; o.data.materials.append(m); return o

def pine(loc, size, mleaf, mtrunk, rng):
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.08 * size, depth=0.6 * size, location=(loc[0], loc[1], loc[2] + 0.3 * size))
    t = bpy.context.active_object; t.data.materials.append(mtrunk); parts.append(t)
    for k in range(4):
        r = (0.62 - k * 0.13) * size; h = (0.75 - k * 0.08) * size
        z = loc[2] + (0.35 + k * 0.42) * size
        c = cone((loc[0], loc[1], z), r, h, mleaf, seg=9)
        c.rotation_euler = (rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), rng.uniform(0, 6.28))
        parts.append(c)
    return parts

def round_tree(loc, size, mleaf, mtrunk, rng):
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.1 * size, depth=1.0 * size, location=(loc[0], loc[1], loc[2] + 0.5 * size))
    t = bpy.context.active_object; t.data.materials.append(mtrunk); parts.append(t)
    for k in range(5):
        off = Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(-0.15, 0.35))) * size
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rng.uniform(0.38, 0.52) * size,
                                              location=(loc[0] + off.x, loc[1] + off.y, loc[2] + 1.15 * size + off.z))
        s = bpy.context.active_object; s.data.materials.append(mleaf); parts.append(s)
    return parts

def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = name
    return o

# ---------------------------------------------------------------- sahne
def build(biome):
    P = PAL[biome]
    reset()
    FOG.update(color=P['fog'], dist=(55.0 if biome != 'c' else 45.0) * FOGK, e=P['world_e'] * 1.05)
    world(P)
    rng = random.Random(7)

    # kamera
    bpy.ops.object.camera_add(location=(0, 0, CAM_H), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.active_object; cam.data.lens = LENS; cam.data.sensor_width = 36
    cam.data.shift_y = -(233 - VP_Y) / 466.0
    cam.data.clip_end = 2000
    bpy.context.scene.camera = cam

    # ışık
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
    sun = bpy.context.active_object; sun.data.energy = P['sun_e']; sun.data.color = P['sun']; sun.data.angle = math.radians(3)
    sun.rotation_euler = Vector(P['sun_dir']).to_track_quat('-Z', 'Y').to_euler()

    # zemin: çimen ve yol
    mg = mat_noise('grass', P['grass'], P['grass2'], scale=1.6, detail=8, bump=0.4)
    terrain(-60, 60, 0.5, CREST + 30, 120, 90, lambda x, y: ground_h(x, y) - (0.06 if abs(x) < ROAD_W + 0.2 else 0.0), mg, 'field')
    md = mat_dirt(P)
    def road_h(x, y):
        ax = abs(x)
        rut = -0.055 * math.exp(-((ax - 0.95) / 0.17) ** 2)          # tekerlek izi çukuru
        hump = 0.025 * math.exp(-(x / 0.45) ** 2)                    # orta tümsek
        bumps = 0.008 * math.sin(x * 7.3 + y * 2.9) * math.sin(y * 5.1 - x * 3.7)
        edge = 0.0
        return ground_h(0, y) + 0.06 + rut + hump + bumps + edge
    road = terrain(-ROAD_W - 0.15, ROAD_W + 0.15, 0.5, CREST + 12, 80, 260, road_h, md, 'road')
    # çakıllar ve (sonbaharda) yapraklar: tek ağ içinde gerçek geometri
    mgrav = mat_noise('gravel', tuple(c * 0.9 for c in P['dirt']), tuple(min(1, c * 1.5 + 0.08) for c in P['dirt']), scale=9, bump=0.5)
    def pebbles(n, rmin, rmax, seed, flat, m, name, leaf=False):
        r = random.Random(seed); V = []; F = []
        for _ in range(n):
            x = r.uniform(-ROAD_W + 0.05, ROAD_W - 0.05); y = r.uniform(1.0, CREST - 0.5)
            if leaf and r.random() < 0.6:
                x = r.choice((-1, 1)) * r.uniform(ROAD_W - 0.5, ROAD_W - 0.05)   # kenarlarda birikir
            if not leaf and r.random() < 0.55:
                x = r.choice((-1, 1)) * (0.95 + r.gauss(0, 0.25))   # izlerde toplanır
            rad = r.uniform(rmin, rmax) * (1 + y / 10.0); z = road_h(x, y); a = r.uniform(0, 6.28)
            ca, sa = math.cos(a), math.sin(a); base = len(V)
            if leaf:
                k = 6
                V.append((x, y, z + 0.004))
                for i in range(k):
                    t = i * 6.283 / k; lx = math.cos(t) * rad; ly = math.sin(t) * rad * 0.55
                    V.append((x + lx * ca - ly * sa, y + lx * sa + ly * ca, z + 0.004 + r.uniform(0, 0.01)))
                for i in range(k):
                    F.append((base, base + 1 + i, base + 1 + (i + 1) % k))
            else:
                k = 6
                V.append((x, y, z + rad * flat))
                for i in range(k):
                    t = i * 6.283 / k + a; rr = rad * r.uniform(0.75, 1.15)
                    V.append((x + math.cos(t) * rr, y + math.sin(t) * rr * 0.85, z + rad * flat * 0.35))
                for i in range(k):
                    F.append((base, base + 1 + i, base + 1 + (i + 1) % k))
        return obj_from(name, V, F, m)
    pebbles(520, 0.016, 0.036, 11, 0.7, mgrav, 'gravel')
    if biome == 'b':
        mleafg = mat_noise('fallen', (0.75, 0.22, 0.04), (0.98, 0.62, 0.12), scale=5, bump=0.1)
        pebbles(260, 0.04, 0.07, 13, 0, mleafg, 'leaves', leaf=True)

    # kenar taşları, çakıllar
    mstone = mat_noise('stone', (0.35, 0.34, 0.33), (0.62, 0.6, 0.57), scale=6, bump=0.6)
    for side in (-1, 1):
        y = 1.0
        while y < CREST:
            x = side * (ROAD_W + rng.uniform(-0.05, 0.15))
            r = rng.uniform(0.05, 0.11)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, y, ground_h(x, y) + r * 0.4))
            s = bpy.context.active_object; s.data.materials.append(mstone)
            s.scale = (1.3, 1.0, 0.6)
            y += rng.uniform(0.45, 0.9) * (1 + y / 12.0)

    # çimen öbekleri ve çiçekler yol kenarında (parçacık saç)
    strip_l = terrain(-6.5, -ROAD_W - 0.1, 0.5, CREST, 20, 60, lambda x, y: ground_h(x, y) + 0.005, mg, 'strip_l')
    strip_r = terrain(ROAD_W + 0.1, 6.5, 0.5, CREST, 20, 60, lambda x, y: ground_h(x, y) + 0.005, mg, 'strip_r')
    mblade = mat_blade(P)
    for st in ((strip_l, strip_r) if not P.get('snow') else ()):
        st.data.materials.append(mblade)
        ps = st.modifiers.new('hair', 'PARTICLE_SYSTEM').particle_system.settings
        ps.type = 'HAIR'; ps.count = 14000; ps.hair_length = 0.07; ps.material = 2
        ps.child_type = 'INTERPOLATED'; ps.rendered_child_count = 10; ps.child_length = 1.0
        ps.child_length_threshold = 0.4; ps.clump_factor = 0.55; ps.roughness_2 = 0.08; ps.roughness_endpoint = 0.04
        ps.child_radius = 0.12
        for k, v in (('radius_scale', 0.02), ('root_radius', 0.6), ('tip_radius', 0.0)):
            try:
                setattr(ps, k, v)
            except Exception as e:
                print('hair', k, e)
        ps.use_advanced_hair = True
        ps.brownian_factor = 0.05
        ps.factor_random = 0.04
    flower_cols = [(1, 0.9, 0.95), (1.0, 0.85, 0.2), (0.75, 0.6, 1.0), (1.0, 0.45, 0.5)]
    if biome == 'c':
        flower_cols = [(0.6, 0.6, 0.8)]
    mf = [mat_flat('fl%d' % i, c, 0.6) for i, c in enumerate(flower_cols)]
    for _ in range(140 if not P.get('snow') else 0):
        side = rng.choice((-1, 1)); x = side * rng.uniform(ROAD_W + 0.25, 6.0); y = rng.uniform(1.0, CREST - 1)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.045, location=(x, y, ground_h(x, y) + 0.12))
        bpy.context.active_object.data.materials.append(rng.choice(mf))

    # orman: yanlarda ve tepenin ardında
    mtrunk = mat_noise('trunk', (0.18, 0.11, 0.06), (0.32, 0.2, 0.11), scale=12)
    leaf2 = tuple(min(1, c * 1.45) for c in P['leaf'])
    mleaf = mat_noise('leaf', P['leaf'], leaf2, scale=3.5, detail=4, bump=0.5)
    if P.get('snow'):
        mleaf = mat_snowleaf(P)   # karlı dallar
    trees = []
    def place(x, y, size):
        z = ground_h(x, y) - 0.05
        if P['tree'] == 'pine':
            trees.extend(pine((x, y, z), size, mleaf, mtrunk, rng))
        else:
            if rng.random() < 0.25:
                trees.extend(pine((x, y, z), size * 0.9, mat_leaf_alt, mtrunk, rng))
            else:
                trees.extend(round_tree((x, y, z), size * 0.8, mleaf, mtrunk, rng))
    global mat_leaf_alt
    mat_leaf_alt = mat_noise('leaf_alt', (0.55, 0.12, 0.04), (0.85, 0.25, 0.05), scale=3.5, bump=0.5)
    for _ in range(170):
        side = rng.choice((-1, 1))
        y = rng.uniform(6, CREST + 4)
        x = side * rng.uniform(5.0 + y * 0.12, 7 + y * 0.9)
        place(x, y, rng.uniform(1.6, 2.6))
    for _ in range(260):
        x = rng.uniform(-45, 45); y = rng.uniform(CREST + 6, CREST + 30)
        place(x, y, rng.uniform(1.8, 3.2))
    join(trees, 'forest')

    # uzak tepeler ve dağlar
    mm = mat_noise('mount', P['mount'], tuple(min(1, c * 1.3) for c in P['mount']), scale=0.08, detail=6, bump=0.8)
    def mh(x, y):
        return (14 + 10 * math.sin(x * 0.018 + 1.3) + 7 * math.sin(x * 0.047 + 0.4) + 4 * math.sin(x * 0.11)) * \
               max(0.0, 1 - abs(y - 190) / 60.0) - 6
    terrain(-420, 420, 120, 260, 160, 30, mh, mm, 'mountains')
    mh2 = mat_noise('hills', tuple(c * 0.8 for c in P['leaf']), P['leaf'], scale=0.3, bump=0.6)
    terrain(-200, 200, CREST + 25, 110, 120, 30,
            lambda x, y: 2.5 + 2.2 * math.sin(x * 0.06 + y * 0.05) + 1.4 * math.sin(x * 0.17), mh2, 'hills')

    # güneş / ay diski
    dp = P['disc_pos']
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=9 if biome != 'c' else 7, location=dp)
    disc = bpy.context.active_object
    disc.data.materials.append(mat_emit('disc', P['disc'], 6 if biome != 'c' else 2.5))
    try:
        disc.visible_shadow = False
    except Exception:
        pass
    if biome == 'c':
        # ateşböcekleri
        mfly = mat_emit('fly', (1.0, 0.85, 0.35), 18)
        for _ in range(40):
            x = rng.choice((-1, 1)) * rng.uniform(ROAD_W + 0.6, 8); y = rng.uniform(3, CREST); z = ground_h(x, y) + rng.uniform(0.3, 1.6)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=0.025, location=(x, y, z))
            f = bpy.context.active_object; f.data.materials.append(mfly)
            try:
                f.visible_shadow = False
            except Exception:
                pass

    if P.get('snow'):
        # yol kenarında kar yığınları ve havada kar taneleri
        msnow = mat_noise('drift', (0.86, 0.9, 0.96), (1.0, 1.0, 1.0), scale=3, bump=0.3)
        for side in (-1, 1):
            y = 1.2
            while y < CREST:
                x = side * (ROAD_W + rng.uniform(0.15, 0.5)); r = rng.uniform(0.18, 0.4)
                bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=r, location=(x, y, ground_h(x, y) - r * 0.45))
                d = bpy.context.active_object; d.data.materials.append(msnow); d.scale = (1.6, 1.2, 0.55)
                y += rng.uniform(0.6, 1.2) * (1 + y / 10.0)
        mflake = mat_emit('flake', (1.0, 1.0, 1.0), 3)
        for _ in range(90):
            x = rng.uniform(-5, 5); y = rng.uniform(1.5, 14); z = ground_h(x, y) + rng.uniform(0.4, 2.6)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=rng.uniform(0.012, 0.022), location=(x, y, z))
            f = bpy.context.active_object; f.data.materials.append(mflake)
            try:
                f.visible_shadow = False
            except Exception:
                pass

    if os.environ.get('DBG'):
        dg = bpy.context.evaluated_depsgraph_get()
        from collections import Counter
        print('INST', Counter(i.object.name for i in dg.object_instances if i.is_instance))
        return
    bpy.context.scene.render.filepath = os.path.join(OUT, 'bg_%s.png' % biome)
    bpy.ops.render.render(write_still=True)
    print('RENDERED', biome, flush=True)

def tree_sprite(biome):
    # yol kenarı ağacı: şeffaf zeminde tek ağaç, oyunun tree_<biome> sprite'ı için
    P = PAL[biome]
    reset()
    sc = bpy.context.scene
    sc.render.film_transparent = True
    sc.render.resolution_x = 360; sc.render.resolution_y = 600
    FOG.update(color=P['fog'], dist=1e6, e=0.0)
    world(P)
    rng = random.Random(3)
    mtrunk = mat_noise('trunk', (0.18, 0.11, 0.06), (0.32, 0.2, 0.11), scale=12)
    leaf2 = tuple(min(1, c * 1.6 + 0.04) for c in P['leaf'])
    mleaf = mat_noise('leaf', P['leaf'], leaf2, scale=3.5, detail=4, bump=0.5)
    if P.get('snow'):
        mleaf = mat_snowleaf(P)
    if P['tree'] == 'pine':
        parts = pine((0, 0, 0), 1.0, mleaf, mtrunk, rng)
        top = 2.3
    else:
        parts = round_tree((0, 0, 0), 0.85, mleaf, mtrunk, rng)
        top = 2.1
    bpy.ops.object.camera_add(location=(0, -12, top / 2), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.active_object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = top * 1.08
    sc.camera = cam
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
    sun = bpy.context.active_object; sun.data.energy = max(2.5, P['sun_e']); sun.data.color = P['sun']
    sun.rotation_euler = Vector((-0.6, 0.7, -0.6)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, 'tree_%s.png' % biome)
    bpy.ops.render.render(write_still=True)
    print('TREE', biome, flush=True)

for b in BIOMES:
    if '--trees' in sys.argv:
        tree_sprite(b)
    else:
        build(b)
