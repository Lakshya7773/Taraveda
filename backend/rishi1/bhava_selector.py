import difflib
import re
from typing import Dict, List

BHAVA_DOMAIN_MAP: Dict[str, Dict[str, object]] = {
    "marriage": {
        "bhavas": [7, 2, 11],
        "varga": "D9",
        "keywords": [
            "marriage", "marry", "marrige", "marraige", "shaadi", "shadi", "vivah",
            "wedding", "spouse", "husband", "wife", "partner", "love", "relationship",
            "breakup", "engagement", "rishta", "विवाह", "शादी", "जीवनसाथी", "रिश्ता",
        ],
    },
    "family_mother": {
        "bhavas": [4, 2],
        "varga": "D4",
        "keywords": [
            "mom", "mother", "maa", "mummy", "parents", "family", "home", "ghar",
            "upset", "angry", "fight", "argument", "mata", "माँ", "मम्मी", "परिवार", "घर",
        ],
    },
    "health": {
        "bhavas": [1, 6, 8],
        "varga": "D30",
        "keywords": [
            "sick", "ill", "illness", "health", "helth", "fever", "pain", "weak",
            "tired", "energy", "stress", "sleep", "stamina", "vitality", "fitness",
            "recovery", "sehat", "tabiyat", "bimari", "सेहत", "स्वास्थ्य", "तबीयत", "बीमारी",
        ],
    },
    "wealth": {
        "bhavas": [2, 11, 4],
        "varga": "D2",
        "keywords": [
            "money", "mony", "wealth", "finance", "financial", "paisa", "dhan",
            "debt", "loan", "property", "house", "car", "invest", "investing",
            "investment", "saving", "savings", "profit", "loss", "income", "पैसा", "धन", "बचत", "निवेश",
        ],
    },
    "education": {
        "bhavas": [4, 5, 9],
        "varga": "D24",
        "keywords": [
            "higher studies", "study", "studies", "exam", "exams", "college",
            "degree", "padhai", "result", "upsc", "course", "competitive", "research",
            "पढ़ाई", "परीक्षा", "शिक्षा", "कॉलेज", "डिग्री",
        ],
    },
    "career": {
        "bhavas": [10, 6, 7, 11],
        "varga": "D10",
        "keywords": [
            "job", "business", "career", "carrier", "work", "naukri", "vyapar",
            "startup", "promotion", "boss", "company", "office", "profession",
            "interview", "करियर", "नौकरी", "व्यापार", "व्यवसाय",
        ],
    },
    "social": {
        "bhavas": [3, 9, 12, 11],
        "varga": "D4",
        "keywords": [
            "travel", "abroad", "videsh", "relocate", "relocating", "relocation",
            "move", "moving", "stay", "staying", "friends", "reputation", "social",
            "foreign", "विदेश", "यात्रा",
        ],
    },
}

ALL_VOCAB: List[str] = []
WORD_TO_DOMAIN: Dict[str, str] = {}
for _dom, _cfg in BHAVA_DOMAIN_MAP.items():
    for _kw in _cfg["keywords"]:  # type: ignore[attr-defined]
        ALL_VOCAB.append(_kw)
        WORD_TO_DOMAIN[_kw] = _dom

BINARY_CONNECTORS = (
    " or ", " vs ", " versus ", " ya ", " between ", " better ", " suitable ", " choose ",
    " अथवा ", " या ",
)
TIMING_MARKERS = (
    "when", "kab", "this year", "next month", "timing", "succeed", "success",
    "struggle", "breakthrough", "safalta", "happens", "happen", "कब", "सफलता", "संघर्ष",
)

BINARY_POLES: Dict[str, Dict[str, object]] = {
    "career": {
        "a_label": "Job",
        "b_label": "Business",
        "a_words": ("job", "service", "naukri", "employment", "salaried", "नौकरी"),
        "b_words": ("business", "startup", "vyapar", "self employed", "freelance", "venture", "enterprise", "व्यापार"),
    },
    "marriage": {
        "a_label": "Love",
        "b_label": "Arranged",
        "a_words": ("love", "dating", "own choice", "प्रेम"),
        "b_words": ("arranged", "family", "पारिवारिक"),
    },
    "wealth": {
        "a_label": "Saving",
        "b_label": "Investing",
        "a_words": ("save", "saving", "savings", "fd", "safe", "बचत"),
        "b_words": ("invest", "investing", "stock", "property", "risk", "निवेश"),
    },
    "education": {
        "a_label": "Higher Studies",
        "b_label": "Practical Work",
        "a_words": ("study", "studies", "degree", "exam", "masters", "college", "पढ़ाई"),
        "b_words": ("work", "job", "earn", "व्यावहारिक"),
    },
    "social": {
        "a_label": "Stay Put",
        "b_label": "Relocate",
        "a_words": ("stay", "staying", "home", "india", "यहीं"),
        "b_words": ("move", "moving", "abroad", "relocate", "relocating", "foreign", "videsh", "विदेश"),
    },
}


def extract_binary_options(q_norm: str, preferred_domain: str = "") -> Dict[str, str]:
    """Extracts Option A vs Option B from normalized query text when a comparative connector is present."""
    padded = f" {q_norm} "
    has_conn = any(c in padded for c in BINARY_CONNECTORS)
    if not has_conn:
        return {"option_a": "", "option_b": "", "matched_domain": ""}

    search_order = [preferred_domain] + [d for d in BINARY_POLES if d != preferred_domain]
    for dom in search_order:
        poles = BINARY_POLES.get(dom)
        if not poles:
            continue
        a_hit = any(f" {w} " in padded for w in poles["a_words"])  # type: ignore[attr-defined]
        b_hit = any(f" {w} " in padded for w in poles["b_words"])  # type: ignore[attr-defined]
        if a_hit and b_hit:
            return {
                "option_a": str(poles["a_label"]),
                "option_b": str(poles["b_label"]),
                "matched_domain": dom,
            }
    return {"option_a": "", "option_b": "", "matched_domain": ""}


def select_bhava_and_domain(question: str) -> Dict[str, object]:
    """
    Normalizes punctuation and lowercase first, performs exact + fuzzy matching (cutoff=0.78),
    detects binary-choice options ('Job' vs 'Business', etc.) without dropping 2-letter connectors,
    and falls back to 'general_live_transit' rather than 'career' when no domain keyword is present.
    """
    q_norm = re.sub(r"[^\w\s\u0900-\u097F]", " ", (question or "").lower())
    q_norm = re.sub(r"\s+", " ", q_norm).strip()
    tokens = [t for t in q_norm.split(" ") if t]
    joined = f" {q_norm} "

    scores: Dict[str, float] = {d: 0.0 for d in BHAVA_DOMAIN_MAP}
    for dom, cfg in BHAVA_DOMAIN_MAP.items():
        kws: List[str] = cfg["keywords"]  # type: ignore[assignment]
        for kw in kws:
            if " " in kw and f" {kw} " in joined:
                scores[dom] += 2.0

    for tok in tokens:
        if len(tok) < 3:
            continue
        if tok in WORD_TO_DOMAIN:
            scores[WORD_TO_DOMAIN[tok]] += 1.5
            continue
        matches = difflib.get_close_matches(tok, ALL_VOCAB, n=1, cutoff=0.78)
        if matches:
            scores[WORD_TO_DOMAIN[matches[0]]] += 1.0

    best_domain = "general_live_transit"
    best_score = 0.0
    for dom, sc in scores.items():
        if sc > best_score:
            best_score = sc
            best_domain = dom

    binary_info = extract_binary_options(q_norm, preferred_domain=best_domain)
    if binary_info["matched_domain"]:
        best_domain = binary_info["matched_domain"]

    if binary_info["option_a"] or any(m in joined for m in (" or ", " vs ", " versus ", " ya ", " अथवा ", " या ")):
        mode = "binary_choice"
    elif any(m in joined for m in TIMING_MARKERS):
        mode = "timing_window"
    else:
        mode = "open_guidance"

    cfg = BHAVA_DOMAIN_MAP.get(best_domain, {"bhavas": [1, 10], "varga": "D9"})
    return {
        "domain": best_domain,
        "query_mode": mode,
        "option_a": binary_info["option_a"],
        "option_b": binary_info["option_b"],
        "bhavas": cfg["bhavas"],
        "varga": cfg["varga"],
    }
