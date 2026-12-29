# 방 오른쪽 벽의 네모난 깃발 두 장 (2026-12-29). 쓰는 법: blender -b --factory-startup -P flags.py -- <저장 폴더> <방 그림 png>
# 앞에서 본 그림 flag-a.png(남색), flag-b.png(노랑)을 그리고, flags.mjs 가 벽의 기울기에 맞춰 방 그림에 건다. 글은 src/room-flag.js 가 그 위에 쓴다
import os
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'items.py'), encoding='utf-8').read()
exec(SRC[:SRC.index('# ---------- 물건 (단위 cm')])
exec(SRC[SRC.index('# ---------- 빛, 바닥과 벽'):SRC.index('info = {}')])
floor.hide_render = wall.hide_render = True
bg.inputs[1].default_value = .8
W, H = 40.0, 20.0


def felt(name, col, dark, sheen=.5):
    m = mat(name, col, .92, sheen=sheen)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 1.6
    n.inputs['Detail'].default_value = 9
    n.inputs['Roughness'].default_value = .72
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .3, .7
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = lin(dark), lin(col)
    k = nt.nodes.new('ShaderNodeBump')
    k.inputs['Strength'].default_value = .35
    k.inputs['Distance'].default_value = .25
    c = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(c.outputs['Object'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(n.outputs['Fac'], k.inputs['Height'])
    nt.links.new(k.outputs['Normal'], b.inputs['Normal'])
    return m


for name, cloth, edge, thread in (('a', felt('f_navy', '#1f3a70', '#152a55'), mat('e_navy', '#0f2146', .8), mat('t_cream', '#f3ead6', .8)), ('b', felt('f_yellow', '#ffc400', '#f0a800', .05), mat('e_navy2', '#14305c', .8), mat('t_navy', '#14305c', .8))):
    for o in list(MADE):
        bpy.data.objects.remove(o)
    MADE.clear()
    q = lambda w, h, r=1.0: round_poly([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, 6)
    plate(q(W, H, 1.2), .9, edge, .28)
    plate(q(W - 1.7, H - 1.7, .8), .5, cloth, .14, (0, -.42, 0))
    x, z = W / 2 - 1.75, H / 2 - 1.75  # 바느질
    for a, b in (((-x, z), (x, z)), ((x, z), (x, -z)), ((x, -z), (-x, -z)), ((-x, -z), (-x, z))):
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        n = round(ln / 1.15)
        for i in range(n):
            t0, t1 = (i + .18) / n, (i + .82) / n
            tube([(a[0] + (b[0] - a[0]) * t, -.72, a[1] + (b[1] - a[1]) * t) for t in (t0, (t0 + t1) / 2, t1)], .12, thread, smooth=False)
    for sx in (-1, 1):  # 네 귀퉁이의 쇠고리와 못
        for sz in (-1, 1):
            at = (sx * (W / 2 - 1.75), -.75, sz * (H / 2 - 1.75))
            lathe([(.34, 0), (.95, 0), (1.0, .14), (.85, .3), (.45, .3), (.34, .16)], 'gold', 40, at, rot=(PI / 2, 0, 0))
            lathe([(0, .1), (.36, .1), (.36, .3), (0, .42)], 'steel', 24, at, rot=(PI / 2, 0, 0))
    sc.render.resolution_x, sc.render.resolution_y = 1240, 640
    cd.type = 'ORTHO'
    cd.sensor_fit = 'HORIZONTAL'
    cd.ortho_scale = W * 1240 / 1200
    cam.location = (0, -160, 0)
    cam.rotation_euler = (PI / 2, 0, 0)
    sc.render.filepath = OUT + 'flag-%s.png' % name
    bpy.ops.render.render(write_still=True)
    print('flag', name)
