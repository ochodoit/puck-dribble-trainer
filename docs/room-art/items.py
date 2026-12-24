# 내 방에 놓일 물건들: 주제마다 모양이 다르다. 한 개씩 투명 바탕 그림(그림자 포함)과 돌려 볼 수 있는 GLB 를 만든다
# 쓰는 법: blender -b --factory-startup -P items.py -- <저장 폴더> <방 그림> [draft] [이름,이름]
import bpy, bmesh, math, sys, time, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0].rstrip('/') + '/'
ENV = A[1]
DRAFT = 'draft' in A
SPIN = 'spin' in A  # 돌려 보는 30장
ONLY = next((a.split(',') for a in A[2:] if a not in ('draft', 'spin')), None)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
PI = math.pi


def lin(h):
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v) + (1,)


def mat(name, col, rough=.5, metal=0., coat=0., trans=0., emit=0., ior=1.45, sheen=0.):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .08
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        b.inputs['Emission Color'].default_value = lin(col)
        b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = lin(col)
    return m


def M(k):
    return {
        'gold': lambda: mat('gold', '#ffbf30', .24, .96), 'gold2': lambda: mat('gold2', '#e59a16', .3, .95),
        'silver': lambda: mat('silver', '#c3ccd8', .2, 1), 'steel': lambda: mat('steel', '#aeb8c4', .28, 1),
        'navy': lambda: mat('navy', '#14305c', .28, 0, .8), 'marble': lambda: mat('marble', '#1a2233', .18, 0, 1), 'white': lambda: mat('white', '#f4f6f8', .4, 0, .5),
        'oak': lambda: mat('oak', '#b3753a', .42, 0, .35), 'walnut': lambda: mat('walnut', '#6d4022', .4, 0, .45),
        'rubber': lambda: mat('rubber', '#1b1d21', .5, 0, .12), 'tape': lambda: mat('tape', '#f3f1ea', .85), 'tapeb': lambda: mat('tapeb', '#22262d', .8), 'tapey': lambda: mat('tapey', '#f7c12a', .8), 'tapeu': lambda: mat('tapeu', '#1666c5', .8),
        'red': lambda: mat('red', '#d3202c', .3, 0, .7), 'orange': lambda: mat('orange', '#f26a1b', .32, 0, .7), 'yellow': lambda: mat('yellow', '#ffc72c', .32, 0, .7), 'blue': lambda: mat('blue', '#1666c5', .3, 0, .7), 'purple': lambda: mat('purple', '#6b3fc0', .3, 0, .7), 'green': lambda: mat('green', '#1f9a5f', .3, 0, .7),
        'redglass': lambda: mat('redglass', '#ff2a2a', .05, 0, 0, .92, 0, 1.3), 'lamp': lambda: mat('lamp', '#ff5a3c', .4, 0, 0, 0, 9), 'crystal': lambda: mat('crystal', '#7cc7ff', .02, 0, 0, 1, 0, 1.6), 'glass': lambda: mat('glass', '#ffffff', .01, 0, 0, 1, 0, 1.25),
        'rib_blue': lambda: mat('rib_blue', '#1c56b0', .8, sheen=.3), 'rib_white': lambda: mat('rib_white', '#f3f4f6', .8, sheen=.3), 'rib_red': lambda: mat('rib_red', '#cf2430', .8, sheen=.3), 'rib_black': lambda: mat('rib_black', '#22252c', .8, sheen=.3), 'rib_yellow': lambda: mat('rib_yellow', '#ffc72c', .8, sheen=.3), 'rib_purple': lambda: mat('rib_purple', '#5b34a8', .8, sheen=.3), 'rib_green': lambda: mat('rib_green', '#1f8a5b', .8, sheen=.3),
        'cloth': lambda: mat('cloth', '#e8ebf0', .7),
    }[k]()


MADE = []


def add(name, me, m, smooth=True, bevel=0, auto=40):
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    o.data.materials.append(M(m) if isinstance(m, str) else m)
    for p in me.polygons:
        p.use_smooth = smooth
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 4
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(35)
        b.harden_normals = True
    if smooth and auto:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(auto))
        o.select_set(False)
    MADE.append(o)
    return o


def lathe(prof, m, seg=72, at=(0, 0, 0), smooth=True, auto=38, scale=(1, 1, 1), rot=None):
    """prof: [(반지름, 높이)] 아래에서 위로"""
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * PI * i / seg), r * math.sin(2 * PI * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            q = [v for k, v in enumerate(q) if v not in q[:k]]
            if len(q) > 2:
                bm.faces.new(q)
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if len(ring) > 1:
            bm.faces.new(list(reversed(ring)) if flip else ring)
    me = bpy.data.meshes.new('lathe')
    bm.to_mesh(me)
    bm.free()
    o = add('lathe', me, m, smooth, auto=auto)
    o.location = at
    o.scale = scale
    if rot:
        o.rotation_euler = rot
    return o


def plate(pts, depth, m, bevel=.12, at=(0, 0, 0), rot=(PI / 2, 0, 0), holes=(), res=5):
    """앞을 보는 판 (xz 평면). pts: [(x, z)]"""
    cu = bpy.data.curves.new('plate', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = max(.001, depth / 2 - bevel)
    cu.bevel_depth = bevel
    cu.bevel_resolution = res
    for loop in (pts, *holes):
        s = cu.splines.new('POLY')
        s.points.add(len(loop) - 1)
        for p, (x, z) in zip(s.points, loop):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new('plate', cu)
    sc.collection.objects.link(o)
    o.data.materials.append(M(m) if isinstance(m, str) else m)
    o.location = at
    o.rotation_euler = rot
    MADE.append(o)
    return o


def tube(pts, r, m, cyclic=False, res=8, smooth=True):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    s = cu.splines.new('NURBS' if smooth else 'POLY')
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = cyclic
    if smooth:
        s.order_u = 4
        s.use_endpoint_u = not cyclic
        s.resolution_u = 6
    o = bpy.data.objects.new('tube', cu)
    sc.collection.objects.link(o)
    o.data.materials.append(M(m) if isinstance(m, str) else m)
    MADE.append(o)
    return o


def box(size, m, at=(0, 0, 0), bevel=.2, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new('box')
    bm.to_mesh(me)
    bm.free()
    o = add('box', me, m, True, bevel)
    o.location = at
    if rot:
        o.rotation_euler = rot
    return o


def star(r, r2, n=5, up=PI / 2, at=(0, 0)):
    return [(at[0] + (r if i % 2 == 0 else r2) * math.cos(up + PI * i / n), at[1] + (r if i % 2 == 0 else r2) * math.sin(up + PI * i / n)) for i in range(2 * n)]


def circle(r, n=48, at=(0, 0)):
    return [(at[0] + r * math.cos(2 * PI * i / n), at[1] + r * math.sin(2 * PI * i / n)) for i in range(n)]


def round_poly(pts, r, n=5):
    out = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)])
        v = Vector(p)
        da, db = (a - v), (b - v)
        t = min(r, da.length * .45, db.length * .45)
        s, e = v + da.normalized() * t, v + db.normalized() * t
        for k in range(n + 1):
            u = k / n
            q = s * (1 - u) ** 2 + v * 2 * u * (1 - u) + e * u * u
            out.append((q.x, q.y))
    return out


def base_round(r, m='marble', rim='gold', h=3.2):
    lathe([(0, 0), (r, 0), (r, h * .55), (r * .93, h * .66), (r * .93, h * .72), (r * .80, h * .8), (r * .80, h), (0, h)], m)
    lathe([(r * .935, h * .60), (r * 1.0, h * .60), (r * 1.0, h * .68), (r * .935, h * .68)], rim)
    return h


# ---------- 물건 (단위 cm, 바닥이 z=0, 앞이 -y) ----------
def speed():
    h = base_round(5.6)
    lathe([(0, h), (2.2, h), (1.5, h + .5), (1.0, h + 1.6), (1.5, h + 2.2), (0, h + 2.2)], 'gold')
    z = h + 1.7
    bolt = [(1.6, 20), (-5.6, 8.6), (-.9, 8.6), (-3.2, 0), (5.9, 11.6), (1.3, 11.6), (5.4, 20)]
    plate(round_poly(bolt, .55), 2.3, 'gold', .42, (0, 0, z))
    for m in (-1, 1):  # 날개 깃 넷
        for i, (l, a, y0) in enumerate(((10.5, 34, 11.2), (9.3, 20, 9.6), (7.8, 6, 8.2), (6.0, -8, 7.0))):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            f = [(0, -.75), (l * .7, -.95), (l, .1), (l * .72, .95), (0, .75)]
            plate(round_poly([(m * (1.6 + x * c - y * s), y0 + x * s + y * c) for x, y in f], .6), .62, 'silver', .2, (0, .75 + i * .16, z))
    return dict(tilt=0, shelf=True)


def react():
    box((13, 10, 2.4), 'oak', (0, 0, 1.2), .35)
    lathe([(0, 2.4), (5.2, 2.4), (5.2, 4.4), (4.9, 4.9), (4.9, 5.4), (0, 5.4)], 'rubber')
    lathe([(4.62, 5.4), (5.1, 5.4), (5.1, 6.1), (4.62, 6.1)], 'silver')
    prof = [(4.45, 5.6)] + [(4.45, 5.6 + 5.2 * i / 6) for i in range(1, 7)] + [(4.45 * math.cos(a), 10.8 + 4.2 * math.sin(a)) for a in [PI / 2 * i / 14 for i in range(1, 14)]] + [(0, 15)]
    lathe(prof, 'redglass')
    lathe([(0, 5.5), (1.25, 5.5), (1.25, 9.8), (.8, 10.8), (0, 11.2)], 'lamp', 32)
    for m in (-1, 1):  # 돌아가는 반사판
        plate([(-1.9, 6.2), (1.9, 6.2), (1.9, 10.6), (-1.9, 10.6)], .2, 'steel', .05, (m * 1.9, .4, 0), (PI / 2, 0, m * PI / 3))
    for a in range(6):  # 세로 살
        c, s = math.cos(a * PI / 3 + .26) * 4.52, math.sin(a * PI / 3 + .26) * 4.52
        tube([(c, s, 5.8), (c, s, 9), (c, s, 11), (c * .9, s * .9, 12.9), (c * .55, s * .55, 14.6), (0, 0, 15.15)], .16, 'silver')
    lathe([(0, 15), (.7, 15), (.7, 15.5), (.35, 15.8), (0, 15.8)], 'silver', 24)
    return dict(tilt=0, shelf=True)


def control():
    lathe([(0, 0), (6.2, 0), (6.2, 1.5), (5.6, 1.9), (5.6, 3.1), (0, 3.1)], 'walnut', 8, smooth=False)
    lathe([(0, 3.1), (4.2, 3.1), (4.2, 3.5), (0, 3.5)], 'gold', 8, smooth=False)
    n, c = 48, 11.6
    pts = [(4.7 * math.sin(2 * t), -1.05 * math.sin(t), c + 6.6 * math.cos(t)) for t in [2 * PI * i / n for i in range(n)]]
    tube(pts, 1.12, 'gold', True)
    for z in (c + 3.6, c - 3.6):  # 고리 안의 주황 콘
        lathe([(1.55, 0), (1.55, .35), (1.05, .35), (.22, 3.0), (0, 3.05)], 'orange', 32, (0, 0, z - 1.6))
        lathe([(.80, 1.0), (.88, 1.0), (.64, 1.7), (.56, 1.7)], 'white', 32, (0, 0, z - 1.6))
    lathe([(0, 3.5), (1.2, 3.5), (.9, 4.4), (0, 4.4)], 'gold', 32)
    return dict(tilt=0, shelf=True)


TH = math.radians(29)


def stick(m):
    """세운 스틱 하나를 (0,0,0) 가운데에 만든 뒤 묶어서 돌린다. 날은 돌린 뒤 바닥과 나란해지게 미리 기울여 둔다"""
    n = len(MADE)
    box((1.25, .85, 21), 'gold', (0, 0, 1.6), .28)
    c, k = math.cos(TH), math.sin(TH)
    turn = lambda x, z: (x * c + z * k, -x * k + z * c - 9.2)

    def flat(pts):
        return [turn(x, z) for x, z in pts]
    plate(round_poly(flat([(-1.3, 1.2), (.4, 1.9), (1.6, .9), (7.6, .5), (8.6, 0), (8.6, -1.7), (7.6, -2.1), (-.3, -2.1), (-1.6, -.9)]), .5), .8, 'gold', .22)
    plate(round_poly(flat([(3.0, .95), (7.7, .62), (8.75, .08), (8.75, -1.78), (7.7, -2.24), (3.0, -2.24)]), .4), .96, 'tape', .14)
    box((1.42, 1.02, 3.6), 'tape', (0, 0, 10.4), .24)
    return MADE[n:]


def wide():
    box((25, 7.5, 1.9), 'walnut', (0, 0, .95), .3)
    box((23.2, 6.2, .7), 'gold2', (0, 0, 2.2), .15)
    for m, y in ((1, -.6), (-1, .6)):
        for o in stick(m):
            o.matrix_world = Matrix.Translation((0, y, 13.8)) @ Matrix.Scale(m, 4, (1, 0, 0)) @ Matrix.Rotation(-TH, 4, 'Y') @ o.matrix_world
    lathe([(0, -1.2), (3.5, -1.2), (3.8, -.9), (3.8, .9), (3.5, 1.2), (0, 1.2)], 'rubber', at=(0, -2.1, 13.8), rot=(PI / 2, 0, 0))
    plate(star(2.3, 1.0), .5, 'gold', .14, (0, -3.35, 13.8))
    box((1.8, 1.4, 11), 'gold2', (0, .1, 8), .2)
    return dict(tilt=0, shelf=True)


def sense():
    lathe([(0, 0), (5.4, 0), (5.4, 1.4), (4.6, 2.0), (4.6, 2.6), (0, 2.6)], 'marble', 6, smooth=False)
    lathe([(0, 2.6), (2.6, 2.6), (1.4, 3.2), (.9, 5.4), (1.3, 6.6), (2.4, 7.4), (0, 7.4)], 'silver')
    lathe([(0, 7.0), (4.9, 13.0), (5.3, 14.0), (3.4, 16.9), (0, 16.9)], 'crystal', 8, smooth=False, auto=0)
    for a in range(4):
        t = a * PI / 2 + PI / 4
        c, s = math.cos(t), math.sin(t)
        tube([(c * 1.6, s * 1.6, 7.0), (c * 3.4, s * 3.4, 9.6), (c * 5.0, s * 5.0, 12.6), (c * 5.35, s * 5.35, 14.4), (c * 4.7, s * 4.7, 15.0)], .3, 'silver')
    return dict(tilt=0, shelf=True)


def cup():
    lathe([(0, 0), (6.6, 0), (6.6, 2.4), (6.1, 2.8), (6.1, 5.6), (6.6, 6.0), (6.6, 6.6), (5.2, 7.1), (0, 7.1)], 'marble')
    for z in (.35, 6.05):
        lathe([(6.5, z), (6.75, z), (6.75, z + .45), (6.5, z + .45)], 'silver')
    for a in range(-1, 2):
        plate(round_poly([(-1.5, 3.2), (1.5, 3.2), (1.5, 5.1), (-1.5, 5.1)], .25), .22, 'gold', .07, (6.12 * math.sin(a * .62), -6.12 * math.cos(a * .62), 0), (PI / 2, 0, a * .62))
    lathe([(0, 7.1), (4.4, 7.1), (3.4, 7.9), (1.6, 9.0), (1.15, 10.6), (1.9, 11.7), (1.15, 12.7), (1.7, 13.7), (4.2, 15.0), (6.3, 17.4), (7.3, 20.6), (7.6, 24.6), (8.1, 25.2), (7.7, 25.6), (7.1, 24.8), (6.6, 20.8), (4.5, 17.2), (0, 16.2)], 'silver')
    for z, r in ((20.6, 7.32), (22.4, 7.5)):
        lathe([(r - .1, z), (r + .16, z), (r + .16, z + .42), (r - .1, z + .42)], 'gold')
    for m in (-1, 1):
        tube([(m * 7.3, 0, 23.6), (m * 9.6, 0, 24.6), (m * 11.8, 0, 22.6), (m * 11.0, 0, 18.8), (m * 8.2, 0, 16.4), (m * 5.4, 0, 16.0)], .55, 'silver')
    lathe([(0, 25.2), (7.1, 25.2), (6.4, 26.6), (3.2, 28.0), (1.0, 28.6), (.7, 29.6), (0, 29.6)], 'silver')
    plate(star(3.0, 1.32), 1.1, 'gold', .3, (0, 0, 32))
    return dict(tilt=4)


def ribbon(cols, top=13.6, w=3.0, low=6.3):
    """고리에 걸려 두 겹으로 내려온 리본. cols: 왼쪽부터 색 줄"""
    n = len(cols)
    for side in (1, -1):
        for i, c in enumerate(cols):
            a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            x0 = side * .75
            k = .62  # 고리 쪽은 접혀서 좁다
            plate([(x0 + a * k, top), (x0 + b * k, top), (b * .9, low), (a * .9, low)], .16, c, .03, (0, .12 * side + .15, 0))
    tube([(math.cos(t) * 1.0, 0, low - .3 + math.sin(t) * .8) for t in [2 * PI * i / 12 for i in range(12)]], .2, 'gold', True)


def m_star():
    ribbon(('rib_blue', 'rib_white', 'rib_blue'))
    plate(round_poly(star(5.6, 2.75), .5), 1.05, 'gold', .3, (0, -.2, 0))
    plate(round_poly(star(3.7, 1.75), .3), .5, 'gold2', .14, (0, -.75, 0))
    for a in (90, 210, 330):
        plate(star(.95, .42, at=(1.35 * math.cos(math.radians(a)), 1.35 * math.sin(math.radians(a)))), .34, 'white', .08, (0, -1.02, 0))
    return dict(tilt=0, hang=13.6)


def m_flame():
    ribbon(('rib_black', 'rib_yellow', 'rib_black'))

    def flame(s, dy):
        p = [(0, -5.2), (2.6, -4.7), (4.4, -2.9), (4.7, -.6), (3.9, 1.7), (2.9, .5), (2.7, 3.0), (1.0, 6.0), (-.2, 3.7), (-1.5, 2.3), (-2.5, 3.2), (-3.4, 1.2), (-4.6, -.8), (-4.4, -3.0), (-2.6, -4.7)]
        return round_poly([(x * s, (z + 5.2) * s - 5.2 + dy) for x, z in p], .8)
    plate(flame(1.0, 0), 1.0, 'red', .3, (0, -.1, 0))
    plate(flame(.70, .35), .55, 'orange', .16, (0, -.6, 0))
    plate(flame(.40, .75), .5, 'yellow', .14, (0, -.85, 0))
    tube([(x, -.1, z) for x, z in flame(1.02, -.05)], .26, 'gold', True)
    return dict(tilt=0, hang=13.6)


def m_three():
    ribbon(('rib_green', 'rib_white', 'rib_green'))
    for a in (90, 210, 330):
        x, z = 2.7 * math.cos(math.radians(a)), 2.7 * math.sin(math.radians(a)) - .4
        plate(circle(2.75, at=(x, z)), .95, 'silver', .28, (0, 0, 0))
        plate(circle(1.75, at=(x, z)), .5, 'green', .12, (0, -.45, 0))
        plate(star(1.05, .46, at=(x, z)), .4, 'silver', .1, (0, -.72, 0))
    plate(circle(1.5, at=(0, -.4)), 1.2, 'silver', .3)
    return dict(tilt=0, hang=13.6)


def m_crown():
    ribbon(('rib_purple', 'rib_yellow', 'rib_purple'))
    c = [(-5.4, -4.2), (5.4, -4.2), (6.0, 3.4), (3.1, .2), (0, 5.0), (-3.1, .2), (-6.0, 3.4)]
    plate(round_poly(c, .45), 1.05, 'gold', .3, (0, 0, 0))
    plate(round_poly([(-5.0, -3.9), (5.0, -3.9), (5.1, -2.1), (-5.1, -2.1)], .3), .5, 'gold2', .14, (0, -.5, 0))
    for x, z, k in ((-6.0, 3.9, 'red'), (0, 5.5, 'purple'), (6.0, 3.9, 'red')):
        lathe([(0, -.85), (.6, -.6), (.85, 0), (.6, .6), (0, .85)], k, 24, (x, 0, z))
    for x, k in ((-3.0, 'blue'), (0, 'red'), (3.0, 'blue')):
        plate(round_poly([(x - .75, -3), (x, -2.35), (x + .75, -3), (x, -3.65)], .15), .5, k, .16, (0, -.78, 0))
    return dict(tilt=0, hang=13.6)


def first():
    box((11, 6, 1.7), 'oak', (0, 0, .85), .3)
    box((8.6, 1.0, 1.0), 'oak', (0, -1.75, 1.9), .2)
    box((8.6, 1.0, 1.0), 'oak', (0, 1.75, 1.9), .2)
    n = len(MADE)
    lathe([(0, -1.27), (3.5, -1.27), (3.81, -1.0)] + [(3.81, -1.0 + 2.0 * i / 6) for i in range(1, 6)] + [(3.81, 1.0), (3.5, 1.27), (0, 1.27)], 'rubber', 96, rot=(PI / 2, 0, 0))
    for o in MADE[n:]:
        o.location = (0, 0, 5.4)
    # 앞면을 가로지르는 흰 테이프
    plate(round_poly([(-3.55, 4.15), (3.6, 4.35), (3.55, 6.65), (-3.6, 6.45)], .12), .1, 'tape', .03, (0, -1.31, 0))
    return dict(tilt=9)


def tape():
    z = 0
    for r, h, k, dx in ((3.9, 2.5, 'tapeb', 0), (3.7, 2.5, 'tape', .35), (3.8, 2.5, 'tapeu', -.25), (3.6, 2.5, 'tapey', .2)):
        lathe([(2.0, 0), (r - .15, 0), (r, .15), (r, h - .15), (r - .15, h), (2.0, h), (2.0, h * .5)], k, 72, (dx, 0, z))
        lathe([(1.72, .02), (2.04, .02), (2.04, h - .02), (1.72, h - .02), (1.72, h * .5)], mat('card', '#c9a26d', .8), 48, (dx, 0, z))
        z += h + .03
    plate(round_poly([(0, .3), (2.8, .1), (2.8, 2.3), (0, 2.25)], .1), .12, 'tapey', .03, (3.2, -1.0, 7.6), (PI / 2, 0, -.5))
    return dict(tilt=14)


def goldpuck():
    lathe([(0, 0), (6.6, 0), (6.6, 1.5), (6.1, 2.0), (0, 2.0)], 'walnut')
    lathe([(5.55, 2.0), (6.0, 2.0), (6.0, 2.35), (5.55, 2.35)], 'gold')
    lathe([(0, 2.0), (1.6, 2.0), (.7, 2.6), (.5, 4.2), (1.5, 4.7), (0, 4.7)], 'gold2')
    lathe([(0, -1.27), (3.5, -1.27), (3.81, -1.0), (3.81, 1.0), (3.5, 1.27), (0, 1.27)], 'gold', 96, (0, 0, 8.4), rot=(PI / 2, 0, 0))
    plate(star(2.2, .96), .4, 'gold2', .12, (0, -1.32, 8.4))
    prof = [(5.6, 2.1), (5.6, 9.6)] + [(5.6 * math.cos(a), 9.6 + 5.6 * math.sin(a)) for a in [PI / 2 * i / 16 for i in range(1, 16)]] + [(0, 15.2)]
    inner = [(r - .16 if r > .2 else 0, z - (.16 if i > 1 else 0)) for i, (r, z) in enumerate(prof)][::-1]
    lathe(prof + inner, 'glass')
    lathe([(0, 15.15), (.4, 15.2), (.75, 15.9), (.4, 16.6), (0, 16.7)], 'gold', 24)
    return dict(tilt=0, shelf=True)


def helmet():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * 7.0, v.co.y * 8.6, v.co.z * 7.2))
    # 얼굴 쪽과 목 쪽을 잘라 낸다
    for co, no in (((0, 0, -1.6), (0, .10, -1)), ):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    me = bpy.data.meshes.new('shell')
    bm.to_mesh(me)
    bm.free()
    o = add('shell', me, 'navy', auto=60)
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness = .5
    s.offset = -1
    z0 = 6.6
    o.location = (0, 0, z0)
    for m in (-1, 1):  # 귀 덮개
        p = [(-3.4, 0), (3.6, 0), (3.2, -3.6), (1.2, -5.4), (-1.6, -5.2), (-3.0, -2.8)]
        plate(round_poly(p, 1.0), .7, 'navy', .22, (m * 6.65, .4, z0 - 1.2), (PI / 2, 0, m * PI / 2))
        lathe([(0, 0), (1.35, 0), (1.35, .2), (1.0, .35), (0, .35)], 'yellow', 32, (m * 7.0, -.2, z0 - 3.4), rot=(0, m * PI / 2, 0))
        tube([(m * 6.6, -1.2, z0 - 5.6), (m * 5.6, -3.6, z0 - 8.0), (m * 2.4, -5.2, z0 - 9.2), (0, -5.5, z0 - 9.4)], .28, 'rubber')
    # 정수리 노란 줄과 숨구멍
    for x, w, k in ((0, 1.5, 'yellow'), ):
        pts = [(x, -8.62 * math.cos(t), z0 + 7.24 * math.sin(t)) for t in [math.radians(6 + 168 * i / 20) for i in range(21)]]
        b = tube(pts, .1, k)
        b.data.bevel_mode = 'ROUND'
        b.data.extrude = w / 2
        b.data.bevel_depth = .06
        b.data.twist_mode = 'Z_UP'
    for m in (-1, 1):
        for y, a in ((-4.4, 40), (-1.4, 58), (1.8, 58)):
            t = math.radians(a)
            xx = m * 3.1
            zz = z0 + 7.2 * math.sqrt(max(0, 1 - (xx / 7.0) ** 2 - (y / 8.6) ** 2))
            box((.75, 2.0, .3), 'rubber', (xx, y, zz + .02), .12, (0, m * .48, 0))
    # 투명 바이저
    vis = []
    for i in range(25):
        t = math.radians(-68 + 136 * i / 24)
        vis.append((7.35 * math.sin(t), -9.0 * math.cos(t)))
    bm = bmesh.new()
    rows = [[bm.verts.new((x, y, z0 - .6)) for x, y in vis], [bm.verts.new((x * 1.0, y * 1.01, z0 - 3.0)) for x, y in vis], [bm.verts.new((x * .95, y * .985, z0 - 5.2)) for x, y in vis]]
    for a, b in zip(rows, rows[1:]):
        for i in range(24):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    me = bpy.data.meshes.new('visor')
    bm.to_mesh(me)
    bm.free()
    v = add('visor', me, 'glass', auto=0)
    q = v.modifiers.new('s', 'SOLIDIFY')
    q.thickness = .18
    for o in MADE:
        pass
    return dict(tilt=10, turn=-32, lift=3.2)


def jar():
    """작은 별이 가득한 유리병"""
    import random
    rnd = random.Random(4)
    prof = [(0, .35), (3.7, .35), (4.1, .8), (4.1, 7.6), (3.7, 8.7), (3.1, 9.3), (3.1, 10.2), (3.35, 10.4)]
    inner = [(3.1, 10.4), (2.9, 10.2), (2.9, 9.2), (3.5, 8.6), (3.9, 7.5), (3.9, .9), (3.6, .6), (0, .6)]
    lathe(prof + inner, 'glass')
    lathe([(0, 9.5), (2.85, 9.5), (3.0, 10.3), (3.25, 11.6), (3.1, 11.9), (0, 11.9)], mat('cork', '#c99a62', .75))
    lathe([(3.15, 9.35), (3.38, 9.35), (3.38, 9.75), (3.15, 9.75)], 'gold')
    glow = mat('starglow', '#ffce3a', .35, 0, .5, 0, .55)
    n = 0
    while n < 26:
        x, y, z = rnd.uniform(-2.9, 2.9), rnd.uniform(-2.9, 2.9), rnd.uniform(1.5, 7.6)
        if math.hypot(x, y) > 2.85:
            continue
        plate(round_poly(star(rnd.uniform(.8, 1.15), .52), .16), .42, glow, .13, (x, y, z), (PI / 2 + rnd.uniform(-.5, .5), rnd.uniform(-1, 1), rnd.uniform(-1.2, 1.2)))
        n += 1
    return dict(tilt=8)


ITEMS = dict(speed=speed, react=react, control=control, wide=wide, sense=sense, cup=cup, star=m_star, flame=m_flame, three=m_three, crown=m_crown, first=first, tape=tape, goldpuck=goldpuck, helmet=helmet, jar=jar)

# ---------- 빛, 바닥과 벽(그림자만) ----------
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
tex = nt.nodes.new('ShaderNodeTexEnvironment')
tex.image = bpy.data.images.load(ENV)
nt.links.new(tex.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = .95


def area(loc, tgt, size, e, col):
    li = bpy.data.lights.new('a', 'AREA')
    li.energy = e
    li.size = size
    li.color = col
    o = bpy.data.objects.new('a', li)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


area((-70, -46, 62), (0, 0, 9), 34, 150000, (1, .95, .86))    # 왼쪽 창
area((60, -80, 50), (0, 0, 9), 60, 52000, (1, .97, .94))
area((0, -30, 110), (0, 0, 9), 50, 42000, (1, .98, .95))
area((-46, -108, 62), (0, 0, 9), 62, 46000, (1, .97, .92))
area((52, -112, -6), (0, 0, 9), 40, 11000, (1, .93, .84))
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
floor = bpy.context.object
floor.is_shadow_catcher = True
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 9, 0), rotation=(PI / 2, 0, 0))
wall = bpy.context.object
wall.is_shadow_catcher = True
cd = bpy.data.cameras.new('c')
cam = bpy.data.objects.new('c', cd)
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'OPTIX'
pr.get_devices()
for d in pr.devices:
    d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
sc.cycles.samples = 48 if DRAFT else 128
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPTIX'
sc.cycles.max_bounces = 12
sc.cycles.transmission_bounces = 10
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Khronos PBR Neutral'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
info = {}
for name, make in ITEMS.items():
    if ONLY and name not in ONLY:
        continue
    MADE.clear()
    t0 = time.time()
    opt = make()
    root = bpy.data.objects.new(name, None)
    sc.collection.objects.link(root)
    bpy.context.view_layer.update()
    for o in MADE:
        mw = o.matrix_world.copy()
        o.parent = root
        o.matrix_world = mw
    root.rotation_euler = (0, 0, math.radians(opt.get('turn', 0)))
    root.location = (0, 0, opt.get('lift', 0))
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((9e9,) * 3), Vector((-9e9,) * 3)
    for o in MADE:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            q = ev.matrix_world @ v.co
            lo = Vector(map(min, lo, q))
            hi = Vector(map(max, hi, q))
        ev.to_mesh_clear()
    if SPIN:
        import os
        os.makedirs(OUT + 'spin', exist_ok=True)
        c = (lo + hi) / 2
        rad = max(max(math.hypot(x - 0, y - 0) for x in (lo.x, hi.x) for y in (lo.y, hi.y)) * .82, (hi.z - lo.z) / 2)
        rad = max(max(abs(lo.x), abs(hi.x)) * 1.02, (hi.z - lo.z) / 2 * 1.04, max(abs(lo.y), abs(hi.y))) * 1.06
        floor.hide_render = wall.hide_render = True
        sc.render.resolution_x = sc.render.resolution_y = 340
        sc.cycles.samples = 72
        cd.sensor_fit = 'HORIZONTAL'
        cd.sensor_width = 36
        dist = 120
        cd.lens = 36 * dist / (2 * rad)
        sc.cycles.film_transparent_glass = name in ('goldpuck', 'helmet', 'jar')
        aim = Vector((0, 0, c.z))
        t = math.radians(9)
        cam.location = aim + Vector((0, -dist * math.cos(t), dist * math.sin(t)))
        cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()
        turn0 = opt.get('turn', 0)
        for f in range(30):
            root.rotation_euler = (0, 0, math.radians(turn0 + f * 12))
            sc.render.filepath = OUT + 'spin/%s-%02d.png' % (name, f)
            bpy.ops.render.render(write_still=True)
        for o in MADE + [root]:
            bpy.data.objects.remove(o)
        print('spin', name, round(time.time() - t0, 1), 's')
        continue
    hang = opt.get('hang')
    floor.hide_render = wall.hide_render = True
    sc.cycles.film_transparent_glass = name in ('goldpuck', 'helmet', 'jar')
    wall.location.y = 1.4
    pad = 2.6
    x0, x1, z0, z1 = lo.x - pad, hi.x + pad + 2.2, lo.z - (pad if hang else .4), hi.z + (.15 if hang else pad * .7)
    W, H = x1 - x0, z1 - z0
    k = 14 if DRAFT else 24  # 1cm = 몇 px
    sc.render.resolution_x = round(W * k)
    sc.render.resolution_y = round(H * k)
    cd.sensor_fit = 'HORIZONTAL'
    D = 170
    tilt = math.radians(opt.get('tilt', 6))
    cd.sensor_width = 36
    cd.lens = 36 * D / W
    c = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
    cam.location = c + Vector((0, -D * math.cos(tilt), D * math.sin(tilt)))
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = OUT + name + '.png'
    bpy.ops.render.render(write_still=True)
    info[name] = dict(w=round(W, 2), h=round(H, 2), ground=round((0 - z0) / H, 4), cx=round((0 - x0) / W, 4), hang=bool(hang))
    # GLB: 그림자 바닥은 빼고
    for o in sc.objects:
        o.select_set(False)
    for o in MADE:
        o.select_set(True)
    root.rotation_euler = (0, 0, 0)
    root.location = (0, 0, 0)
    if not DRAFT:
        bpy.ops.export_scene.gltf(filepath=OUT + name + '.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT')
    for o in MADE + [root]:
        bpy.data.objects.remove(o)
    print('item', name, info[name], round(time.time() - t0, 1), 's')
old = {}
try:
    old = json.load(open(OUT + 'items.json'))
except Exception:
    pass
json.dump({**old, **info}, open(OUT + 'items.json', 'w'), indent=1)
