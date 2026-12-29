# 액자에 붙이는 글자 자석 (2026-12-29). 쓰는 법: blender -b --factory-startup -P letters.py -- <저장 폴더> <방 그림> [draft] [abc,ko,ja]
# 한 벌(abc, ko, ja)을 색마다 한 장으로 그린다. 칸의 차례는 src/room-letters.js 의 SETS 와 같다. 글꼴: 이사만루 Bold(라틴, 한글), Noto Sans KR(가나)
import os
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'items.py'), encoding='utf-8').read()
exec(SRC[:SRC.index('# ---------- 물건 (단위 cm')])
exec(SRC[SRC.index('# ---------- 빛, 바닥과 벽'):SRC.index('info = {}')])
floor.hide_render = wall.hide_render = True
bg.inputs[1].default_value = .5
FONTS = os.environ.get('LOCALAPPDATA', '') + '/Microsoft/Windows/Fonts/esamanru Bold.ttf', 'C:/Windows/Fonts/YuGothB.ttc'
COLS, CELL = 11, (7.0, 8.0)  # 칸 하나 (cm)
SETS = dict(abc=('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?&+-.♥★', FONTS[0], 5.2, .0), ko=('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅔ', FONTS[0], 5.0, .0), ja=('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょ゛゜ー', FONTS[1], 5.4, .0))
COLORS = dict(red='#e0313a', blue='#2f7de0', yellow='#ffcf1f', green='#2fae6d', white='#f4f8ff')
# 빛: 한 장에 글자가 많아서, 자리마다 똑같이 비추는 해로 바꾼다
for o in [o for o in sc.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(o)
for (x, y, z), e, col in (((-80, -45, 85), 5.4, (1, .985, .96)), ((60, -90, 20), 1.1, (.94, .97, 1)), ((0, -100, -30), .35, (1, 1, 1))):
    li = bpy.data.lights.new('s', 'SUN')
    li.energy = e
    li.angle = .22
    li.color = col
    o = bpy.data.objects.new('s', li)
    sc.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, 0)) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler()
fonts = {}


def ink(ch, font, size, offset):
    """글자 하나: 가운데를 (0, 0) 에 두고 앞을 보게 세운다. 반환: (물건, 폭, 높이)"""
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body = ch
    cu.font = fonts.setdefault(font, None) or fonts.__setitem__(font, bpy.data.fonts.load(font)) or fonts[font]
    cu.size = size
    cu.offset = offset
    cu.extrude = .42
    cu.bevel_depth = .3 if font == FONTS[0] else .34
    cu.bevel_resolution = 5
    cu.resolution_u = 16
    o = bpy.data.objects.new('t', cu)
    sc.collection.objects.link(o)
    MADE.append(o)
    return o


info = {}
want = [a for a in A[2:] if a not in ('draft',)]
for name, (chars, font, cap, off) in SETS.items():
    if want and name not in want[0].split(','):
        continue
    rows = -(-len(chars) // COLS)
    for o in list(MADE):
        bpy.data.objects.remove(o)
    MADE.clear()
    probe = ink({'abc': 'H', 'ko': 'ㅁ', 'ja': 'あ'}[name], font, 10, 0)
    bpy.context.view_layer.update()
    size = 10 * cap / (probe.dimensions.y - .6) * (1 if name != 'ko' else .92)
    bpy.data.objects.remove(probe)
    MADE.clear()
    wide = []
    for i, ch in enumerate(chars):
        cx, cz = (i % COLS + .5) * CELL[0], -(i // COLS + .5) * CELL[1]
        if ch in '♥★':
            if ch == '♥':
                half = [(0, 1.45), (.55, 2.25), (1.55, 2.7), (2.5, 2.25), (2.9, 1.1), (2.45, -.3), (1.2, -1.75), (0, -2.75)]
                pts = round_poly(half + [(-x, z) for x, z in half[-2:0:-1]], .7, 6)
            else:
                pts = round_poly(star(3.15, 1.62), .55, 6)
            o = plate(pts, 1.44, 'white', .42)
            w = 5.9
            o.location = (cx, 0, cz)
        else:
            o = ink(ch, font, size, off)
            bpy.context.view_layer.update()
            bb = [Vector(b) for b in o.bound_box]
            x0, x1, y0, y1 = min(b.x for b in bb), max(b.x for b in bb), min(b.y for b in bb), max(b.y for b in bb)
            w = x1 - x0
            low = {'.': -1.9, 'っ': -1.1, 'ゃ': -1.1, 'ゅ': -1.1, 'ょ': -1.1, '゛': 1.6, '゜': 1.6}.get(ch, 0)  # 작은 글자와 점은 제자리(아래, 위)에
            mid = (y0 + y1) / 2
            k = min(1, 6.1 / w, 6.9 / (y1 - y0))
            o.scale = (k, k, 1)
            o.rotation_euler = (PI / 2, 0, 0)
            o.location = (cx - (x0 + x1) / 2 * k, 0, cz - mid * k + low)
            w *= k
        wide.append(round(w / CELL[0], 3))
    W, H = COLS * CELL[0], rows * CELL[1]
    k = 9 if DRAFT else 18
    sc.render.resolution_x, sc.render.resolution_y = round(W * k), round(H * k)
    cd.type = 'ORTHO'
    cd.sensor_fit = 'HORIZONTAL'
    cd.ortho_scale = W
    cam.location = (W / 2, -200, -H / 2)
    cam.rotation_euler = (PI / 2, 0, 0)
    cd.clip_end = 500
    for col, hexa in COLORS.items():
        m = mat('l_' + col, hexa, .24 if col != 'white' else .3, 0, .7)
        for o in MADE:
            o.data.materials.clear()
            o.data.materials.append(m)
        sc.render.filepath = OUT + 'let-%s-%s.png' % (name, col)
        bpy.ops.render.render(write_still=True)
    info[name] = wide
    print('letters', name, len(chars), rows)
old = {}
try:
    old = json.load(open(OUT + 'letters.json'))
except Exception:
    pass
json.dump({**old, **info}, open(OUT + 'letters.json', 'w'))
