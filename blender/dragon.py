"""Build the Windreef guardian, its editable Blender file and runtime GLB.

Run Blender in background mode with --factory-startup --threads 2 --python
blender/dragon.py. All construction coordinates use Y up and Z toward the
viewer. UV.x measures distance from the head for the game's wind animation.
"""
import bpy
from mathutils import Vector, Euler
from math import cos, sin, tau, pi, sqrt
from bisect import bisect_right
from pathlib import Path
from functools import lru_cache

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "assets" / "models"
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0

V = Vector
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
INK, NAVY, AZURE, AQUA, JADE = '111437', '0a3773', '006fab', '12bfd0', '35ead3'
CREAM, WHITE, GOLD, BRASS = 'ffe4aa', 'fff9dc', 'ffbd20', 'ba5514'
RED, FLAME, SUN, WINE = 'c91e25', 'ff530e', 'ff9b0a', '601338'


@lru_cache(None)
def color(hexcode):
    return tuple(int(hexcode[i:i+2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def material(name, luminous=False):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    mat.use_backface_culling = False
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .68
    bsdf.inputs["Specular IOR Level"].default_value = .24
    if luminous:
        bsdf.inputs["Emission Color"].default_value = (1, .52, .035, 1)
        bsdf.inputs["Emission Strength"].default_value = .65
    paint = tree.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = 'Paint'
    paint.location = (-400, 180)
    tree.links.new(paint.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


enamel = material("Windreef • painted enamel")
lantern = material("Windreef • inner sun", True)
parts = []


class Part:
    def __init__(self, name, weight=0, head=False, mat=enamel):
        self.name, self.weight, self.head, self.mat = name, weight, head, mat
        self.positions, self.colors, self.spine, self.faces = [], [], [], []
        parts.append(self)

    def add(self, v, c, u=None):
        if self.head:
            v = head_origin + head_rotation @ v
        self.positions.append(v)
        self.colors.extend(color(c))
        self.spine.append(self.weight if u is None else min(1., max(0., u)))
        return len(self.positions) - 1

    def join(self, a, b, closed=True):
        for i in range(len(a) - (not closed)):
            j = (i + 1) % len(a)
            self.faces.append((a[i], a[j], b[j], b[i]))

    def publish(self, center, scale):
        mesh = bpy.data.meshes.new(self.name)
        points = [(p - center) * scale for p in self.positions]
        mesh.from_pydata([(x, -z, y) for x, y, z in points], [], self.faces)
        mesh.materials.append(self.mat)
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        layer = mesh.color_attributes.new(name="Paint", type='BYTE_COLOR', domain='POINT')
        layer.data.foreach_set("color_srgb", self.colors)
        mesh.color_attributes.active_color = layer
        uv = mesh.uv_layers.new(name="Spine")
        values = []
        for loop in mesh.loops:
            values.extend((self.spine[loop.vertex_index], .5))
        uv.data.foreach_set("uv", values)
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return len(mesh.loops) - 2 * len(mesh.polygons)


def curve(points, steps):
    p = [V(v) for v in points]
    samples = []
    for i in range(len(p)-1):
        a, b, c, d = p[max(0, i-1)], p[i], p[i+1], p[min(len(p)-1, i+2)]
        for j in range(steps):
            t = j / steps
            samples.append(.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (d-a+3*(b-c))*t**3))
    samples.append(p[-1])
    return samples


def tube(points, widths, shades, n=7, steps=1, depth=1., ref=Z, weights=None):
    centers = curve(points, steps)
    end = len(centers) - 1
    if isinstance(shades, str):
        shades = [shades]
    if isinstance(widths, (float, int)):
        widths = [widths] * len(points)
    previous = None
    basis = ref
    for i, p in enumerate(centers):
        t = i / end
        k = min(len(points)-2, i // steps)
        q = i / steps - k
        r = max(.001, widths[k] * (1-q) + widths[k+1] * q)
        u = None if weights is None else weights[k] * (1-q) + weights[k+1] * q
        c = shades[round(t * (len(shades)-1))]
        tangent = (centers[min(end, i+1)] - centers[max(0, i-1)]).normalized()
        a = basis.cross(tangent)
        if a.length < .001:
            a = (Y if abs(tangent.y) < .85 else X).cross(tangent)
        a.normalize()
        basis = tangent.cross(a)
        ring = [part.add(p + r*(cos(j*tau/n)*a + sin(j*tau/n)*depth*basis), c, u)
                for j in range(n)]
        if previous is not None:
            part.join(previous, ring)
        else:
            part.faces.append(tuple(reversed(ring)))
        previous = ring
    part.faces.append(tuple(previous))


def oval(center, size, c, angles=(0, 0, 0), n=12, m=7):
    matrix = Euler(angles).to_matrix()
    p = V(center)
    previous = None
    for i in range(m+1):
        v = (i / m - .5) * (pi - .006)
        ring = []
        for j in range(n):
            a = tau * j / n
            pos = V((cos(v)*cos(a)*size[0], cos(v)*sin(a)*size[1], sin(v)*size[2]))
            ring.append(part.add(p + matrix @ pos, c))
        if previous is not None:
            part.join(previous, ring)
        previous = ring


def flare(points, width, colors=(RED, FLAME, SUN, GOLD), n=6, depth=.56):
    tube(points, [v*width for v in (.54, 1., .48, .001)], colors, n, 2, depth)


# The leading arch dives into a forward-facing loop. Its far half is set well
# behind the paws so that the open spaces still read at small screen sizes.
knots = [
    (-3.38, -.12, .9, .88), (-2.67, .39, .03, .82), (-1.78, 1.33, -.77, .77),
    (-.59, 1.82, -1.02, .72), (.69, 1.49, -1.05, .67), (1.48, .43, -.94, .64),
    (1.45, -.94, -.61, .58), (.62, -1.94, .04, .51), (-.34, -1.74, .82, .44),
    (-.31, -.94, 1.36, .39), (.71, -.67, 1.51, .34), (2.12, -1.28, 1.32, .30),
    (3.17, -1.64, .79, .25), (4.11, -1.22, .09, .205), (4.47, -.11, -.57, .17),
    (4.27, .92, -.73, .141), (4.71, 1.55, -.36, .12), (5.14, 1.77, -.24, .011)
]
route = curve(knots, 14)
distances = [0.]
for a, b in zip(route, route[1:]):
    distances.append(distances[-1] + (b.xyz - a.xyz).length)
total = distances[-1]


def spine_weight(point):
    p = V(point)
    index = min(range(len(route)), key=lambda k: (route[k].xyz-p).length_squared)
    return distances[index]/total


def sample(d):
    d = max(0., min(total, d))
    k = max(0, min(len(route)-2, bisect_right(distances, d)-1))
    t = (d - distances[k]) / (distances[k+1] - distances[k])
    return route[k].lerp(route[k+1], t)


@lru_cache(None)
def frame(d):
    ref = sample(d)
    tangent = (sample(d+.085).xyz - sample(d-.085).xyz).normalized()
    up = Z.cross(tangent).normalized()
    front = tangent.cross(up)
    return ref.xyz, tangent, up, front, ref.w


def surface(d, angle, scale=1):
    p, tangent, up, front, r = frame(d)
    return p + (up*cos(angle) + front*sin(angle)) * r * scale


part = Part("01 • Winding jade spine")
prev = None
for i in range(93):
    d = total * i / 92
    ring = [part.add(surface(d, tau*j/16, 1.024), 'b8794e' if 5 < j < 11 else '064c88', d/total)
            for j in range(16)]
    if prev:
        part.join(prev, ring)
    prev = ring

# Draw the glint of individual lapped scales with three relief bands. The
# stagger alternates between neighbouring rows along both sides of the body.
rows, d = [], .2
while d < total - .2:
    step = .66 * frame(d)[4] + .105
    rows.append((d, step))
    d += step
part = Part("02 • Overlapping tide scales")
for i, (d, step) in enumerate(rows):
    for j in range(-4, 5):
        center = d + (j % 2) * step * .49
        a = j * .46
        prev = None
        highlight = ('008cc3', '10bfd5', '20d8d6', '05b1bd', '148895')[abs(j)]
        peak = ('09a4c7', '00ccdc', '55efe0', '10d5d3', '09aec2')[abs(j)]
        for k, (offset, arc, elevation, c) in enumerate([
            (-.68, .18, 1., NAVY), (.03, .265, 1.096, highlight), (.46, .205, 1.127, peak)
        ]):
            band = []
            for t in (-1, 0, 1):
                sd = center + step*(offset - abs(t)*.18)
                band.append(part.add(surface(sd, a + t*arc, elevation - abs(t)*.031),
                                     c if not t or k != 2 else highlight, sd/total))
            if prev:
                part.join(prev, band, False)
            prev = band
        tip = part.add(surface(center+step*.77, a, 1.12), highlight, (center+step*.77)/total)
        part.faces += [(band[0], band[1], tip), (band[1], band[2], tip)]

part = Part("03 • Ivory belly and gold piping")
for i, (d, step) in enumerate(rows):
    prev = None
    for offset, elevation, c in [(-.64, 1.018, 'b05a32'), (-.11, 1.09, CREAM), (.52, 1.08, WHITE)]:
        band = []
        for j in range(-4, 5):
            sd = d + step*(offset - .15*(j/4)**2)
            band.append(part.add(surface(sd, pi + j*.29, elevation), c if abs(j)<4 else SUN, sd/total))
        if prev:
            part.join(prev, band, False)
        prev = band
for side in [-1, 1]:
    path = [surface(d, side*1.98, 1.075) for d, step in rows]
    tube(path, [frame(d)[4]*.064 for d, _ in rows], GOLD, 5, weights=[d/total for d, _ in rows])

part = Part("04 • Vermilion dorsal sails")
tube([surface(d, 0, 1.032) for d, _ in rows],
     [frame(d)[4]*.127 for d, _ in rows], '087488', 7, weights=[d/total for d, _ in rows])
for i, (d, step) in enumerate(rows):
    p, tangent, up, _, r = frame(d)
    size = r * (.82 + .19*sin(i*1.9))
    base = surface(d, 0, .91)
    crest = [base - tangent*r*.36, base + up*size*.29, base + up*size*.7 + tangent*r*.39,
             base + up*size*.79 + tangent*r*1.02]
    tube(crest, [r*.37, r*.34, r*.16, 0], [WINE, RED, FLAME, GOLD], 6, 1, .48,
         weights=[(d+step*v)/total for v in (-.38, 0, .42, 1.)])

part = Part("05 • Sunset tail fan", .97)
tail_base = spine_weight((4.35, 1.02, -.68))
tail_mid = spine_weight((4.73, 1.51, -.29))
weights = [tail_base, tail_mid, (1+tail_mid)/2, 1.]
for i in range(7):
    t = i/3 - 1
    start = V((4.35, 1.02, -.68))
    length = 1.61 + .39 * sin(i*2.7) - abs(t)*.18
    end = V((4.85 + length*(.74 - t*.43), 1.36 + length*(.6 + t*.94), -.05 + t*.21))
    path = [start, V((4.63 + .21*(1-t), 1.42 + t*.33, -.29)),
            start.lerp(end, .69) + V((.18*t, .23*cos(i*2), .17)), end]
    tube(path, [.143, .314, .154, 0], (RED, FLAME, SUN, GOLD), 7, 3, .58, weights=weights)
    if i % 2:
        tube([path[0], path[1]+.203*Z, path[2]+.115*Z-.06*Y, end+.093*Y],
             [.086,.137,.065,0],[FLAME,SUN,GOLD,CREAM],6,3,.48,weights=weights)
for i in [-1, 1]:
    tube([(4.33, 1.08, -.49), (4.62, 1.52, -.11), (5.2, 1.84+i*.27, .19),
          (5.86, 2.12+i*.48, .13)], [.08, .15, .076, 0], [BRASS, GOLD, CREAM], 6, 2, .5,
         weights=weights)

# A flared silken ruff, crescents of antique gold and a stylized open jaw.
head_origin = V((-3.15, -.14, 1.07))
head_rotation = Euler((.045, -.54, -.085), 'YXZ').to_matrix()
part = Part("06 • Solar mane", head=True)
for side in [-1, 1]:
    s = side
    for i in range(9):
        t = i / 8
        a = t * 2.63 - .11
        reach = 1.84 + .3 * sin(1.7*i) + (.36 if s<0 else 0)
        root = V((s*.69*sin(a), .1+.76*cos(a), -.46))
        mid = V((s*1.19*sin(a), .07+1.16*cos(a), -.53))
        joint = V((s*(reach-.12)*sin(a+.16), .3+1.37*cos(a), -.66))
        tip = V((s*reach*sin(a+.21), .58+1.67*cos(a), -1.41-.33*cos(i*2.3)))
        flare([root, mid, joint, tip], .454, [WINE, RED, FLAME, SUN], 7)
        flare([root+.27*Z, mid+.23*Z, joint+.14*Z+.09*Y, tip+.11*Y+.02*Z], .193,
              [RED, FLAME, SUN, GOLD], 6)
    for i in range(4):
        y = .37 - i*.32
        flare([(s*.64, y, .02), (s*1.03, y-.08, .1), (s*1.36, y-.25, .02),
               (s*1.67, y+.22, -.46)], .251, [NAVY, AZURE, AQUA, JADE], 6)

part = Part("07 • Crown and branching horns", head=True)
for s in [-1, 1]:
    tube([(s*.51, .72, -.19), (s*.79, 1.21, -.18), (s*.99, 1.57, -.32),
          (s*1.37, 1.82, -.51), (s*1.61, 2.21, -.76), (s*1.62, 2.66, -.98)],
         [.27, .207, .15, .118, .077, 0], [BRASS, GOLD, CREAM, WHITE, GOLD], 9, 2)
    for x, h, z, sign in [(1.26, 1.78, -.46, -1), (1.53, 2.09, -.68, 1)]:
        tube([(s*x, h, z), (s*(x+.29*sign), h+.22, z-.04),
              (s*(x+.33*sign), h+.57, z-.18)], [.103, .071, 0], [GOLD, CREAM, WHITE], 7, 2)
    tube([(s*.72, 1.11, -.16), (s*.82, 1.29, -.21)], [.248, .242], [BRASS, GOLD], 10)
    flare([(s*.55, .52, -.1), (s*1.07, .69, -.24), (s*1.31, .76, -.27),
           (s*1.68, 1.04, -.44)], .25, [INK, NAVY, AZURE, AQUA])
    flare([(s*.16, .64, .77), (s*.33, 1., .45), (s*.48, 1.26, .12),
           (s*.52, 1.56, -.21)], .16, [BRASS, GOLD, SUN, GOLD])
flare([(0, .57, .84), (0, .96, .67), (0, 1.42, .29), (0, 1.94, -.18)],
      .234, [BRASS, GOLD, CREAM, GOLD], 8)
oval((0, .92, .8), (.159, .242, .103), RED, (.32, 0, 0), 9, 5)
oval((-.038, 1.014, .902), (.062, .069, .046), 'fff099', n=7, m=4)

part = Part("08 • Dragon mask", head=True)
oval((0, .16, -.09), (1.074, .959, .997), AZURE, n=18, m=10)
oval((0, -.32, .17), (.99, .64, .79), AQUA)
oval((0, -.59, .92), (.735, .59, .753), WINE)
oval((0, -.65, 1.14), (.637, .475, .627), '410c2d')
oval((0, -.91, 1.14), (.61, .17, .623), 'e4364b', (-.12, 0, 0))
oval((0, -1.051, .89), (.71, .244, .83), AQUA, (.02, 0, 0))
oval((0, -1.13, 1.), (.656, .214, .749), CREAM)
oval((0, -.078, .94), (.76, .394, .751), '199eaa', n=16, m=8)
oval((0, -.241, 1.083), (.761, .221, .688), GOLD)
oval((0, .135, .84), (.453, .412, .63), AQUA)
oval((0, -.059, 1.575), (.617, .322, .395), NAVY)
for s in [-1, 1]:
    oval((s*.34, .018, 1.834), (.2, .122, .089), INK, (0, s*.43, s*.22), 9, 5)
    tube([(s*.17,.045,1.927), (s*.33,.164,1.872), (s*.52,.146,1.747)],
         [.012,.046,.006], AQUA, 6, 2)
    # Arched socket and deliberately exaggerated pupil for distant views.
    angles = (.04, s*.55, s*.32)
    oval((s*.588,.321,.618), (.431,.297,.175), INK, angles)
    oval((s*.648,.305,.752), (.094,.174,.084), INK, angles, 10, 5)
    oval((s*.596,.381,.829), (.048,.051,.041), WHITE, n=7, m=4)
    tube([(s*.17,.292,.923), (s*.454,.5,.881), (s*.843,.76,.615),
          (s*1.212,.863,.276), (s*1.459,1.206,.056)],
         [.03,.135,.174,.087,0], [GOLD, CREAM, WHITE, GOLD], 8, 2)
    tube([(s*.33,.159,.916), (s*.683,.039,.726), (s*1.025,.203,.39),
          (s*1.33,.463,.169)], [.022,.085,.13,0], [NAVY, AQUA, JADE], 7, 2)
    tube([(s*.7,-.218,.693), (s*.821,-.43,.67), (s*.669,-.816,.766),
          (s*.494,-1.058,1.159)], [.138,.161,.182,.097], [AQUA, AZURE, AQUA, CREAM], 8, 2)
    for x, z, y, length, r in [(.49,1.54,-.352,.415,.143), (.651,1.28,-.35,.265,.091),
                                (.211,1.664,-.369,.137,.09), (.496,1.434,-.988,-.287,.124),
                                (.175,1.568,-.955,-.152,.091)]:
        tube([(s*x,y,z), (s*(x+.02),y-.53*length,z+.063), (s*(x-.027),y-length,z+.024)],
             [r,r*.68,0], [CREAM,WHITE,WHITE], 7)
    flare([(s*.38,-.935,.89), (s*.71,-1.185,.79), (s*.882,-1.239,.53),
           (s*1.17,-1.519,.25)], .193, [GOLD,CREAM,WHITE])
    flare([(s*.25,-1.171,1.03), (s*.46,-1.446,1.007), (s*.57,-1.662,.62),
           (s*.69,-1.985,.33)], .202, [GOLD, CREAM, WHITE])
flare([(0,-1.071,1.193), (0,-1.469,1.25), (.04,-1.798,.88), (-.068,-2.14,.42)],
      .243, [BRASS, GOLD, CREAM, WHITE])

part = Part("09 • Lantern eyes", head=True, mat=lantern)
for s in [-1, 1]:
    oval((s*.626,.311,.68), (.313,.219,.126), GOLD, (.04, s*.55, s*.32), 12, 6)

part = Part("10 • Streaming whiskers", head=True)
for s in [-1, 1]:
    path = [(s*.495,-.239,1.579), (s*.878,-.15,1.626), (s*1.39,-.329,1.605),
            (s*1.93,-.713,1.405), (s*2.403,-.794,1.073),
            (s*2.742,-.587,.802), (s*2.769,-.093,.568), (s*2.522,.203,.303),
            (s*2.504,.516,-.1)]
    tube(path,[.105,.091,.069,.056,.052,.045,.04,.031,0], [BRASS,GOLD,WHITE,CREAM,GOLD],7,4)
    tube([(s*.521,-.338,1.394),(s*1.1,-.632,1.26),(s*1.44,-1.163,1.03),
          (s*1.968,-1.359,.66),(s*2.517,-1.052,.09)],
         [.083,.066,.049,.043,0], [GOLD,WHITE,CREAM], 6, 3)


def paw(shoulder, elbow, wrist, palm, scale, flip):
    a,b,c,d = [V(pt) for pt in (shoulder,elbow,wrist,palm)]
    part.weight = spine_weight(a)
    tube([a,b,c,d], [scale*q for q in (.296,.224,.141,.174)],
         [NAVY,AQUA,AZURE,AQUA],8,3)
    for p, r, shade in [(a,.3,AZURE),(b,.22,AQUA),(d,.189,JADE)]:
        oval(p,[r*scale]*3,shade,n=9,m=5)
    tube([b.lerp(c,.52),b.lerp(c,.72),b.lerp(c,.86)],
         [scale*.195,scale*.223,scale*.19],[BRASS,GOLD,CREAM],9)
    for i in range(2):
        base = a.lerp(b, .64 + i*.24)
        flare([base, base+V((flip*.237,.12,.04))*scale, base+V((flip*.402,.31,.01))*scale,
               base+V((flip*(.58+i*.12),.51,.03))*scale], .132*scale)
    for j in [-1,0,1]:
        p = d+V((j*.174,-.094, .13 - .12*abs(j)))*scale
        q = d+V((j*.264,-.23+.055*abs(j),.25 - .15*abs(j)))*scale
        tube([d,p,q],[.122*scale,.112*scale,.076*scale],[AZURE,AQUA,JADE],7)
        tube([q,q+V((-.045*flip,-.113,.065))*scale,
              q+V((-.149*flip,-.204,.15))*scale],
             [.086*scale,.057*scale,0],[GOLD,CREAM,WHITE],7)


part = Part("11 • Fore talons")
paw((-1.82,1.21,-.06),(-.78,.64,.44),(-.66,.25,1.25),(-.76,.08,1.56),1.15,1)
part = Part("12 • Far talons")
paw((-2.81,.73,-.19),(-3.84,-1.03,-.39),(-4.71,-1.65,.014),(-4.99,-1.84,.17),1.04,-1)
part = Part("13 • Aft talons")
paw((1.52,.83,-.42),(2.1,.41,.13),(2.365,.04,.57),(2.665,-.043,.845),.95,1)

# Recenter the silhouette and normalize its full width to 12 world units.
all_points = [v for part in parts for v in part.positions]
lo = V(tuple(min(v[i] for v in all_points) for i in range(3)))
hi = V(tuple(max(v[i] for v in all_points) for i in range(3)))
scale = 12/(hi.x-lo.x)
center = (lo+hi)*.5
triangles = sum(p.publish(center, scale) for p in parts)
print("Windreef dimensions", (hi-lo)*scale, "triangles", triangles, "body rows", len(rows))
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Dragon.blend'), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT/'dragon.glb'), export_format='GLB', export_yup=True,
    export_vertex_color='ACTIVE', export_texcoords=True, export_animations=False,
    export_all_vertex_colors=False, export_tangents=False,
)
