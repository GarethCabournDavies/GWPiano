"""Read the notable detections defined for the website in web/landmarks.mjs and web/landmark-local.mjs."""
from importlib.resources import files
import re


def _entries(module: str, array: str) -> list[dict]:
    """Each {...} entry of `array = [...]` in a web module, as a dict of its quoted string fields."""
    src = files("gw_piano").joinpath(f"web/{module}").read_text()
    # The declaration at the start of a line, not a mention inside a comment.
    start = re.search(rf"^(export )?const {array} = \[", src, re.M).start()
    block = src[start:src.index("];", start)]
    return [{k: v.replace("\\'", "'") for k, v in re.findall(r"(\w+): '((?:[^'\\]|\\.)*)'", entry)}
            for entry in re.findall(r"\{(.*?)\}", block, re.S)]


def landmarks() -> list[dict]:
    """Each landmark's fields (name, label, title, text), with local swaps and wording applied; label defaults to the catalog name."""
    local = _entries("landmark-local.mjs", "localLandmarks")
    swaps = {entry["replaces"]: entry for entry in local if "replaces" in entry}
    rewords = {entry["name"]: entry for entry in local if "replaces" not in entry}
    marks = []
    for fields in _entries("landmarks.mjs", "sharedLandmarks"):
        if fields["name"] in swaps:
            # A local entry that replaces a landmark takes its place entirely.
            fields = {k: v for k, v in swaps[fields["name"]].items() if k != "replaces"}
        else:
            fields.update(rewords.get(fields["name"], {}))
        fields.setdefault("label", fields["name"])
        marks.append(fields)
    return marks
