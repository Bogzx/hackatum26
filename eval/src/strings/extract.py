"""Reuse core's RestoolV2 reader, without invoking its file-writing generator CLI.

uvx --from wordfreq==3.1.1 python eval/src/strings/extract.py --haps DIR --output FILE
The output is an inventory of base/English resource values, not a type-filtered string table.
"""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[3]
GENERATOR = ROOT / "core/data/generate.py"


class UnsupportedIndex(ValueError):
    pass


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def extract_hap(path):
    path = Path(path)
    spec = importlib.util.spec_from_file_location("b6_platform_generator", GENERATOR)
    generator = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(generator)
    with zipfile.ZipFile(path) as hap:
        index = hap.read("resources.index")
        module = json.loads(hap.read("module.json"))
    if not index.startswith(b"RestoolV2"):
        raise UnsupportedIndex(f"{path}: expected RestoolV2, not a supported index")
    if len(index) < 140 or struct.unpack_from("<I", index, 128)[0] != len(index):
        raise ValueError(f"{path}: truncated or inconsistent index length")
    try:
        values = generator.resource_strings(index)
    except (struct.error, IndexError, UnicodeError) as error:
        raise ValueError(f"{path}: resource extraction failed") from error
    if not values:
        raise ValueError(f"{path}: no base/English resource values; cannot assume coverage")
    return {
        "bundle": module["app"]["bundleName"],
        "module": module["module"]["name"],
        "versionCode": module["app"]["versionCode"],
        "versionName": module["app"]["versionName"],
        "hap_sha256": sha256(path.read_bytes()),
        "index_sha256": sha256(index),
        "value_count_before_deduplication": len(values),
        "values": sorted(set(values)),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--haps", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--provenance", type=Path)
    args = parser.parse_args()
    apps = {}
    files = sorted(args.haps.glob("*.hap"))
    if not files:
        raise ValueError("No HAP files supplied")
    provenance = json.loads(args.provenance.read_text()) if args.provenance else {}
    for path in files:
        try:
            result = extract_hap(path)
        except UnsupportedIndex as error:
            with zipfile.ZipFile(path) as hap:
                module = json.loads(hap.read("module.json"))
                header = hap.read("resources.index")[:32].rstrip(b"\0").decode("ascii")
            bundle = module["app"]["bundleName"]
            apps[bundle] = {"values": None, "modules": [], "error": str(error), "format": header,
                            "hap_sha256": sha256(path.read_bytes())}
            continue
        app = apps.setdefault(result["bundle"], {"values": [], "modules": []})
        if app["values"] is None:
            raise ValueError(f"{result['bundle']}: mixed supported and unsupported modules")
        app["values"].extend(result.pop("values"))
        result["file"] = path.name
        app["modules"].append(result)
    for bundle, app in apps.items():
        if app["values"] is not None:
            app["values"] = sorted(set(app["values"]))
        app["provenance"] = provenance.get(bundle, {"source": "unspecified"})
    output = {
        "schema": 1,
        "parser": "core/data/generate.py:resource_strings (unmodified)",
        "parser_sha256": sha256(GENERATOR.read_bytes()),
        "configurations": ["base", "en"],
        "type_filter": "none; inherited parser also returns non-text resource values",
        "apps": apps,
    }
    args.output.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
    print(f"Extracted {len(files)} HAPs, {len(apps)} bundles, "
          f"{sum(len(a['values'] or []) for a in apps.values())} distinct per-bundle values; "
          f"{sum(a['values'] is None for a in apps.values())} explicitly unavailable tables")


if __name__ == "__main__":
    main()
