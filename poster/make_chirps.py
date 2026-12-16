"""Draw each banner event's chirp as an SVG path and store it in chirps.json and banner.html.

Each path is the same 92 ms of the event's own model waveform (IMRPhenomD, catalogue component masses,
as in gw_piano.synthesis.synthesize_pair), ending 12 ms after the merger peak, on a 100 x 20 viewBox.
Usage (needs lalsuite): python poster/make_chirps.py
"""
import json
from pathlib import Path
import re
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))
from gw_piano.synthesis import SAMPLE_RATE, synthesize_pair  # noqa: E402

# Every event the banner can show, including local swaps (see src/gw_piano/web/landmark-local.mjs).
EVENTS = ["GW150914", "GW170814", "GW170817", "GW190814", "GW200115", "GW230529", "GW250114", "GW231123",
          "GW190412"]
SAMPLES = round(0.092 * SAMPLE_RATE)   # 92 ms window
AFTER_PEAK = 529                       # samples kept after the merger peak (12 ms)
HEIGHT = 9.5                           # peak deflection from the centre line at y = 10


def chirp_path(m1: float, m2: float) -> str:
    """SVG path of the window of this binary's waveform ending just after its merger peak."""
    wave = synthesize_pair(m1, m2)
    # Pad both ends so short, high-mass-ratio or neutron-star signals still fill the window.
    wave = np.concatenate([np.zeros(SAMPLES), wave, np.zeros(AFTER_PEAK)])
    end = int(np.argmax(np.abs(wave))) + AFTER_PEAK
    window = wave[end - SAMPLES:end]
    y = 10 - HEIGHT * window / np.max(np.abs(wave))
    x = np.arange(SAMPLES) * 100 / (SAMPLES - 1)
    return " ".join(f"{'L' if i else 'M'}{a:.2f},{b:.2f}" for i, (a, b) in enumerate(zip(x, y)))


def main() -> None:
    catalog = json.loads((HERE.parent / "src" / "gw_piano" / "data" / "catalog.json").read_text())
    masses = {event["name"].split("_")[0]: event["masses"] for event in catalog["events"]}
    chirps = {name: chirp_path(*masses[name]) for name in EVENTS}
    (HERE / "chirps.json").write_text(json.dumps(chirps) + "\n")
    banner = HERE / "banner.html"
    text = banner.read_text()
    text, count = re.subn(r"^const CHIRPS=.*;$", lambda _: "const CHIRPS=" + json.dumps(chirps) + ";", text, flags=re.M)
    if count != 1:
        sys.exit("banner.html has no single 'const CHIRPS=...;' line to update")
    banner.write_text(text)
    print(f"Wrote {len(chirps)} chirps to chirps.json and banner.html")


if __name__ == "__main__":
    main()
