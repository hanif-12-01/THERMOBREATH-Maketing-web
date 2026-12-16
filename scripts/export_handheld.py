"""Derive the website's THERMOBREATH device from the handheld dashboard master.

Run with Blender 5.3 from the website root:

    blender --background --factory-startup --disable-autoexec \
      "../Asset Blender/THERMOBREATH_Handheld_Dashboard/Source/THERMOBREATH_Handheld_Dashboard.blend" \
      --python-exit-code 1 --python scripts/export_handheld.py -- (Get-Location).Path

The master is never saved. The script writes an editable web copy, the assembled
and exploded GLBs, posters, and src/assembly.json. The LCD shows the nonclinical
artwork from scripts/make_lcd.py instead of the master's diagnosis-state screens.
"""

import json
import struct
import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector


root = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
source = Path(bpy.data.filepath).resolve()
if source.name != "THERMOBREATH_Handheld_Dashboard.blend":
    raise ValueError("Open the THERMOBREATH_Handheld_Dashboard master as the source")
working_copy = root / "docs/3d/THERMOBREATH_Handheld_Web.blend"
lcd_art = root / "docs/qa/lcd-texture.png"
if not lcd_art.exists():
    raise FileNotFoundError("Run scripts/make_lcd.py first")

scene = bpy.context.scene
scene.frame_set(0)
assembly = bpy.data.collections["THERMOBREATH | conceptual assembly for web"]
root_node = bpy.data.objects["THERMOBREATH_ROOT"]
scene["status"] = "CONCEPTUAL_DEMO | Turunan web dari master handheld | Layar data contoh nonklinis"

# Group contract shared with src/product.mjs: offset, window, anchor and normal.
# Coordinates are Blender metres (+Z up, front faces -Y). The mouthpiece now sits
# on the rear (patient side), so it explodes backwards and its anchor follows it.
spec = {
    "casing_front": ((.080, -.065, 0), (0, .62), None, (0, 1, 0)),
    "casing_back": ((-.110, .052, 0), (0, .52), None, (0, 1, 0)),
    "core_carrier": ((.004, .008, 0), (.28, .78), None, (0, 1, 0)),
    "mouthpiece": ((-.085, .040, .095), (.06, .40), (-.028, .060, .030), (-.6, .8, 0)),
    "lcd_assembly": ((.151, -.040, .012), (.09, .76), (0, -.0242, .026), (0, -1, 0)),
    "mos_sensor": ((-.023, .056, .026), (.34, 1), (-.008, .010, .037), (0, 1, 0)),
    "temperature_humidity": ((.054, .039, .072), (.39, .98), (.012, .0084, .042), (0, 1, 0)),
    "flow_sensor": ((-.046, .049, -.028), (.36, .97), (-.012, .014, .010), (0, 1, 0)),
    "microcontroller": ((.048, .054, -.023), (.42, 1), (.001, .009, -.013), (0, 1, 0)),
    "power_assembly": ((-.021, .049, -.044), (.44, .99), (0, .016, -.045), (0, 1, 0)),
    "sample_path": ((-.031, .041, -.005), (.41, .93), (-.016, .012, .013), (0, 1, 0)),
    "sensor_chamber": ((.030, .039, .047), (.28, .95), (.001, .013, .044), (0, 1, 0)),
}
groups = {}
for name, (offset, window, anchor, normal) in spec.items():
    obj = bpy.data.objects[name]
    obj.animation_data_clear()
    groups[name] = (obj, obj.location.copy(), Vector(offset), window, anchor, normal)


def parent(obj, group):
    matrix = obj.matrix_world.copy()
    obj.parent = group
    obj.matrix_world = matrix
    if obj.name not in assembly.objects:
        assembly.objects.link(obj)
    for collection in list(obj.users_collection):
        if collection != assembly:
            collection.objects.unlink(obj)


# Hidden leftovers from the side-mouthpiece concept are not part of this design.
for obj in list(scene.objects):
    if obj.name.startswith("THERMOBREATH_VentDark_") or obj.name == "Illustrative gas in":
        bpy.data.objects.remove(obj, do_unlink=True)
# Rear branding belongs to the rear casing so it moves with it in the exploded pose.
for name in ("THERMOBREATH_BrandLung_Rear", "THERMOBREATH_BrandLungStem_Rear", "THERMOBREATH_Wordmark_Rear"):
    parent(bpy.data.objects[name], bpy.data.objects["casing_back"])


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
    parent(guide, bpy.data.objects["sample_path"])


# Gas now enters from the rear mouthpiece neck, passes the flow sensor and
# reaches the MOS chamber (illustrative routing).
inlet = next(mat for mat in bpy.data.materials if mat.name.endswith("Sample inlet accent"))
route("Illustrative gas in", [(0, .025, .024), (-.004, .017, .019), (-.013, .013, .013),
                             (-.019, .011, .011), (-.013, .010, .025), (-.009, .009, .032)], inlet)

# Nonclinical LCD artwork, same material name the simulator looks up.
lcd = next(mat for mat in bpy.data.materials if "LCD | Simulasi nonklinis" in mat.name)
nodes, links = lcd.node_tree.nodes, lcd.node_tree.links
nodes.clear()
output = nodes.new("ShaderNodeOutputMaterial")
shader = nodes.new("ShaderNodeBsdfPrincipled")
art = nodes.new("ShaderNodeTexImage")
art.image = bpy.data.images.load(str(lcd_art))
art.image.name = "LCD web | data contoh nonklinis"
art.image.pack()
shader.inputs["Roughness"].default_value = .48
shader.inputs["Specular IOR Level"].default_value = .06
shader.inputs["Emission Strength"].default_value = .55
for input_name in ("Base Color", "Emission Color"):
    links.new(art.outputs["Color"], shader.inputs[input_name])
links.new(shader.outputs["BSDF"], output.inputs["Surface"])
for image in list(bpy.data.images):
    if image.name.startswith("screen_"):
        bpy.data.images.remove(image)

# Every child material carries its group prefix for public picking/highlighting.
for name, (group_obj, *_rest) in groups.items():
    for obj in group_obj.children_recursive:
        materials = getattr(obj.data, "materials", None)
        if not materials:
            continue
        for index, original in enumerate(materials):
            if original is None or original.name.startswith(name + "__"):
                continue
            base = original.name.split("__", 1)[-1]
            variant = bpy.data.materials.get(name + "__" + base)
            if variant is None:
                variant = original.copy()
                variant.name = name + "__" + base
            materials[index] = variant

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


def web_vector(xyz):
    x, y, z = xyz
    return [round(x, 5), round(z, 5), round(-y, 5)]


def world_points():
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for obj in assembly.objects:
        if obj.type == "CURVE":
            obj_eval = obj.evaluated_get(graph)
            mesh = obj_eval.to_mesh()
            points.extend(obj.matrix_world @ vertex.co for vertex in mesh.vertices)
            obj_eval.to_mesh_clear()
        elif obj.type == "MESH":
            points.extend(obj.matrix_world @ Vector(corner) for corner in obj.evaluated_get(graph).bound_box)
    return points


def mesh_bounds():
    converted = [web_vector(point) for point in world_points()]
    lower = [min(point[axis] for point in converted) for axis in range(3)]
    upper = [max(point[axis] for point in converted) for axis in range(3)]
    return {"center": [round((low + high) / 2, 5) for low, high in zip(lower, upper)],
            "size": [round(high - low, 5) for low, high in zip(lower, upper)]}


scene.frame_set(0)
assembled = mesh_bounds()
scene.frame_set(100)
exploded = mesh_bounds()
scene.frame_set(0)

# Studio renders keyed to the website's model-viewer orbits (theta, phi).
views = {"front": (-28, 79), "side": (68, 80), "rear": (137, 79)}
glass = next(mat for mat in bpy.data.materials if mat.name.startswith("mouthpiece__Clear sampling"))
tint = next(node for node in glass.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
glass.surface_render_method = "DITHERED"
tint.inputs["Base Color"].default_value = (.89, .95, 1, 1)
tint.inputs["Alpha"].default_value = 1
tint.inputs["Transmission Weight"].default_value = 1
tint.inputs["Roughness"].default_value = .07

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 40
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.cycles.film_transparent_glass = True
scene.cycles.film_transparent_roughness = .12
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
camera_data = bpy.data.cameras.new("Web poster camera")
camera_data.type = "ORTHO"
camera = bpy.data.objects.new("Web poster camera", camera_data)
bpy.data.collections["Studio | kamera dan pencahayaan"].objects.link(camera)
scene.camera = camera
cx, cy, cz = assembled["center"]
target = Vector((cx, -cz, cy))
markers = {}


def place(theta, phi, distance=.5):
    t, p = radians(theta), radians(phi)
    direction = Vector((sin(p) * sin(t), -sin(p) * cos(t), cos(p)))
    camera.location = target + direction * distance
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    inverse = camera.matrix_world.inverted()
    extent = max(max(abs((inverse @ point).x), abs((inverse @ point).y)) for point in world_points())
    camera_data.ortho_scale = extent * 2 * 1.08


scene.render.resolution_x = scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
for name, (theta, phi) in views.items():
    place(theta, phi)
    scene.render.filepath = str(root / f"docs/qa/render-{name}.png")
    bpy.ops.render.render(write_still=True)
    if name == "front":
        for group_name in ("mouthpiece", "lcd_assembly"):
            point = world_to_camera_view(scene, camera, Vector(groups[group_name][4]))
            markers[group_name] = [round(point.x * 100), round((1 - point.y) * 100)]
print("MARKERS", json.dumps(markers))

bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = root_node
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(working_copy), copy=True)

# Alpha-blended glass stays legible on the transparent WebGL canvas.
tint.inputs["Base Color"].default_value = (.3, .48, .69, 1)
tint.inputs["Alpha"].default_value = .26
tint.inputs["Transmission Weight"].default_value = 0
glass.surface_render_method = "BLENDED"


def export(path, animated):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in assembly.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root_node
    options = dict(filepath=str(path), export_format="GLB", use_selection=True, export_yup=True,
                   export_cameras=False, export_lights=False, export_apply=True, export_animations=animated)
    if animated:
        options.update(export_animation_mode="SCENE", export_frame_range=True)
    bpy.ops.export_scene.gltf(**options)


scene.frame_set(0)
export(root / "public/models/thermobreath-concept.glb", False)
glb_path = root / "public/models/thermobreath-exploded.glb"
export(glb_path, True)

raw = glb_path.read_bytes()
chunk_len = struct.unpack_from("<I", raw, 12)[0]
gltf = json.loads(raw[20:20 + chunk_len])
animation = {"name": "Assembly", "channels": [], "samplers": []}
for track in gltf["animations"]:
    offset = len(animation["samplers"])
    animation["samplers"].extend(track["samplers"])
    animation["channels"].extend({**channel, "sampler": channel["sampler"] + offset} for channel in track["channels"])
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


def render_inside():
    scene.frame_set(100)
    center_x, center_y, center_z = exploded["center"]
    focus = Vector((center_x, -center_z, center_y))
    camera.location = focus + Vector((.10, .78, .16))
    camera.rotation_euler = (focus - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera_data.ortho_scale = .43
    scene.render.resolution_x, scene.render.resolution_y = 900, 650
    scene.render.image_settings.file_format = "WEBP"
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


metadata = {
    "animation": animation["name"],
    "bounds": {"assembled": assembled, "exploded": exploded},
    "groups": {
        name: {"anchor": web_vector(anchor), "normal": web_vector(normal),
               "offset": web_vector(offset), "window": list(window)}
        for name, (_obj, _base, offset, window, anchor, normal) in groups.items() if anchor
    },
}
metadata["poster"] = render_inside()
(root / "src/assembly.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
print("EXPORT", len(raw), "bytes,", triangles, "triangles,", len(gltf["meshes"]), "meshes,", len(animated_nodes), "animated groups")
print("BOUNDS", json.dumps(metadata["bounds"]))
