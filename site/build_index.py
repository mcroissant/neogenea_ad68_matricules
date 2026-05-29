"""Build the search index JSON for the showcase site.

Reads curated GT files and curation data to produce a searchable index
with S3 image URLs for the static site.

Usage:
    python site/build_index.py
"""

from __future__ import annotations

import json
from pathlib import Path

DATA_DIR = Path("matricules/data/ad68")
OUTPUT = Path("site/data/index.json")


def main():
    all_gt: dict[str, dict] = {}

    # Source 1: gt_combined.json
    gt_combined_path = DATA_DIR / "gt_combined.json"
    if gt_combined_path.exists():
        gt = json.loads(gt_combined_path.read_text(encoding="utf-8"))
        for img_name, entry in gt.items():
            if isinstance(entry, dict) and entry.get("last_name"):
                all_gt[img_name] = entry

    # Source 2: curation file (overrides gt_combined with corrections)
    curation_path = DATA_DIR / "curation_round2.json"
    if curation_path.exists():
        curation = json.loads(curation_path.read_text(encoding="utf-8"))
        for img_name, entry in curation.items():
            if not isinstance(entry, dict):
                continue
            if entry.get("status") in ("ok", "corrected") and entry.get("last_name"):
                all_gt[img_name] = entry

    # Build manifest lookup for class year and viewer URL
    manifests_dir = DATA_DIR / "manifests"
    manifest_lookup = {}
    if manifests_dir.exists():
        for mf in manifests_dir.glob("*.json"):
            m = json.loads(mf.read_text())
            ark_name = m["ark_name"]
            for page in m.get("pages", []):
                uuid = page.get("uuid", "")
                manifest_lookup[page["filename"]] = {
                    "ark_name": ark_name,
                    "class_year": m["class_year"],
                    "viewer_url": f"https://archives68.alsace.eu/ark:/46858/{ark_name}/{uuid}",
                }

    # Also map filenames to years from crops_quarter directories
    year_lookup = {}
    for d in sorted(DATA_DIR.iterdir()):
        if d.is_dir() and d.name.startswith("crops_quarter_") and d.name != "crops_quarter_fullpage":
            year = d.name.replace("crops_quarter_", "")
            for f in d.glob("*.jpg"):
                year_lookup[f.name] = year

    records = []
    for img_name, entry in all_gt.items():
        parts = img_name.replace(".jpg", "").split("_", 1)
        uuid = parts[1] if len(parts) > 1 else ""

        info = manifest_lookup.get(img_name, {})
        class_year = info.get("class_year") or year_lookup.get(img_name, "")
        viewer_url = info.get("viewer_url", "")
        if not viewer_url and info.get("ark_name") and uuid:
            viewer_url = f"https://archives68.alsace.eu/ark:/46858/{info['ark_name']}/{uuid}"

        records.append({
            "last_name": entry["last_name"],
            "first_name": entry.get("first_name", ""),
            "image": img_name,
            "uuid": uuid,
            "class_year": class_year,
            "viewer_url": viewer_url,
            "source": "ad68",
        })

    records.sort(key=lambda r: (r["last_name"].lower(), r["first_name"].lower()))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Built index: {len(records)} records → {OUTPUT}")


if __name__ == "__main__":
    main()
