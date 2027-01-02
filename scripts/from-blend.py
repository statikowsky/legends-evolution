# Makes cars/models/<slug>/source.glb from a Blender file. Then run `node scripts/prepare-car.mjs <slug>`.
# Use: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -Y -t 4 <file.blend> --python scripts/from-blend.py -- <slug>
# `-Y` keeps the scripts in the file off. Blender does not save the file, so the original does not change.
#
# It applies all modifiers, and gives each material a simple new one with the same name and the color that it has in the Blender window.
# Old Cycles materials do not export well: set the colors with `looks` in car.json.
# It always leaves out cameras, lights, empty objects, and objects that are hidden in Blender.
#
# The part `blend` of car.json has the options:
#   leaveOut      [name of an object or a material to leave out, such as the studio]. `*` at the end is for all names that start so.
#   levels        { name of an object or a material: number } how many times a subdivision divides the faces: each step gives four times the triangles.
#                 `*` is for all other parts. Without a number, the part keeps the level that the artist selected for pictures.
#   fewer         { name of an object or a material: share } leaves only this share of the triangles of a part that has very many without a
#                 subdivision, such as the stitches on a seat: 0.2 keeps one of five. Without it, source.glb can be too large for the repository.
#   bothSides     [name of an object] that also gets a copy on the other side of the car, such as a badge. Letters in a picture stay correct.
#   thin          [name of an object] without the modifier that gives it a thickness (Solidify). For dark glass, one side is sufficient.
#   outside       [name of an object] whose faces look to the inside: Blender makes them look to the outside again. The page shows the paint
#                 from the outside only, so without this the body has holes.
#   pictures      { name of a material: file } a picture in the folder of the car, as the color of this material. It needs texture coordinates.
#   gaps          { name of a material: mm } gives the material `gap` to the walls of gaps that are narrower than this, such as the lines around
#                 a door. Without it, the walls have the color of the paint, and some lines are light.
import bmesh, bpy, json, os, sys
from mathutils.bvhtree import BVHTree

slug = sys.argv[sys.argv.index('--') + 1]
folder = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'cars', 'models', slug)
with open(os.path.join(folder, 'car.json'), encoding='utf-8') as f:
    config = json.load(f)
options = config.get('blend', {})
leave_out, levels, pictures, gaps = options.get('leaveOut', []), options.get('levels', {}), options.get('pictures', {}), options.get('gaps', {})
thin, both_sides, fewer, outside = options.get('thin', []), options.get('bothSides', []), options.get('fewer', {}), options.get('outside', [])
used = set()


def names(o):
    return [o.name] + [s.material.name for s in o.material_slots if s.material]


def left_out(name):
    hits = [rule for rule in leave_out if (name.startswith(rule[:-1]) if rule.endswith('*') else name == rule)]
    used.update(hits)
    return bool(hits)


def level(o):
    for name in names(o):
        if name in levels:
            used.add(name)
            return levels[name]
    return levels.get('*')


parts = [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META') and not o.hide_render and o.visible_get()]
parts = [o for o in parts if not left_out(o.name)]
used.update(o.name for o in parts if o.name in thin + both_sides + outside)
middle = bpy.data.objects.new('the middle of the car', None)
bpy.context.scene.collection.objects.link(middle)
for o in parts:
    if o.name in both_sides:
        o.modifiers.new('both sides', 'MIRROR').mirror_object = middle
    for m in o.modifiers:
        m.show_viewport = m.show_render and not (m.type == 'SOLIDIFY' and o.name in thin)
        if m.type == 'SUBSURF':
            wanted = level(o)
            m.levels = m.render_levels if wanted is None else wanted
        if m.type == 'MIRROR' and any(name in pictures for name in names(o)):
            m.use_mirror_u = True  # letters on the other side of the car are not mirrored
    for name in names(o):
        if name in fewer:
            used.add(name)
            o.modifiers.new('fewer', 'DECIMATE').ratio = fewer[name]
            break

# The new materials. The old ones give their names away first.
bpy.data.materials.new('no material')  # for parts without one
new = {}
for old in list(bpy.data.materials):
    name = old.name
    old.name = 'old ' + name
    m = new[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*old.diffuse_color[:3], 1)
    if name in pictures:
        used.add(name)
        image = m.node_tree.nodes.new('ShaderNodeTexImage')
        image.image = bpy.data.images.load(os.path.join(folder, pictures[name]))
        m.node_tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
        if image.image.depth == 32:  # a PNG file with clear areas, such as a mesh
            m.node_tree.links.new(image.outputs['Alpha'], shader.inputs['Alpha'])
    old['new'] = name

scene, graph = bpy.data.scenes.new('car'), bpy.context.evaluated_depsgraph_get()
total = 0
for o in parts:
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    mesh.transform(o.matrix_world)
    if o.matrix_world.determinant() < 0:
        mesh.flip_normals()  # a mirrored part
    slots = [m and m.original.get('new') for m in mesh.materials]
    gone = {i for i, name in enumerate(slots) if name and left_out(name)}
    for i, name in enumerate(slots):
        mesh.materials[i] = new[name or 'no material']
    if not slots:
        mesh.materials.append(new['no material'])
    if gone or o.name in outside:
        b = bmesh.new()
        b.from_mesh(mesh)
        bmesh.ops.delete(b, geom=[face for face in b.faces if face.material_index in gone], context='FACES')
        if o.name in outside:
            bmesh.ops.recalc_face_normals(b, faces=b.faces)
        b.to_mesh(mesh)
        b.free()
    mesh.calc_loop_triangles()
    count = len(mesh.loop_triangles)
    if not count:
        continue
    total += count
    old_name = o.name
    o.name = 'old ' + old_name
    scene.collection.objects.link(bpy.data.objects.new(old_name, mesh))
    print(f'{count:8d}  {old_name}  ({", ".join(name or "no material" for name in slots)})')

# The walls of a narrow gap: from the middle of the face, the next face is near.
meshes = [o.data for o in scene.objects]
points = [v.co for mesh in meshes for v in mesh.vertices]
unit = config['lengthMm'] / max(max(p[k] for p in points) - min(p[k] for p in points) for k in range(3))  # mm
for name, mm in gaps.items():
    walls = []
    for mesh in meshes:
        slot = mesh.materials.find(name)
        if slot >= 0:
            used.add(name)
            walls += [(mesh, slot, face) for face in mesh.polygons if face.material_index == slot]
    corners, faces = [], []
    for mesh, _, face in walls:
        faces.append(range(len(corners), len(corners) + len(face.vertices)))
        corners += [mesh.vertices[v].co for v in face.vertices]
    tree, dark = BVHTree.FromPolygons(corners, faces), bpy.data.materials.get('gap') or bpy.data.materials.new('gap')
    hits = []
    for mesh, _, face in walls:
        other = tree.ray_cast(face.center + face.normal * 0.2 / unit, face.normal, mm / unit)[1]
        if other and other.dot(face.normal) < -0.5:  # the other wall looks back at this one
            hits.append((mesh, face))
    for mesh, face in hits:
        if mesh.materials.find('gap') < 0:
            mesh.materials.append(dark)
        face.material_index = mesh.materials.find('gap')
    print(f'{len(hits)} faces of {name} are in gaps')

unknown = [rule for rule in [*leave_out, *levels, *thin, *both_sides, *pictures, *gaps, *fewer, *outside] if rule != '*' and rule not in used]
if unknown:
    raise SystemExit(f'car.json names parts that the file does not have: {unknown}')
bpy.context.window.scene = scene
bpy.ops.export_scene.gltf(filepath=os.path.join(folder, 'source.glb'), use_active_scene=True, export_apply=False, export_animations=False, export_skins=False, export_morph=False, export_lights=False, export_cameras=False)
print(f'{slug}: {total} triangles')
