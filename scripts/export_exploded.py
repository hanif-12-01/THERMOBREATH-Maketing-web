"""Export a labeled, editable showcase derivative from the approved exterior concept."""

import json
import struct
import sys
from math import pi
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector


root = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
source = Path(bpy.data.filepath).resolve()
working_copy = root / "docs/3d/THERMOBREATH_Conceptual_Exploded.blend"
if source != root / "docs/3d/THERMOBREATH_Konsep_Infografis.blend":
    raise ValueError("Open the website's existing concept .blend as the source")
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 100
scene.render.fps_base = 1
scene.frame_start, scene.frame_end = 0, 100
scene["status"] = "CONCEPTUAL_DEMO | Visualisasi internal ilustratif | Hardware dalam pengembangan"

assembly = bpy.data.collections.new("THERMOBREATH | conceptual assembly for web")
scene.collection.children.link(assembly)


def parent(obj, group):
    matrix = obj.matrix_world.copy()
    obj.parent = group
    obj.matrix_world = matrix
    if obj.name not in assembly.objects:
        assembly.objects.link(obj)
    for collection in list(obj.users_collection):
        if collection != assembly:
            collection.objects.unlink(obj)


def empty(name, point=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = .006
    assembly.objects.link(obj)
    obj.location = point
    bpy.context.view_layer.update()
    return obj


root_node = empty("THERMOBREATH_ROOT")
groups = {}


def group(name, pivot, offset, window, anchor=None, normal=(0, 1, 0)):
    obj = empty(name, pivot)
    obj.parent = root_node
    groups[name] = (obj, Vector(pivot), Vector(offset), window, anchor, normal)
    return obj


front = group("casing_front", (0, 0, 0), (.080, -.065, 0), (0, .62))
rear = group("casing_back", (0, .018, 0), (-.110, .052, 0), (0, .52))
carrier = group("core_carrier", (0, -.008, 0), (.004, .008, 0), (.28, .78))
cup = group("mouthpiece", (-.043, -.002, .038), (-.030, -.023, .079), (.16, .92),
            (-.063, -.019, .038), (-.78, -.62, 0))
lcd = group("lcd_assembly", (0, -.023, .019), (.151, -.040, .012), (.09, .76),
            (0, -.0242, .026), (0, -1, 0))
mos = group("mos_sensor", (-.008, .004, .035), (-.023, .056, .026), (.34, 1),
            (-.008, .010, .037))
environment = group("temperature_humidity", (.012, .003, .042), (.054, .039, .072), (.39, .98),
                    (.012, .0084, .042))
flow = group("flow_sensor", (-.012, .004, .010), (-.046, .049, -.028), (.36, .97),
             (-.012, .014, .010))
controller = group("microcontroller", (.001, .001, -.014), (.048, .054, -.023), (.42, 1),
                   (.001, .009, -.013))
power = group("power_assembly", (0, .006, -.044), (-.021, .049, -.044), (.44, .99),
              (0, .016, -.045))
duct = group("sample_path", (-.019, .002, .029), (-.031, .041, -.005), (.41, .93),
             (-.024, .015, .029))
chamber = group("sensor_chamber", (.001, .005, .038), (.030, .039, .047), (.28, .95),
                (.001, .013, .044))

for obj in list(scene.objects):
    name = obj.name
    if not name.startswith("THERMOBREATH_"):
        continue
    if "Mouth" in name:
        target = cup
    elif any(part in name for part in ("LCD", "Bezel", "Button", "PowerSymbol")):
        target = lcd
    elif any(part in name for part in ("BlueRearPanel", "RearSeam", "Grip")):
        target = rear
    else:
        target = front
    parent(obj, target)


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def block(name, point, size, bevel, material=None, group=None, segments=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=point)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        modifier = obj.modifiers.new("Soft edges", "BEVEL")
        modifier.width, modifier.segments = bevel, segments
    if material:
        obj.data.materials.append(material)
    if group is not None:
        parent(obj, group)
    return obj


def material(name, rgb, metal=0, roughness=.42, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, alpha)
    shader = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        mat.surface_render_method = "BLENDED"
    return mat


def cylinder(name, point, radius, depth, mat, group):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth,
                                       location=point, rotation=(pi / 2, 0, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new("Edge break", "BEVEL")
    bevel.width, bevel.segments = min(depth * .18, .0006), 2
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    parent(obj, group)
    return obj


# Hollow the web copy from the rear. The blue cap still closes the opening.
housing = bpy.data.objects["THERMOBREATH_Housing.001"]
shell_cutter = block("Rear cavity tool", (0, .010, 0), (.055, .054, .122), .0035)
activate(shell_cutter)
bpy.ops.object.modifier_apply(modifier=shell_cutter.modifiers[0].name)
activate(housing)
carve = housing.modifiers.new("Concept rear cavity", "BOOLEAN")
carve.operation, carve.solver, carve.object = "DIFFERENCE", "EXACT", shell_cutter
bpy.ops.object.modifier_apply(modifier=carve.name)
bpy.data.objects.remove(shell_cutter, do_unlink=True)
assert len(housing.data.polygons) > 300

steel = material("Brushed grey", (.32, .43, .55), .53)
silver = material("Satin aluminium", (.59, .69, .79), .48)
blue = material("Board blue", (.029, .117, .256), .12)
deep = material("Laminated navy", (.018, .035, .066), .04)
polymer = material("Frost polymer", (.54, .68, .82))
teal = material("Flow guide", (.045, .36, .55), .03, .20, .52)
brass = material("Contact alloy", (.52, .31, .104), .62)
chamber_cover = material("Chamber cover", (.36, .72, .85), .08, .25, .26)
inlet_blue = material("Sample inlet accent", (.035, .44, .71), .22)
outlet_teal = material("Sample outlet accent", (.042, .56, .59), .18)

block("Internal carrier cradle", (0, -.008, 0), (.048, .005, .111), .0023, polymer, carrier)
for x in (-.021, .021):
    block("Carrier support rib", (x, -.0053, 0), (.0026, .004, .097), .001, blue, carrier)
    for z in (-.043, .044):
        cylinder("Carrier stud", (x, -.004, z), .0024, .004, steel, carrier)

block("Conceptual sensing chamber base", (.001, .0015, .039), (.033, .0035, .034), .0017, blue, chamber)
for x in (-.014, .016):
    block("Chamber perimeter wall", (x, .006, .039), (.003, .009, .031), .0012, polymer, chamber)
for z in (.023, .055):
    block("Chamber end wall", (.001, .006, z), (.031, .009, .003), .0012, polymer, chamber)
block("Translucent chamber lid", (.001, .0116, .039), (.033, .002, .034), .0015, chamber_cover, chamber)
for x in (-.013, .015):
    for z in (.026, .052):
        cylinder("Chamber fastener illustration", (x, .013, z), .0012, .0013, silver, chamber)

block("MOS array carrier illustration", (-.008, .004, .037), (.012, .0024, .027), .0012, blue, mos)
for z in (.0285, .037, .0455):
    block("Illustrative MOS package", (-.008, .0068, z), (.0065, .0032, .0058), .0007, silver, mos)
    cylinder("MOS package aperture", (-.008, .0086, z), .0013, .0006, deep, mos)
    for x in (-.012, -.004):
        block("MOS package contact", (x, .0062, z), (.0014, .0012, .0036), .00025, brass, mos)

block("Environment sensor substrate", (.012, .003, .042), (.0148, .004, .016), .001, blue, environment)
block("Environment sensor casing", (.012, .006, .042), (.011, .004, .011), .0011, silver, environment)
for z in (.0398, .042, .0442):
    block("Environment apertures", (.012, .0081, z), (.0065, .0006, .0008), .00015, deep, environment)

block("Flow sensing body", (-.012, .005, .010), (.026, .009, .018), .0022, polymer, flow)
block("Flow sampling channel", (-.012, .011, .010), (.0269, .007, .009), .0022, teal, flow)
for x in (-.021, -.003):
    block("Flow fixture", (x, .012, .010), (.0027, .006, .011), .0007, blue, flow)

block("Control board illustration", (.001, .001, -.014), (.033, .005, .028), .001, blue, controller)
block("ESP32 module illustration", (-.003, .0046, -.011), (.016, .0024, .019), .001, deep, controller)
block("Module shield illustration", (-.003, .0069, -.014), (.012, .0026, .012), .0008, silver, controller)
for z in (-.0050, -.0032):
    block("Antenna trace illustration", (-.003, .006, z), (.009, .0004, .0007), .00016, brass, controller)
block("ADC stage illustration", (.010, .0052, -.018), (.0062, .0038, .007), .0006, deep, controller)
for x in (.006, .014):
    for z in (-.020, -.018, -.016):
        block("ADC contact illustration", (x, .0042, z), (.0018, .0012, .00085), .00018, brass, controller)
for x in (-.012, .014):
    cylinder("Control board mount", (x, .004, -.024), .0014, .002, silver, controller)

block("Power module concept", (-.005, .006, -.044), (.027, .016, .023), .0035, silver, power)
block("Power module wrap", (-.005, .014, -.044), (.023, .0024, .018), .0010, deep, power)
block("Regulator board illustration", (.014, .009, -.044), (.010, .004, .018), .001, blue, power)
block("Regulator package illustration", (.014, .0128, -.043), (.006, .004, .007), .0006, deep, power)
for z in (-.049, -.037):
    block("Regulator contacts", (.014, .012, z), (.005, .0015, .0025), .0003, brass, power)
block("Power connector concept", (.018, .008, -.044), (.005, .006, .006), .001, brass, power)


def route(name, coordinates, accent):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 6
    curve.bevel_resolution = 3
    curve.bevel_depth = .00155
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(coordinates) - 1)
    for point, coordinate in zip(spline.bezier_points, coordinates):
        point.co = coordinate
        point.handle_left_type = point.handle_right_type = "AUTO"
    guide = bpy.data.objects.new(name, curve)
    assembly.objects.link(guide)
    curve.materials.append(accent)
    parent(guide, duct)


route("Illustrative gas in", [(-.033, -.002, .037), (-.026, .010, .032),
                             (-.024, .012, .014), (-.017, .011, .012),
                             (-.013, .010, .025), (-.009, .009, .032)], inlet_blue)
route("Illustrative gas out", [(.012, .010, .041), (.021, .011, .039),
                              (.023, .014, .031), (.025, .014, .020)], outlet_teal)


def web_vector(xyz):
    x, y, z = xyz
    return [round(x, 5), round(z, 5), round(-y, 5)]


def mesh_bounds():
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for obj in assembly.objects:
        if obj.type in {"MESH", "CURVE"}:
            obj_eval = obj.evaluated_get(graph)
            if obj.type == "CURVE":
                mesh = obj_eval.to_mesh()
                points.extend(obj.matrix_world @ vertex.co for vertex in mesh.vertices)
                obj_eval.to_mesh_clear()
            else:
                points.extend(obj.matrix_world @ Vector(corner) for corner in obj_eval.bound_box)
    converted = [web_vector(point) for point in points]
    lower = [min(point[axis] for point in converted) for axis in range(3)]
    upper = [max(point[axis] for point in converted) for axis in range(3)]
    return {"center": [round((low + high) / 2, 5) for low, high in zip(lower, upper)],
            "size": [round(high - low, 5) for low, high in zip(lower, upper)]}


def render_poster():
    scene.frame_set(100)
    center_x, center_y, center_z = exploded["center"]
    target = Vector((center_x, -center_z, center_y))
    camera = scene.camera
    camera.location = target + Vector((.10, .78, .16))
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = .412
    scene.render.resolution_x, scene.render.resolution_y = 900, 650
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 90
    scene.render.filepath = str(root / "public/images/product/thermobreath-inside.webp")

    bpy.context.view_layer.update()
    anchors = {}
    for name, (_, _, offset, _, anchor, _) in groups.items():
        if anchor:
            point = world_to_camera_view(scene, camera, Vector(anchor) + offset)
            anchors[name] = [round(point.x * 100, 2), round((1 - point.y) * 100, 2)]
    bpy.ops.render.render(write_still=True)
    return {"width": scene.render.resolution_x, "height": scene.render.resolution_y, "anchors": anchors}


for name, (obj, pivot, offset, window, _, _) in groups.items():
    for time, position in [(0, pivot), (window[0], pivot), (window[1], pivot + offset), (1, pivot + offset)]:
        obj.location = position
        obj.keyframe_insert(data_path="location", frame=round(time * 100), group=name)
    action = obj.animation_data.action
    action.name = "Assembly | " + name
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for channel in bag.fcurves:
                    for point in channel.keyframe_points:
                        point.interpolation = "LINEAR"
    obj["concept"] = "CONCEPTUAL_DEMO"

scene.frame_set(0)
assembled = mesh_bounds()
scene.frame_set(100)
exploded = mesh_bounds()
scene.frame_set(0)

# Per-group material IDs support public model-viewer material picking and highlighting.
for name, (group_obj, *_rest) in groups.items():
    clones = {}
    for obj in group_obj.children:
        for index, original in enumerate(obj.data.materials):
            if original is None:
                continue
            if original.name not in clones:
                variant = original.copy()
                variant.name = name + "__" + original.name
                clones[original.name] = variant
            obj.data.materials[index] = clones[original.name]

bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = root_node
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(working_copy), copy=True)

glass = next(mat for mat in bpy.data.materials if mat.name.startswith("mouthpiece__Clear sampling"))
tint = next(node for node in glass.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
tint.inputs["Base Color"].default_value = (.3, .48, .69, 1)
tint.inputs["Alpha"].default_value = .26
tint.inputs["Transmission Weight"].default_value = 0
glass.surface_render_method = "BLENDED"

for obj in assembly.objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = root_node
glb_path = root / "public/models/thermobreath-exploded.glb"
bpy.ops.export_scene.gltf(
    filepath=str(glb_path), export_format="GLB", use_selection=True, export_yup=True,
    export_animations=True, export_animation_mode="SCENE", export_frame_range=True,
    export_cameras=False, export_lights=False, export_apply=True,
)

raw = glb_path.read_bytes()
chunk_len = struct.unpack_from("<I", raw, 12)[0]
gltf = json.loads(raw[20:20 + chunk_len])
# The exporter emits a track per animated root child. Join the tracks into a
# single clip by remapping sampler indices, without touching the binary data.
animation = {"name": "Assembly", "channels": [], "samplers": []}
for track in gltf["animations"]:
    offset = len(animation["samplers"])
    animation["samplers"].extend(track["samplers"])
    animation["channels"].extend(
        {**channel, "sampler": channel["sampler"] + offset} for channel in track["channels"]
    )
gltf["animations"] = [animation]
encoded = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
encoded += b" " * (-len(encoded) % 4)
binary = raw[20 + chunk_len:]
raw = struct.pack("<4sIIII", b"glTF", 2, 20 + len(encoded) + len(binary), len(encoded), 0x4e4f534a) + encoded + binary
glb_path.write_bytes(raw)
nodes = gltf["nodes"]
animated_nodes = {nodes[channel["target"]["node"]]["name"] for channel in animation["channels"]}
assert set(groups).issubset(animated_nodes), "A group is missing an animation channel"
for sampler in animation["samplers"]:
    ticks = gltf["accessors"][sampler["input"]]
    assert ticks["min"] == [0.0] and ticks["max"] == [1.0], "Expected a normalized one-second clip"
triangles = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
metadata = {
    "animation": animation["name"],
    "bounds": {"assembled": assembled, "exploded": exploded},
    "groups": {
        name: {"anchor": web_vector(anchor), "normal": web_vector(normal),
               "offset": web_vector(offset), "window": window}
        for name, (_obj, _base, offset, window, anchor, normal) in groups.items() if anchor
    },
}
metadata["poster"] = render_poster()
(root / "src/assembly.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
print("EXPORT", len(raw), "bytes,", triangles, "triangles,", len(gltf["meshes"]), "meshes,", len(animated_nodes), "animated groups")
print("BOUNDS", json.dumps(metadata["bounds"]))
