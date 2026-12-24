# 내 방 액자에 붙이는 귀여운 자석. 쓰는 법: blender -b --factory-startup -P magnets.py -- <저장 폴더> <방 그림> [draft]
# 모양 만드는 도구(plate, tube, lathe ...)는 items.py 의 앞부분을 그대로 쓴다
import os
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'items.py'), encoding='utf-8').read()
exec(SRC[:SRC.index('# ---------- 물건 (단위 cm')])
exec(SRC[SRC.index('# ---------- 빛, 바닥과 벽'):SRC.index('info = {}')])
floor.hide_render = wall.hide_render = True
bg.inputs[1].default_value = 1.05


def gl(name, col, rough=.22, coat=.7):
    return mat('g_' + name, col, rough, 0, coat)


C = dict(black=gl('black', '#23262d'), white=gl('white', '#fbfbfa', .3), navy=gl('navy', '#1b2d52'), red=gl('red', '#e0313a'), blue=gl('blue', '#2f7de0'), sky=gl('sky', '#8fd0f7'), yellow=gl('yellow', '#ffc72c'), orange=gl('orange', '#f5792a'), green=gl('green', '#2fae6d'), pink=gl('pink', '#ff9fb0', .4), purple=gl('purple', '#7a4fd0'), dark=gl('dark', '#14161b', .15), silver=mat('silver', '#c3ccd8', .2, 1), brown=gl('brown', '#a86a34'), grey=gl('grey', '#dfe5ec', .35))


def oval(rx, rz, at=(0, 0), n=48):
    return [(at[0] + rx * math.cos(2 * PI * i / n), at[1] + rz * math.sin(2 * PI * i / n)) for i in range(n)]


def eyes(y, dx, z, r=.42, front=None):
    for m in (-1, 1):
        plate(oval(r, r * 1.22, (m * dx, z)), .3, C['white'], .1, (0, y, 0))
        plate(oval(r * .62, r * .8, (m * dx + .04, z - .02)), .24, C['dark'], .08, (0, y - .16, 0))
        plate(oval(r * .2, r * .24, (m * dx + .16, z + .16)), .16, C['white'], .04, (0, y - .28, 0))


def dots(y, dx, z, r=.3):
    for m in (-1, 1):
        plate(oval(r, r * 1.2, (m * dx, z)), .26, C['dark'], .1, (0, y, 0))
        plate(oval(r * .32, r * .34, (m * dx + .08, z + .14)), .12, C['white'], .03, (0, y - .13, 0))


def smile(y, w, z, col='dark', r=.13, deep=.55):
    pts = [(w * math.cos(t), y, z + deep * math.sin(t)) for t in [PI + PI * i / 12 for i in range(13)]]
    tube(pts, r, C[col])


def cheeks(y, dx, z, r=.42):
    for m in (-1, 1):
        plate(oval(r, r * .72, (m * dx, z)), .14, C['pink'], .05, (0, y, 0))


def puck():
    plate(oval(3.0, 3.0, n=72), 1.5, C['black'], .4)
    tube([(2.45 * math.cos(t), -.74, 2.45 * math.sin(t)) for t in [2 * PI * i / 40 for i in range(40)]], .07, mat('g_line', '#4a505b', .4), True)
    eyes(-.8, 1.05, .55, .52)
    smile(-.84, .95, -.5, 'white', .15, .7)
    cheeks(-.78, 1.75, -.35, .4)


def penguin():
    plate(round_poly([(-2.0, -3.3), (2.0, -3.3), (2.75, -1.2), (2.5, 1.2), (1.7, 3.3), (0, 4.0), (-1.7, 3.3), (-2.5, 1.2), (-2.75, -1.2)], 1.5, 8), 1.3, C['navy'], .42)
    for m in (-1, 1):
        plate(round_poly([(m * 2.2, 1.0), (m * 3.6, -1.0), (m * 3.3, -1.9), (m * 2.2, -1.2)], .6), .8, C['navy'], .3, (0, .1, 0))
        plate(oval(1.0, .46, (m * 1.05, -3.45)), 1.0, C['orange'], .3, (0, -.25, 0))
        plate(oval(1.0, 1.1, (m * .72, 1.75)), .5, C['white'], .14, (0, -.55, 0))
    plate(oval(1.75, 2.0, (0, -1.25)), .5, C['white'], .16, (0, -.55, 0))
    dots(-.86, .72, 1.95, .32)
    plate(round_poly([(-.62, 1.45), (.62, 1.45), (0, .62)], .2), .8, C['orange'], .2, (0, -.8, 0))
    cheeks(-.84, 1.35, 1.1, .32)
    plate(round_poly([(-2.15, .62), (2.15, .62), (2.2, -.25), (-2.2, -.25)], .35), 1.0, C['red'], .3, (0, -.6, 0))
    plate(round_poly([(.7, .0), (1.65, .0), (1.85, -2.1), (.95, -2.2)], .3), .7, C['red'], .22, (0, -.9, 0))
    tube([(3.35, -.7, 2.9), (3.3, -.7, .2), (3.15, -.7, -2.6)], .2, C['brown'], smooth=False)
    plate(round_poly([(2.95, -2.4), (3.4, -2.5), (3.6, -3.0), (5.0, -3.1), (5.05, -3.75), (3.2, -3.8)], .22), .45, C['white'], .14, (0, -.7, 0))


def bear():
    for m in (-1, 1):
        plate(oval(1.05, 1.05, (m * 2.2, 1.7)), 1.0, C['white'], .34)
        plate(oval(.55, .55, (m * 2.2, 1.65)), .3, C['pink'], .1, (0, -.55, 0))
    plate(oval(3.0, 2.65, (0, -.3), 64), 1.4, C['white'], .45)
    plate(oval(1.35, .95, (0, -1.25)), .6, C['grey'], .22, (0, -.75, 0))
    plate(oval(.5, .36, (0, -.72)), .5, C['dark'], .14, (0, -1.05, 0))
    smile(-1.12, .42, -1.42, 'dark', .1, .34)
    dots(-.82, 1.2, -.42, .36)
    cheeks(-.8, 2.05, -1.25, .45)
    plate(round_poly([(-2.75, .85), (2.75, .85), (2.35, 2.9), (.9, 3.9), (-.9, 3.9), (-2.35, 2.9)], 1.0, 7), 1.5, C['blue'], .42, (0, -.25, 0))
    plate(round_poly([(-3.0, .62), (3.0, .62), (3.0, 1.62), (-3.0, 1.62)], .48), 1.7, C['yellow'], .4, (0, -.35, 0))
    plate(oval(.85, .85, (0, 4.25)), 1.3, C['white'], .55, (0, -.2, 0))


def skate():
    boot = [(-2.3, 3.3), (.1, 3.3), (.35, .9), (2.1, .15), (3.1, -.35), (3.2, -1.6), (-2.35, -1.6), (-2.6, .4)]
    plate(round_poly(boot, .6, 6), 1.5, C['blue'], .42)
    plate(round_poly([(-2.5, 3.6), (.35, 3.6), (.3, 2.5), (-2.45, 2.5)], .4), 1.75, C['navy'], .36)
    plate(round_poly([(-2.6, -1.25), (3.35, -1.25), (3.35, -1.85), (-2.6, -1.85)], .25), 1.7, C['white'], .2)
    for x in (-1.6, 1.7):
        plate(round_poly([(x - .55, -1.8), (x + .55, -1.8), (x + .3, -2.7), (x - .3, -2.7)], .12), .7, C['white'], .14)
    plate(round_poly([(-2.9, -2.55), (3.1, -2.55), (3.75, -2.2), (3.5, -3.1), (-2.7, -3.2)], .25), .42, C['silver'], .12)
    for i in range(4):
        z = 1.95 - i * .62
        x = .02 + i * .12 + (.35 if i == 3 else 0)
        tube([(x - .75, -.86, z + .1), (x - .1, -.98, z), (x + .42, -.8, z - .15)], .13, C['white'])
    plate(star(.72, .32, at=(-1.4, .4)), .3, C['yellow'], .08, (0, -.8, 0))


def m_star2():
    plate(round_poly(star(3.6, 2.05), 1.0, 7), 1.5, C['yellow'], .5)
    dots(-.82, .8, .35, .34)
    smile(-.84, .55, -.35, 'dark', .13, .5)
    cheeks(-.8, 1.45, -.4, .38)


def flake():
    for i in range(6):
        a = PI / 6 + i * PI / 3
        c, s = math.cos(a), math.sin(a)
        tube([(0, 0, 0), (c * 3.4, 0, s * 3.4)], .46, C['sky'], smooth=False)
        for q, ln in ((1.5, 1.05), (2.45, .8)):
            for m in (-1, 1):
                b = a + m * PI / 4
                tube([(c * q, 0, s * q), (c * q + math.cos(b) * ln, 0, s * q + math.sin(b) * ln)], .36, C['sky'], smooth=False)
        lathe([(0, -.46), (.33, -.33), (.46, 0), (.33, .33), (0, .46)], C['sky'], 20, (c * 3.4, 0, s * 3.4))
    plate(oval(.95, .95), 1.1, C['white'], .36, (0, -.2, 0))
    dots(-.78, .34, .1, .15)
    smile(-.8, .22, -.14, 'dark', .06, .2)


def heart():
    half = [(0, 1.55), (.55, 2.45), (1.65, 2.95), (2.75, 2.45), (3.2, 1.2), (2.7, -.3), (1.3, -1.95), (0, -3.05)]
    plate(round_poly(half + [(-x, z) for x, z in half[-2:0:-1]], .75, 6), 1.5, C['red'], .5)
    tube([(-1.75, -.72, 2.05), (-2.25, -.72, 1.55), (-2.4, -.72, .85)], .18, C['white'])


def ball():
    lathe([(0, -1.2)] + [(2.6 * math.cos(a), 1.2 * math.sin(a)) for a in [-PI / 2 + PI * i / 20 for i in range(1, 20)]] + [(0, 1.2)], C['orange'], 72, rot=(PI / 2, 0, 0))
    hole = mat('g_hole', '#a8430f', .5)
    for x, z in [(0, 0)] + [(1.25 * math.cos(PI / 3 * i + .3), 1.25 * math.sin(PI / 3 * i + .3)) for i in range(6)] + [(2.1 * math.cos(PI / 4 * i), 2.1 * math.sin(PI / 4 * i)) for i in range(8)]:
        d = math.hypot(x, z)
        y = -1.2 * math.sqrt(max(0, 1 - (d / 2.6) ** 2))
        k = max(.55, math.sqrt(max(0, 1 - (d / 2.75) ** 2)))
        plate(oval(.34 * (k if abs(x) > abs(z) else 1), .34 * (k if abs(z) >= abs(x) else 1), (x, z)), .3, hole, .08, (0, y + .06, 0))


def glyph(parts, col, h=5.2):
    k = h / 7
    cut = {'c': 1.05, 'i': .42, '': 0}
    loops = []
    for part in parts.split('|'):
        raw = []
        for q in part.split(' '):
            t = q[-1] if q[-1] in 'ci' else ''
            x, y = (q[:-1] if t else q).split(',')
            raw.append((float(x), float(y), cut[t]))
        out = []
        n = len(raw)
        for i, (x, y, r) in enumerate(raw):
            if not r:
                out.append((x, y))
                continue
            for a, b, _ in (raw[i - 1], raw[(i + 1) % n]):
                ln = math.hypot(a - x, b - y)
                t = min(r, ln / 2) / ln
                out.append((x + (a - x) * t, y + (b - y) * t))
        loops.append(round_poly([(x * k, h / 2 - y * k) for x, y in out], .22, 4))
    w = max(x for x, _ in loops[0]) / 2
    loops = [[(x - w, z) for x, z in lp] for lp in loops]
    plate(loops[0], 1.5, C[col], .34, holes=loops[1:])


def let_g():
    glyph('0,0c 5,0c 5,2.3 3.5,2.3 3.5,1.35i 1.5,1.35i 1.5,5.65i 3.5,5.65i 3.5,4.5 2.6,4.5 2.6,3.25 5,3.25 5,7c 0,7c', 'red')


def let_o():
    glyph('0,0c 5,0c 5,7c 0,7c|1.5,1.35i 3.5,1.35i 3.5,5.65i 1.5,5.65i', 'blue')


def let_x():
    plate(round_poly([(-.95, 2.6), (.95, 2.6), (.6, -.7), (-.6, -.7)], .3), 1.5, C['yellow'], .34)
    plate(oval(.85, .85, (0, -1.8)), 1.5, C['yellow'], .34)


MAG = dict(puck=puck, penguin=penguin, bear=bear, skate=skate, star=m_star2, flake=flake, heart=heart, ball=ball, g=let_g, o=let_o, x=let_x)
info = {}
for name, make in MAG.items():
    MADE.clear()
    make()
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
    pad = .9
    x0, x1, z0, z1 = lo.x - pad, hi.x + pad, lo.z - pad, hi.z + pad
    W, H = x1 - x0, z1 - z0
    k = 14 if DRAFT else 30
    sc.render.resolution_x = round(W * k)
    sc.render.resolution_y = round(H * k)
    cd.sensor_fit = 'HORIZONTAL'
    cd.sensor_width = 36
    D = 170
    cd.lens = 36 * D / W
    c = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
    cam.location = c + Vector((0, -D, 0))
    cam.rotation_euler = (PI / 2, 0, 0)
    sc.render.filepath = OUT + 'mag-' + name + '.png'
    bpy.ops.render.render(write_still=True)
    info[name] = dict(w=round(W, 2), h=round(H, 2))
    print('magnet', name, info[name])
    for o in list(MADE):
        bpy.data.objects.remove(o)
json.dump(info, open(OUT + 'magnets.json', 'w'), indent=1)
