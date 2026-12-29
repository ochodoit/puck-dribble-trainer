# 단계가 높은 트로피와 메달 마흔 가지 (2026-12-29). items.py 가 불러 쓴다. 규칙: 단계가 오를 때마다 색이 아니라 윤곽이 바뀐다
# 1 단순한 모양 -> 2 짝이 생긴다 -> 3 월계 잎과 보석 -> 4 날개나 고리 -> 5 왕관, 수정, 빛살. 받침도 한 층씩 높아진다
def K(k):
    return {
        'ice': lambda: mat('ice', '#9fd8ff', .05, 0, .3, .55, 0, 1.35), 'icedeep': lambda: mat('icedeep', '#4fa9f0', .06, 0, .4, .45, 0, 1.4),
        'ruby': lambda: mat('ruby', '#e01b3c', .05, .1, 1, .15), 'sapphire': lambda: mat('sapphire', '#1f74e8', .05, .1, 1, .15), 'emerald': lambda: mat('emerald', '#12b06a', .05, .1, 1, .15), 'amethyst': lambda: mat('amethyst', '#8a45e6', .05, .1, 1, .15),
        'leaf': lambda: mat('leaf', '#58b531', .38, 0, .5), 'leaf2': lambda: mat('leaf2', '#7ccf3f', .36, 0, .5), 'soil': lambda: mat('soil', '#5b3a22', .85), 'bark': lambda: mat('bark', '#8a5a33', .55, 0, .2),
        'starlit': lambda: mat('starlit', '#ffd21c', .22, .30, .9), 'goldleaf': lambda: mat('goldleaf', '#ffd02e', .22, .45, .7), 'cream': lambda: mat('cream', '#fbf3df', .35, 0, .6), 'ember': lambda: mat('ember', '#ff8a1f', .3, 0, .6, 0, .25),
        'pearl': lambda: mat('pearl', '#f2f6fc', .24, .28, .8), 'mask': lambda: mat('mask', '#f5f7fa', .25, 0, .9), 'shade': lambda: mat('shade', '#0c1220', .6),
    }[k]()


def shift(n, at=(0, 0, 0), s=1, rz=0, ry=0):
    """MADE 의 n 번째부터 모두 같이 옮기고 키운다"""
    bpy.context.view_layer.update()
    t = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Scale(s, 4)
    for o in MADE[n:]:
        o.matrix_world = t @ o.matrix_world


def leaf_pts(x, z, a, ln, w):
    c, s = math.cos(a), math.sin(a)
    p = [(0, 0), (ln * .22, w * .42), (ln * .55, w * .5), (ln, 0), (ln * .55, -w * .5), (ln * .22, -w * .42)]
    return round_poly([(x + u * c - v * s, z + u * s + v * c) for u, v in p], .5, 4)


def laurel(w, z0, h, m='gold', n=6, ln=3.0, y=0.0):
    """양옆에서 감싸 올라가는 월계 잎. w: 가장 넓은 곳의 반 폭"""
    for q in (-1, 1):
        path = [(w * (.30 + .72 * math.sin(PI * .60 * t)), z0 + h * t) for t in [i / 20 for i in range(21)]]
        tube([(q * x, y, z) for x, z in path], .26, m)
        for i in range(n):
            t = .16 + .84 * i / (n - 1)
            j = min(19, int(t * 20))
            (x, z), (x2, z2) = path[j], path[min(20, j + 1)]
            a = math.atan2(z2 - z, x2 - x)
            k = 1 - .28 * t
            for d in ((.72, -.62) if i < n - 1 else (.12,)):
                b = a + d if q == 1 else PI - (a + d)
                plate(leaf_pts(q * x, z, b, ln * k, ln * .46 * k), .62, m, .2, (0, y + (.12 if d > 0 else -.12), 0))


def wing(q, x, z, s=1.0, m='silver', n=5, y=.7, up=0):
    """넓은 날개 하나. q: 왼쪽 -1, 오른쪽 1"""
    m = K('pearl') if m == 'silver' else m
    for i in range(n):
        l, a, dz = (12.4 - 1.75 * i) * s, math.radians(40 + up - 15 * i), (3.0 - 1.35 * i) * s
        c, k = math.cos(a), math.sin(a)
        f = [(0, -.95 * s), (l * .68, -1.2 * s), (l, .15 * s), (l * .72, 1.15 * s), (0, .95 * s)]
        plate(round_poly([(q * (x + u * c - v * k), z + dz + u * k + v * c) for u, v in f], .7 * s), .7, m, .24, (0, y + i * .16, 0))


def gem(at, r, m, seg=8):
    """앞을 보는 깎은 보석"""
    lathe([(0, -.5 * r), (r, 0), (r, .12 * r), (.62 * r, .5 * r), (0, .5 * r)], K(m), seg, at, False, 0, rot=(PI / 2, 0, PI / seg if seg != 4 else 0))


def kite(at, w, h, m, rim='gold'):
    """금테를 두른 마름모 보석"""
    x, y, z = at
    plate(round_poly([(x, z + h * 1.3), (x + w * 1.36, z), (x, z - h * 1.3), (x - w * 1.36, z)], .35), .7, rim, .24, (0, y + .3, 0))
    o = lathe([(0, -h), (w, -.02 * h), (w, .02 * h), (0, h)], K(m), 4, (x, y, z), False, 0, (1, .55, 1), (0, 0, 0))
    return o


def shard(at, r, h, lean=0, m='ice', turn=0):
    o = lathe([(0, 0), (r * .62, 0), (r, h * .16), (r * .92, h * .70), (0, h)], K(m), 6, at, False, 0)
    o.rotation_euler = (0, math.radians(lean), math.radians(turn))
    return o


def crown(z, r, h, m='gold', pts=8, ball='gold', jewel='ruby', y=0):
    """둘레에 뾰족한 봉우리가 솟은 왕관"""
    lathe([(r - .55, z), (r + .12, z), (r + .22, z + h * .06), (r + .12, z + h * .28), (r, z + h * .3), (r - .5, z + h * .3)], m, at=(0, y, 0))
    bm = bmesh.new()
    seg = pts * 8
    lo, hi = [], []
    for i in range(seg):
        t = 2 * PI * i / seg - PI / 2
        u = abs(((i / 8) % 1) - .5) * 2  # 봉우리 1, 골 0
        rr = r + .32 * u
        lo.append(bm.verts.new((r * math.cos(t), r * math.sin(t) + y, z + h * .2)))
        hi.append(bm.verts.new((rr * math.cos(t), rr * math.sin(t) + y, z + h * (.38 + .54 * u ** 1.25))))
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    me = bpy.data.meshes.new('crown')
    bm.to_mesh(me)
    bm.free()
    o = add('crown', me, m, auto=60)
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness = .5
    s.offset = 0
    for i in range(pts):
        t = 2 * PI * i / pts - PI / 2
        rr = r + .34
        lathe([(0, -.62)] + [(.62 * math.cos(a), .62 * math.sin(a)) for a in [-PI / 2 + PI * k / 10 for k in range(1, 10)]] + [(0, .62)], ball if isinstance(ball, str) and ball in ('gold', 'silver') else K(ball), 20, (rr * math.cos(t), rr * math.sin(t) + y, z + h * .98))
        t += PI / pts
        o = lathe([(0, 0), (.62, .1), (.4, .42), (0, .42)], K(jewel), 6, ((r + .1) * math.cos(t), (r + .1) * math.sin(t) + y, z + h * .16), False, 0)
        o.rotation_euler = (0, PI / 2, t)


def ring(cx, cz, r, t, m, y=0, a0=0, a1=360):
    full = a1 - a0 >= 360
    n = 48
    tube([(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n if full else n - 1))), y, cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / (n if full else n - 1)))) for i in range(n)], t, m, full)


def rays(cx, cz, r0, r1, n=16, m='gold', y=1.2, a0=0, a1=360, w=.62):
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * (i + .5) / n)
        c, s = math.cos(a), math.sin(a)
        r = r1 if i % 2 == 0 else r0 + (r1 - r0) * .62
        plate(round_poly([(cx + c * r0 - s * w, cz + s * r0 + c * w), (cx + c * r - s * w * .3, cz + s * r + c * w * .3), (cx + c * r + s * w * .3, cz + s * r - c * w * .3), (cx + c * r0 + s * w, cz + s * r0 - c * w)], .2, 3), .5, m, .15, (0, y, 0))


def plinth(r, lv):
    """단계마다 한 층씩 높아지는 둥근 받침. 반환: 윗면 높이"""
    steps = {
        1: [('walnut', 1.0, 1.7)], 2: [('walnut', 1.0, 1.7), ('gold', .80, .7)], 3: [('walnut', 1.0, 1.3), ('marble', .88, 1.9), ('gold', .70, .7)],
        4: [('gold', 1.0, .8), ('marble', .92, 2.0), ('gold', .78, .7), ('marble', .66, .9)], 5: [('gold', 1.0, 1.0), ('marble', .92, 2.4), ('gold', .82, .7), ('marble', .72, 1.3), ('gold', .60, .7)],
    }[lv]
    z = 0
    for m, k, h in steps:
        a, b = r * k, min(.35, h * .3)
        lathe([(0, z), (a - b * .5, z), (a, z + b * .5), (a, z + h - b), (a - b, z + h), (0, z + h)], m)
        z += h
    return z


def topstar(z, r=2.4, y=0, m='gold'):
    plate(round_poly(star(r, r * .46), .18), .95, m, .28, (0, y, z))


def pk(x, z, r=2.35, y=0, band=True, fat=.95):
    """쌓아 올린 퍽 하나"""
    h = r * fat
    lathe([(0, 0), (r - .22, 0), (r, .2), (r, h - .2), (r - .22, h), (0, h)], 'rubber', 64, (x, y, z))
    if band:
        lathe([(r + .015, h * .30), (r + .055, h * .32), (r + .055, h * .68), (r + .015, h * .70)], 'tape', 64, (x, y, z))
    return h


def pile(rows, z, r=2.35, gap=.18):
    for i in range(rows, 0, -1):
        for j in range(i):
            h = pk((j - (i - 1) / 2) * (2 * r + gap), z, r)
        z += h
    return z


def bigpuck(z, r=5.2, m='gold', tilt=52, lean=-16, y=0):
    h = r * .56
    n = len(MADE)
    lathe([(0, -h / 2), (r - .75, -h / 2), (r - .45, -h / 2 + .22), (r - .2, -h / 2 + .06), (r, -h / 2 + .4), (r, h / 2 - .4), (r - .2, h / 2 - .06), (r - .45, h / 2 - .22), (r - .75, h / 2), (0, h / 2)], m, 96)
    shift(n, (0, y, z), 1)
    for o in MADE[n:]:
        o.matrix_world = Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.radians(lean), 4, 'Y') @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Translation((0, -y, -z)) @ o.matrix_world


def shield(z, w, h, m='navy', rim='gold', y=1.0):
    p = [(-w, h * .42), (0, h * .56), (w, h * .42), (w * .94, -h * .08), (w * .55, -h * .36), (0, -h * .52), (-w * .55, -h * .36), (-w * .94, -h * .08)]
    plate(round_poly(p, .7), 1.0, rim, .3, (0, y, z))
    plate(round_poly([(x * .84, q * .84) for x, q in p], .6), .5, m, .14, (0, y - .5, z))


# ---------- 터치 ----------
def touch3():
    z = plinth(6.6, 3)
    lathe([(0, z), (2.1, z), (1.2, z + .7), (1.0, z + 1.6), (1.7, z + 2.2), (0, z + 2.2)], 'gold')
    bigpuck(z + 5.9, 5.0)
    laurel(8.4, z - .2, 11.5, n=6, ln=3.3)
    kite((0, -6.0, 2.3), .95, 1.25, 'sapphire')
    return dict(tilt=5)


def touch4():
    z = plinth(7.0, 4)
    lathe([(0, z), (2.4, z), (1.3, z + .7), (1.1, z + 1.7), (1.9, z + 2.3), (0, z + 2.3)], 'silver')
    c = z + 8.0
    ring(0, c, 6.3, .62, 'gold', y=.4)
    bigpuck(c, 4.4)
    for q in (-1, 1):
        wing(q, 5.4, c - 1.2, .92)
    topstar(c + 7.6, 2.6, .4)
    kite((0, -6.7, 1.9), 1.0, 1.3, 'sapphire')
    return dict(tilt=5)


def touch5():
    """제왕 퍽: 궤도 고리 두 개가 도는 금 퍽, 왕관과 수정"""
    z = plinth(8.4, 5)
    c = z + 8.6
    for x, r, h, a in ((-3.4, 1.9, 13.0, -16), (3.4, 1.9, 13.0, 16), (-5.8, 1.5, 9.5, -31), (5.8, 1.5, 9.5, 31), (-7.2, 1.1, 6, -46), (7.2, 1.1, 6, 46)):
        shard((x * .62, 2.4, z - .4), r, h, a)
    rays(0, c, 7.4, 12.6, 11, K('starlit'), 3.4, 24, 156)
    lathe([(0, z), (2.8, z), (1.5, z + .8), (1.2, z + 1.8), (2.1, z + 2.5), (0, z + 2.5)], 'gold')
    bigpuck(c - .4, 4.9, y=-.4)
    for ty, m in ((24, 'gold'), (-24, 'silver')):  # 서로 기울어진 궤도
        n = len(MADE)
        ring(0, 0, 8.6, .52, m)
        gem((8.6, 0, 0), .9, 'ruby' if m == 'gold' else 'sapphire')
        gem((-8.6, 0, 0), .9, 'ruby' if m == 'gold' else 'sapphire')
        bpy.context.view_layer.update()
        for o in MADE[n:]:
            o.matrix_world = Matrix.Translation((0, -.2, c - .3)) @ Matrix.Rotation(math.radians(ty), 4, 'Y') @ Matrix.Rotation(math.radians(-70), 4, 'X') @ o.matrix_world
    crown(c + 5.8, 3.7, 4.8)
    kite((0, -8.0, 2.4), 1.35, 1.75, 'ruby')
    for q in (-1, 1):
        gem((q * 4.2, -6.7, 2.2), .8, 'sapphire')
    return dict(tilt=5)


# ---------- 판 수 ----------
def plays2():
    box((13.5, 7.5, 1.7), 'oak', (0, 0, .85), .35)
    box((5.2, .3, .9), 'gold', (0, -3.8, .85), .12)
    pile(2, 1.7, 2.75)
    return dict(tilt=12)


def plays3():
    lathe([(0, 0), (9, 0), (9, 1.9), (8.6, 2.3), (0, 2.3)], 'marble', scale=(1, .55, 1))
    lathe([(8.62, 2.2), (9.02, 2.2), (9.02, 2.65), (8.62, 2.65)], 'gold', scale=(1, .55, 1))
    ring(0, 6.4, 7.5, .5, 'gold', y=1.7, a0=-25, a1=205)
    pile(3, 2.3, 2.45)
    topstar(14.6, 2.6, 1.2)
    return dict(tilt=8)


def plays4():
    """퍽 요새: 퍽으로 쌓은 탑 두 개와 깃발, 가운데 퍽 산"""
    lathe([(0, 0), (11.6, 0), (11.6, .8), (0, .8)], 'gold', scale=(1, .52, 1))
    lathe([(0, .8), (10.9, .8), (10.9, 2.8), (10.4, 3.2), (0, 3.2)], 'marble', scale=(1, .52, 1))
    lathe([(0, 3.2), (10.0, 3.2), (10.0, 3.7), (0, 3.7)], 'gold', scale=(1, .52, 1))
    for q, n, k in ((-1, 5, 'red'), (1, 5, 'blue')):
        z = 3.7
        for i in range(n):
            z += pk(q * 7.0, z, 2.35, 1.2)
        lathe([(0, z), (2.6, z), (2.6, z + .7), (0, z + .7)], 'gold', 40, (q * 7.0, 1.2, 0))
        for a in range(6):  # 성벽의 이
            t = PI / 3 * a
            box((1.1, 1.1, 1.3), 'gold', (q * 7.0 + 2.0 * math.cos(t), 1.2 + 2.0 * math.sin(t), z + 1.2), .2)
        tube([(q * 7.0, 1.2, z), (q * 7.0, 1.2, z + 7.4)], .2, 'gold', smooth=False)
        plate(round_poly([(q * 7.0, z + 7.0), (q * 7.0 - q * 4.6, z + 5.5), (q * 7.0, z + 4.0)], .2), .3, k, .1, (0, 1.2, 0))
    pile(3, 3.7, 1.85, .12)
    topstar(10.4, 1.7, -.2)
    kite((0, -5.9, 1.9), 1.0, 1.25, 'sapphire')
    return dict(tilt=8)


def plays5():
    for m, a, z0, z1 in (('gold', 12.0, 0, 1.0), ('marble', 11.2, 1.0, 3.4), ('gold', 10.3, 3.4, 4.0), ('marble', 9.6, 4.0, 5.0)):
        lathe([(0, z0), (a, z0), (a, z1 - .2), (a - .25, z1), (0, z1)], m, scale=(1, .56, 1))
    for x, r, h, a in ((-6.6, 1.8, 13.5, -18), (6.6, 1.8, 13.5, 18), (-4.0, 2.0, 17, -9), (4.0, 2.0, 17, 9), (-8.8, 1.4, 9.5, -30), (8.8, 1.4, 9.5, 30)):
        shard((x, 2.7, 4.6), r, h, a)
    top = pile(4, 5.0, 2.2)
    n = 60  # 퍽 산을 감고 오르는 금띠
    tube([((9.6 - 7.4 * t) * math.cos(2 * PI * 1.75 * t - .9), (3.6 - 1.2 * t) * math.sin(2 * PI * 1.75 * t - .9), 6.2 + 6.6 * t) for t in [i / n for i in range(n + 1)]], .33, 'gold')
    crown(top + .1, 2.4, 3.8, pts=6)
    laurel(12.6, 1.2, 9.5, n=5, ln=3.0, y=-1.2)
    kite((0, -6.6, 2.2), 1.25, 1.6, 'ruby')
    for q in (-1, 1):
        gem((q * 4.4, -5.9, 2.2), .8, 'sapphire')
    return dict(tilt=8)


# ---------- 컵: 코스를 끝낼수록 통이 한 단씩 자란다 ----------
def bowl(z, s=1.0):
    """은컵의 윗부분 (items.py cup 과 같은 모양). z: 발이 닿는 높이"""
    n = len(MADE)
    lathe([(0, 0), (4.4, 0), (3.4, .8), (1.6, 1.9), (1.15, 3.5), (1.9, 4.6), (1.15, 5.6), (1.7, 6.6), (4.2, 7.9), (6.3, 10.3), (7.3, 13.5), (7.6, 17.5), (8.1, 18.1), (7.7, 18.5), (7.1, 17.7), (6.6, 13.7), (4.5, 10.1), (0, 9.1)], 'silver')
    for h, r in ((13.5, 7.32), (15.3, 7.5)):
        lathe([(r - .1, h), (r + .16, h), (r + .16, h + .42), (r - .1, h + .42)], 'gold')
    for q in (-1, 1):
        tube([(q * 7.3, 0, 16.5), (q * 9.6, 0, 17.5), (q * 11.8, 0, 15.5), (q * 11.0, 0, 11.7), (q * 8.2, 0, 9.3), (q * 5.4, 0, 8.9)], .55, 'silver')
    lathe([(0, 18.1), (7.1, 18.1), (6.4, 19.5), (3.2, 20.9), (1.0, 21.5), (.7, 22.5), (0, 22.5)], 'silver')
    topstar(24.9, 3.0)
    shift(n, (0, 0, z), s)


def cupn(k):
    """k 단의 통 (1~4)"""
    r = 6.4 + .55 * k
    lathe([(0, 0), (r + .5, 0), (r + .5, 2.2), (r, 2.7), (0, 2.7)], 'marble')
    lathe([(r + .35, .3), (r + .62, .3), (r + .62, .75), (r + .35, .75)], 'gold')
    for a in range(-1, 2):
        plate(round_poly([(-1.6, .95), (1.6, .95), (1.6, 2.15), (-1.6, 2.15)], .2), .24, 'gold', .07, ((r + .55) * math.sin(a * .6), -(r + .55) * math.cos(a * .6), 0), (PI / 2, 0, a * .6))
    z = 2.7
    for i in range(k):
        h = 3.3
        a = r - .5 - (i * (r - 5.0) / max(1, k))
        lathe([(0, z), (a, z), (a, z + h - .5), (a - .4, z + h), (0, z + h)], 'silver')
        lathe([(a - .1, z), (a + .22, z), (a + .22, z + .42), (a - .1, z + .42)], 'gold')
        for b in range(12):  # 이름판처럼 세로로 나뉜 띠
            t = 2 * PI * b / 12
            tube([(a * 1.012 * math.cos(t), a * 1.012 * math.sin(t), z + .55), (a * 1.012 * math.cos(t), a * 1.012 * math.sin(t), z + h - .7)], .09, 'steel', smooth=False)
        z += h
    bowl(z, .84 - .035 * k)


def cup2():
    cupn(1)
    return dict(tilt=4)


def cup3():
    cupn(2)
    return dict(tilt=4)


def cup4():
    cupn(3)
    kite((0, -8.8, 1.55), 1.05, 1.2, 'sapphire')
    return dict(tilt=4)


def cup5():
    cupn(4)
    laurel(12.6, .4, 21, n=8, ln=3.8, y=.6)
    kite((0, -9.4, 1.6), 1.25, 1.4, 'ruby')
    return dict(tilt=4)


# ---------- 장비 ----------
def gear2():
    """하키 장갑"""
    z = plinth(5.6, 2)
    n = len(MADE)
    lathe([(0, 0), (3.5, 0), (3.8, .4), (3.5, 3.2), (3.0, 3.6), (0, 3.6)], 'navy', scale=(1, .72, 1))
    lathe([(3.72, 1.0), (3.98, 1.0), (3.86, 2.0), (3.6, 2.0)], 'white', scale=(1, .72, 1))
    lathe([(3.68, 2.05), (3.88, 2.05), (3.76, 2.9), (3.5, 2.9)], 'red', scale=(1, .72, 1))
    box((7.6, 4.6, 5.0), 'navy', (0, 0, 5.8), 1.1)
    for i in range(2):  # 손등 패드
        for x in (-1.85, 1.85):
            box((3.3, 1.5, 2.1), 'navy', (x, -2.0, 4.9 + i * 2.3), .6)
    for i, (x, h) in enumerate(((-2.85, 4.4), (-.95, 5.1), (.95, 5.0), (2.85, 4.2))):  # 손가락
        box((1.75, 2.5, h), 'navy', (x, -.4, 8.2 + h / 2 - .6), .7)
        box((1.8, 1.0, 1.35), 'white', (x, -1.35, 8.2 + h - 1.55), .4)
    b = box((2.1, 2.5, 5.2), 'red', (4.15, -.5, 6.7), .85)
    b.rotation_euler = (0, .42, 0)
    shift(n, (0, 0, z), 1.04, math.radians(-14))
    return dict(tilt=6)


def gear3():
    """황금 스틱"""
    z = plinth(7.2, 3)
    n = len(MADE)
    a = math.radians(24)
    c, k = math.cos(a), math.sin(a)
    shaft = lambda t, w: (t * k + w * c, t * c - w * k)
    x0, z0 = 1.0, 1.7
    pts = [shaft(0, -.9), shaft(19, -.9), shaft(19, .9), shaft(-.6, .9)]
    plate(round_poly([(x0 + x, z0 + q) for x, q in pts], .35), 1.5, 'gold', .4)
    plate(round_poly([(1.4, 4.2), (2.9, 3.0), (1.6, .3), (-7.6, .0), (-8.6, .6), (-8.4, 2.4), (-7.2, 2.9), (-1.0, 2.9)], .8), 1.35, 'gold', .4)
    plate(round_poly([(-1.4, 3.05), (-1.4, -.05), (-7.7, -.15), (-8.8, .5), (-8.6, 2.5), (-7.2, 3.05)], .7), 1.6, 'tape', .3)
    pts = [shaft(14.6, -1.05), shaft(19.4, -1.05), shaft(19.4, 1.05), shaft(14.6, 1.05)]
    plate(round_poly([(x0 + x, z0 + q) for x, q in pts], .3), 1.85, 'tape', .3)
    shift(n, (0, -.8, z + .1), .86)
    lathe([(0, 0), (2.3, 0), (2.5, .2), (2.5, 1.5), (2.3, 1.7), (0, 1.7)], 'rubber', 64, (3.9, -2.2, z))
    laurel(8.6, z - .3, 10.5, n=6, ln=3.0, y=1.0)
    kite((0, -6.5, 2.3), .95, 1.25, 'emerald')
    return dict(tilt=5)


def gear4():
    """얼음 스케이트"""
    z = plinth(7.8, 4)
    for x, y, r, h, a in ((-5.0, 1.8, 1.5, 8.5, -30), (5.4, 1.8, 1.5, 9.5, 28), (-2.6, 2.6, 1.7, 12.5, -14), (3.2, 2.6, 1.7, 13, 15), (-5.6, -.8, 1.0, 4.6, -40), (5.8, -.8, 1.0, 5, 38)):
        shard((x, y, z - .4), r, h, a)
    n = len(MADE)
    boot = [(-2.5, 9.4), (.5, 9.8), (1.1, 6.2), (3.2, 4.9), (5.4, 4.1), (5.9, 2.7), (5.5, 1.9), (-3.1, 1.9), (-3.4, 4.6)]
    plate(round_poly(boot, .9, 7), 3.0, K('icedeep'), .8)
    plate(round_poly([(-2.75, 10.2), (.75, 10.6), (.85, 9.0), (-2.75, 8.6)], .5), 3.3, 'white', .5)
    plate(round_poly([(-3.4, 2.4), (5.8, 2.4), (5.8, 1.5), (-3.4, 1.5)], .35), 3.2, 'navy', .3)
    for x in (-2.0, 3.8):
        plate(round_poly([(x - .8, 1.6), (x + .8, 1.6), (x + .5, .3), (x - .5, .3)], .2), 1.0, 'white', .2)
    plate(round_poly([(-3.7, .5), (5.4, .5), (6.6, 1.1), (6.2, -.5), (-3.3, -.6)], .4), .62, 'silver', .16)
    for i in range(4):
        q = 8.0 - i * 1.0
        x = .55 + i * .22 + (.5 if i == 3 else 0)
        tube([(x - 1.5, -1.62, q + .25), (x - .3, -1.85, q), (x + .7, -1.4, q - .2)], .2, 'white')
    shift(n, (-.9, -.6, z + .7), .98, 0, math.radians(-7))
    kite((0, -7.4, 1.9), 1.05, 1.3, 'sapphire')
    return dict(tilt=5)


def gear5():
    """골리 마스크"""
    z = plinth(8.6, 5)
    c = z + 7.0
    shield(c + 1.6, 8.6, 18.5, 'red', 'gold', 4.4)
    for x, r, h, a in ((-6.4, 1.6, 12, -34), (6.4, 1.6, 12, 34), (-7.0, 1.3, 9, -52), (7.0, 1.3, 9, 52)):
        shard((x * .8, 4.6, z + 2.4), r, h, a)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=64, radius=1)
    for v in bm.verts:
        t = max(0, -v.co.z)
        v.co = Vector((v.co.x * 6.3 * (1 - .42 * t * t), v.co.y * 5.8, v.co.z * (6.0 + 1.3 * t)))
    hole = lambda x, q: (abs(x) / 4.7) ** 2.6 + (abs(q + .9) / 3.1) ** 2.6
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -1.5 and hole(f.calc_center_median().x, f.calc_center_median().z) < 1], context='FACES')
    for f in bm.faces:  # 이마는 남색, 턱 끝은 빨강
        p = f.calc_center_median()
        f.material_index = 1 if p.z > 2.5 + abs(p.x) * .22 else 2 if p.z < -5.6 else 0
    me = bpy.data.meshes.new('mask')
    bm.to_mesh(me)
    bm.free()
    o = add('mask', me, K('mask'), auto=60)
    o.data.materials.append(M('navy'))
    o.data.materials.append(M('red'))
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness = .55
    s.offset = -1
    o.location = (0, 0, c)
    lathe([(0, -4.6)] + [(4.9 * math.cos(a), 4.6 * math.sin(a)) for a in [-PI / 2 + PI * i / 16 for i in range(1, 16)]] + [(0, 4.6)], K('shade'), 40, (0, .7, c - .6))
    surf = lambda x, q: -5.95 * math.sqrt(max(.02, 1 - (x / 6.4) ** 2 - (q / 6.7) ** 2)) - .2
    edge = lambda t: (4.75 * math.copysign(abs(math.cos(t)) ** .77, math.cos(t)), 3.15 * math.copysign(abs(math.sin(t)) ** .77, math.sin(t)) - .9)
    tube([(x, surf(x, q), c + q) for x, q in [edge(2 * PI * i / 48) for i in range(48)]], .36, 'silver', True)
    for q in (-2.6, -.9, .8):  # 쇠창살
        w = 4.7 * max(0, 1 - (abs(q + .9) / 3.1) ** 2.6) ** (1 / 2.6)
        tube([(x, surf(x, q) - .18, c + q) for x in [w * (i / 8 - 1) for i in range(17)]], .26, 'silver')
    for x in (-2.9, -1.0, 1.0, 2.9):
        w = 3.1 * max(0, 1 - (abs(x) / 4.7) ** 2.6) ** (1 / 2.6)
        tube([(x, surf(x, q) - .22, c + q) for q in [-.9 + w * (i / 8 - 1) for i in range(17)]], .26, 'silver')
    plate(round_poly(star(1.5, .7), .12), .5, 'gold', .15, (0, surf(0, 4.0) - .1, c + 4.0), (PI / 2 - .62, 0, 0))
    laurel(9.4, z - .6, 10.5, n=6, ln=3.2, y=-3.0)
    kite((0, 3.9, c + 11.2), 1.3, 1.6, 'ruby')
    kite((0, -8.2, 2.4), 1.35, 1.7, 'ruby')
    return dict(tilt=5)


# ---------- 별 모으기 ----------
def ball_glass(z, r):
    out = [(r * math.cos(a), z + r * math.sin(a)) for a in [-PI / 2 + PI * i / 40 for i in range(41)]]
    out[0], out[-1] = (0, z - r), (0, z + r)
    inn = [((r - .18) * math.cos(a), z + (r - .18) * math.sin(a)) for a in [PI / 2 - PI * i / 40 for i in range(41)]]
    inn[0], inn[-1] = (0, z + r - .18), (0, z - r + .18)
    lathe(out, 'glass')
    lathe(inn, 'glass')


def star3():
    """별 구슬: 유리 구슬 속의 별과 별이 도는 고리"""
    z = plinth(5.8, 3)
    c = z + 6.0
    ball_glass(c, 5.9)
    plate(round_poly(star(3.5, 1.65), .3), 1.5, K('starlit'), .45, (0, 0, c))
    for x, q, r in ((-3.4, 2.6, .8), (3.2, -2.6, .7), (2.2, 3.7, .6), (-2.9, -2.9, .6)):
        plate(round_poly(star(r, r * .46, at=(x, q)), .08), .4, K('starlit'), .1, (0, .3, c))
    n = len(MADE)
    ring(0, 0, 8.0, .36, 'gold')
    plate(round_poly(star(1.7, .78, at=(7.4, 3.0)), .18), .7, 'gold', .2, (0, 0, 0))
    plate(round_poly(star(1.2, .55, at=(-7.6, -2.4)), .14), .6, 'gold', .18, (0, 0, 0))
    bpy.context.view_layer.update()
    for o in MADE[n:]:  # 기울어진 고리
        o.matrix_world = Matrix.Translation((0, 0, c)) @ Matrix.Rotation(math.radians(-16), 4, 'Y') @ Matrix.Rotation(math.radians(-74), 4, 'X') @ o.matrix_world
    return dict(tilt=6)


def star4():
    """별의 문: 금 고리 안의 큰 별과 수정"""
    z = plinth(7.4, 4)
    c = z + 8.2
    for x, r, h, a in ((-6.0, 1.7, 9.5, -24), (6.0, 1.7, 9.5, 24), (-4.2, 1.8, 12.5, -12), (4.2, 1.8, 12.5, 12), (-7.0, 1.1, 5.5, -40), (7.0, 1.1, 5.5, 40)):
        shard((x, 1.6, z - .4), r, h, a)
    ring(0, c, 7.4, .55, 'gold', y=.6)
    plate(round_poly(star(5.4, 2.55), .45), 1.7, K('starlit'), .55, (0, -.2, c - .2))
    lathe([(0, z), (1.9, z), (1.1, z + .7), (.9, z + 2.2), (0, z + 2.2)], 'gold')
    for a, r in ((90, 2.3), (38, 1.5), (142, 1.5)):
        plate(round_poly(star(r, r * .46, at=(7.4 * math.cos(math.radians(a)), 7.4 * math.sin(math.radians(a)))), .15), .9, 'gold', .26, (0, -.2, c))
    kite((0, -7.0, 1.9), 1.05, 1.3, 'ruby')
    return dict(tilt=5)


def star5():
    """별 태양: 큰 별 뒤로 길고 짧은 빛살"""
    z = plinth(8.8, 5)
    c = z + 11.2
    rays(0, c, 7.0, 13.4, 24, 'gold', 1.9, 0, 360, 1.05)
    ring(0, c, 7.9, .8, 'gold', y=1.2)
    lathe([(0, -.5), (7.5, -.5), (7.5, .5), (0, .5)], 'navy', at=(0, 1.6, c), rot=(PI / 2, 0, 0))
    for a in range(0, 360, 36):
        gem((6.5 * math.cos(math.radians(a - 18)), .9, c + 6.5 * math.sin(math.radians(a - 18))), .7, 'sapphire' if a % 72 else 'ruby')
    lathe([(0, z), (2.6, z), (1.4, z + .8), (1.1, z + 3.4), (0, z + 3.4)], 'gold')
    for x, r, h, a in ((-5.2, 1.5, 8.5, -26), (5.2, 1.5, 8.5, 26), (-3.2, 1.2, 6, -12), (3.2, 1.2, 6, 12), (-6.4, 1.0, 5, -44), (6.4, 1.0, 5, 44)):
        shard((x, -1.4, z - .5), r, h, a)
    plate(round_poly(star(6.6, 3.1), .5), 2.2, K('starlit'), .75, (0, -.8, c - .2))
    kite((0, -8.4, 2.4), 1.4, 1.75, 'ruby')
    for q in (-1, 1):
        gem((q * 4.3, -7.0, 2.2), .85, 'sapphire')
    return dict(tilt=5)


# ---------- 연습한 날: 나무가 자란다 ----------
def leaf3(at, a, ln, w, m, y=0, tilt=0):
    """도톰한 잎 하나. a: 뻗는 방향"""
    x, z = at
    o = plate(leaf_pts(x, z, a, ln, w), .8, K(m) if m != 'gold' else m, .34, (0, y, 0))
    c, s = math.cos(a), math.sin(a)
    tube([(x + c * ln * .06, y - .42, z + s * ln * .06), (x + c * ln * .5, y - .5, z + s * ln * .5), (x + c * ln * .88, y - .42, z + s * ln * .88)], .1, K('leaf2') if m == 'leaf' else K('leaf') if m == 'leaf2' else 'gold2')
    return o


def soil(z, r=3.6):
    lathe([(0, z)] + [(r * math.cos(a), z + 1.7 * math.sin(a)) for a in [PI / 2 * i / 10 for i in range(10)]] + [(0, z + 1.7)], K('soil'))


def days2():
    """새싹"""
    z = plinth(5.0, 2)
    soil(z, 3.7)
    tube([(0, 0, z + 1.2), (.25, 0, z + 3.2), (-.1, 0, z + 5.4), (0, 0, z + 7.2)], .42, K('leaf2'))
    leaf3((0, z + 6.9), math.radians(28), 7.0, 4.2, 'leaf')
    leaf3((0, z + 6.6), math.radians(152), 6.2, 3.8, 'leaf2', .25)
    return dict(tilt=6)


def trunk(z, h, s=1.0, m='bark', arms=((-1, .55), (1, .62), (-1, .8), (1, .86))):
    b = K(m) if m != 'gold2' else m
    lathe([(0, z), (2.4 * s, z), (1.5 * s, z + h * .12), (1.0 * s, z + h * .4), (.85 * s, z + h), (0, z + h)], b, 24)
    for q, t in arms:
        tube([(0, 0, z + h * (t - .22)), (q * 1.6 * s, .1, z + h * t), (q * 3.8 * s, .2, z + h * (t + .3))], .5 * s, b)
    for a in range(5):
        t = 2 * PI * a / 5 + .4
        tube([(math.cos(t) * .9 * s, math.sin(t) * .9 * s, z + 1.3), (math.cos(t) * 2.3 * s, math.sin(t) * 2.0 * s, z + .3), (math.cos(t) * 3.3 * s, math.sin(t) * 2.8 * s, z + .05)], .42 * s, b)


def canopy(c, blobs, m, m2=None):
    for i, (x, y, q, r) in enumerate(blobs):
        lathe([(0, -r)] + [(r * math.cos(a), r * math.sin(a) * .9) for a in [-PI / 2 + PI * k / 16 for k in range(1, 16)]] + [(0, r * .9)], K(m2 if m2 and i % 2 else m), 32, (x, y, c + q))


def days3():
    """어린 나무"""
    z = plinth(6.0, 3)
    soil(z - .3, 4.0)
    trunk(z + .4, 8.2, .8)
    canopy(z + 9.6, ((0, .3, 2.0, 3.6), (-3.4, .2, .2, 2.7), (3.4, .2, .4, 2.7), (-1.6, -1.4, -.4, 2.6), (1.9, -1.4, -.5, 2.5)), 'leaf', 'leaf2')
    kite((0, -5.5, 2.3), .85, 1.15, 'emerald')
    return dict(tilt=5)


def days4():
    """금사과 나무: 옆으로 넓게 퍼진 잎과 매달린 금 사과"""
    z = plinth(7.4, 4)
    lathe([(0, z), (5.2, z), (4.8, z + .8), (3.0, z + 1.2), (0, z + 1.3)], K('leaf2'))
    trunk(z + .7, 9.0, 1.15, 'bark', ((-1, .42), (1, .5)))
    b = K('bark')
    for q in (-1, 1):  # 양쪽으로 뻗는 굵은 가지
        tube([(0, 0, z + 5.2), (q * 2.6, -.1, z + 7.0), (q * 5.6, -.2, z + 8.0), (q * 8.4, -.2, z + 9.6)], .62, b)
    c = z + 11.6
    canopy(c, ((0, .5, 2.6, 3.9), (-5.6, .4, 1.0, 3.4), (5.6, .4, 1.1, 3.4), (-2.8, -1.8, .2, 3.1), (2.9, -1.8, .3, 3.1), (-9.4, .2, -.3, 2.8), (9.4, .2, -.2, 2.8)), 'leaf', 'leaf2')
    for x, y, q in ((-9.0, -1.4, -4.0), (-5.4, -2.2, -3.6), (5.6, -2.2, -3.6), (9.2, -1.4, -3.8), (-2.6, -4.7, .6), (3.2, -4.6, 1.4), (0, -3.4, 4.0)):
        lathe([(0, -1.35)] + [(1.5 * math.cos(a), 1.35 * math.sin(a)) for a in [-PI / 2 + PI * k / 18 for k in range(1, 17)]] + [(.18, 1.1), (0, 1.0)], K('goldleaf'), 40, (x, y, c + q))
        tube([(x, y, c + q + 1.0), (x + .15, y, c + q + 2.2)], .13, b)
        plate(leaf_pts(x + .1, c + q + 1.5, .5, 1.6, .9), .25, K('leaf2'), .08, (0, y, 0))
    kite((0, -7.0, 1.9), 1.05, 1.3, 'emerald')
    return dict(tilt=5)


def days5():
    """황금 나무"""
    import random
    rnd = random.Random(11)
    z = plinth(8.8, 5)
    trunk(z, 10.0, 1.25, 'gold2', ((-1, .46), (1, .52), (-1, .68), (1, .74)))
    c = z + 12.6
    canopy(c, ((0, .6, 2.2, 3.8), (-5.0, .6, .2, 3.2), (5.0, .6, .3, 3.2), (-2.5, -1.4, -.4, 3.0), (2.6, -1.4, -.4, 3.0)), 'goldleaf')
    for i in range(120):  # 금빛 잎이 겹겹이
        a = rnd.uniform(-.25, PI + .25)
        r = rnd.uniform(.35, 1)
        x, q, y = 8.6 * r * math.cos(a), 6.4 * r * math.sin(a) - .8, rnd.uniform(-4.6, 1.6) * (1.2 - r * .6)
        o = plate(leaf_pts(0, 0, 0, rnd.uniform(3.0, 4.0), 2.1), .5, K('goldleaf') if i % 3 else 'gold', .18)
        o.location = (x, y - .6, c + q)
        o.rotation_euler = (PI / 2 + rnd.uniform(-.35, .35), -(math.atan2(q + 2.2, x) + rnd.uniform(-.5, .5)), rnd.uniform(-.35, .35))
    for x, r, h, a in ((-5.6, 1.2, 6.5, -24), (5.6, 1.2, 6.5, 24), (-4.0, 1.0, 4.6, -10), (4.0, 1.0, 4.6, 10), (-6.6, .9, 4, -42), (6.6, .9, 4, 42)):
        shard((x, -1.2, z - 1.0), r, h, a)
    kite((0, -8.4, 2.4), 1.4, 1.75, 'ruby')
    for q in (-1, 1):
        gem((q * 4.3, -7.0, 2.2), .85, 'emerald')
    return dict(tilt=5)


# ---------- 메달: 콤보 불꽃, 별 세 개 ----------
def fire(s, at=(0, 0), y=0.0, rim=True):
    """에나멜 불꽃 (items.py m_flame 과 같은 모양)"""
    def f(k, dy):
        p = [(0, -5.2), (2.6, -4.7), (4.4, -2.9), (4.7, -.6), (3.9, 1.7), (2.9, .5), (2.7, 3.0), (1.0, 6.0), (-.2, 3.7), (-1.5, 2.3), (-2.5, 3.2), (-3.4, 1.2), (-4.6, -.8), (-4.4, -3.0), (-2.6, -4.7)]
        return round_poly([(at[0] + x * k * s, at[1] + ((z + 5.2) * k - 5.2 + dy) * s) for x, z in p], .8 * s)
    plate(f(1.0, 0), .9, 'red', .28, (0, y, 0))
    plate(f(.70, .35), .5, 'orange', .15, (0, y - .5, 0))
    plate(f(.40, .75), .45, 'yellow', .13, (0, y - .75, 0))
    if rim:
        tube([(x, y - .05, z) for x, z in f(1.03, -.05)], .24 * s + .06, 'gold', True)


def disc(r, m='gold', inner='navy', y=.35, inn=.80):
    """둥근 메달 바탕: 두꺼운 금테와 에나멜"""
    plate(circle(r, 72), 1.2, m, .4, (0, y, 0))
    plate(circle(r * inn, 72), .5, inner, .1, (0, y - .5, 0))


def three_stars(s=1.0, y=-.45, dz=0, big=False):
    for a in (90, 210, 330):
        k = 1.35 if big and a == 90 else 1
        plate(round_poly(star(1.55 * s * k, .72 * s * k, at=(2.0 * s * math.cos(math.radians(a)), dz + 2.0 * s * math.sin(math.radians(a)))), .12), .8, 'gold', .24, (0, y, 0))


def banner(w, z, m='red', rim='gold', y=-.7):
    """아래쪽에 두른 리본 띠"""
    for q in (-1, 1):
        plate(round_poly([(q * w * .66, z - 1.5), (q * w * 1.12, z - 1.2), (q * w * .98, z - .1), (q * w * 1.12, z + 1.0), (q * w * .66, z + .5)], .12), .5, m, .12, (0, y + .5, 0))
    up = [(w * (i / 8 - 1), z + .9 - .9 * (i / 8 - 1) ** 2 * .9 + .25) for i in range(17)]
    plate(round_poly(up + [(x, q - 2.0) for x, q in reversed(up)], .1, 2), .7, m, .2, (0, y, 0))
    tube([(x, y - .3, q - .32) for x, q in up], .1, rim)
    tube([(x, y - .3, q - 1.68) for x, q in up], .1, rim)


def flatcrown(z, w, h, m='gold', y=-.2, jewel='ruby'):
    """앞에서 보는 납작한 왕관 (메달 위)"""
    c = [(-w, z), (w, z), (w * 1.12, z + h * .82), (w * .5, z + h * .42), (0, z + h), (-w * .5, z + h * .42), (-w * 1.12, z + h * .82)]
    plate(round_poly(c, .3), 1.1, m, .32, (0, y, 0))
    for x, q in ((-w * 1.12, z + h * .9), (0, z + h * 1.08), (w * 1.12, z + h * .9)):
        lathe([(0, -.55)] + [(.55 * math.cos(a), .55 * math.sin(a)) for a in [-PI / 2 + PI * k / 10 for k in range(1, 10)]] + [(0, .55)], m, 20, (x, y, q))
    kite((0, y - .7, z + h * .40), .5, .72, jewel)


def combo2():
    ribbon(('rib_black', 'rib_yellow', 'rib_black'))
    disc(5.9)
    fire(.76, (0, -.1), -.35)
    return dict(tilt=0, hang=13.6)


def combo3():
    ribbon(('rib_black', 'rib_yellow', 'rib_red', 'rib_yellow', 'rib_black'), w=3.6)
    disc(5.9)
    fire(.70, (0, .5), -.35)
    laurel(6.9, -6.2, 8.4, n=5, ln=2.5, y=-.7)
    plate(round_poly(star(1.7, .78, at=(0, -5.6)), .15), .9, 'gold', .26, (0, -1.0, 0))
    return dict(tilt=0, hang=13.6)


def combo4():
    ribbon(('rib_black', 'rib_yellow', 'rib_red', 'rib_yellow', 'rib_black'), w=3.6)
    for q in (-1, 1):  # 방패 양옆으로 솟는 불길
        for k, m, dy in ((1, 'red', .9), (.62, 'orange', .55)):
            f = [(3.6, -5.0), (6.6, -4.6), (8.6, -2.2), (8.7, .4), (10.0, 3.4), (7.7, 2.2), (7.9, 5.4), (5.9, 3.6), (5.4, 7.0), (3.6, 3.0)]
            plate(round_poly([(q * (4.4 + (x - 4.4) * k), -1.4 + (h + 1.4) * k) for x, h in f], .5), .7, m, .22, (0, dy, 0))
    p = [(-5.2, 4.2), (0, 6.0), (5.2, 4.2), (5.0, -1.4), (3.2, -4.4), (0, -6.6), (-3.2, -4.4), (-5.0, -1.4)]
    plate(round_poly(p, .7), 1.2, 'gold', .4, (0, .35, 0))
    plate(round_poly([(x * .82, z * .82) for x, z in p], .5), .5, 'navy', .1, (0, -.15, 0))
    fire(.68, (0, .7), -.4)
    banner(5.2, -4.5)
    plate(round_poly(star(1.25, .58, at=(0, -4.35)), .12), .6, 'gold', .18, (0, -1.25, 0))
    return dict(tilt=0, hang=13.6)


def combo5():
    ribbon(('rib_red', 'rib_yellow', 'rib_black', 'rib_yellow', 'rib_red'), top=16.2, low=9.4, w=4.0)
    rays(0, .2, 5.2, 9.4, 14, 'gold', 1.5, 0, 360, .85)
    for q in (-1, 1):
        wing(q, 4.8, -.8, .86, 'silver', 5, .9, 6)
    p = [(5.9 * math.cos(math.radians(a)), 6.3 * math.sin(math.radians(a))) for a in range(30, 390, 60)]
    plate(round_poly(p, .6), 1.4, 'gold', .45, (0, .35, 0))
    plate(round_poly([(x * .82, z * .82) for x, z in p], .5), .5, 'navy', .1, (0, -.3, 0))
    fire(.74, (0, .2), -.6)
    flatcrown(5.4, 2.7, 3.3)
    banner(5.4, -5.0, 'gold2', 'gold', -.8)
    kite((0, -1.7, -5.0), 1.15, 1.35, 'ruby')
    for q in (-1, 1):
        kite((q * 6.0, -.3, -3.2), .75, .95, 'ruby')
    return dict(tilt=0, hang=16.2)


def perfect2():
    ribbon(('rib_blue', 'rib_white', 'rib_blue'))
    disc(5.7)
    three_stars(1.05)
    return dict(tilt=0, hang=13.6)


def perfect3():
    ribbon(('rib_blue', 'rib_white', 'rib_red', 'rib_white', 'rib_blue'), w=3.6)
    for q in (-1, 1):  # 아래로 갈라진 리본 꼬리
        plate(round_poly([(q * .4, -3.0), (q * 3.4, -3.6), (q * 5.2, -9.6), (q * 3.5, -8.9), (q * 2.4, -10.2)], .15), .5, 'rib_blue', .1, (0, .8, 0))
    pts = []
    for i in range(12 * 8):  # 물결 테두리
        t = 2 * PI * i / 96
        r = 6.2 + .55 * abs(math.sin(t * 6))
        pts.append((r * math.cos(t), r * math.sin(t)))
    plate(pts, 1.0, 'silver', .34, (0, .5, 0))
    disc(5.0, y=.1)
    three_stars(.95, -.7)
    return dict(tilt=0, hang=13.6)


def perfect4():
    ribbon(('rib_blue', 'rib_white', 'rib_red', 'rib_white', 'rib_blue'), w=3.6)
    for q in (-1, 1):
        wing(q, 4.4, -.8, .80, 'gold', 5, .9, 2)
    plate(circle(6.0, 72), 1.2, 'silver', .4, (0, .5, 0))
    disc(5.3, y=.15)
    three_stars(1.0, -.65, .5)
    banner(5.2, -4.7)
    return dict(tilt=0, hang=13.6)


def perfect5():
    ribbon(('rib_blue', 'rib_yellow', 'rib_white', 'rib_yellow', 'rib_blue'), top=16.2, low=9.4, w=4.0)
    for q in (-1, 1):
        shard((q * 4.6, 1.5, 1.6), 1.5, 8.0, q * 32)
        shard((q * 5.6, 1.5, -.6), 1.2, 6.4, q * 62)
    laurel(8.0, -6.6, 12.4, n=7, ln=3.1, y=.2)
    plate(circle(6.2, 72), 1.4, 'gold', .45, (0, .35, 0))
    plate(circle(5.0, 72), .5, 'blue', .1, (0, -.25, 0))
    three_stars(1.08, -.75, .3, True)
    flatcrown(5.3, 2.7, 3.3, jewel='sapphire')
    lathe([(0, 0), (1.3, 0), (2.1, .75), (0, 3.0)], K('icedeep'), 8, (0, -1.3, -4.4), False, 0, (1, .6, 1), (PI, 0, 0))
    plate(round_poly([(-2.6, -4.0), (0, -3.4), (2.6, -4.0), (2.9, -5.2), (0, -8.2), (-2.9, -5.2)], .3), .8, 'gold', .25, (0, -.5, 0))
    return dict(tilt=0, hang=16.2)


# ---------- 코스 트로피: 같은 주제가 두 번 더 커진다 ----------
def bolt(z, s, m='gold', y=0, lean=0):
    n = len(MADE)
    p = [(1.6, 20), (-5.6, 8.6), (-.9, 8.6), (-3.2, 0), (5.9, 11.6), (1.3, 11.6), (5.4, 20)]
    plate(round_poly(p, .55), 2.3, m, .42)
    shift(n, (0, y, z), s, 0, math.radians(lean))


def speed2():
    z = plinth(6.4, 3)
    for q in (-1, 1):
        wing(q, 2.6, z + 9.8, 1.0, 'silver', 6, 1.0)
    bolt(z - .6, .86, 'gold2', 1.2, -16)
    bolt(z - .6, .98, 'gold', -.6, 6)
    kite((0, -5.8, 2.3), .95, 1.25, 'sapphire')
    return dict(tilt=0)


def speed3():
    z = plinth(8.4, 5)
    c = z + 9.6
    ring(0, c, 8.2, .6, 'gold', y=1.4)
    rays(0, c, 8.8, 12.6, 16, 'gold', 1.6)
    for q in (-1, 1):
        wing(q, 5.6, c - 1.6, 1.0, 'silver', 6, .5)
        bolt(z + 1.2, .5, 'gold2', -1.0, q * 34)
    bolt(z - .6, 1.06, K('starlit'), -.8, 4)
    kite((0, -8.0, 2.4), 1.35, 1.7, 'sapphire')
    for q in (-1, 1):
        gem((q * 4.2, -6.7, 2.2), .8, 'ruby')
    return dict(tilt=0)


def crossed(z, s=1.0):
    """엇갈린 스틱 두 자루와 가운데 퍽 (items.py wide 의 윗부분)"""
    n0 = len(MADE)
    for m, y in ((1, -.6), (-1, .6)):
        for o in stick(m):
            o.matrix_world = Matrix.Translation((0, y, 13.8)) @ Matrix.Scale(m, 4, (1, 0, 0)) @ Matrix.Rotation(-TH, 4, 'Y') @ o.matrix_world
    lathe([(0, -1.2), (3.5, -1.2), (3.8, -.9), (3.8, .9), (3.5, 1.2), (0, 1.2)], 'rubber', at=(0, -2.1, 13.8), rot=(PI / 2, 0, 0))
    plate(star(2.3, 1.0), .5, 'gold', .14, (0, -3.35, 13.8))
    shift(n0, (0, 0, z - 2.6 * s), s)


def wide2():
    box((23, 8, 1.7), 'walnut', (0, 0, .85), .35)
    box((21, 6.8, 1.0), 'gold', (0, 0, 2.1), .25)
    shield(14.4, 7.6, 18.5, 'navy', 'gold', 2.4)
    crossed(2.6, .92)
    laurel(12.6, 2.2, 11.5, n=6, ln=3.2, y=-.4)
    return dict(tilt=0)


def wide3():
    for m, w, d, z, h in (('gold', 26, 10, .5, 1.0), ('marble', 24.4, 9, 2.0, 2.0), ('gold', 22, 7.6, 3.3, .6)):
        box((w, d, h), m, (0, 0, z), .25)
    c = 15.6
    ring(0, c, 8.4, .65, 'gold', y=2.2)
    lathe([(0, -.4), (8.1, -.4), (8.1, .4), (0, .4)], 'navy', at=(0, 2.6, c), rot=(PI / 2, 0, 0))
    for q in (-1, 1):
        shard((q * 7.2, 2.2, 3.2), 1.9, 15.5, q * 16)
        shard((q * 9.0, 1.8, 3.2), 1.6, 11, q * 26)
        shard((q * 10.6, 1.0, 3.2), 1.2, 6.4, q * 38)
    crossed(3.6, .90)
    crown(c + 8.3, 3.1, 4.4, y=1.6)
    kite((0, -4.9, 2.0), 1.1, 1.25, 'ruby')
    for q in (-1, 1):
        gem((q * 6, -4.6, 2.0), .8, 'sapphire')
    return dict(tilt=0)


def brilliant(z, s=1.0, arms=4, m='crystal', arm='silver'):
    """은빛 팔이 받친 큰 수정 (items.py sense 의 윗부분)"""
    n = len(MADE)
    lathe([(0, 0), (2.6, 0), (1.4, .6), (.9, 2.8), (1.3, 4.0), (2.4, 4.8), (0, 4.8)], arm)
    lathe([(0, 4.4), (4.9, 10.4), (5.3, 11.4), (3.4, 14.3), (0, 14.3)], m, 8, smooth=False, auto=0)
    for a in range(arms):
        t = a * 2 * PI / arms + PI / 4
        c, k = math.cos(t), math.sin(t)
        tube([(c * 1.6, k * 1.6, 4.4), (c * 3.4, k * 3.4, 7.0), (c * 5.0, k * 5.0, 10.0), (c * 5.35, k * 5.35, 11.8), (c * 4.7, k * 4.7, 12.4)], .3, arm)
    shift(n, (0, 0, z), s)


def sense2():
    z = plinth(6.8, 3)
    for x, y, r, h, a in ((-4.4, .8, 1.5, 7.5, -26), (4.4, .8, 1.5, 7.5, 26), (-3.0, 2.2, 1.6, 10.5, -14), (3.0, 2.2, 1.6, 10.5, 14), (-4.6, -1.8, 1.0, 4.4, -34), (4.6, -1.8, 1.0, 4.4, 34)):
        shard((x, y, z - .5), r, h, a, 'icedeep' if abs(x) == 3.0 else 'ice')
    brilliant(z, 1.0)
    kite((0, -6.1, 2.3), .95, 1.25, 'sapphire')
    return dict(tilt=0)


def sense3():
    z = plinth(8.6, 5)
    c = z + 10.6
    rays(0, c, 7.6, 12.6, 18, 'silver', 2.6, 0, 360, .7)
    for x, y, r, h, a in ((-5.6, .8, 1.7, 9.5, -30), (5.6, .8, 1.7, 9.5, 30), (-4.0, 2.2, 1.9, 13.5, -17), (4.0, 2.2, 1.9, 13.5, 17), (-5.8, -2.0, 1.2, 5.4, -40), (5.8, -2.0, 1.2, 5.4, 40)):
        shard((x, y, z - .5), r, h, a, 'icedeep' if abs(x) == 4.0 else 'ice')
    brilliant(z, 1.16, 6, 'crystal', 'gold')
    n = len(MADE)
    ring(0, 0, 9.2, .36, 'gold')
    for a in range(0, 360, 60):
        gem((9.2 * math.cos(math.radians(a)), 0, 9.2 * math.sin(math.radians(a))), .72, 'sapphire')
    bpy.context.view_layer.update()
    for o in MADE[n:]:
        o.matrix_world = Matrix.Translation((0, 0, c)) @ Matrix.Rotation(math.radians(14), 4, 'Y') @ Matrix.Rotation(math.radians(-72), 4, 'X') @ o.matrix_world
    kite((0, -8.2, 2.4), 1.35, 1.7, 'ruby')
    return dict(tilt=0)


def siren(z, s=1.0, x=0.0, y=0.0):
    """빨간 골 램프 (items.py react 의 윗부분)"""
    n = len(MADE)
    lathe([(0, 0), (5.2, 0), (5.2, 2.0), (4.9, 2.5), (4.9, 3.0), (0, 3.0)], 'rubber')
    lathe([(4.62, 3.0), (5.1, 3.0), (5.1, 3.7), (4.62, 3.7)], 'silver')
    prof = [(4.45, 3.2)] + [(4.45, 3.2 + 5.2 * i / 6) for i in range(1, 7)] + [(4.45 * math.cos(a), 8.4 + 4.2 * math.sin(a)) for a in [PI / 2 * i / 14 for i in range(1, 14)]] + [(0, 12.6)]
    lathe(prof, 'redglass')
    lathe([(0, 3.1), (1.25, 3.1), (1.25, 7.4), (.8, 8.4), (0, 8.8)], 'lamp', 32)
    for q in (-1, 1):
        plate([(-1.9, 3.8), (1.9, 3.8), (1.9, 8.2), (-1.9, 8.2)], .2, 'steel', .05, (q * 1.9, .4, 0), (PI / 2, 0, q * PI / 3))
    for a in range(6):
        c, k = math.cos(a * PI / 3 + .26) * 4.52, math.sin(a * PI / 3 + .26) * 4.52
        tube([(c, k, 3.4), (c, k, 6.6), (c, k, 8.6), (c * .9, k * .9, 10.5), (c * .55, k * .55, 12.2), (0, 0, 12.75)], .16, 'silver')
    lathe([(0, 12.6), (.7, 12.6), (.7, 13.1), (.35, 13.4), (0, 13.4)], 'silver', 24)
    shift(n, (x, y, z), s)


def react2():
    box((20, 9.5, 1.8), 'oak', (0, 0, .9), .35)
    box((18, 8, 1.1), 'gold', (0, 0, 2.2), .25)
    siren(2.75, .78, -4.6, -.4)
    siren(2.75, .78, 4.6, -.4)
    topstar(14.2, 2.7, 1.6)
    ring(0, 6.8, 7.4, .5, 'gold', y=2.2, a0=10, a1=170)
    return dict(tilt=0)


def react3():
    """승리 골문: 빨간 골대 위에서 도는 큰 램프"""
    for m, w, d, z, h in (('gold', 26, 12, .5, 1.0), ('marble', 24.4, 11, 2.0, 2.0), ('gold', 22.4, 9.6, 3.3, .6)):
        box((w, d, h), m, (0, 0, z), .25)
    z = 3.6
    front = [(-8.6, -2.6, z), (-8.6, -2.6, z + 6.5), (-8.6, -2.6, z + 9.0), (-7.2, -2.6, z + 10.2), (0, -2.6, z + 10.2), (7.2, -2.6, z + 10.2), (8.6, -2.6, z + 9.0), (8.6, -2.6, z + 6.5), (8.6, -2.6, z)]
    tube(front, .62, 'red')
    tube([(-8.6, -2.6, z + .3), (-7.4, 2.6, z + .3), (0, 3.6, z + .3), (7.4, 2.6, z + .3), (8.6, -2.6, z + .3)], .4, 'white')
    back = lambda x, t: (x * (1 - .13 * t), -2.6 + (6.0 - .35 * abs(x) * .6) * t)
    for i in range(13):  # 그물
        x = -8.4 + 16.8 * i / 12
        bx, by = back(x, 1)
        tube([(x, -2.6, z + 10.0), (bx, by * .72, z + 9.0), (bx, by, z + 5.0), (bx, by, z + .3)], .10, 'white')
    for j in range(6):
        h = z + 1.4 + j * 1.55
        tube([(-8.5, -2.6, h), (-7.3, 1.6, h), (0, 3.3 - j * .1, h), (7.3, 1.6, h), (8.5, -2.6, h)], .10, 'white')
    lathe([(0, -.9), (2.5, -.9), (2.75, -.7), (2.75, .7), (2.5, .9), (0, .9)], 'gold', 64, (0, -3.2, z + 2.75), rot=(PI / 2, 0, 0))
    siren(z + 10.4, .92, 0, -1.6)
    rays(0, z + 15.6, 6.2, 11.4, 15, 'gold', .4, -8, 188, .95)
    kite((0, -5.9, 2.0), 1.1, 1.25, 'ruby')
    for q in (-1, 1):
        gem((q * 6, -5.6, 2.0), .8, 'sapphire')
    return dict(tilt=4)


def eight(c, s=1.0, m='gold', r=1.12):
    n = 48
    k = len(MADE)
    tube([(4.7 * math.sin(2 * t), -1.05 * math.sin(t), 6.6 * math.cos(t)) for t in [2 * PI * i / n for i in range(n)]], r, m, True)
    for z in (3.6, -3.6):
        lathe([(1.55, 0), (1.55, .35), (1.05, .35), (.22, 3.0), (0, 3.05)], 'orange', 32, (0, 0, z - 1.6))
        lathe([(.80, 1.0), (.88, 1.0), (.64, 1.7), (.56, 1.7)], 'white', 32, (0, 0, z - 1.6))
    shift(k, (0, 0, c), s)


def control2():
    z = plinth(6.4, 3)
    c = z + 8.3
    for q in (-1, 1):
        wing(q, 3.6, c - .6, 1.0, 'silver', 5, .9)
    eight(c, 1.08)
    lathe([(0, z), (1.6, z), (1.0, z + 1.2), (0, z + 1.2)], 'gold', 32)
    topstar(c + 9.0, 2.1)
    kite((0, -5.8, 2.3), .95, 1.25, 'emerald')
    return dict(tilt=0)


def control3():
    """무한 8자: 금빛 8자와 옆으로 누운 은빛 8자가 엇갈린다"""
    z = plinth(8.4, 5)
    c = z + 10.6
    k = len(MADE)
    n = 48
    tube([(8.6 * math.cos(t), 1.15 * math.sin(t), 4.3 * math.sin(2 * t)) for t in [2 * PI * i / n for i in range(n)]], .95, 'silver', True)
    shift(k, (0, .4, c))
    eight(c, 1.34, 'gold', 1.0)
    kite((0, -2.6, c), 1.7, 2.1, 'ruby')
    for q in (-1, 1):
        kite((q * 5.4, -.2, c), 1.1, 1.5, 'sapphire')
    lathe([(0, z), (2.2, z), (1.2, z + .9), (1.0, z + 1.4), (0, z + 1.4)], 'gold', 32)
    for x, r, h, a in ((-5.2, 1.4, 7.5, -26), (5.2, 1.4, 7.5, 26), (-6.4, 1.0, 4.8, -42), (6.4, 1.0, 4.8, 42)):
        shard((x, .6, z - .5), r, h, a)
    topstar(c + 11.2, 2.4)
    kite((0, -8.0, 2.4), 1.35, 1.7, 'emerald')
    for q in (-1, 1):
        gem((q * 4.2, -6.7, 2.2), .8, 'ruby')
    return dict(tilt=0)


TIERS = ['touch3', 'touch4', 'touch5', 'plays2', 'plays3', 'plays4', 'plays5', 'cup2', 'cup3', 'cup4', 'cup5', 'gear2', 'gear3', 'gear4', 'gear5', 'star3', 'star4', 'star5', 'days2', 'days3', 'days4', 'days5',
         'combo2', 'combo3', 'combo4', 'combo5', 'perfect2', 'perfect3', 'perfect4', 'perfect5', 'speed2', 'speed3', 'wide2', 'wide3', 'sense2', 'sense3', 'react2', 'react3', 'control2', 'control3']
