from typing import Any, Dict, List, Optional

MANGLIK_HOUSES_NORTH = {1, 2, 4, 7, 8, 12}
MANGLIK_HOUSES_SOUTH = {1, 4, 7, 8, 12}

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

PLANET_FRIENDS: Dict[str, set] = {
    "Sun": {"Moon", "Mars", "Jupiter"},
    "Moon": {"Sun", "Mercury"},
    "Mars": {"Sun", "Moon", "Jupiter"},
    "Mercury": {"Sun", "Venus"},
    "Jupiter": {"Sun", "Moon", "Mars"},
    "Venus": {"Mercury", "Saturn"},
    "Saturn": {"Mercury", "Venus"},
}


def _house_from_rashi(ref_rashi: int, target_rashi: int) -> int:
    return ((target_rashi - ref_rashi) % 12) + 1


def _chalit_house_for_mars(chart_data: Dict[str, Any], mars_rashi_house: int) -> int:
    mars = chart_data.get("planets", {}).get("Mars", {})
    if "chalitHouse" in mars:
        return int(mars["chalitHouse"])
    houses = chart_data.get("houses", [])
    mars_lon = mars.get("siderealLon")
    if mars_lon is not None and len(houses) == 12:
        cusp_mids = [h.get("cuspLon", h.get("cuspMid")) for h in houses]
        if all(c is not None for c in cusp_mids):
            best_h = mars_rashi_house
            best_diff = 999.0
            for idx, cm in enumerate(cusp_mids):
                diff = abs(((float(mars_lon) - float(cm) + 180.0) % 360.0) - 180.0)
                if diff < best_diff:
                    best_diff = diff
                    best_h = idx + 1
            return best_h
    return mars_rashi_house


def evaluate_mangal_dosha(
    chart_data: Dict[str, Any],
    partner_chart_data: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """
    Evaluates Mangal Dosha across Udaya Lagna, Bhava Chalit, Chandra Lagna, and Shukra Lagna.
    Distinguishes North (H2 included) vs South (1,4,7,8,12) conventions, detects borderline Lagna
    degrees (0-2 deg or 28-30 deg), and separates Raw Traditional Status from Classical Parihara.
    """
    planets = chart_data.get("planets", {})
    lagna = chart_data.get("lagna", {})
    lagna_rashi = int(lagna.get("rashi", 0))
    lagna_deg = float(lagna.get("degInSign", lagna.get("degreeInSign", lagna.get("degreeInRashi", 15.0))))

    mars = planets.get("Mars", {})
    mars_rashi = int(mars.get("rashi", 0))
    moon_rashi = int(planets.get("Moon", {}).get("rashi", lagna_rashi))
    venus_rashi = int(planets.get("Venus", {}).get("rashi", lagna_rashi))

    h_lagna = int(mars.get("house", _house_from_rashi(lagna_rashi, mars_rashi)))
    h_chalit = _chalit_house_for_mars(chart_data, h_lagna)
    h_chandra = _house_from_rashi(moon_rashi, mars_rashi)
    h_shukra = _house_from_rashi(venus_rashi, mars_rashi)

    refs = [
        ("Udaya Lagna", h_lagna),
        ("Bhava Chalit", h_chalit),
        ("Chandra Lagna", h_chandra),
        ("Shukra Lagna", h_shukra),
    ]

    triggered_from: List[str] = []
    regional_variants: List[str] = []
    ref_summary: List[Dict[str, Any]] = []

    for label, h_num in refs:
        is_north = h_num in MANGLIK_HOUSES_NORTH
        is_south = h_num in MANGLIK_HOUSES_SOUTH
        if is_north:
            triggered_from.append(f"{label} (House {h_num})")
        if is_north and not is_south:
            regional_variants.append(
                f"{label} House 2: Manglik in North Indian convention; non-Manglik in South Indian convention."
            )
        ref_summary.append({
            "reference": label,
            "house": h_num,
            "manglik_north": is_north,
            "manglik_south": is_south,
        })

    raw_manglik = len(triggered_from) > 0

    # Borderline Lagna check (0°00'-2°00' or 28°00'-30°00')
    borderline_alert: Optional[str] = None
    if lagna_deg <= 2.0 or lagna_deg >= 28.0:
        borderline_alert = (
            f"लग्न अंश ({lagna_deg:.2f}°) संधि के निकट है — जन्म समय में कुछ मिनट के अंतर से भाव संख्या बदल सकती है।"
            if lang == "hi"
            else f"Borderline Lagna ({lagna_deg:.2f}°): slight birth-time variance shifts the Lagna house count."
        )

    # Classical Parihara (Cancellation) checks
    parihara_reasons: List[str] = []
    if raw_manglik:
        if mars_rashi in (0, 7):  # Aries / Scorpio
            rname = "Aries" if mars_rashi == 0 else "Scorpio"
            parihara_reasons.append(f"Mars in own sign ({rname}) — BPHS exemption")
        elif mars_rashi == 9:  # Capricorn
            parihara_reasons.append("Mars exalted in Capricorn — classical Parihara")

        jup_rashi = planets.get("Jupiter", {}).get("rashi")
        if jup_rashi is not None:
            jup_diff = ((mars_rashi - int(jup_rashi)) % 12) + 1
            if jup_diff in (1, 5, 7, 9):
                parihara_reasons.append("Benefic Jupiter conjunction/aspect on Mars neutralizes Dosha")

        if h_lagna == 2 and mars_rashi in (2, 5):  # Gemini/Virgo 2nd house exemption
            parihara_reasons.append("Mars in Gemini/Virgo 2nd house — classical North Indian exemption")

        if partner_chart_data is not None:
            p_res = evaluate_mangal_dosha(partner_chart_data, partner_chart_data=None, lang=lang)
            if p_res["raw_manglik"]:
                parihara_reasons.append("Mutual Manglik cancellation between both partners")

    if not raw_manglik:
        effective_level = "None"
    elif len(parihara_reasons) > 0:
        effective_level = "Low / Cancelled"
    elif len(triggered_from) >= 2:
        effective_level = "High"
    else:
        effective_level = "Moderate"

    if raw_manglik and parihara_reasons:
        note_en = (
            f"Traditional Kundlis classify this chart as Manglik via {', '.join(triggered_from)}; "
            "classical Parihara rules neutralize negative effects."
        )
        note_hi = (
            f"पारंपरिक कुंडली में {', '.join(triggered_from)} के कारण मांगलिक योग बनता है, "
            "किंतु शास्त्रीय परिहार नियमों से दोष शांत होता है।"
        )
    elif raw_manglik:
        note_en = (
            f"Traditional Kundlis classify this chart as Manglik via {', '.join(triggered_from)}. "
            "Compare partner Manglik symmetry or practice calm communication Upayas."
        )
        note_hi = (
            f"पारंपरिक कुंडली में {', '.join(triggered_from)} से मांगलिक योग सक्रिय है। "
            "सहयोगी की कुंडली से मिलान एवं शांत संवाद का अभ्यास करें।"
        )
    else:
        note_en = "Non-Manglik across all 4 references (Udaya, Bhava Chalit, Chandra, and Shukra)."
        note_hi = "चारों आधारों (लग्न, भाव चलित, चंद्र एवं शुक्र) से कुंडली अमांगलिक है।"

    return {
        "raw_manglik": raw_manglik,
        "triggered_from": triggered_from,
        "effective_dosha_level": effective_level,
        "parihara_reasons": parihara_reasons,
        "regional_variants": regional_variants,
        "borderline_lagna_alert": borderline_alert,
        "references": ref_summary,
        "traditional_pandit_note_en": note_en,
        "traditional_pandit_note_hi": note_hi,
    }


def check_nadi_and_bhakoot_parihara(
    rashi1: int,
    nak1: int,
    pada1: int,
    nadi1: str,
    rashi2: int,
    nak2: int,
    pada2: int,
    nadi2: str,
) -> Dict[str, Any]:
    """Explicitly checks Nadi Dosha Parihara and Bhakoot Dosha Parihara."""
    lord1 = RASHI_LORDS[rashi1 % 12]
    lord2 = RASHI_LORDS[rashi2 % 12]
    friendly_lords = (
        lord1 == lord2
        or lord2 in PLANET_FRIENDS.get(lord1, set())
        or lord1 in PLANET_FRIENDS.get(lord2, set())
    )

    # Nadi check (max 8)
    nadi_parihara_reason: Optional[str] = None
    if nadi1 != nadi2:
        nadi_score = 8
        nadi_parihara = False
    else:
        if rashi1 == rashi2 and nak1 != nak2:
            nadi_score = 8
            nadi_parihara = True
            nadi_parihara_reason = "Same Rashi, different Nakshatras — Nadi Dosha Parihara"
        elif nak1 == nak2 and pada1 != pada2:
            nadi_score = 8
            nadi_parihara = True
            nadi_parihara_reason = "Same Nakshatra, different Padas — Nadi Dosha Parihara"
        elif friendly_lords:
            nadi_score = 8
            nadi_parihara = True
            nadi_parihara_reason = f"Friendly Rashi lords ({lord1}/{lord2}) — Nadi Parihara"
        else:
            nadi_score = 0
            nadi_parihara = False

    # Bhakoot check (max 7)
    diff = ((rashi2 - rashi1) % 12) + 1
    bhakoot_dosha = diff in (2, 12, 5, 9, 6, 8)
    bhakoot_parihara_reason: Optional[str] = None
    if not bhakoot_dosha:
        bhakoot_score = 7
        bhakoot_parihara = False
    elif friendly_lords:
        bhakoot_score = 7
        bhakoot_parihara = True
        bhakoot_parihara_reason = f"Same/friendly Rashi lords ({lord1}/{lord2}) cancel Bhakoot Dosha"
    else:
        bhakoot_score = 0
        bhakoot_parihara = False

    return {
        "nadi_score": nadi_score,
        "nadi_parihara": nadi_parihara,
        "nadi_parihara_reason": nadi_parihara_reason,
        "bhakoot_score": bhakoot_score,
        "bhakoot_parihara": bhakoot_parihara,
        "bhakoot_parihara_reason": bhakoot_parihara_reason,
    }
