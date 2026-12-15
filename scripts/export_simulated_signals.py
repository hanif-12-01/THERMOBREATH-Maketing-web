"""Export the two public-demo signals and selected features from TASK-HW-SW-001."""

import argparse
import csv
import hashlib
import json
import math
from pathlib import Path


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("research_root", type=Path, help="Path to the existing AI Research workspace (read-only)")
research = parser.parse_args().research_root
signal_path = research / "data/simulated/thermobreathe_hw_sw_demo_simulated.csv"
feature_path = research / "data/analysis/task_hw_sw_001_validation_and_features.csv"
output = Path(__file__).resolve().parents[1] / "public/demo/thermobreath-simulated-signals.json"
channels = ("mos_ch1", "mos_ch2")
measurements = ("r0_ohm", "mean_response", "max_response", "response_time_t90", "recovery_time_t90")
phases = ("baseline", "exposure", "recovery")


def read_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def finite(value):
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("The export requires finite source measurements.")
    return int(number) if number.is_integer() else number


rows = read_rows(signal_path)
if len(rows) != 51 or any(row["record_qc_status"] != "SIMULATED_DATA" or
                         row["signal_unit"] != "Ohm" or float(row["sample_rate_hz"]) != 1 for row in rows):
    raise ValueError("Expected the original 51-sample synthetic TASK-HW-SW-001 run at 1 Hz in ohms.")
samples = [[finite(row[field]) for field in ("timestamp_sec", *channels)] for row in rows]
if [sample[0] for sample in samples] != list(range(51)):
    raise ValueError("Unexpected source timing.")

phase_rows = [row["phase"].lower() for row in rows]
if tuple(dict.fromkeys(phase_rows)) != phases or sum(a != b for a, b in zip(phase_rows, phase_rows[1:])) != 2:
    raise ValueError("Expected three consecutive source phases.")
phase_ranges = {
    phase: [phase_rows.index(phase), len(phase_rows) - 1 - phase_rows[::-1].index(phase)] for phase in phases
}

features = {row["channel"]: row for row in read_rows(feature_path)}
if set(features) != set(channels):
    raise ValueError("Feature export must have exactly the two demo channels.")
summaries = {
    channel: {
        key: None if key == "recovery_time_t90" and features[channel][key + "_status"] == "NOT_AVAILABLE"
        else finite(features[channel][key])
        for key in measurements
    }
    for channel in channels
}
source_files = {name: {"file": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
                for name, path in (("signals", signal_path), ("features", feature_path))}

payload = {
    "schemaVersion": 1,
    "experiment": "TASK-HW-SW-001",
    "dataType": "SIMULATED_DATA",
    "unit": "Ohm",
    "timestampUnit": "s",
    "sampleRateHz": 1,
    "channels": channels,
    "columns": ("timestamp_sec", *channels),
    "phases": phase_ranges,
    "source": source_files,
    "samples": samples,
    "features": summaries,
}
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
print(f"{output.name}: {len(samples)} source samples, {len(features)} feature summaries, {output.stat().st_size} bytes.")
