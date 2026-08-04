#!/usr/bin/env python3
"""
One-time generator for ../../MIGRATION_TEST_MATRIX.md (i.e. the repo-root file, a
companion to MIGRATION.md).

Walks nameResources/urlSpecificAdjusterList.json recursively (prefselector/preformatter
pairs are nested inconsistently across entries -- under "top" for country variants,
under "path" for URL-path-dependent cases -- so a shallow walk misses some, as the first
attempt at this script did) to derive the canonical list of site-adjuster names, cross-
references it against the actual files in extractors/prefselectors/ and
background/preformatters/, and emits a markdown table: one row per site, to be filled in
by hand as each is manually tested in Chrome.

WARNING -- NOT idempotent against manual edits: this script always regenerates the
table from scratch. Once MIGRATION_TEST_MATRIX.md has real test results filled in by
hand, do NOT blindly re-run this and overwrite it -- it has no logic to merge existing
status/date/URL/notes back in. If the site list changes later, either hand-edit the
table directly, or re-run this into a fresh file and manually carry the old results
across row by row.

Usage: python3 generate_test_matrix.py
(Run from this directory, or any directory -- paths below are relative to this script's
own location.)
"""

import json
import os
import re

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)  # fullSource/BibItNowChrome -> repo root is two up
REPO_ROOT = os.path.dirname(os.path.dirname(SCRIPT_DIR))

ADJUSTER_LIST_PATH = os.path.join(SCRIPT_DIR, "nameResources", "urlSpecificAdjusterList.json")
PREFSELECTOR_DIR = os.path.join(SCRIPT_DIR, "extractors", "prefselectors")
PREFORMATTER_DIR = os.path.join(SCRIPT_DIR, "background", "preformatters")
OUTPUT_PATH = os.path.join(REPO_ROOT, "MIGRATION_TEST_MATRIX.md")

TODAY = "2026-08-04"  # stamped manually -- this script has no clock access by design

# sites already manually verified as of TODAY; carry any new ones forward by hand as you test
PRE_TESTED = {
    "github": (TODAY, "https://github.com/episanty/RB-SFA",
               "Basic extraction verified end-to-end (first successful post-migration extraction)."),
    "nature": (TODAY, "https://www.nature.com/articles/s41566-024-01499-8",
               "Basic extraction verified; dynamic-download retry path (item 18) also verified "
               "both branches (CORS-blocked before permission, successful after)."),
}


def collect_sites():
    with open(ADJUSTER_LIST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    sites = {}

    def walk(node, ancestor_scheme=None):
        if isinstance(node, dict):
            scheme = node.get("scheme") if isinstance(node.get("scheme"), str) else ancestor_scheme
            prefselector = node.get("prefselector")
            if prefselector and prefselector not in sites:
                sites[prefselector] = scheme or ancestor_scheme or ""
            for key, value in node.items():
                if key != "scheme":
                    walk(value, scheme)
        elif isinstance(node, list):
            for item in node:
                walk(item, ancestor_scheme)

    walk(data)
    return sites


def clean_hint(scheme):
    if not scheme:
        return ""
    s = scheme.replace("\\", "")
    s = re.sub(r"\(\?:[^)]*\)", "", s)
    s = s.replace("^", "").replace("$", "").strip()
    return s


def main():
    sites = collect_sites()
    prefselector_files = set(f[:-3] for f in os.listdir(PREFSELECTOR_DIR) if f.endswith(".js"))
    preformatter_files = set(f[:-3] for f in os.listdir(PREFORMATTER_DIR) if f.endswith(".js"))

    missing_files = sorted(set(sites) - prefselector_files)
    orphan_files = sorted(prefselector_files - set(sites))
    if missing_files or orphan_files:
        raise SystemExit(
            f"Mismatch between JSON-derived names and actual files -- "
            f"missing files: {missing_files}, orphan files: {orphan_files}. "
            f"Investigate before generating (the table would silently be incomplete)."
        )

    names = sorted(sites)
    dynamic_download_count = sum(1 for n in names if n in preformatter_files)
    extraction_only = sorted(n for n in names if n not in preformatter_files)

    lines = []
    lines.append("# MV3 Migration — Manual Site Test Matrix")
    lines.append("")
    lines.append("Companion to [MIGRATION.md](MIGRATION.md). This extension has no automated test")
    lines.append("suite, so per-site correctness after the migration can only be confirmed by")
    lines.append("manually loading the unpacked extension and running it against a live page for")
    lines.append("each site adjuster.")
    lines.append("")
    lines.append(f"Site list is the {len(names)} unique `prefselector` values in")
    lines.append("`fullSource/BibItNowChrome/nameResources/urlSpecificAdjusterList.json` (the")
    lines.append("canonical URL→adjuster mapping — extracted by recursively walking the whole JSON")
    lines.append("structure, since `prefselector`/`preformatter` pairs are nested inconsistently across")
    lines.append("entries, e.g. under `top` for country variants, under `path` for URL-path-dependent")
    lines.append(f"cases), matching 1:1 against the {len(names)} files in `extractors/prefselectors/`, as of")
    lines.append(f"{TODAY}. If that JSON file changes, regenerate this list rather than hand-editing it")
    lines.append("out of sync -- but see this script's own module docstring first: regeneration does")
    lines.append("NOT preserve manually-filled-in test results.")
    lines.append("")
    lines.append(f"**Dynamic download** marks the {dynamic_download_count} sites that also have a matching file in")
    lines.append("`background/preformatters/` — these exercise the citation-download retry path")
    lines.append("(`background_interaction.js`'s `validateCitationDownload()`, checklist item 18) in")
    lines.append(f"addition to plain extraction, so are higher-value/higher-risk to check than the")
    lines.append(f"{len(extraction_only)} extraction-only sites ({', '.join('`' + n + '`' for n in extraction_only)}).")
    lines.append("")
    lines.append("## How to test a row")
    lines.append("")
    lines.append("1. Load the unpacked extension (post-migration state) in Chrome.")
    lines.append("2. Visit a representative URL matched by that site's `scheme`/`top` entry in")
    lines.append("   `urlSpecificAdjusterList.json` — the **Site hint** column is a rough, ")
    lines.append("   auto-extracted starting point (a fragment of the matching regex), not a")
    lines.append("   guaranteed working URL; some are blank where the JSON's nesting made this hard")
    lines.append("   to extract automatically (e.g. `springer`, `wiley`, `pubmed`, `oreilly` — these")
    lines.append("   are well-known enough domains to find manually).")
    lines.append("3. Trigger the popup (Alt+C) and confirm the extracted bibliographic fields look")
    lines.append("   correct. For **Dynamic download** = yes rows, also confirm the citation-download")
    lines.append("   attempt succeeds (or fails gracefully with the expected permission-prompt UI, per")
    lines.append("   the Nature/Springer case already verified in `MIGRATION.md`).")
    lines.append("4. Update the row below: status, date, URL tested, and any notes — especially for")
    lines.append("   any failure, since that's exactly what this matrix exists to catch.")
    lines.append("")
    lines.append("Status legend: ⬜ untested · ✅ pass · ❌ fail (see Notes) · ⚠️ partial/unclear (see Notes)")
    lines.append("")
    lines.append("| Site (prefselector) | Site hint | Dynamic download | Status | Date | URL tested | Notes |")
    lines.append("|---|---|---|---|---|---|---|")

    tested_count = 0
    for name in names:
        hint = clean_hint(sites[name])
        hint_disp = hint if hint else "*(see note above)*"
        dyn = "yes" if name in preformatter_files else "no"
        if name in PRE_TESTED:
            date, url, note = PRE_TESTED[name]
            status = "✅"
            tested_count += 1
        else:
            date, url, note = "", "", ""
            status = "⬜"
        lines.append(f"| {name} | {hint_disp} | {dyn} | {status} | {date} | {url} | {note} |")

    lines.append("")
    lines.append(f"<!-- {tested_count}/{len(names)} tested as of {TODAY} -->")
    lines.append("")

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Wrote {OUTPUT_PATH}: {len(names)} sites, {dynamic_download_count} with dynamic download, {tested_count} pre-marked tested")


if __name__ == "__main__":
    main()
