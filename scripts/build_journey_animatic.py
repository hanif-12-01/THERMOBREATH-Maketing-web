"""Build a disposable film scene from the existing conceptual assembly.

Run with Blender, opening docs/3d/THERMOBREATH_Conceptual_Exploded.blend
and --disable-autoexec. Pass -- --stills to write the storyboard images.
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/3d/THERMOBREATH_Conceptual_Exploded.blend"
PROJECT = ROOT / "docs/3d/journey"
MEDIA = ROOT / "public/journey"
FPS = 12
CHAPTER = 9 * FPS
TITLES = (
    "KONSULTASI", "MENGENAL PERANGKAT", "PENGAMBILAN SAMPEL",
    "INSIDE THERMOBREATH", "SIGNAL & AI", "AETHERA VISION",
)

if Path(bpy.data.filepath).resolve() != SOURCE:
    raise RuntimeError("Open the existing conceptual assembly as the source.")

scene = bpy.context.scene
scene.name = "THE BREATH JOURNEY | Animatic v01"
product = bpy.data.objects["THERMOBREATH_ROOT"]
source_objects = (product, *product.children_recursive)
scene.frame_set(0)
assembled_positions = {obj: obj.location.copy() for obj in product.children}
scene.frame_set(100)
open_positions = {obj: obj.location.copy() for obj in product.children}
scene.frame_set(0)

for obj in source_objects:
    obj.animation_data_clear()
for obj in tuple(scene.objects):
    if obj not in source_objects:
        bpy.data.objects.remove(obj, do_unlink=True)


def group(name):
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    return collection


clinic, macro, laboratory, signal, studio, film = [
    group(name) for name in (
        "01–03 | Klinik dan pose", "02 | Product insert", "04 | Rakitan konseptual",
        "05 | Sinyal simulasi", "06 | Product studio", "Kamera dan slate",
    )
]


def move(obj, collection):
    if obj.name not in collection.objects:
        collection.objects.link(obj)
    for old in tuple(obj.users_collection):
        if old != collection:
            old.objects.unlink(obj)


def paint(name, hex_color, roughness=.52):
    color = tuple(int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4))
    color = tuple(value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4 for value in color)
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return material


navy = paint("Aethera Navy", "113E7A")
ink = paint("Deep navy", "081932")
sky = paint("Aethera Sky", "4BA7DD")
cyan = paint("Airflow cyan", "72E6FF")
blue = paint("Aethera Blue", "2464AD")
ice = paint("Aethera Ice", "B8DDF7")
frost = paint("Aethera Frost", "EAF5FF")
white = paint("Soft white", "FFFFFF")
wall = paint("Clinic blue-grey", "A4BACD")
wood = paint("Pale clinic oak", "D9B69F")
metal = paint("Brushed chair base", "536E8D")
doctor_skin = paint("Doctor skin", "AD7461")
patient_skin = paint("Patient skin", "DAA184")
hair = paint("Dark hair", "252633")
cloth = paint("Patient cotton sage", "59837E")
trouser = paint("Patient charcoal", "344768")
glass = paint("Draft mouthpiece · frosted blue", "81C5E9", .22)


def attach(obj, name, material, collection, parent=None):
    obj.name = name
    move(obj, collection)
    if material:
        obj.data.materials.append(material)
    if parent:
        obj.parent = parent
    return obj


def pivot(name, location, collection):
    obj = bpy.data.objects.new(name, None)
    collection.objects.link(obj)
    obj.location = location
    return obj


def block(name, location, size, material, collection, bevel=.035, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        modifier = obj.modifiers.new("Rounded edge", "BEVEL")
        modifier.width, modifier.segments = bevel, 2
        obj.modifiers.new("Corner normals", "WEIGHTED_NORMAL")
    return attach(obj, name, material, collection, parent)


def oval(name, location, size, material, collection, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=location)
    obj = bpy.context.object
    obj.scale = size
    for face in obj.data.polygons:
        face.use_smooth = True
    return attach(obj, name, material, collection, parent)


def rod(name, start, end, radius, material, collection, parent=None):
    start, end = Vector(start), Vector(end)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=(end - start).length,
                                       location=(end + start) * .5)
    obj = bpy.context.object
    obj.rotation_euler = (end - start).to_track_quat("Z", "Y").to_euler()
    for face in obj.data.polygons:
        if len(face.vertices) == 4:
            face.use_smooth = True
    return attach(obj, name, material, collection, parent)


def line(name, points, radius, material, collection, parent=None):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", radius, 2
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, coordinate in zip(spline.points, points):
        point.co = (*coordinate, 1)
    obj = bpy.data.objects.new(name, curve)
    collection.objects.link(obj)
    curve.materials.append(material)
    if parent:
        obj.parent = parent
    return obj


def label(name, body, position, size, material, collection, parent=None, align="LEFT"):
    text = bpy.data.curves.new(name, "FONT")
    text.body, text.size, text.align_x = body, size, align
    obj = bpy.data.objects.new(name, text)
    text.materials.append(material)
    collection.objects.link(obj)
    obj.location = position
    if parent:
        obj.parent = parent
    return obj


def keys(obj, prop, poses):
    for frame, value in poses:
        setattr(obj, prop, value)
        obj.keyframe_insert(prop, frame=frame)


def grip_keys(shoulder, elbow, target, frames):
    """Block a two-link arm toward a point below the device's casing."""
    upper, lower = .241, .225
    shoulder_poses, elbow_poses = [], []
    for frame in frames:
        scene.frame_set(frame)
        origin = shoulder.matrix_world.translation
        grip = target.matrix_world.translation + Vector((-.008, -.013, -.051))
        direction = (grip - origin).normalized()
        distance = min((grip - origin).length, upper + lower - .0001)
        grip = origin + distance * direction
        down = Vector((0, 0, -1))
        bend = (down - down.dot(direction) * direction).normalized()
        along = (distance * distance + upper * upper - lower * lower) / (2 * distance)
        hinge = origin + along * direction + math.sqrt(max(0, upper * upper - along * along)) * bend
        base = shoulder.parent.matrix_world.to_quaternion()
        shoulder_rotation = (base.inverted() @ (hinge - origin)).to_track_quat("-Z", "Y")
        elbow_rotation = ((base @ shoulder_rotation).inverted() @ (grip - hinge)).to_track_quat("-Z", "Y")
        shoulder_poses.append((frame, shoulder_rotation.to_euler()))
        elbow_poses.append((frame, elbow_rotation.to_euler()))
    keys(shoulder, "rotation_euler", shoulder_poses)
    keys(elbow, "rotation_euler", elbow_poses)


def chair(x, y, facing):
    block("Chair seat", (x, y, .48), (.48, .49, .10), ice, clinic)
    block("Chair back", (x, y + .21, .78), (.46, .09, .49), ice, clinic)
    for side in (-1, 1):
        rod("Chair leg", (x + side * .17, y + facing * .15, .43),
            (x + side * .21, y + facing * .19, 0), .025, metal, clinic)


def person(name, x, y, rotation, skin, shirt, legs, doctor=False):
    body = pivot(name, (x, y, 0), clinic)
    body.rotation_euler.z = rotation
    oval("Torso", (0, 0, .85), (.22, .14, .31), shirt, clinic, body)
    rod("Neck", (0, 0, 1.05), (0, 0, 1.18), .065, skin, clinic, body)
    head = pivot(f"{name} | head turn", (0, 0, 1.23), clinic)
    head.parent = body
    oval("Head", (0, -.007, .04), (.138, .121, .168), skin, clinic, head)
    oval("Hair crown", (0, .026, .118), (.145, .119, .104), hair, clinic, head)
    oval("Hair back", (0, .073, .055), (.139, .078, .126), hair, clinic, head)
    oval("Nose", (0, -.121, .031), (.026, .036, .026), skin, clinic, head)
    oval("Mouth", (0, -.116, -.022), (.037, .009, .008), hair, clinic, head)
    for side in (-1, 1):
        oval("Ear", (side * .131, -.005, .038), (.023, .03, .042), skin, clinic, head)
        oval("Eye", (side * .054, -.111, .066), (.031, .014, .016), white, clinic, head)
        oval("Pupil", (side * .052, -.124, .066), (.012, .006, .011), hair, clinic, head)
        oval("Brow", (side * .054, -.112, .092), (.034, .008, .007), hair, clinic, head)
        rod("Thigh", (side * .109, -.02, .60), (side * .12, -.32, .51), .088, legs, clinic, body)
        rod("Shin", (side * .12, -.32, .51), (side * .135, -.35, .13), .064, legs, clinic, body)
        oval("Shoe", (side * .135, -.40, .08), (.075, .135, .065), ink, clinic, body)
    left = arm(name, -.195, skin, shirt, body)
    right = arm(name, .195, skin, shirt, body)
    if doctor:
        oval("Blue undershirt", (0, -.118, .966), (.073, .026, .135), blue, clinic, body)
        for side in (-1, 1):
            rod("White lapel", (side * .112, -.10, 1.065), (side * .039, -.143, .925),
                .023, frost, clinic, body)
        line("Stethoscope", [(-.095, -.137, 1.06), (-.097, -.151, .92), (-.064, -.148, .855),
                             (.013, -.147, .835), (.062, -.158, .923), (.09, -.133, 1.06)],
             .008, ink, clinic, body)
        oval("Stethoscope chestpiece", (.015, -.154, .837), (.026, .013, .025), metal, clinic, body)
    else:
        oval("Sweater neckline", (0, -.102, 1.02), (.091, .033, .034), ice, clinic, body)
    return body, head, left, right


def arm(name, side, skin, shirt, body):
    shoulder = pivot(f"{name} | shoulder {side:+.2f}", (side, -.01, 1.01), clinic)
    shoulder.parent = body
    rod("Upper sleeve", (0, 0, 0), (0, 0, -.253), .062, shirt, clinic, shoulder)
    elbow = pivot("Elbow", (0, 0, -.241), clinic)
    elbow.parent = shoulder
    elbow.rotation_euler.x = -1.0
    rod("Forearm", (0, 0, 0), (0, 0, -.217), .046, shirt, clinic, elbow)
    oval("Hand", (0, -.008, -.233), (.047, .033, .054), skin, clinic, elbow)
    return shoulder, elbow


def copy_product(name, collection, scale=1):
    clones = {}
    for obj in source_objects:
        clone = obj.copy()
        clone.name = f"{name} | {obj.name}"
        collection.objects.link(clone)
        clones[obj] = clone
    for obj, clone in clones.items():
        if obj.parent in clones:
            clone.parent = clones[obj.parent]
    clone = clones[product]
    clone.scale = (scale,) * 3
    return clone, clones


def room():
    block("Pale terrazzo floor", (0, .4, -.06), (7.8, 6.2, .10), frost, clinic, .0)
    block("Clinic rear wall", (0, 1.86, 1.62), (7.8, .16, 3.28), frost, clinic, .0)
    block("Clinic side wall", (-3.38, .12, 1.62), (.16, 3.7, 3.28), ice, clinic, .0)
    block("Blue architectural reveal", (1.84, 1.76, 1.62), (.14, .10, 3.27), sky, clinic, .01)
    block("Daylight window frame", (-.9, 1.744, 1.94), (2.92, .08, 1.31), white, clinic)
    block("Window glazing", (-.90, 1.693, 1.94), (2.77, .023, 1.17), ice, clinic, .01)
    for x in (-1.37, -.43):
        block("Window mullion", (x, 1.665, 1.94), (.035, .035, 1.23), white, clinic, .0)
    for i, height in enumerate((.19, .38, .26, .44, .30, .22)):
        block("Skyline behind window", (-2.05 + .44 * i, 1.671, 1.38 + height / 2),
              (.28, .012, height), wall, clinic, .005)
    block("Low storage", (2.35, 1.25, .38), (1.5, .58, .75), wall, clinic)
    block("Storage top", (2.35, 1.25, .78), (1.57, .63, .065), white, clinic)
    block("Desk top", (0, -.02, .713), (1.25, .83, .075), wood, clinic)
    for x in (-.51, .51):
        block("Desk leg", (x, -.025, .35), (.055, .64, .68), white, clinic)
    block("Consult note slab", (-.33, .21, .762), (.26, .19, .016), frost, clinic, .005)
    for i in range(4):
        block("Note line", (-.33, .145 + .03 * i, .772), (.17, .005, .002), wall, clinic, 0)
    chair(-.97, .26, 1)
    chair(.97, .27, 1)
    sign = label("Clinic room sign", "RUANG KONSULTASI", (2.0, 1.754, 1.8), .093, navy, clinic)
    sign.rotation_euler.x = math.pi / 2


def camera_pose(cam, frame, position, target, lens):
    cam.location = position
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    cam.data.keyframe_insert("lens", frame=frame)


def chapter_frame(chapter, progress=0):
    return 1 + (chapter - 1) * CHAPTER + round(progress * (CHAPTER - 1))


def display_for(obj, chapter):
    first, last = chapter_frame(chapter), chapter_frame(chapter, 1)
    visible = obj.scale.copy()
    tiny = (0, 0, 0)
    keys(obj, "scale", [(first - 1, tiny), (first, visible), (last, visible), (last + 1, tiny)])


def internal_labels(camera):
    names = (
        "Mouthpiece & jalur sampel", "Sensor MOS", "Sensor suhu & kelembapan",
        "Sensor aliran", "Mikrokontroler", "Layar LCD", "Sistem daya",
    )
    for index, name in enumerate(names):
        x = .096
        y = .094 - .027 * index
        text = label(
            "Catatan komponen | " + name, name, (x + .008, y, -.868),
            .0129, frost, film, camera,
        )
        backing = block("Component caption backplate", (x + .102, y + .004, -.876),
                        (.209, .021, .001), ink, film, .004, camera)
        first, last = chapter_frame(4, .59 + .022 * index), chapter_frame(4, 1)
        for obj in (text, backing):
            keys(obj, "scale", [(first - 1, (0, 0, 0)), (first, (1, 1, 1)),
                                (last, (1, 1, 1)), (last + 1, (0, 0, 0))])


def plate(name, color, offset, collection):
    block(name, (offset, .9, 1.25), (7, .14, 4.5), color, collection, .0)
    block("Ground", (offset, 0, -.04), (7, 6, .07), color, collection, .0)


def device_screen():
    artwork = next(obj for obj in source_objects if "LCD_Artwork" in obj.name)
    artwork.hide_render = True
    screen = block("LCD · ink panel", (0, -.029, .025), (.043, .001, .054), ink, laboratory, .002, artwork.parent)
    # The artwork mesh uses parent-local offsets. Match its front plane and centre.
    center = sum((artwork.matrix_local @ vertex.co for vertex in artwork.data.vertices), Vector()) / len(artwork.data.vertices)
    screen.location = center + Vector((0, -.00015, 0))
    for body, offset, size, material in (
        ("SIMULASI", .015, .0060, cyan),
        ("Perekaman", -.001, .0050, white),
        ("sinyal", -.009, .0050, white),
    ):
        text = label("LCD | " + body, body, center + Vector((0, -.0010, offset)), size,
                     material, laboratory, artwork.parent, "CENTER")
        text.rotation_euler.x = math.pi / 2
    for idx in range(3):
        block("LCD signal bar", center + Vector((-.012 + idx * .012, -.0010, -.017)),
              (.009, .0006, .0017 + idx * .0015), cyan, laboratory, .0005, artwork.parent)
    for obj in tuple(laboratory.objects):
        if obj.parent == artwork.parent and obj not in source_objects:
            move(obj, artwork.users_collection[0])
    return tuple(product.children_recursive)


def graph():
    plate("Sinyal | Deep navy", ink, 24, signal)
    x_origin, z_origin = 22.5, .60
    for row in range(6):
        z = z_origin + row * .24
        line("Signal grid", [(x_origin, .05, z), (25.5, .05, z)], .003, navy, signal)
    for index, name in enumerate(("Baseline", "Exposure", "Recovery")):
        x = x_origin + 1.02 * index
        line("Phase division", [(x, .05, z_origin), (x, .05, 1.8)], .004, sky, signal)
        text = label("Fase " + name, name, (x + .06, .03, 1.85), .105, ice, signal)
        text.rotation_euler.x = math.pi / 2
    points = []
    for index in range(150):
        progress = index / 149
        rise = max(0, min(1, (progress - .26) * 4.5))
        fall = max(0, min(1, (progress - .65) * 2.7))
        response = .15 + .76 * rise * (1 - fall) + .025 * math.sin(index * .48)
        points.append((x_origin + 3 * progress, -.015, z_origin + response))
    line("Raw sensor signal · illustrative", points, .012, cyan, signal)
    for index, label_text in enumerate(("Sinyal mentah", "Kontrol mutu", "Ekstraksi fitur", "Riset ML")):
        x = x_origin + index * .79
        block("Pipeline step", (x + .36, -.015, .38), (.69, .04, .16), navy, signal, .025)
        text = label(label_text, label_text, (x + .36, -.045, .354), .067, frost, signal, align="CENTER")
        text.rotation_euler.x = math.pi / 2
    cursor = oval("Signal cursor", points[0], (.028,) * 3, white, signal)
    keys(cursor, "location", [
        (chapter_frame(5, i / 29), points[round(i / 29 * (len(points) - 1))]) for i in range(30)
    ])


def title_cards(camera):
    for chapter, name in enumerate(TITLES, start=1):
        title = label(f"Slate {chapter:02}", f"{chapter:02}   {name}", (-.31, .143, -.86),
                      .022, frost, film, camera)
        banner = block("Title backplate", (-.146, .150, -.871), (.355, .039, .002),
                       ink, film, .009, camera)
        display_for(title, chapter)
        display_for(banner, chapter)
        notes = {
            1: "SIMULASI KONSEPTUAL",
            2: "KONSEP E-NOSE PORTABEL",
            3: "SIMULASI PENGAMBILAN SAMPEL",
            4: "Conceptual Internal Architecture.",
            5: "SINYAL ILUSTRATIF · RISET METODOLOGI",
            6: "Conceptual Product Demonstration · Research & Development Stage.",
        }
        footer = label("Disclosure | " + name, notes[chapter], (-.31, -.124, -.86),
                       .0143, frost, film, camera)
        backing = block("Disclosure backplate", (-.105, -.119, -.875), (.438, .025, .001),
                        ink, film, .006, camera)
        display_for(footer, chapter)
        display_for(backing, chapter)
    for body, y, size, material in (
        ("AETHERA", .040, .045, white),
        ("THERMOBREATH", .003, .034, cyan),
        ("Every Breath Opens New Possibilities.", -.033, .014, frost),
    ):
        text = label("Closing | " + body, body, (-.308, y, -.86), size, material, film, camera)
        display_for(text, 6)


room()
_, doc_head, _, (doc_arm, doc_elbow) = person("Dokter | placeholder", -.99, .085, .74, doctor_skin,
                                              frost, metal, doctor=True)
_, pat_head, (pat_arm, pat_elbow), _ = person("Pasien | placeholder", .96, .07, -.88,
                                              patient_skin, cloth, trouser)
keys(doc_head, "rotation_euler", [(1, (0, 0, -.13)), (45, (.07, 0, .05)), (100, (-.04, 0, .16)),
                                  (145, (.10, 0, .14)), (215, (0, 0, .1))])
keys(pat_head, "rotation_euler", [(1, (0, 0, .10)), (100, (.045, 0, -.08)),
                                  (216, (0, 0, -.05)), (258, (.055, 0, .1)), (324, (.01, 0, .1))])
keys(doc_arm, "rotation_euler", [(1, (-.28, 0, 0)), (66, (-.7, .16, .05))])
keys(pat_arm, "rotation_euler", [(1, (-.24, 0, 0)), (206, (-.24, 0, 0))])

# Make the display safe before duplicating the original assembly geometry.
device_screen()
source_objects = (product, *product.children_recursive)
for obj in source_objects:
    if obj.type == "MESH" and "LCD_Artwork" not in obj.name:
        for index, material in enumerate(obj.data.materials):
            if material and "Clear sampling" in material.name:
                obj.data.materials[index] = glass
table_unit, _ = copy_product("Klinik", clinic)
insert_unit, _ = copy_product("Macro", macro, scale=8)
closing_unit, _ = copy_product("Studio", studio, scale=6.5)

keys(table_unit, "location", [(1, (-.05, 0, .83)), (110, (-.05, 0, .83)), (139, (-.40, -.20, 1.02)),
                              (216, (.69, -.205, .89)), (255, (.829, -.082, 1.180)),
                              (323, (.829, -.082, 1.182))])
keys(table_unit, "rotation_euler", [(1, (.05, 0, -.24)), (139, (.10, -.07, .15)),
                                    (216, (0, 0, -1.9)), (255, (0, -.06, -2.3)),
                                    (323, (0, -.06, -2.3))])
grip_keys(doc_arm, doc_elbow, table_unit, (109, 114, 121, 130, 139, 145))
grip_keys(pat_arm, pat_elbow, table_unit, (217, 228, 239, 250, 255, 291, 323))
for index in range(3):
    base = (.864, -.014, 1.228 + .005 * index)
    tip = (.839, -.067, 1.226 + .005 * index)
    trace = line("Sample path | draft", [base, (.853, -.037, base[2] + .003), tip], .0014, cyan, clinic)
    keys(trace, "scale", [(254, (0, 0, 0)), (260, (1, 1, 1)), (324, (1, 1, 1)), (325, (0, 0, 0))])
    particle = oval("Breath marker", base, (.004,) * 3, cyan, clinic)
    keys(particle, "scale", [(254, (0, 0, 0)), (260, (.004,) * 3), (324, (.004,) * 3), (325, (0, 0, 0))])
    keys(particle, "location", [(260 + 4 * i, Vector(base).lerp(tip, (i + index) % 5 / 4))
                                for i in range(17)])

plate("Product backdrop", ice, 8, macro)
insert_unit.location = (8.08, 0, .78)
block("Product insert plinth", (8.08, .03, .149), (1.55, .91, .111), blue, macro, .06)
plate("Assembly backdrop", ink, 16, laboratory)
for obj in source_objects:
    move(obj, laboratory)
product.location, product.scale = (16.04, 0, 1.15), (7.2,) * 3
for obj, original in assembled_positions.items():
    offset = open_positions[obj] - original
    keys(obj, "location", [
        (chapter_frame(4), original),
        (chapter_frame(4, .18), original),
        (chapter_frame(4, .72), original + offset * .82),
        (chapter_frame(4, 1), original + offset * .82),
    ])
graph()
plate("Aethera product stage", ink, 32, studio)
closing_unit.location = (32.47, .0, 1.11)
block("Display plinth", (32.47, .05, .60), (1.04, .81, .18), navy, studio, .073)
for index in range(3):
    line("Closing data traces", [
        (30.82 + step * .047, .41, .72 + index * .08 + .045 * math.sin(step * .22 + index))
        for step in range(32)
    ], .004, sky, studio)

camera = bpy.data.objects.new("Journey | editorial camera", bpy.data.cameras.new("Journey lenses"))
film.objects.link(camera)
scene.camera = camera
camera.data.clip_start, camera.data.clip_end = .018, 140
shots = [
    (1, 0, (.06, -5.55, 2.15), (0, .22, 1.09)),
    (1, 1, (.02, -4.15, 1.76), (0, .12, 1.09)),
    (2, 0, (-.45, -2.36, 1.62), (-.31, -.05, 1.08)),
    (2, .31, (-.39, -2.04, 1.48), (-.33, -.06, 1.04)),
    (2, .32, (7.02, -3.35, 1.49), (8.02, 0, .84)),
    (2, 1, (7.77, -3.13, 1.24), (8.01, 0, .80)),
    (3, 0, (-.22, -2.12, 1.54), (.90, .02, 1.14)),
    (3, .51, (-.59, -1.33, 1.49), (.88, -.048, 1.16)),
    (3, 1, (-.57, -1.05, 1.36), (.85, -.073, 1.20)),
    (4, 0, (15.43, -2.36, 1.43), (16.03, 0, 1.18)),
    (4, .20, (15.59, -1.89, 1.32), (16.03, 0, 1.18)),
    (4, 1, (16.08, -5.74, 1.96), (16.90, 0, 1.37)),
    (5, 0, (23.69, -5.42, 1.4), (24.0, 0, 1.22)),
    (5, 1, (24.06, -5.23, 1.35), (24.0, 0, 1.22)),
    (6, 0, (31.30, -3.53, 1.72), (32.04, 0, 1.16)),
    (6, 1, (31.72, -3.42, 1.62), (32.06, 0, 1.16)),
]
for chapter, progress, position, target in shots:
    camera_pose(camera, chapter_frame(chapter, progress), position, target, 46)
for chapter, title in enumerate(TITLES, 1):
    scene.timeline_markers.new(f"{chapter:02} | {title}", frame=chapter_frame(chapter))
title_cards(camera)
internal_labels(camera)

scene["status"] = "Storyboard Preview / Animatic — Concept Work in Progress"
scene["timing"] = "54 seconds, six 9-second chapters. Placeholder characters and illustrative hardware."
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for channel in strip.channelbags:
                for curve in channel.fcurves:
                    for key in curve.keyframe_points:
                        key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"

scene.render.engine = "BLENDER_WORKBENCH"
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "MATERIAL"
shading.show_shadows = False
shading.show_cavity = True
shading.cavity_type = "BOTH"
shading.curvature_ridge_factor = .72
shading.curvature_valley_factor = .62
shading.show_object_outline = False
scene.display.render_aa = "FXAA"
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = .35
scene.render.fps, scene.render.fps_base = FPS, 1
scene.frame_start, scene.frame_end = 1, CHAPTER * len(TITLES)
scene.render.resolution_x, scene.render.resolution_y = 640, 360
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.frame_set(1)
bpy.ops.object.select_all(action="DESELECT")
for workspace_screen in bpy.data.screens:
    for area in workspace_screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"

PROJECT.mkdir(parents=True, exist_ok=True)
MEDIA.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT / "THERMOBREATH_Breath_Journey_Animatic_v01.blend"), copy=True)

if "--stills" in sys.argv:
    for chapter in range(1, 7):
        scene.frame_set(chapter_frame(chapter, .79))
        scene.render.image_settings.file_format = "WEBP"
        scene.render.image_settings.quality = 90
        scene.render.filepath = str(PROJECT / f"chapter-{chapter}.webp")
        bpy.ops.render.render(write_still=True)
    for obj in film.objects:
        if obj != camera:
            obj.hide_render = True
    scene.render.resolution_x, scene.render.resolution_y = 960, 540
    scene.render.filepath = str(MEDIA / "poster.webp")
    bpy.ops.render.render(write_still=True)
    scene.render.resolution_x, scene.render.resolution_y = 640, 360
    for obj in film.objects:
        obj.hide_render = False
