# 하키 유니폼 앞과 뒤 (소매를 내린 제품 사진 모양, 주름 없음). 하얀 옷 그림과 옷 자리(가림막)를 만든다
# 쓰는 법: blender -b --factory-startup -P kit.py -- <저장 폴더> [draft]
import bpy, bmesh, math, sys, time, json
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0].rstrip('/') + '/'
DRAFT = 'draft' in A
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
PI = math.pi


# ---------- 옷본 (미터, x 오른쪽, y 아래, 어깨 높이의 가운데가 0). src/jersey.js 의 자리와 같은 수 ----------
def bez(p0, p1, p2, p3, n, end=False):
    t = np.linspace(0, 1, n, endpoint=end)[:, None]
    p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


N = (.102, .004)
SIDE = np.vstack([                                                       # 어깨에서 밑단까지 (오른쪽 반)
    bez(N, (.165, .012), (.235, .032), (.300, .066), 46),                # 어깨
    bez((.300, .066), (.392, .112), (.412, .360), (.456, .764), 120),    # 소매 바깥
    bez((.456, .764), (.412, .776), (.368, .782), (.322, .786), 30),     # 소매 끝
    bez((.322, .786), (.314, .620), (.304, .460), (.288, .328), 90),     # 소매 안
    bez((.288, .328), (.287, .500), (.290, .700), (.296, .858), 100),    # 옆선
    bez((.296, .858), (.2, .876), (.1, .884), (0, .884), 60),            # 밑단
    [(0, .884)]])
ARM = bez((.300, .066), (.268, .140), (.266, .240), (.288, .328), 60, True)      # 소매 이음
SEAM_F = bez((.027, .128), (.058, .106), (.100, .062), N, 44, True)              # 앞 목선 (목둘레가 붙는 선)
NOTCH = np.array([(0, .214)]) + (np.array([(.027, .128)]) - np.array([(0, .214)])) * np.linspace(0, 1, 22, endpoint=False)[:, None]  # 끈이 지나는 트임
NECK_B = bez((0, .026), (.045, .026), (.086, .018), N, 30, True)                 # 뒤 목선
FRONT = np.vstack([NOTCH, SEAM_F[:-1], SIDE])
BACK = np.vstack([NECK_B[:-1], SIDE])


def mirror(half):
    h = half if abs(half[0][0]) < 1e-9 else np.vstack([[(0, half[0][1])], half])
    return np.vstack([h, (h[1:-1] * [-1, 1])[::-1]])


def inside(P, L):
    x, y = P[:, 0], P[:, 1]
    c = np.zeros(len(P), bool)
    X2, Y2 = np.roll(L[:, 0], -1), np.roll(L[:, 1], -1)
    for a, b, d, e in zip(L[:, 0], L[:, 1], X2, Y2):
        k = (b > y) != (e > y)
        c ^= k & (x < (d - a) * (y - b) / ((e - b) if e != b else 1e-12) + a)
    return c


def dist(P, L, closed=False):
    A0 = L if closed else L[:-1]
    B0 = np.roll(L, -1, 0) if closed else L[1:]
    out = np.full(len(P), 9.)
    for i in range(0, len(P), 4000):
        p = P[i:i + 4000, None]
        ab = B0 - A0
        t = np.clip(((p - A0) * ab).sum(-1) / np.maximum((ab ** 2).sum(-1), 1e-12), 0, 1)
        q = A0 + t[..., None] * ab
        out[i:i + 4000] = np.sqrt(((p - q) ** 2).sum(-1)).min(1)
    return out


def smooth(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


STEP = .0036 if DRAFT else .0025
BACK_GAP = .012


def cloth(name, line, zf, step=STEP, lift=0.):
    """옷본(닫힌 선)을 촘촘히 채우고 높이를 준다. zf(점, 가장자리까지 거리) -> 높이"""
    x0, y0 = line.min(0)
    x1, y1 = line.max(0)
    gx, gy = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step))
    gx = gx + (np.arange(gx.shape[0]) % 2)[:, None] * step / 2
    G = np.c_[gx.ravel(), gy.ravel()]
    G = G[inside(G, line)]
    d = dist(G, line, True)
    k = d > step * .6
    P = np.vstack([line, G[k]])
    D = np.r_[np.zeros(len(line)), d[k]]
    z = zf(P, D) + lift
    n = len(line)
    co, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in P.tolist()], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-6)
    m = len(co)
    V = [(c[0], -(z[min(i, len(z) - 1)] + BACK_GAP), -c[1]) for i, c in enumerate(co)] + [(line[i][0], -BACK_GAP * .3, -line[i][1]) for i in range(n)]
    F = [tuple(f) for f in faces] + [(i, (i + 1) % n, m + (i + 1) % n, m + i) for i in range(n)]
    return mesh(name, V, F)


def mesh(name, V, F):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], F)
    me.validate()
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    for p in me.polygons:
        p.use_smooth = True
    return o


def seam(d, a=.0011):
    return -a * np.exp(-(d / .0021) ** 2) + a * .55 * np.exp(-((d - .0054) / .0025) ** 2)


HEM = SIDE[-61:] - [0, .024]
CUF = np.array([(.456, .764), (.322, .786)]) - [.004, .024]
YOKE_B = np.vstack([bez((0, .128), (.1, .128), (.2, .132), (.272, .146), 50, True)])
YOKE_F = np.vstack([bez((.094, .052), (.150, .078), (.215, .118), (.272, .150), 50, True)])


EDGE = [bez((.300, .066), (.392, .112), (.412, .360), (.456, .764), 90, True), bez((.322, .786), (.314, .620), (.304, .460), (.288, .328), 60, True)]
BODY_SIDE = bez((.288, .328), (.287, .500), (.290, .700), (.296, .858), 60, True)


def body(P, D, front):
    T, R = .0088, .0125
    u = np.clip(D / R, 0, 1)
    z = T * (1 - (1 - u) ** 2.4) ** (1 / 2.4)
    ax = np.abs(P[:, 0])
    Pa = np.c_[ax, P[:, 1]]
    dA = dist(Pa, ARM)
    bx = np.interp(P[:, 1], ARM[:, 1], ARM[:, 0])
    slv = ((ax > bx) & (P[:, 1] > .06) & (P[:, 1] < .328)) | ((ax > .2995) & (P[:, 1] > .066)) | ((P[:, 1] >= .328) & (ax > .2975 + (P[:, 1] - .328) * .012) & (P[:, 1] < .80))
    # 소매는 둥근 통처럼 조금 볼록하고, 몸판보다 살짝 뒤에 있다. 몸판은 가운데가 아주 조금 앞으로
    step = smooth(np.where(slv, dA, -dA), -.003, .0045)
    z = z + np.where(slv, step * (.0075 * smooth(np.minimum(dist(Pa, EDGE[0]), dist(Pa, EDGE[1])), 0, .06) - .0035 * np.exp(-dA / .014)), .0025 * smooth(np.minimum(dist(Pa, BODY_SIDE), dA), 0, .16))
    z = z + seam(dA, .0014)
    y = YOKE_F if front else YOKE_B
    z = z + np.where(~slv, seam(dist(Pa, y), .0009), 0)
    z = z + seam(dist(Pa, HEM), .0008) + seam(dist(Pa, CUF), .0008)
    return z


OBJ = {'front': [], 'back': []}
flat = lambda t, r: (lambda P, D: t * (1 - (1 - np.clip(D / r, 0, 1)) ** 2.2) ** (1 / 2.2))


def band(seam_line, width, name, lift, half=True, inner=1, rib=True):
    """목둘레 골지 띠: 선을 따라 폭 width. inner: 1 이면 목 쪽으로"""
    L = seam_line
    tan = np.gradient(L, axis=0)
    nor = np.c_[tan[:, 1], -tan[:, 0]]
    nor /= np.linalg.norm(nor, axis=1)[:, None]
    rows = 13
    cols = len(L)
    V = []
    for r in range(rows):
        v = r / (rows - 1)
        h = lift + .0075 * math.sqrt(max(0, 1 - (2 * v - 1) ** 2))
        q = L + nor * inner * (-.003 + (np.reshape(width, (-1, 1)) + .003) * v)
        for i, (x, y) in enumerate(q):
            V.append((x, -(h + (.0005 * math.sin(i * PI / 1.5) if rib and .15 < v < .85 else 0) + BACK_GAP), -y))
    F = [(r * cols + i, r * cols + i + 1, (r + 1) * cols + i + 1, (r + 1) * cols + i) for r in range(rows - 1) for i in range(cols - 1)]
    edge = list(range(cols)) + [r * cols + cols - 1 for r in range(1, rows)] + [(rows - 1) * cols + i for i in range(cols - 2, -1, -1)] + [r * cols for r in range(rows - 2, 0, -1)]
    b = len(V)
    V += [(V[i][0], -BACK_GAP * .4, V[i][2]) for i in edge]
    F += [(edge[i], edge[(i + 1) % len(edge)], b + (i + 1) % len(edge), b + i) for i in range(len(edge))]
    out = [mesh(name, V, F)]
    if half:
        out.append(mesh(name + '-m', [(-x, y, z) for x, y, z in V], [tuple(reversed(f)) for f in F]))
    return out


def tube(pts, r, name):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 5
    cu.use_fill_caps = True
    s = cu.splines.new('BEZIER')
    s.bezier_points.add(len(pts) - 1)
    for p, (x, y, h) in zip(s.bezier_points, pts):
        p.co = (x, -(h + BACK_GAP), -y)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu)
    sc.collection.objects.link(o)
    return o


# ---------- 앞 ----------
F = OBJ['front']
OVER = bez(N, (.107, -.022), (.070, -.046), (0, -.046), 40, True)                # 어깨를 넘어 뒤로
HALF_RING = np.vstack([SEAM_F, OVER[1:]])
RING = np.vstack([HALF_RING, (HALF_RING[:-1] * [-1, 1])[::-1]])
WIDE = np.interp(RING[:, 1], [-.046, -.02, .03], [.027, .030, .034])
tg = np.gradient(RING, axis=0)
nr = np.c_[tg[:, 1], -tg[:, 0]]
nr /= np.linalg.norm(nr, axis=1)[:, None]
RING_IN = RING - nr * WIDE[:, None]
under = np.vstack([(RING + RING_IN)[2:-2] / 2, [(-.012, .150)], [(0, .176)], [(.012, .150)]])
F.append(cloth('inside', under, flat(.0015, .01), .004, -.0085))                            # 목 안쪽 (뒤판의 속)
F.append(cloth('label', np.array([(-.017, .016), (.017, .016), (.017, .040), (-.017, .040)], float), flat(.0012, .003), .004, -.0068))
F.append(cloth('tongue', mirror(np.vstack([[(0, .092)], [(.030, .096)], [(.034, .130)], [(.010, .206)], [(0, .222)]])), flat(.0015, .006), .003, -.0015))
F.append(cloth('body', mirror(FRONT), lambda P, D: body(P, D, True)))
F += band(RING, WIDE, 'collar', .0100, False, -1)
EY = [(.0305, .137), (.0245, .160), (.0185, .183)]
hz = .0140
for (ax_, ay), (bx_, by) in zip(EY, EY[1:]):
    for m in (-1, 1):
        F.append(tube([(m * ax_, ay, hz - .003), (0, (ay + by) / 2, hz + (.0045 if m > 0 else .001)), (-m * bx_, by, hz - .003)], .0029, 'lace'))
F.append(tube([(-EY[0][0], EY[0][1], hz - .003), (0, EY[0][1] - .003, hz + .003), (EY[0][0], EY[0][1], hz - .003)], .0029, 'lace'))
for m in (-1, 1):
    F.append(tube([(m * .0185, .183, hz - .003), (m * .006, .186, hz + .002), (m * .001, .188, hz + .003)], .0029, 'lace'))
    F.append(tube([(m * .0305, .137, hz - .002), (m * .041, .146, hz + .002), (m * .0435, .180, hz), (m * .0425, .222, hz - .001), (m * .0430, .248, hz - .001)], .0027, 'lace'))
# ---------- 뒤 ----------
B = OBJ['back']
B.append(cloth('body-b', mirror(BACK), lambda P, D: body(P, D, False)))
nb = np.vstack([(NECK_B[1:] * [-1, 1])[::-1], NECK_B])
B += band(nb, .032, 'collar-b', .0095, False, 1)


# ---------- 재질, 벽, 빛 ----------
def lin(h):
    h = h.lstrip('#')
    w = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((q / 12.92 if q <= .04045 else ((q + .055) / 1.055) ** 2.4) for q in w) + (1,)


def mat(name, col, rough=.9, sheen=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    return m


white = mat('cloth', '#f1f3f5', .9, .15)
for o in F + B:
    o.data.materials.append(white)
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -.4), rotation=(PI / 2, 0, 0))
wall = bpy.context.object
wall.data.materials.append(mat('wall', '#d3e0ec', .92))
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.78, .87, 1, 1)
bg.inputs[1].default_value = .34


def area(loc, tgt, size, e, col):
    li = bpy.data.lights.new('a', 'AREA')
    li.energy = e
    li.size = size
    li.color = col
    o = bpy.data.objects.new('a', li)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


area((-2.4, -1.2, 1.3), (0, 0, -.42), .8, 108, (1, .975, .94))
area((2.6, -3.2, .4), (.1, 0, -.45), 2.6, 24, (.88, .94, 1))
area((0, -3.6, 1.2), (0, 0, -.45), 2.6, 52, (1, .99, .98))
cd = bpy.data.cameras.new('c')
cd.sensor_width = 36
cd.sensor_fit = 'HORIZONTAL'
WD = 1.30
cd.lens = 36 * 6 / WD
cam = bpy.data.objects.new('c', cd)
sc.collection.objects.link(cam)
cam.location = (0, -6, -.43)
cam.rotation_euler = (PI / 2, 0, 0)
sc.camera = cam
RX, RY = (600, 750) if DRAFT else (1200, 1500)
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'OPTIX'
pr.get_devices()
for d in pr.devices:
    d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPTIX'
sc.cycles.max_bounces = 5
sc.view_settings.view_transform = 'Khronos PBR Neutral'
sc.render.image_settings.file_format = 'PNG'
sc.render.resolution_x = RX
sc.render.resolution_y = RY
bpy.context.view_layer.update()
f = lambda x, y: (lambda q: [round(q.x * RX, 2), round((1 - q.y) * RY, 2)])(world_to_camera_view(sc, cam, Vector((x, -(BACK_GAP + .0110), -y))))
info = {'w': RX, 'h': RY, 'o': f(0, 0), 'x1': f(1, 0), 'y1': f(0, 1)}
print('anchors', json.dumps(info))
r3 = lambda L: [[round(float(x), 4), round(float(y), 4)] for x, y in L]
json.dump({'ring': r3(RING[::3]), 'ringIn': r3(RING_IN[::3]), 'seamF': r3(SEAM_F[::6]), 'neckB': r3(NECK_B[::5]), 'eyes': EY}, open(OUT + 'paint.json', 'w'))
open(OUT + 'anchors.json', 'w').write(json.dumps(info))
em = bpy.data.materials.new('em')
em.use_nodes = True
nt = em.node_tree
nt.nodes.clear()
e = nt.nodes.new('ShaderNodeEmission')
ou = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(e.outputs[0], ou.inputs[0])
if not DRAFT:
    bpy.ops.wm.save_as_mainfile(filepath=OUT + 'kit.blend')
for side in ('front', 'back'):
    for k, os_ in OBJ.items():
        for o in os_:
            o.hide_render = k != side
    for kind in ('', '-mask'):
        t = time.time()
        sc.render.film_transparent = bool(kind)
        wall.hide_render = bool(kind)
        sc.cycles.samples = 32 if kind else (96 if DRAFT else 384)
        sc.cycles.use_denoising = not kind
        sc.view_layers[0].material_override = em if kind else None
        sc.render.filepath = OUT + side + kind + '.png'
        bpy.ops.render.render(write_still=True)
        print('done', side + kind, round(time.time() - t, 1), 's')
