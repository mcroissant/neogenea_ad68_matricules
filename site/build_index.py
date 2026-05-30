"""Build the search index JSON for the showcase site.

Reads curated GT + high-confidence predictions to produce a searchable index.
Each record has a "verified" flag: true = human-checked, false = auto-transcribed.

Usage:
    python site/build_index.py
"""

from __future__ import annotations

import json
from pathlib import Path

NEOGENEA_DIR = Path(__file__).resolve().parent.parent.parent / "neogenea"
DATA_DIR = NEOGENEA_DIR / "matricules" / "data" / "ad68"
PREDICTIONS_DIR = Path("/tmp")
OUTPUT = Path(__file__).resolve().parent / "data" / "index.json"
CONFIDENCE_THRESHOLD = 0.99
COVER_PAGE_NAMES = {"MINISTERE", "MINISTÈRE", "RÉGION", "REGION", "Ministere"}


def main():
    # --- Verified GT (human-curated) ---
    verified_gt: dict[str, dict] = {}

    gt_combined_path = DATA_DIR / "gt_combined.json"
    if gt_combined_path.exists():
        gt = json.loads(gt_combined_path.read_text(encoding="utf-8"))
        for img_name, entry in gt.items():
            if isinstance(entry, dict) and entry.get("last_name"):
                verified_gt[img_name] = entry

    curation_path = DATA_DIR / "curation_round2.json"
    if curation_path.exists():
        curation = json.loads(curation_path.read_text(encoding="utf-8"))
        for img_name, entry in curation.items():
            if not isinstance(entry, dict):
                continue
            if entry.get("status") in ("ok", "corrected") and entry.get("last_name"):
                verified_gt[img_name] = entry

    print(f"Verified GT: {len(verified_gt)}")

    # --- Auto-transcribed (high-confidence predictions, not in GT) ---
    auto_preds: dict[str, dict] = {}
    for shard_file in sorted(PREDICTIONS_DIR.glob("shard_*.json")):
        preds = json.loads(shard_file.read_text(encoding="utf-8"))
        for img_name, entry in preds.items():
            if img_name in verified_gt:
                continue
            if not entry.get("last_name"):
                continue
            if entry["last_name"] in COVER_PAGE_NAMES:
                continue
            if entry.get("confidence", 0) >= CONFIDENCE_THRESHOLD:
                auto_preds[img_name] = entry

    print(f"Auto-transcribed (>={CONFIDENCE_THRESHOLD*100:.0f}%): {len(auto_preds)}")

    # --- Build manifest lookup ---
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

    # Year lookup from image directories
    year_lookup = {}
    for d in sorted(DATA_DIR.iterdir()):
        if d.is_dir() and d.name.startswith("images_"):
            year = d.name.replace("images_", "")
            for f in d.glob("*.jpg"):
                year_lookup[f.name] = year

    # --- Build records ---
    records = []

    def make_record(img_name, entry, is_verified):
        parts = img_name.replace(".jpg", "").split("_", 1)
        uuid = parts[1] if len(parts) > 1 else ""
        info = manifest_lookup.get(img_name, {})
        class_year = info.get("class_year") or year_lookup.get(img_name, "")
        viewer_url = info.get("viewer_url", "")
        if not viewer_url and info.get("ark_name") and uuid:
            viewer_url = f"https://archives68.alsace.eu/ark:/46858/{info['ark_name']}/{uuid}"
        return {
            "last_name": entry["last_name"],
            "first_name": entry.get("first_name", ""),
            "image": img_name,
            "uuid": uuid,
            "class_year": class_year,
            "viewer_url": viewer_url,
            "verified": is_verified,
        }

    for img_name, entry in verified_gt.items():
        records.append(make_record(img_name, entry, True))

    for img_name, entry in auto_preds.items():
        records.append(make_record(img_name, entry, False))

    records.sort(key=lambda r: (r["last_name"].lower(), r["first_name"].lower()))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")

    n_verified = sum(1 for r in records if r["verified"])
    n_auto = sum(1 for r in records if not r["verified"])
    print(f"Built index: {len(records)} records ({n_verified} verified + {n_auto} auto) → {OUTPUT}")


if __name__ == "__main__":
    main()
