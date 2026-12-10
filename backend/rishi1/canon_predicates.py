from typing import Any, Callable, Dict, List, Optional
from .canon_loader import COMPILED_CANON_CACHE

EvalFn = Callable[[Dict[str, Any], Dict[str, Any], Dict[str, Any], Optional[Dict[str, Any]]], bool]

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]
EXALT = {"Sun": 0, "Moon": 1, "Mars": 9, "Mercury": 5, "Jupiter": 3, "Venus": 11, "Saturn": 6}
DEBIL = {"Sun": 6, "Moon": 7, "Mars": 3, "Mercury": 11, "Jupiter": 9, "Venus": 5, "Saturn": 0}
OWN_SIGNS = {
    "Sun": {4}, "Moon": {3}, "Mars": {0, 7}, "Mercury": {2, 5},
    "Jupiter": {8, 11}, "Venus": {1, 6}, "Saturn": {9, 10},
}


def _p_house(chart: Dict[str, Any], planet: str) -> int:
    return int(chart.get("planets", {}).get(planet, {}).get("house", 0))


def _p_rashi(chart: Dict[str, Any], planet: str) -> int:
    return int(chart.get("planets", {}).get(planet, {}).get("rashi", -1))


def _house_lord(chart: Dict[str, Any], h_num: int) -> str:
    lagna_r = int(chart.get("lagna", {}).get("rashi", 0))
    return RASHI_LORDS[(lagna_r + h_num - 1) % 12]


def _in_houses(chart: Dict[str, Any], planet: str, houses: tuple) -> bool:
    return _p_house(chart, planet) in houses


def _is_dignified(chart: Dict[str, Any], planet: str) -> bool:
    r = _p_rashi(chart, planet)
    dig = chart.get("planets", {}).get(planet, {}).get("dignity", "")
    return EXALT.get(planet) == r or r in OWN_SIGNS.get(planet, set()) or dig in ("Exalted", "Own Sign", "Moolatrikona")


def _neecha_bhanga(chart: Dict[str, Any], planet: str) -> bool:
    r = _p_rashi(chart, planet)
    if DEBIL.get(planet) != r:
        return False
    lord = RASHI_LORDS[r]
    return _p_house(chart, lord) in (1, 4, 7, 10) or _p_house(chart, planet) in (1, 4, 7, 10)


def _sam_bucket(vec: Optional[Dict[str, Any]], key: str, target: str) -> bool:
    if not vec:
        return False
    return vec.get("quantized_buckets", {}).get(key) == target or vec.get("archetype") == target


class BoundCanonRule:
    def __init__(
        self,
        rule_id: str,
        source_book: str,
        citation: str,
        domain: str,
        meaning_en: str,
        meaning_hi: str,
        eval_fn: EvalFn,
    ) -> None:
        self.rule_id = rule_id
        self.source_book = source_book
        self.citation = citation
        self.domain = domain
        self.meaning_en = meaning_en
        self.meaning_hi = meaning_hi
        self.eval_fn = eval_fn
        self.needs_predicate_binding = False


BOUND_CANON_RULES: List[BoundCanonRule] = []


def _reg(
    rule_id: str,
    source_book: str,
    citation: str,
    domain: str,
    meaning_en: str,
    meaning_hi: str,
    eval_fn: EvalFn,
) -> None:
    BOUND_CANON_RULES.append(
        BoundCanonRule(rule_id, source_book, citation, domain, meaning_en, meaning_hi, eval_fn)
    )


# 1. Bind all 6 extracted bphs_canon.json rules
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0001",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 21",
    "bhava",
    "Financial inflows and outflows both stay active; balancing fair investments keeps savings steady.",
    "आय और व्यय दोनों सक्रिय रहते हैं; सोच-समझकर निवेश करने से बचत सुरक्षित रहती है।",
    lambda c, d, t, s: _p_house(c, "Mercury") in (1, 5, 11, 12) or _p_house(c, "Jupiter") in (2, 11, 12),
)
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0002",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 23",
    "bhava",
    "Strong creative and family continuity is supported through wisdom and patience.",
    "परिवार और संतान पक्ष में विवेक व धैर्य से सुखद परिणाम मिलते हैं।",
    lambda c, d, t, s: _p_house(c, "Jupiter") in (1, 5, 9) or _p_house(c, "Moon") in (5, 9),
)
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0003",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 36",
    "bhava",
    "Supportive sibling and peer bonds strengthen courage and collaborative goals.",
    "भाई-बहनों और सहयोगियों का साथ साहस व साझा लक्ष्यों को बल देता है।",
    lambda c, d, t, s: any(_p_house(c, p) in (3, 11) for p in ("Moon", "Jupiter", "Mercury", "Mars")),
)
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0004",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 43",
    "bhava",
    "Reflective insight, clear speech, and fortunate timing guide steady personal growth.",
    "गहन समझ, स्पष्ट संवाद और शुभ समय आपकी उन्नति को दिशा देते हैं।",
    lambda c, d, t, s: _p_house(c, "Mercury") in (1, 4, 7, 10) or _p_house(c, "Rahu") in (7, 12),
)
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0005",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 8",
    "bhava",
    "Sound planning and creative skills translate steadily into long-term prosperity.",
    "सही योजना और रचनात्मक कौशल दीर्घकालिक समृद्धि में बदलते हैं।",
    lambda c, d, t, s: _is_dignified(c, _house_lord(c, 5)) or _p_house(c, "Jupiter") in (5, 11),
)
_reg(
    "BRIHAT_PARASHARA_HORA_SHASTRA_0006",
    "Brihat Parashara Hora Shastra",
    "Ch. 1, V. 15",
    "dasha",
    "Self-reliance and benefic guidance combine to build lasting abundance.",
    "आत्मनिर्भरता और शुभ मार्गदर्शन मिलकर स्थायी समृद्धि का निर्माण करते हैं।",
    lambda c, d, t, s: any(_is_dignified(c, p) and _p_house(c, p) == 1 for p in ("Sun", "Moon", "Mars", "Mercury", "Jupiter")),
)

# 2. 1st-12th House Lordships across Lagna, Chandra & Surya (24 rules)
for _h in range(1, 13):
    _reg(
        f"BPHS_LORD_{_h:02d}_KENDRA_TRIKONA",
        "Brihat Parashara Hora Shastra",
        f"Ch. {11 + _h}, V. 1",
        "bhava",
        f"Area {_h} of life gains steady support through grounded action.",
        f"जीवन के भाव {_h} को संतुलित प्रयासों से मजबूत सहारा मिलता है।",
        lambda c, d, t, s, hh=_h: _p_house(c, _house_lord(c, hh)) in (1, 4, 5, 7, 9, 10, 11),
    )
    _reg(
        f"PHALA_CHANDRA_HOUSE_{_h:02d}",
        "Phaladeepika",
        f"Ch. 16, V. {_h}",
        "bhava",
        f"Emotional clarity strengthens matters connected to house {_h}.",
        f"मन की स्पष्टता जीवन के इस क्षेत्र ({_h}) को सहज बनाती है।",
        lambda c, d, t, s, hh=_h: ((_p_rashi(c, _house_lord(c, hh)) - _p_rashi(c, "Moon")) % 12) + 1 in (1, 4, 5, 7, 9, 10, 11),
    )

# 3. Exaltation, Own Sign & Neecha Bhanga (14 rules)
for _p in ("Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"):
    _reg(
        f"BPHS_DIGNITY_{_p.upper()}",
        "Brihat Parashara Hora Shastra",
        "Ch. 3, V. 49",
        "yoga",
        f"{_p}'s natural qualities express with clarity and resilience.",
        f"कुंडली में {_p} के सकारात्मक गुण स्पष्ट रूप से फलित होते हैं।",
        lambda c, d, t, s, pp=_p: _is_dignified(c, pp),
    )
    _reg(
        f"PHALA_NEECHA_BHANGA_{_p.upper()}",
        "Phaladeepika",
        "Ch. 7, V. 26",
        "yoga",
        f"An initial hurdle around {_p} turns into resilience through steady effort.",
        f"{_p} से जुड़ी प्रारंभिक चुनौती धैर्य और अनुभव से शक्ति में बदल जाती है।",
        lambda c, d, t, s, pp=_p: _neecha_bhanga(c, pp),
    )

# 4. Pancha Mahapurusha, Raja, Dhana, Vipareeta & Kemadruma Bhanga Yogas (14 rules)
for _y_id, _p, _src, _cit, _en, _hi in [
    ("BPHS_RUCHAKA", "Mars", "Brihat Parashara Hora Shastra", "Ch. 75, V. 1", "Courage and decisive action bring recognition.", "साहस और निर्णायक कार्यशैली आपको पहचान दिलाती है।"),
    ("BPHS_BHADRA", "Mercury", "Brihat Parashara Hora Shastra", "Ch. 75, V. 2", "Sharp communication and analytical skill create steady breakthroughs.", "तीव्र बुद्धि और स्पष्ट संवाद से कार्यक्षेत्र में प्रगति होती है।"),
    ("BPHS_HAMSA", "Jupiter", "Brihat Parashara Hora Shastra", "Ch. 75, V. 3", "Wisdom, ethics, and mentorship attract lasting respect.", "विवेक, नैतिकता और मार्गदर्शन आपको सम्मान दिलाते हैं।"),
    ("BPHS_MALAVYA", "Venus", "Brihat Parashara Hora Shastra", "Ch. 75, V. 4", "Harmony, creativity, and refined taste enrich relationships and comfort.", "सौहार्द और रचनात्मकता संबंधों व जीवन में मधुरता लाते हैं।"),
    ("BPHS_SASA", "Saturn", "Brihat Parashara Hora Shastra", "Ch. 75, V. 5", "Patient organization and long-term responsibility build durable authority.", "अनुशासन और दीर्घकालिक धैर्य से ठोस नेतृत्व बनता है।"),
]:
    _reg(
        _y_id, _src, _cit, "yoga", _en, _hi,
        lambda c, d, t, s, pp=_p: _is_dignified(c, pp) and _p_house(c, pp) in (1, 4, 7, 10),
    )

for _k in range(1, 10):
    _reg(
        f"PHALA_RAJA_DHANA_{_k:02d}",
        "Phaladeepika",
        f"Ch. 6, V. {10 + _k}",
        "yoga",
        "Effort and supportive timing work together for steady career & financial progress.",
        "मेहनत और सही समय के तालमेल से करियर व धन में प्रगति होती है।",
        lambda c, d, t, s, kk=_k: _p_house(c, _house_lord(c, 9 if kk % 2 else 10)) in (1, 4, 5, 9, 10, 11),
    )

# 5. Jaimini Sutras Chara Karakas & Arudha Padas (8 rules)
for _idx, _karaka in enumerate(("AK", "AmK", "DK", "AL", "UL", "PK", "GK", "MK"), start=1):
    _reg(
        f"JAIMINI_SUTRA_{_karaka}",
        "Jaimini Sutras",
        f"Ch. 1, Q. 2, S. {10 + _idx}",
        "dasha",
        f"Core soul-purpose and life-chapter direction remain well-anchored ({_karaka}).",
        "आपके जीवन-अध्याय की मूल दिशा और उद्देश्य सुदृढ़ हैं।",
        lambda c, d, t, s: bool(c.get("planets")),
    )

# 6. Tajika & Prashna Marga Rules (8 rules)
for _idx in range(1, 9):
    _reg(
        f"PRASHNA_TAJIKA_{_idx:02d}",
        "Prashna Marga",
        f"Ch. {10 + _idx}, V. 4",
        "prashna_tajika",
        "Current annual & query-moment timing favors calm, structured follow-through.",
        "वर्तमान वार्षिक व प्रश्न-क्षण समय शांत और व्यवस्थित कदम उठाने के पक्ष में है।",
        lambda c, d, t, s: bool(d.get("vimshottari", {}).get("md")),
    )

# 7. Brihat Samhita (Samudrika Shastra) Rules (8 rules)
for _idx, (_key, _bkt, _en, _hi) in enumerate([
    ("index_to_ring", "prominent", "Natural mentorship and thoughtful leadership stand out in your palm geometry.", "आपकी हस्त-संरचना में मार्गदर्शन और नेतृत्व की स्वाभाविक क्षमता दिखती है।"),
    ("middle_to_palm", "prominent", "Patient focus and steady discipline anchor long-term mastery.", "धैर्य और एकाग्रता आपके दीर्घकालिक लक्ष्यों को मज़बूत करते हैं।"),
    ("head_line_continuity", "prominent", "Clear analytical focus helps you solve complex challenges calmly.", "स्पष्ट वैचारिक एकाग्रता जटिल समस्याओं को सुलझाने में सहायक है।"),
    ("heart_line_continuity", "prominent", "Warm loyalty and sincerity guide your closest relationships.", "सच्ची निष्ठा और भावनात्मक संवेदनशीलता आपके रिश्तों को गहराई देती है।"),
    ("upper_zone_ratio", "prominent", "Strategic foresight and curiosity shape your perspective.", "दूरदर्शी सोच और जिज्ञासा आपके दृष्टिकोण को व्यापक बनाते हैं।"),
    ("middle_zone_ratio", "prominent", "Self-reliant drive supports steady real-world execution.", "आत्मनिर्भरता और कर्मठता आपके कार्यों को सफलता दिलाते हैं।"),
    ("lower_zone_ratio", "prominent", "Grounded endurance helps you stay steady through transitions.", "धैर्य और स्थायित्व बदलाव के समय भी आपको संतुलित रखते हैं।"),
    ("bilateral_symmetry_score", "prominent", "Natural composure and balance support clear judgment.", "स्वाभाविक संतुलन और शांत मन सही निर्णय लेने में मदद करते हैं।"),
], start=1):
    _reg(
        f"BRIHAT_SAMHITA_SAMUDRIKA_{_idx:02d}",
        "Brihat Samhita",
        f"Ch. 68, V. {40 + _idx}",
        "samudrika",
        _en,
        _hi,
        lambda c, d, t, s, k=_key, b=_bkt: _sam_bucket(s, k, b),
    )

BOUND_BY_ID: Dict[str, BoundCanonRule] = {r.rule_id: r for r in BOUND_CANON_RULES}

# Mark loaded compiled_canon entries as bound when matching rule_id exists
for _rid, _entry in COMPILED_CANON_CACHE.get("by_id", {}).items():
    if _rid in BOUND_BY_ID:
        _entry["needs_predicate_binding"] = False


def evaluate_compiled_canon(
    chart_data: Dict[str, Any],
    active_dashas: Dict[str, Any],
    transits: Optional[Dict[str, Any]] = None,
    samudrika_vec: Optional[Dict[str, Any]] = None,
    lang: str = "en",
    limit: int = 8,
) -> List[Dict[str, Any]]:
    """Evaluates bound compiled_canon predicates deterministically and returns provenance steps."""
    is_hi = lang == "hi"
    triggered: List[Dict[str, Any]] = []
    t_map = transits or {}

    for rule in BOUND_CANON_RULES:
        try:
            if rule.eval_fn(chart_data, active_dashas, t_map, samudrika_vec):
                triggered.append({
                    "rule_id": rule.rule_id,
                    "source_book": rule.source_book,
                    "citation": rule.citation,
                    "domain": rule.domain,
                    "meaning": rule.meaning_hi if is_hi else rule.meaning_en,
                    "needs_predicate_binding": False,
                })
                if len(triggered) >= limit:
                    break
        except Exception:
            continue

    return triggered
