import json
import re
from pathlib import Path
from typing import Any, Dict, List

COMPILED_DIR = Path(__file__).parent / "compiled_canon"
VALID_DOMAINS = ("bhava", "yoga", "dasha", "prashna_tajika", "samudrika")

ASTRO_TERMS_RE = re.compile(
    r"\b("
    r"Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu|"
    r"Surya|Sirya|Strya|Candr|Chandra|Mangal|Budh|Budha|Guru|Sukr|Shukra|Sani|Shani|"
    r"Lagn|Lagna|Bhava|Rasi|Rashi|Dasha|Dasa|Yoga|Drishti|Yuti|Kendra|Trikona|"
    r"Upa\s*Pad|Arudha|Karaka|Muntha|Prashna|Samudrika|Trivarga|Palm|Crease|"
    r"1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th|11th|12th|"
    r"Putr|Labh|Simh|Kark|Mesha|Vrishabha|Kanya|Tula|Vrischika|Dhanu|Makara|Kumbha|Meena"
    r")\b",
    re.IGNORECASE,
)


def is_valid_canon_entry(entry: Dict[str, Any]) -> bool:
    """Filters out noisy front-matter or table-of-contents entries."""
    raw = str(entry.get("raw_rule_text", ""))
    if len(raw.strip()) < 24:
        return False
    return bool(ASTRO_TERMS_RE.search(raw))


def load_compiled_canon() -> Dict[str, Any]:
    """Loads all compiled_canon/*.json once into an in-memory domain-indexed cache (< 2 ms lookup)."""
    by_domain: Dict[str, List[Dict[str, Any]]] = {d: [] for d in VALID_DOMAINS}
    by_id: Dict[str, Dict[str, Any]] = {}
    files_loaded: List[str] = []

    if COMPILED_DIR.exists():
        for path in sorted(COMPILED_DIR.glob("*.json")):
            with path.open("r", encoding="utf-8") as f:
                data = json.load(f)
            if not isinstance(data, list):
                raise ValueError(f"Expected JSON list in {path.name}")
            files_loaded.append(path.name)
            for item in data:
                if not isinstance(item, dict) or not is_valid_canon_entry(item):
                    continue
                domain = str(item.get("domain", "bhava")).lower()
                if domain not in by_domain:
                    domain = "bhava"
                norm_item = {
                    "rule_id": str(item.get("rule_id", "")),
                    "source_book": str(item.get("source_book", path.stem)).replace("_", " "),
                    "citation": str(item.get("citation", "Classical Canon")),
                    "domain": domain,
                    "raw_rule_text": str(item.get("raw_rule_text", "")),
                    "needs_predicate_binding": bool(item.get("needs_predicate_binding", True)),
                }
                by_domain[domain].append(norm_item)
                if norm_item["rule_id"]:
                    by_id[norm_item["rule_id"]] = norm_item

    return {
        "files_loaded": files_loaded,
        "by_domain": by_domain,
        "by_id": by_id,
    }


COMPILED_CANON_CACHE: Dict[str, Any] = load_compiled_canon()
