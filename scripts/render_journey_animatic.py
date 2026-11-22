"""Encode the saved, editable Breath Journey working scene to H.264."""

from pathlib import Path
from tempfile import TemporaryDirectory

import bpy


root = Path(__file__).resolve().parents[1]
project = root / "docs/3d/journey/THERMOBREATH_Breath_Journey_Animatic_v01.blend"
if Path(bpy.data.filepath).resolve() != project:
    raise RuntimeError("Open the saved Journey animatic project first.")

media = root / "public/journey"
scene = bpy.context.scene
scene.render.image_settings.media_type = "VIDEO"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
scene.render.ffmpeg.ffmpeg_preset = "GOOD"
scene.render.ffmpeg.audio_codec = "NONE"

with TemporaryDirectory(dir=project.parent) as directory:
    target = Path(directory)
    scene.render.filepath = str(target / "animatic")
    scene.frame_set(scene.frame_start)
    bpy.ops.render.render(animation=True)
    encoded = target / f"animatic{scene.frame_start:04d}-{scene.frame_end:04d}.mp4"
    encoded.replace(media / "animatic.mp4")
