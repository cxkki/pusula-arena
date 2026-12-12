"""Bake two banks of sunlit cloud relief for Pusula Arena's procedural skies.
Blender 5.3, background mode. The game remaps the luminance to each sky palette.
"""
from pathlib import Path
import math
import random

import bpy
import bmesh
from mathutils import Vector, noise

BASE = Path(__file__).resolve().parent
RNG = random.Random(20261212)
rand = RNG.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Trade winds"
scene.render.engine = "CYCLES"
scene.cycles.device = 'CPU'
scene.cycles.samples = 10
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.use_adaptive_sampling = False
scene.render.threads_mode = 'FIXED'
scene.render.threads = 2
scene.render.use_persistent_data = False
scene.render.resolution_x = 3072
scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.compression = 35
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new("Void")
scene.world.color = (.01,.01,.01)
scene.render.filepath = str(BASE.parent / 'assets' / 'clouds.png')

cam = bpy.data.cameras.new("Cloud panorama")
cam.type = "ORTHO"
cam.ortho_scale = 48
camera = bpy.data.objects.new(cam.name, cam)
scene.collection.objects.link(camera)
camera.location = (0,-52,5.75)
camera.rotation_euler = (math.pi/2,0,0)
scene.camera = camera

def light(name, direction, energy, size):
    lamp = bpy.data.lights.new(name, 'SUN')
    lamp.energy, lamp.angle = energy, size
    obj = bpy.data.objects.new(name, lamp)
    scene.collection.objects.link(obj)
    obj.location = Vector(direction) * 18
    obj.rotation_euler = (-Vector(direction)).to_track_quat('-Z','Y').to_euler()

light('Sky fill', (-.04,-.78,.6), 1.0, .22)
light('Silver lining', (.56,.3,.76), 3.25,.04)
light('Bounce', (-.6,.48,.56), 2.65,.075)

def base_mesh(steps):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=steps, radius=1)
    bm.verts.index_update()
    points = [v.co.copy() for v in bm.verts]
    faces = [tuple(v.index for v in face.verts) for face in bm.faces]
    bm.free()
    return points, faces

templates = {n:base_mesh(n) for n in (2,3,4)}
material = bpy.data.materials.new('Ivory clay')
if not material.node_tree:
    material.use_nodes = True
shader = material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (.78,.78,.78,1)
shader.inputs['Roughness'].default_value = .95
shader.inputs['Emission Color'].default_value = (.017,.017,.017,1)
shader.inputs['Emission Strength'].default_value = 1.0

def cloud(name,x,y,z,width,height,count):
    points, faces = [],[]
    def billow(cx,cy,cz,rx,ry,rz):
        n = len(points)
        verts,tris=templates[4 if rx>1.3 else 3 if rx>.29 else 2]
        for v in verts:
            p=Vector((v.x*rx+cx,v.y*ry+cy,v.z*rz+cz))
            d=noise.noise(p*2.85,noise_basis='PERLIN_NEW')*.095
            d+=noise.noise(p*8.15,noise_basis='PERLIN_NEW')*.044
            p += v * min(rx*.44,1) * d
            p.x += (p.z-z)*.21
            points.append(p)
        faces.extend(tuple(n+i for i in tri) for tri in tris)
    billow(x,y,z,width*.84,.64,height*.165)
    profile = []
    for i in range(count):
        u=(i+.5)/count*2-1
        radius=height*(1-abs(u)**1.37)**.66*rand(.52,1.04)
        center=x+u*width
        r=min(radius*.71, width*.38)
        profile.append((center,y+rand(-.4,.4),z+radius*.42,r,radius*.64))
    for cx,cy,cz,r,rz in profile:
        billow(cx,cy,cz,r,r*.79,rz)
        for i in range(13):
            a=rand(0,math.tau)
            s=rand(.16,.52)
            outer=rand(.43,1.05)
            px=cx+math.cos(a)*r*outer
            py=cy-r*rand(.04,.77)
            pz=cz+math.sin(a)*rz*outer
            if pz<z: pz=z+rand(0,.1)
            billow(px,py,pz,r*s,r*.83*s,rz*s*.82)
            if i%2==0:
                billow(px+r*s*.73,py-r*.35*s,pz+rz*.42*s,r*s*.46,r*.38*s,rz*.31*s)
    for i in range(16):
        billow(x+rand(-width,width),y-rand(0,1.6),z+rand(-.12,.18)*height,
               width*rand(.18,.58),.14,height*rand(.02,.079))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    mesh.materials.append(material)
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)

for index, bank in enumerate([
    (-19,2,.75,4.2,3.8,8),(-12,1,1.56,4.5,4.95,9),(-7,1,1.65,3.7,2.1,8),
    (-3.9,1,3.8,2.7,.67,7),(4.65,.45,3.16,2.85,1.31,7),(9,2,1.38,4.8,4.74,9),
    (15,.5,2.55,3.28,1.6,8),(20,1,1,3.92,5.8,8),
    (-5.85,-3,.43,3.83,.77,8),(4.87,-4,.56,3.64,.77,8),
    (-2.16,2,5.42,3.8,.51,9),(1.72,-2,.12,2.52,.32,10)
]):
    cloud('Cumulus %02d' % (index+1),*bank)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'Sky.blend'),compress=True)
bpy.ops.render.render(write_still=True)

def strip_png_metadata(data):
    """Drop text and EXIF fields, including local paths, without re-encoding."""
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Expected a PNG render')
    clean = bytearray(data[:8])
    start = 8
    while start + 12 <= len(data):
        size = int.from_bytes(data[start:start+4], 'big')
        kind = data[start+4:start+8]
        end = start + size + 12
        if end > len(data):
            break
        if kind not in (b'tEXt', b'zTXt', b'iTXt', b'eXIf'):
            clean.extend(data[start:end])
        if kind == b'IEND':
            return bytes(clean)
        start = end
    raise ValueError('Incomplete PNG render')

output = Path(scene.render.filepath)
output.write_bytes(strip_png_metadata(output.read_bytes()))

