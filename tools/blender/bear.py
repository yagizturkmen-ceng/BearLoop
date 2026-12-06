# BearLoop - 3D ayı modeli ve poz renderları (Blender bpy, Cycles CPU)
import bpy, math, sys, os
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/bear'
POSES = sys.argv[sys.argv.index('--poses') + 1].split(',') if '--poses' in sys.argv else ['run1']
VIEW = sys.argv[sys.argv.index('--view') + 1] if '--view' in sys.argv else 'back'
SAMPLES = int(sys.argv[sys.argv.index('--samples') + 1]) if '--samples' in sys.argv else 48
COSTUME_NAME = sys.argv[sys.argv.index('--costume') + 1] if '--costume' in sys.argv else 'classic'
# Kostümler (dükkân): atkı iki rengi + şerit, çanta, ayakkabı ve taban rengi, aksesuar
COSTUMES = {
    'classic': dict(scarf=((1.0, 0.65, 0.0), (0.92, 0.3, 0.02)), stripe=(0.95, 0.35, 0.02), bag=(0.78, 0.07, 0.05), bag2=(0.55, 0.04, 0.03),
                    shoe=(0.1, 0.38, 0.85), sole=(0.95, 0.95, 0.93), hat=None),
    'forest':  dict(scarf=((0.2, 0.55, 0.15), (0.08, 0.3, 0.06)), stripe=(0.75, 0.6, 0.2), bag=(0.42, 0.25, 0.1), bag2=(0.28, 0.16, 0.06),
                    shoe=(0.35, 0.2, 0.08), sole=(0.2, 0.14, 0.08), hat='bucket', hatc=((0.32, 0.45, 0.18), (0.22, 0.32, 0.12))),
    'winter':  dict(scarf=((0.85, 0.05, 0.05), (0.97, 0.97, 0.97)), stripe=(0.97, 0.97, 0.97), bag=(0.45, 0.48, 0.52), bag2=(0.3, 0.32, 0.36),
                    shoe=(0.95, 0.95, 0.97), sole=(0.6, 0.62, 0.66), hat='beanie', hatc=((0.85, 0.05, 0.05), (0.97, 0.97, 0.97))),
    'sailor':  dict(scarf=((0.05, 0.25, 0.75), (0.97, 0.97, 0.97)), stripe=(0.97, 0.97, 0.97), bag=(0.95, 0.95, 0.93), bag2=(0.05, 0.2, 0.6),
                    shoe=(0.0, 0.7, 0.75), sole=(0.97, 0.97, 0.97), hat='sailor', hatc=((0.97, 0.97, 0.97), (0.05, 0.2, 0.6))),
    'sport':   dict(scarf=((1.0, 0.45, 0.0), (0.1, 0.1, 0.1)), stripe=(0.1, 0.1, 0.1), bag=(0.08, 0.08, 0.09), bag2=(1.0, 0.45, 0.0),
                    shoe=(0.4, 1.0, 0.1), sole=(0.08, 0.08, 0.09), hat='band', hatc=((1.0, 0.45, 0.0), (0.97, 0.97, 0.97))),
    'night':   dict(scarf=((0.35, 0.1, 0.6), (0.12, 0.05, 0.25)), stripe=(0.75, 0.75, 0.95), bag=(0.06, 0.08, 0.25), bag2=(0.03, 0.04, 0.15),
                    shoe=(0.08, 0.08, 0.1), sole=(0.55, 0.3, 0.9), hat=None),
    'candy':   dict(scarf=((1.0, 0.45, 0.7), (1.0, 0.85, 0.92)), stripe=(0.55, 0.85, 1.0), bag=(0.55, 0.82, 1.0), bag2=(1.0, 0.45, 0.7),
                    shoe=(1.0, 0.45, 0.7), sole=(0.97, 0.97, 0.97), hat='beanie', hatc=((0.55, 0.82, 1.0), (1.0, 0.45, 0.7))),
    'king':    dict(scarf=((0.95, 0.72, 0.1), (0.75, 0.5, 0.05)), stripe=(0.55, 0.05, 0.4), bag=(0.45, 0.05, 0.45), bag2=(0.3, 0.02, 0.3),
                    shoe=(0.95, 0.72, 0.1), sole=(0.3, 0.02, 0.3), hat='crown', hatc=((1.0, 0.78, 0.25), (0.85, 0.05, 0.1))),
}
COSTUME = COSTUMES[COSTUME_NAME]
SPECIES_NAME = sys.argv[sys.argv.index('--species') + 1] if '--species' in sys.argv else 'brown'
# Ayı türleri: tüy renkleri; panda kulak, göz lekesi, kol/bacak ve patileri siyah
SPECIES = {
    'brown': dict(fur=(0.55, 0.29, 0.11), fur2=(0.45, 0.22, 0.08), tan=(0.72, 0.5, 0.28)),
    'polar': dict(fur=(0.84, 0.79, 0.66), fur2=(0.74, 0.69, 0.56), tan=(0.92, 0.88, 0.76), earsc=0.78),
    'panda': dict(fur=(0.93, 0.92, 0.88), fur2=(0.012, 0.012, 0.014), tan=(0.95, 0.94, 0.9), dark2=1,
                  ear=(0.012, 0.012, 0.014), paw=(0.015, 0.015, 0.017), patch=(0.01, 0.01, 0.012)),
}
SP = SPECIES[SPECIES_NAME]
os.makedirs(OUT, exist_ok=True)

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
    sc.render.film_transparent = True
    sc.render.resolution_x = 560
    sc.render.resolution_y = 600
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    try:
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.look = 'None'
    except Exception:
        sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.55, 0.7, 0.95, 1)
    bg.inputs[1].default_value = 0.55
    return sc

def mat(name, rgb, rough=0.6, sheen=0.0, metal=0.0, noise=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = sheen
    if noise > 0:
        tex = nt.nodes.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value = 38.0
        tex.inputs['Detail'].default_value = 6.0
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = (rgb[0] * (1 - noise), rgb[1] * (1 - noise), rgb[2] * (1 - noise), 1)
        ramp.color_ramp.elements[1].color = (min(1, rgb[0] * (1 + noise)), min(1, rgb[1] * (1 + noise)), min(1, rgb[2] * (1 + noise)), 1)
        nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
        bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.45
        nt.links.new(tex.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def scarf_mat(c1=(1.0, 0.65, 0.0), c2=(0.92, 0.3, 0.02)):
    m = bpy.data.materials.new('scarfk'); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = 0.65
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = 0.8
    wave = nt.nodes.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 5.0
    wave.inputs['Distortion'].default_value = 0.0
    try:
        wave.bands_direction = 'Z'
    except Exception:
        pass
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (*c2, 1)
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
    knit = nt.nodes.new('ShaderNodeTexWave'); knit.inputs['Scale'].default_value = 60.0
    try:
        knit.wave_profile = 'SAW'
    except Exception:
        pass
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35
    nt.links.new(knit.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

def smooth(o, sub=2):
    bpy.context.view_layer.objects.active = o
    for poly in o.data.polygons:
        poly.use_smooth = True
    if sub:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = sub; md.render_levels = sub

def fur(o, count=3000, length=0.06, children=25):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    ps = o.modifiers.new('fur', 'PARTICLE_SYSTEM').particle_system
    st = ps.settings
    st.type = 'HAIR'; st.count = count; st.hair_length = length
    st.use_advanced_hair = True
    st.child_type = 'INTERPOLATED'; st.rendered_child_count = children
    st.root_radius = 0.6; st.tip_radius = 0.0; st.radius_scale = 0.012
    for k, v in (('roughness_2', 0.03), ('roughness_endpoint', 0.02), ('child_percent', 6)):
        if hasattr(st, k):
            setattr(st, k, v)
    st.material = 1
    try:
        st.child_length = 0.8
    except Exception:
        pass
    return o

def ellipsoid(loc, scale, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=loc)
    o = bpy.context.active_object
    o.scale = scale; o.rotation_euler = rot
    o.data.materials.append(m); smooth(o, 1)
    return o

def limb(p1, p2, r, m):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1; L = d.length
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=(p1 + p2) / 2)
    o = bpy.context.active_object
    o.scale = (r, r, L / 2 + r * 0.6)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(m); smooth(o, 1)
    return o

def box(loc, size, m, bevel=0.08, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.active_object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); o.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True)
    md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 4
    o.data.materials.append(m); smooth(o, 0)
    return o

def ribbon(side, base, sv, m, phase, flow=0.0):
    import bmesh
    me = bpy.data.meshes.new('rib'); o = bpy.data.objects.new('rib', me)
    bpy.context.collection.objects.link(o)
    bm = bmesh.new(); prev = None; N = 9
    for i in range(N):
        t = i / (N - 1)
        wave = math.sin(t * 4.0 + sv * 1.7 + phase - flow) * 0.1
        lift = (0.45 * t) if sv == 2 else (-0.18 * t + 0.05 * math.sin(t * 6 + phase - flow) + 0.04 * t * math.sin(flow))
        c = Vector((0.36 * side + (0.5 * t + wave) * side, -0.5 - 0.55 * t - phase * 0.05, 1.22 + base + lift - phase * 0.08))
        w = 0.13 * (1 - 0.35 * t)
        v1 = bm.verts.new(c + Vector((0, 0, w))); v2 = bm.verts.new(c - Vector((0, 0, w)))
        if prev:
            bm.faces.new((prev[0], prev[1], v2, v1))
        prev = (v1, v2)
    bm.to_mesh(me); bm.free()
    end = c
    for k in range(5):
        dz = (k - 2) * 0.045
        p1 = end + Vector((0, 0, dz)); p2 = p1 + Vector((0.08 * side, -0.1, -0.02))
        limb(p1, p2, 0.014, m)
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.05
    o.data.materials.append(m); smooth(o, 2)
    return o

def leg_points(side, hip_z, swing, knee):
    # swing: kalçadan açı (+ ileri / - geri), knee: diz bükümü (geri doğru)
    hip = Vector((0.33 * side, 0.0, hip_z))
    a = math.radians(swing)
    knee_p = hip + Vector((0, math.sin(a), -math.cos(a))) * 0.36
    b = a - math.radians(knee)
    foot = knee_p + Vector((0, math.sin(b), -math.cos(b))) * 0.34
    return hip, knee_p, foot

POSE = {
    #        bob   L(swing,knee)   R(swing,knee)   armL  armR  squashZ  scarf
    'run1':  (0.08, (38, 15),       (-42, 105),     -45,  50,   1.0,     0),
    'run2':  (0.08, (-42, 105),     (38, 15),       50,   -45,  1.0,     1),
    'crouch':(-0.22,(18, 70),       (18, 70),       -20,  -20,  0.86,    0),
    'jump':  (0.35, (40, 110),      (30, 100),      -150, -150, 1.04,    2),
    'land':  (-0.26,(25, 80),       (22, 76),       -60,  -60,  0.82,    1),
    'slide': (-0.55,(70, 20),       (60, 30),       -95,  -95,  0.7,     2),
    'fall':  (0.25, (22, 35),       (12, 45),       -130, -120, 1.02,    2),
}
# 8 karelik koşu döngüsü r0..r7: bacaklar karşılıklı, öne gelen bacağın dizi bükülür,
# kollar bacaklara ters sallanır, gövde adım aralarında yükselip iner (ezilme/uzama)
RUN_N = 8
for _k in range(RUN_N):
    _p = 2 * math.pi * _k / RUN_N
    def _leg(ph):
        sw = 40 * math.cos(ph)
        kn = 18 + 95 * max(0.0, -math.sin(ph))
        return (sw, kn)
    _c2 = math.cos(_p) ** 2
    POSE['r%d' % _k] = (0.02 + 0.09 * _c2, _leg(_p), _leg(_p + math.pi),
                        -48 * math.cos(_p), 48 * math.cos(_p), 0.96 + 0.05 * _c2, ('flow', _p))

def hat(kind, hz, M):
    # aksesuar: başın tepesine, kulakların arasına oturur
    out = []
    top = hz + 0.74
    if kind == 'bucket':
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.62, depth=0.06, location=(0, 0.02, top + 0.06), rotation=(0.12, 0, 0))
        b = bpy.context.active_object; b.data.materials.append(M['hat']); smooth(b, 1); out.append(b)
        out.append(ellipsoid((0, 0.02, top + 0.14), (0.44, 0.42, 0.28), M['hat']))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.43, minor_radius=0.05, location=(0, 0.02, top + 0.1))
        t = bpy.context.active_object; t.data.materials.append(M['hat2']); smooth(t, 1); out.append(t)
    elif kind == 'beanie':
        out.append(ellipsoid((0, 0.0, top + 0.0), (0.52, 0.52, 0.4), M['hat']))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.08, location=(0, 0.0, top - 0.12))
        t = bpy.context.active_object; t.data.materials.append(M['hat2']); smooth(t, 1); out.append(t)
        out.append(fur(ellipsoid((0, 0.0, top + 0.46), (0.15, 0.15, 0.15), M['hat2']), 400, 0.05))
    elif kind == 'sailor':
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.42, depth=0.22, location=(0, 0.0, top + 0.06))
        c = bpy.context.active_object; c.data.materials.append(M['hat']); smooth(c, 1); out.append(c)
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.44, depth=0.07, location=(0, 0.0, top + 0.0))
        c2 = bpy.context.active_object; c2.data.materials.append(M['hat2']); smooth(c2, 1); out.append(c2)
        out.append(box((0, 0.36, top - 0.04), (0.5, 0.18, 0.04), M['hat2'], bevel=0.02, rot=(0.25, 0, 0)))
    elif kind == 'band':
        bpy.ops.mesh.primitive_torus_add(major_radius=0.84, minor_radius=0.07, location=(0, 0.04, hz + 0.32))
        t = bpy.context.active_object; t.scale = (1.0, 0.95, 1.6); t.data.materials.append(M['hat']); smooth(t, 1); out.append(t)
        out.append(ellipsoid((0.2, -0.82, hz + 0.3), (0.12, 0.05, 0.08), M['hat2']))
    elif kind == 'crown':
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.4, depth=0.18, location=(0, 0.0, top + 0.06))
        c = bpy.context.active_object; c.data.materials.append(M['crown']); out.append(c)
        for i in range(8):
            a = i * math.pi / 4
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.09, depth=0.22, location=(math.cos(a) * 0.37, math.sin(a) * 0.37, top + 0.25))
            k = bpy.context.active_object; k.data.materials.append(M['crown']); out.append(k)
            out.append(ellipsoid((math.cos(a) * 0.37, math.sin(a) * 0.37, top + 0.38), (0.04, 0.04, 0.04), M['hat2']))
        for i in range(4):
            a = i * math.pi / 2 + 0.4
            out.append(ellipsoid((math.cos(a) * 0.41, math.sin(a) * 0.41, top + 0.06), (0.05, 0.03, 0.05), M['hat2']))
    return out

def build(pose, M):
    bob, L, R, armL, armR, sq, sv = POSE[pose]
    flow = 0.0
    if isinstance(sv, tuple):
        flow = sv[1]; sv = 0
    parts = []
    base = 0.0 + bob
    hip_z = 0.62 + base
    # bacaklar
    for side, (sw, kn) in ((-1, L), (1, R)):
        hip, kp, ft = leg_points(side, hip_z, sw, kn)
        parts.append(fur(limb(hip, kp, 0.19, M['fur2']), 700, 0.045))
        parts.append(fur(limb(kp, ft, 0.17, M['fur2']), 600, 0.04))
        fdir = (ft - kp).normalized()
        q = Vector((0, 0, -1)).rotation_difference(fdir)
        fwd = q @ Vector((0, 1, 0))
        def onfoot(off_fwd, off_down, scale, m):
            o = ellipsoid(ft + fwd * off_fwd + fdir * off_down, scale, m)
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q
            return o
        parts.append(onfoot(0.06, 0.02, (0.2, 0.28, 0.15), M['shoe']))       # üst
        parts.append(onfoot(0.06, 0.13, (0.215, 0.3, 0.055), M['sole']))     # taban
        parts.append(onfoot(-0.2, 0.0, (0.07, 0.04, 0.09), M['scarf']))      # topuk etiketi
        parts.append(onfoot(0.0, 0.05, (0.205, 0.2, 0.03), M['sole']))       # yan şerit
        for k in range(3):
            parts.append(onfoot(0.12 + k * 0.06, -0.13, (0.09, 0.015, 0.015), M['sole']))  # bağcık
    # gövde
    body = ellipsoid((0, 0, 0.98 + base), (0.62, 0.55, 0.62 * sq), M['fur'])
    parts.append(fur(body, 2600, 0.06))
    parts.append(ellipsoid((0, 0.42, 0.92 + base), (0.4, 0.18, 0.42 * sq), M['tan']))  # göbek
    # kollar
    for side, ang in ((-1, armL), (1, armR)):
        sh = Vector((0.6 * side, 0.02, 1.28 + base))
        a = math.radians(ang)
        hand = sh + Vector((0.12 * side, math.sin(a) * 0.5, -math.cos(a) * 0.5))
        parts.append(fur(limb(sh, hand, 0.15, M['fur2']), 600, 0.045))
        parts.append(ellipsoid(hand, (0.12, 0.12, 0.12), M['paw']))  # pati
    # kuyruk
    parts.append(ellipsoid((0, -0.55, 0.72 + base), (0.13, 0.13, 0.13), M['tan']))
    # baş
    hz = 1.95 + base * (1.0 if pose != 'slide' else 0.7)
    head = ellipsoid((0, 0.04, hz), (0.86, 0.8, 0.78), M['fur'])
    parts.append(fur(head, 4200, 0.055))
    for side in (-1, 1):
        # kulaklar başın üst yanından dışarı taşar (eskiden başın içine gömülü görünüyordu)
        ear = (0.6 * side, 0.0, hz + 0.76)
        es = SP.get('earsc', 1.0)
        parts.append(fur(ellipsoid(ear, (0.29 * es, 0.17, 0.29 * es), M['ear'], rot=(0, 0.35 * side, 0)), 600, 0.04))
        parts.append(ellipsoid((ear[0], 0.13, ear[2] - 0.01), (0.17 * es, 0.06, 0.17 * es), M['earin'], rot=(0, 0.35 * side, 0)))
    # yüz: ağız çevresi, burun, gözler, kaşlar
    parts.append(ellipsoid((0, 0.74, hz - 0.2), (0.36, 0.24, 0.26), M['tan']))
    # ağız çizgisi
    parts.append(limb((0, 0.99, hz - 0.17), (0, 0.985, hz - 0.27), 0.013, M['nose']))
    for sd in (-1, 1):
        parts.append(limb((0, 0.985, hz - 0.27), (0.09 * sd, 0.965, hz - 0.22), 0.013, M['nose']))
    parts.append(ellipsoid((0, 0.97, hz - 0.12), (0.12, 0.07, 0.08), M['nose']))
    for side in (-1, 1):
        if 'patch' in SP:  # panda göz lekesi: dışa ve aşağı eğik damla
            parts.append(ellipsoid((0.32 * side, 0.76, hz + 0.08), (0.22, 0.1, 0.28), M['patch'], rot=(0, -0.55 * side, 0)))
        parts.append(ellipsoid((0.3 * side, 0.8, hz + 0.14), (0.11, 0.08, 0.13), M['eye']))
        parts.append(ellipsoid((0.3 * side + 0.035, 0.875, hz + 0.19), (0.03, 0.015, 0.03), M['shine']))
        parts.append(ellipsoid((0.3 * side, 0.78, hz + 0.34), (0.11, 0.04, 0.03), M['fur2'], rot=(0, -0.2 * side, 0)))
    parts.extend(hat(COSTUME.get('hat'), hz, M))
    # atkı
    bpy.ops.mesh.primitive_torus_add(major_radius=0.6, minor_radius=0.14, location=(0, 0, 1.3 + base))
    sc_ring = bpy.context.active_object; sc_ring.scale = (1.0, 0.92, 0.9)
    sc_ring.data.materials.append(M['scarf']); smooth(sc_ring, 1); parts.append(sc_ring)
    # atkı uçları: yumuşak kumaş şerit, geriye ve yana dalgalanır
    side = 1 if sv != 1 else -1
    parts.append(ribbon(side, base, sv, M['scarf'], 0.0, flow))
    parts.append(ribbon(side, base, sv, M['scarf'], 0.9, flow))
    parts.append(ellipsoid((0.36 * side, -0.46, 1.25 + base), (0.16, 0.12, 0.14), M['scarf']))  # düğüm
    # atkı çizgileri (turuncu şerit)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.6, minor_radius=0.145, location=(0, 0, 1.3 + base))
    st = bpy.context.active_object; st.scale = (1.0, 0.92, 0.25)
    st.data.materials.append(M['scarf2']); smooth(st, 1); parts.append(st)
    # sırt çantası
    by = -0.6
    bz = 1.02 + base
    parts.append(box((0, by, bz), (0.8, 0.36, 0.74 * sq), M['bag'], bevel=0.12))
    parts.append(box((0, by - 0.2, bz - 0.12), (0.56, 0.12, 0.3 * sq), M['bag2'], bevel=0.06))
    parts.append(box((0, by - 0.05, bz + 0.3 * sq), (0.82, 0.3, 0.2), M['bag2'], bevel=0.08))
    parts.append(box((0, by - 0.27, bz - 0.1), (0.12, 0.04, 0.08), M['gold'], bevel=0.015))
    for side in (-1, 1):
        parts.append(limb((0.28 * side, by + 0.1, bz + 0.38), (0.36 * side, 0.25, bz + 0.25), 0.05, M['bag2']))
        parts.append(box((0.28 * side, by + 0.05, bz + 0.33), (0.08, 0.06, 0.08), M['gold'], bevel=0.015))  # toka
        parts.append(box((0.44 * side, by + 0.02, bz - 0.12), (0.1, 0.26, 0.34 * sq), M['bag2'], bevel=0.04))  # yan cep
    # dikiş: cep çevresinde krem renkli küçük çizgiler
    pw, ph, py, pz = 0.5, 0.26 * sq, by - 0.265, bz - 0.12
    n = 9
    for i in range(n):
        x = -pw / 2 + pw * (i + 0.5) / n
        parts.append(box((x, py, pz + ph / 2), (0.03, 0.01, 0.012), M['stitch'], bevel=0.003))
        parts.append(box((x, py, pz - ph / 2), (0.03, 0.01, 0.012), M['stitch'], bevel=0.003))
    for j in range(4):
        z = pz - ph / 2 + ph * (j + 0.5) / 4
        for sx in (-1, 1):
            parts.append(box((sx * pw / 2, py, z), (0.012, 0.01, 0.03), M['stitch'], bevel=0.003))
    # bal peteği arması
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.09, depth=0.02, location=(0.12, py - 0.01, pz + 0.02), rotation=(math.radians(90), 0, 0))
    hx = bpy.context.active_object; hx.data.materials.append(M['hexy']); parts.append(hx)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.05, depth=0.025, location=(0.12, py - 0.015, pz + 0.02), rotation=(math.radians(90), 0, 0))
    hx2 = bpy.context.active_object; hx2.data.materials.append(M['scarf2']); parts.append(hx2)
    # çanta sapı
    bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.025, location=(0, by - 0.02, bz + 0.42 * sq), rotation=(math.radians(90), 0, 0))
    hd = bpy.context.active_object; hd.data.materials.append(M['bag2']); smooth(hd, 1); parts.append(hd)
    # bal kavanozu anahtarlık: çantanın arkasındaki halkaya bağlı, harekete göre sallanır
    # salınım: (yana, geriye) derece; koşuda adım fazıyla, zıplamada yukarı savrulur
    if pose.startswith('r') and pose[1:].isdigit():
        swx, swy = 24 * math.sin(flow), 14 * math.cos(2 * flow) + 6
    else:
        swx, swy = {'jump': (6, 22), 'fall': (-8, 55), 'land': (4, -12), 'crouch': (0, -4), 'slide': (10, 65)}.get(pose, (0, 0))
    ax, ay = math.radians(swx), math.radians(swy)
    dvec = Vector((math.sin(ax), -math.sin(ay) * math.cos(ax), -math.cos(ay) * math.cos(ax))).normalized()
    anchor = Vector((0.33, by - 0.185, bz - 0.22 * sq))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.04, minor_radius=0.012, location=anchor, rotation=(0, math.radians(90), 0))
    ring = bpy.context.active_object; ring.data.materials.append(M['gold']); parts.append(ring)
    parts.append(box((anchor.x, anchor.y + 0.01, anchor.z + 0.035), (0.05, 0.02, 0.04), M['bag2'], bevel=0.01))  # perçinli tutamak
    start = anchor + Vector((0, 0, -0.04))
    for k in range(4):
        c = start + dvec * (0.035 * k + 0.02)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.022, minor_radius=0.007, location=c,
                                         rotation=(math.radians(90) + ay, 0, math.radians(90 * (k % 2))))
        ln = bpy.context.active_object; ln.data.materials.append(M['gold']); parts.append(ln)
    rot = (-ay, ax, 0)
    lidc = start + dvec * 0.17
    jarc = start + dvec * 0.27
    parts.append(ellipsoid(jarc, (0.085, 0.08, 0.095), M['honey'], rot=rot))
    bpy.ops.mesh.primitive_cylinder_add(radius=0.065, depth=0.04, location=lidc, rotation=rot)
    lid = bpy.context.active_object; lid.data.materials.append(M['bag']); smooth(lid, 0); parts.append(lid)
    parts.append(ellipsoid(jarc + Vector((0, -0.075, 0)), (0.055, 0.012, 0.035), M['stitch'], rot=rot))
    # fermuar
    parts.append(box((0, by - 0.19, bz + 0.2 * sq), (0.7, 0.02, 0.025), M['zip'], bevel=0.005))
    parts.append(box((0.3, by - 0.21, bz + 0.17 * sq), (0.04, 0.02, 0.08), M['gold'], bevel=0.008))
    return parts

def camera_and_lights(view):
    sc = bpy.context.scene
    if view == 'back':
        cam_loc, target = (0, -7.2, 3.2), (0, 0, 1.15)
    elif view == 'front':
        cam_loc, target = (1.8, 7.0, 2.6), (0, 0, 1.25)
    else:  # sunum için 3/4 açı
        cam_loc, target = (-4.6, -5.4, 2.8), (0, 0, 1.15)
    bpy.ops.object.camera_add(location=cam_loc)
    cam = bpy.context.active_object
    d = Vector(target) - Vector(cam_loc)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 62
    sc.camera = cam
    bpy.ops.object.light_add(type='SUN', location=(4, 3, 8))
    sun = bpy.context.active_object; sun.data.energy = 3.0; sun.data.angle = math.radians(6)
    sun.data.color = (1.0, 0.92, 0.8)
    sun.rotation_euler = Vector((-3.0, 2.0, -6.0)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=(2.5, 4.5, 3.5))
    rim = bpy.context.active_object; rim.data.energy = 900; rim.data.size = 2.5; rim.data.color = (1.0, 0.95, 0.85)
    rim.rotation_euler = Vector((-2.5, -4.5, -2.0)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=(-4, -6, 2.5))
    fill = bpy.context.active_object; fill.data.energy = 220; fill.data.size = 6; fill.data.color = (0.8, 0.88, 1.0)
    fill.rotation_euler = Vector((4, 6, -1.5)).to_track_quat('-Z', 'Y').to_euler()

for pose in POSES:
    reset()
    M = {
        'fur': mat('fur', SP['fur'], 0.7, 0.7, noise=0.18),
        'fur2': mat('fur2', SP['fur2'], 0.72, 0.12 if SP.get('dark2') else 0.7, noise=0.18),
        'foot': mat('foot', (0.24, 0.11, 0.04), 0.8, 0.3, noise=0.1),
        'tan': mat('tan', SP['tan'], 0.7, 0.4),
        'ear': mat('ear', SP.get('ear', SP['fur']), 0.7, 0.12 if 'ear' in SP else 0.7, noise=0.18),
        'earin': mat('earin', SP.get('ear', SP['tan']), 0.7, 0.1 if 'ear' in SP else 0.4),
        'paw': mat('paw', SP.get('paw', SP['tan']), 0.7, 0.1 if 'paw' in SP else 0.4),
        'patch': mat('patch', SP.get('patch', (0, 0, 0)), 0.6, 0.1),
        'scarf': scarf_mat(*COSTUME['scarf']),
        'bag': mat('bag', COSTUME['bag'], 0.42),
        'bag2': mat('bag2', COSTUME['bag2'], 0.5),
        'hat': mat('hat', COSTUME.get('hatc', ((0.5, 0.5, 0.5), (0.3, 0.3, 0.3)))[0], 0.55, 0.6),
        'hat2': mat('hat2', COSTUME.get('hatc', ((0.5, 0.5, 0.5), (0.3, 0.3, 0.3)))[1], 0.5, 0.4),
        'crown': mat('crown', (1.0, 0.78, 0.25), 0.25, metal=1.0),
        'gold': mat('gold', (1.0, 0.78, 0.25), 0.3, metal=1.0),
        'nose': mat('nose', (0.03, 0.02, 0.02), 0.18),
        'eye': mat('eye', (0.02, 0.015, 0.012), 0.08),
        'shine': mat('shine', (1, 1, 1), 0.1),
        'scarf2': mat('scarf2', COSTUME['stripe'], 0.5, 0.5),
        'stitch': mat('stitch', (0.95, 0.88, 0.72), 0.7),
        'zip': mat('zip', (0.2, 0.18, 0.17), 0.4, metal=0.6),
        'shoe': mat('shoe', COSTUME['shoe'], 0.45),
        'sole': mat('sole', COSTUME['sole'], 0.6),
        'honey': mat('honey', (1.0, 0.55, 0.05), 0.15),
        'hexy': mat('hexy', (1.0, 0.65, 0.0), 0.5, 0.6),
    }
    build(pose, M)
    camera_and_lights(VIEW)
    bpy.context.scene.render.filepath = os.path.join(OUT, '%s_%s.png' % (pose, VIEW))
    bpy.ops.render.render(write_still=True)
    print('RENDERED', pose, VIEW)
