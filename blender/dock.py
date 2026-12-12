"""Rebuild the Pusula Arena brass marquetry and festival lamps in Blender 5.3.

Run blender --background --factory-startup --threads 2 --python blender/dock.py
from the project root. Local Z is up, the glTF exporter converts to Y up.
"""
from collections import defaultdict
from math import cos, sin, pi, tau
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"


def linear(rgb):
    def decode(v):
        x = int(v, 16) / 255
        return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4
    return tuple(decode(rgb[i:i + 2]) for i in (0, 2, 4)) + (1,)


def surface(name, base, metal=.09, rough=.42, glow=None):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    mat.diffuse_color = linear(base)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if glow:
        bsdf.inputs["Emission Color"].default_value = linear(glow)
        bsdf.inputs["Emission Strength"].default_value = 1
    return mat


INK = surface("DialInk", "321A24")
BRONZE = surface("DialBronze", "AF511A", .24)
GOLD = surface("DialGold", "FFAD2C", .20, .33)
PEARL = surface("DialPearl", "FFE8A2", .13, .3)
DEEP = surface("DialEnamel", "12465A", .07, .3)
TEAL = surface("DialTeal", "139799", .10, .31)
AQUA = surface("DialAqua", "1FE9DB", .07, .22, "07899C")
AMBER = surface("DialAmber", "FFD753", .07, .28, "F47A0B")

WOOD = surface("LanternWood", "512330", 0, .74)
OAK = surface("LanternCedar", "99431F", 0, .64)
GILT = surface("LanternGilt", "FFBB42", .21, .3)
CRIMSON = surface("LanternLacquer", "9C0924", .04, .35)
SILK = surface("LanternSilk", "F52524", .02, .44, "C41111")
GLASS = surface("LanternGlass", "FFAF39", 0, .34, "FF7A17")
CREAM = surface("LanternIvory", "FFF0A1", .04, .38)

# Each material is one indexed mesh in the game. Keep inlay and lamp
# parts in different collections so the editable file can isolate them.
faces = defaultdict(list)


def face(mat, *corners):
    faces[mat].append(corners)


def top(mat, *corners):
    # Upper surfaces on mirrored ornament halves must still face the sky.
    area = sum(p[0] * q[1] - p[1] * q[0] for p, q in zip(corners, corners[1:] + corners[:1]))
    face(mat, *(corners if area > 0 else reversed(corners)))


def polar(r, a, h):
    return r * cos(a), r * sin(a), h


def arc(mat, r0, r1, h, start=0, angle=tau, segments=96, rim=None):
    """Annulus, sector, or shallow conical bevel."""
    for j in range(segments):
        a = start + j * angle / segments
        b = start + (j + 1) * angle / segments
        end = h if rim is None else rim
        face(mat, polar(r0, a, h), polar(r1, a, end), polar(r1, b, end), polar(r0, b, h))


def profile(points, segments):
    for (r, h, mat), (rr, hh, _) in zip(points, points[1:]):
        if mat:
            arc(mat, r, rr, h, segments=segments, rim=hh)


def local(a, radius, width, h):
    return radius * cos(a) - width * sin(a), radius * sin(a) + width * cos(a), h


def lozenge(a, radius, length, width, h, mat):
    top(mat, local(a, radius - length, 0, h), local(a, radius, -width, h),
        local(a, radius + length, 0, h), local(a, radius, width, h))


def feather(a, sign, root, tip, spread, width, h, mat):
    """Swept wing quill, with its narrow end folded back into the dial."""
    def point(t, edge):
        bend = (tip - root) * t + .045 * sin(t * pi)
        gap = width * (1 - t ** 2) * (.63 + .37 * sin(t * pi))
        return local(a, root + bend + gap * edge, sign * (.085 + spread * t), h)
    for j in range(6):
        u, v = j / 6, (j + 1) / 6
        pts = [point(u, 1), point(v, 1)]
        if j != 5:
            pts.append(point(v, -1))
        top(mat, *pts, point(u, -1))


def rose():
    # Polished brass rim, alternating ochre and pearl bevels, enamel chapter ring.
    profile([(2.946, .012, INK), (2.99, .015, BRONZE), (3.03, .018, PEARL),
             (3.077, .016, DEEP), (3.364, .016, BRONZE), (3.395, .017, GOLD),
             (3.46, .020, PEARL), (3.493, .020, BRONZE), (3.525, .015, INK),
             (3.55, .012, None)], 120)
    arc(INK, 1.83, 1.91, .012)
    arc(GOLD, 1.851, 1.891, .014)
    arc(BRONZE, 2.55, 2.608, .012)
    arc(PEARL, 2.568, 2.596, .014)
    for j in range(96):
        a = j * tau / 96
        if j % 12 == 0:
            continue
        w = .010 if j % 3 == 0 else .005
        r = 3.147 if j % 3 == 0 else 3.244
        arc(GOLD if j % 3 else PEARL, r, 3.34, .018, a - w, w * 2, 1)
    for i in range(8):
        a = i * pi / 4
        # A luminous jewel marks each of the eight bearings.
        lozenge(a, 3.227, .204, .15, .020, GOLD)
        lozenge(a, 3.227, .132, .089, .022, AQUA if i % 2 == 0 else AMBER)
        # Small vanes in the open wood between the primary rays.
        b = a + pi / 8
        lozenge(b, 2.28, .52, .149, .0154, INK)
        lozenge(b, 2.28, .416, .114, .0164, GOLD)
        lozenge(b, 2.28, .265, .072, .0175, TEAL)
        # Pearl and ochre planes create a folded edge visible at grazing angles.
        length, w = (3.118, .61) if i % 2 == 0 else (2.58, .48)
        for side in (-1, 1):
            def at(r, x, z):
                return local(a, r, x * side, z)
            top(INK, at(.63, 0, .0165), at(.956, w, .0165), at(length, 0, .0165))
            top(BRONZE if side < 0 else PEARL, at(.69, 0, .020),
                at(.968, w - .045, .017), at(length - .11, 0, .019))
            top(GOLD, at(.76, 0, .021), at(.999, w * .69, .0193), at(length - .36, 0, .0204))
            top(DEEP if side < 0 else TEAL, at(.87, 0, .022),
                at(1.02, w * .44, .0207), at(length - .61, 0, .0214))
            if not i % 2:
                top(AQUA if a > pi else PEARL, at(1.17, 0, .0226), at(1.22, .051, .0226),
                    at(2.16, 0, .0224))

    # Lens surround with eight inset luminous slits.
    profile([(.50, .0200, INK), (.559, .0211, PEARL), (.595, .0230, GOLD),
             (.654, .0229, BRONZE), (.687, .0219, DEEP), (.861, .0221, GOLD),
             (.923, .0234, PEARL), (.955, .0230, BRONZE), (.99, .0219, INK),
             (1.016, .0216, None)], 64)
    for i in range(8):
        a = i * tau / 8
        arc(AMBER, .748, .80, .0234, a + .17, pi / 4 - .34, 6)
        lozenge(a, .774, .077, .071, .0235, PEARL)
    # An eight-cut turquoise cabochon. Facets are real, shallow relief geometry.
    for i in range(8):
        a, b = i * tau / 8, (i + 1) * tau / 8
        l, r = polar(.552, a, .0218), polar(.552, b, .0218)
        k = polar(.35, (a + b) / 2, .0242)
        n = polar(.35, b + pi / 8, .0242)
        top(TEAL if i % 2 else DEEP, l, r, k)
        top(AQUA if i in (1, 3, 5) else TEAL, k, r, n)
        top(AQUA if i in (0, 2, 3, 6) else TEAL, k, n, (0, 0, .025))
    for i in range(4):
        a = i * pi / 2
        top(PEARL, local(a, .21, 0, .0259), local(a, .046, .046, .0259),
            (0, 0, .0259), local(a, .046, -.046, .0259))


def perimeter():
    # Leave natural timber visible between the two circles.
    profile([(7.30, .012, INK), (7.331, .014, GOLD), (7.40, .018, AMBER),
             (7.446, .018, BRONZE), (7.474, .013, None), (8.025, .012, INK),
             (8.065, .014, GOLD), (8.133, .019, PEARL), (8.181, .019, BRONZE),
             (8.216, .016, INK), (8.25, .012, None)], 144)
    for i in range(16):
        a = i * tau / 16
        heavy = i % 2 == 0
        arc(BRONZE, 7.688, 7.81, .013, a + .099, pi / 8 - .198, 6)
        arc(AMBER, 7.724, 7.773, .015, a + .105, pi / 8 - .210, 6)
        for s in (-1, 1):
            if heavy:
                for root, tip, spread, width, metal in [
                    (7.812, 7.934, 1.12, .056, GOLD),
                    (7.688, 7.717, .89, .047, PEARL),
                    (7.564, 7.546, .61, .041, GOLD),
                ]:
                    feather(a, s, root, tip, spread + .061, width + .037, .016, DEEP)
                    feather(a, s, root, tip, spread, width, .0174, metal)
            else:
                for j in range(3):
                    r = .083 - .015 * j
                    lozenge(a + s * (.042 + .024 * j), 7.749, r * 1.8, r + .012, .016, BRONZE)
                    lozenge(a + s * (.042 + .024 * j), 7.749, r * 1.43, r - .01, .017, PEARL)
        size = 1 if heavy else .68
        lozenge(a, 7.768, .44 * size, .38 * size, .0195, INK)
        lozenge(a, 7.768, .391 * size, .328 * size, .0206, GOLD)
        lozenge(a, 7.768, .303 * size, .251 * size, .0217, DEEP)
        lozenge(a, 7.768, .215 * size, .121 * size, .0228, AQUA if heavy else AMBER)


def revolve(x, y, knots, count=12):
    """Lathe (height, radius, material above seam) rows around local Z."""
    def v(j, radius, z):
        a = j * tau / count
        return x + radius * cos(a), y + radius * sin(a), z
    for (h, r, mat), (hh, rr, _) in zip(knots, knots[1:]):
        for j in range(count):
            color = mat[j % len(mat)] if isinstance(mat, tuple) else mat
            if r == 0:
                face(color, v(j, 0, h), v(j + 1, rr, hh), v(j, rr, hh))
            elif rr == 0:
                face(color, v(j, r, h), v(j + 1, r, h), v(j, 0, hh))
            else:
                face(color, v(j, r, h), v(j + 1, r, h), v(j + 1, rr, hh), v(j, rr, hh))


def tube(points, radius, mat, normal, steps=6):
    """Swept cable or bent wooden moulding along a planar path."""
    pts = [Vector(p) for p in points]
    cross = Vector(normal).normalized()
    prev = None
    for j, p in enumerate(pts):
        tangent = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
        side = tangent.cross(cross).normalized()
        ring = [tuple(p + radius * (cross * cos(i * tau / steps) + side * sin(i * tau / steps)))
                for i in range(steps)]
        if prev is not None:
            for i in range(steps):
                face(mat, prev[i - 1], prev[i], ring[i], ring[i - 1])
        prev = ring


def lamp(sign):
    x, y = 5.96 * sign, 5.54
    px, py = 6.62 * sign, 6.25
    # Flared, octagonal rosewood bollard with carved red and brass collars.
    revolve(px, py, [
        (0, .228, WOOD), (.09, .228, GILT), (.14, .234, WOOD), (.21, .193, OAK),
        (.27, .164, WOOD), (.41, .15, GILT), (.446, .155, CRIMSON),
        (.55, .155, GILT), (.58, .15, (WOOD, WOOD, OAK)), (1.76, .115, OAK),
        (1.82, .15, GILT), (1.858, .15, CRIMSON), (2.01, .15, GILT),
        (2.046, .15, WOOD), (2.21, .138, GILT), (2.263, .17, OAK), (2.297, .11, GILT),
        (2.368, .11, GILT), (2.434, 0, None)
    ], 9)

    # Brass spearhead escutcheon on the three outward-facing carved panels.
    for angle in (-pi / 2, pi / 6, 5 * pi / 6):
        def mark(t, z, offset):
            radius = .144 - (z - .58) * .029 + offset
            return (px + radius * cos(angle) - t * sin(angle),
                    py + radius * sin(angle) + t * cos(angle), z)
        for mat, w, h, offset in [(GILT, .047, .468, 0), (WOOD, .034, .33, .002),
                                   (SILK, .024, .17, .004)]:
            face(mat, mark(w, 1.177, offset), mark(0, 1.177 + h, offset),
                 mark(-w, 1.177, offset), mark(0, 1.177 - h, offset))

    def along(t, h):
        return px + (x - px) * t, py + (y - py) * t, h
    transverse = (py - y, x - px, 0)
    arm = [(-.08, 2.11), (.22, 2.148), (.55, 2.234), (.793, 2.298), (.91, 2.318),
           (.98, 2.314), (1.049, 2.295), (1.099, 2.256), (1.11, 2.21),
           (1.084, 2.165), (1.04, 2.141), (1, 2.137)]
    tube([along(t, h) for t, h in arm], .072, WOOD, transverse, 8)
    tube([along(t, h + .066) for t, h in arm[:7]], .018, GILT, transverse)
    normal = Vector(transverse).normalized()
    for side in (-1, 1):
        tube([tuple(Vector(along(t, h)) + normal * (.069 * side)) for t, h in arm[1:]],
             .013, GILT, transverse, 5)
    tube([along(t, h) for t, h in [(.03, 1.74), (.23, 1.93), (.36, 2.04), (.61, 2.19)]],
         .048, OAK, transverse)
    tube([along(.26 + .097 * cos(i * pi / 8), 2.047 + .081 * sin(i * pi / 8))
          for i in range(17)], .018, GILT, transverse, 5)
    revolve(x, y, [(1.908, .038, GILT), (2.121, .038, GILT), (2.17, .068, OAK),
                   (2.22, .048, GILT), (2.235, 0, None)], 8)
    # Scalloped vermilion silk, lit glass central panels and lacquered ribs.
    revolve(x, y, [
        (.98, 0, GILT), (.999, .088, WOOD), (1.047, .134, GILT),
        (1.077, .198, WOOD), (1.112, .215, GILT), (1.139, .211, CRIMSON),
        (1.186, .264, SILK), (1.255, .305, SILK), (1.29, .317, GLASS),
        (1.31, .323, GILT), (1.326, .329, SILK), (1.402, .342, SILK), (1.49, .352, SILK),
        (1.58, .342, SILK), (1.656, .329, GILT), (1.67, .325, GLASS), (1.691, .319, SILK),
        (1.73, .305, SILK), (1.805, .261, CRIMSON), (1.847, .215, GILT),
        (1.873, .23, WOOD), (1.91, .224, GILT), (1.933, .226, WOOD),
        (1.973, .127, GILT), (2.026, .073, GILT), (2.051, .033, None)
    ], 16)
    # Eight thin struts bent over the body of the lantern.
    for j in range(8):
        a = (j + .5) * tau / 8
        rib = [(x + cos(a) * r, y + sin(a) * r, h)
               for r, h in [(.212, 1.139), (.267, 1.186), (.308, 1.255), (.343, 1.40),
                            (.355, 1.49), (.343, 1.58), (.308, 1.73), (.264, 1.806), (.215, 1.847)]]
        tube(rib, .013, CRIMSON, (-sin(a), cos(a), 0), 4)
    # Wrapped gold arabesques and four glowing lozenge-shaped windows.
    for j in range(4):
        angle = j * pi / 2

        def motif(u, v, bias=.008):
            a = angle + u
            r = .352 - v * v * .72 + bias
            return x + r * cos(a), y + r * sin(a), 1.49 + v

        def window(mat, w, h, offset):
            left, right = motif(-w, 0, offset), motif(w, 0, offset)
            tip, base = motif(0, h, offset), motif(0, -h, offset)
            mid = motif(0, 0, offset + .003)
            # Triangulation follows the curvature of the silk.
            for a, b in [(left, base), (base, right), (right, tip), (tip, left)]:
                face(mat, a, b, mid)
        window(GILT, .36, .213, .014)
        window(GLASS, .282, .174, .020)
        window(CREAM, .109, .112, .027)
        for s in (-1, 1):
            curl = [(.24, -.1), (.41, .012), (.52, .082), (.638, .093),
                    (.736, .050), (.73, -.033), (.65, -.065), (.581, -.03), (.625, .013)]
            for (u, v), (uu, vv) in zip(curl, curl[1:]):
                points = [motif(s * u, v - .013), motif(s * uu, vv - .013),
                          motif(s * uu, vv + .013), motif(s * u, v + .013)]
                if s < 0:
                    points.reverse()
                face(GILT, *points)

    # Hanging silk tassels with two stacked gilded beads.
    revolve(x, y, [
        (.477, 0, CRIMSON), (.485, .078, (SILK, CRIMSON, SILK)),
        (.777, .043, GILT), (.815, .055, CRIMSON), (.848, .076, SILK),
        (.885, .073, GILT), (.927, .036, GILT), (.979, .035, WOOD), (1.01, .023, None)
    ], 10)


def write_scene():
    groups = {}
    for family, label in [('Dial', '01  Compass and perimeter'), ('Lantern', '02  Festival lanterns')]:
        collection = bpy.data.collections.new(label)
        scene.collection.children.link(collection)
        groups[family] = collection
    tri_count = 0
    for material, polygons in faces.items():
        family = 'Dial' if material.name.startswith('Dial') else 'Lantern'
        name = family + '_' + material.name[len(family):]
        positions, indices, lookup = [], [], {}
        for polygon in polygons:
            corners = []
            for point in polygon:
                key = tuple(round(v, 7) for v in point)
                if key not in lookup:
                    lookup[key] = len(positions)
                    positions.append(key)
                corners.append(lookup[key])
            assert len(set(corners)) == len(corners), name
            indices.append(corners)
            tri_count += len(corners) - 2
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(positions, [], indices)
        mesh.update()
        assert not mesh.validate(), name
        obj = bpy.data.objects.new(name, mesh)
        obj.data.materials.append(material)
        groups[family].objects.link(obj)
    print(f'Dock: {len(faces)} meshes, {tri_count:,} triangles')
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_distance = 15
            area.spaces.active.shading.color_type = 'MATERIAL'
            area.spaces.active.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blender" / "Dock.blend"), compress=True)
    output = ROOT / "assets" / "models" / "dock.glb"
    output.parent.mkdir(exist_ok=True, parents=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output), export_format='GLB', export_yup=True,
        export_normals=True, export_materials='EXPORT', export_animations=False
    )
    print(f'Wrote {output.stat().st_size:,} bytes to {output}')


rose()
perimeter()
lamp(-1)
lamp(1)
write_scene()

