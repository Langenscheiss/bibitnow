#!/usr/bin/env python3
"""
One-time MV3 migration helper: converts charTable.xml and journalAbbrevs.xml
into plain JSON, since the Chrome MV3 service worker background context has
no DOMParser available to parse XML into a queryable Document at runtime
(unlike the MV2 background page, which used XMLHttpRequest + responseXML).

Uses Python's standard-library xml.etree.ElementTree -- a mature, spec-
compliant XML parser, not a hand-rolled one -- so the conversion can be
re-run and diffed against the committed *.json output to verify fidelity.

Usage: python3 convert_xml_to_json.py
(Run from this directory, or any directory -- paths below are relative to
this script's own location.)
"""

import json
import os
import xml.etree.ElementTree as ET

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def convert_char_table():
    src = os.path.join(SCRIPT_DIR, "charTable.xml")
    dst = os.path.join(SCRIPT_DIR, "charTable.json")

    tree = ET.parse(src)
    root = tree.getroot()

    table = {}
    for char_el in root.findall("character"):
        char_id = char_el.get("id")
        latex_el = char_el.find("latex")
        mathlatex_el = char_el.find("mathlatex")
        abbrev_el = char_el.find("abbrev")

        table[char_id] = {
            "mode": char_el.get("mode"),
            "type": char_el.get("type"),
            "latex": latex_el.text if latex_el is not None else None,
            "mathlatex": mathlatex_el.text if mathlatex_el is not None else None,
            "abbrev": abbrev_el.text if abbrev_el is not None else None,
        }

    with open(dst, "w", encoding="utf-8") as f:
        json.dump(table, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")

    print(f"charTable.xml -> charTable.json: {len(table)} entries")


def convert_journal_abbrevs():
    src = os.path.join(SCRIPT_DIR, "journalAbbrevs.xml")
    dst = os.path.join(SCRIPT_DIR, "journalAbbrevs.json")

    tree = ET.parse(src)
    root = tree.getroot()

    letters = {}
    total_journals = 0
    for letter_el in root.findall("letter"):
        letter_id = letter_el.get("id")
        journals = []
        for journal_el in letter_el.findall("journal"):
            journals.append({
                "ident": journal_el.get("ident"),
                "abbrev": journal_el.get("abbrev"),
            })
        letters[letter_id] = journals
        total_journals += len(journals)

    with open(dst, "w", encoding="utf-8") as f:
        json.dump(letters, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")

    print(f"journalAbbrevs.xml -> journalAbbrevs.json: {len(letters)} letter groups, {total_journals} journals")


if __name__ == "__main__":
    convert_char_table()
    convert_journal_abbrevs()
