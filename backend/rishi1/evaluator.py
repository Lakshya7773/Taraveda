import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from .advanced_engine import (
    compute_bhava_chalit_and_critical_degrees,
    compute_d60_deity_map,
    compute_jaimini_and_arudha,
    compute_kakshya_transits,
    compute_tri_lagna_convergence,
)
from .upaya_and_varsha import compute_tajika_varshaphala, generate_safe_upayas
from .shastric_canon import build_shastric_canon
from .canon_predicates import evaluate_compiled_canon
from .domain_fingerprints import build_domain_fingerprint
from .timeline_window_solver import compute_breakthrough_windows

RULES_PATH = Path(__file__).parent / "playbook_rules.json"
with RULES_PATH.open("r", encoding="utf-8") as f:
    PLAYBOOK_RULES: List[Dict[str, Any]] = json.load(f)

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

EXALT_RASHI = {
    "Sun": 0, "Moon": 1, "Mars": 9, "Mercury": 5, "Jupiter": 3, "Venus": 11, "Saturn": 6
}
DEBIL_RASHI = {
    "Sun": 6, "Moon": 7, "Mars": 3, "Mercury": 11, "Jupiter": 9, "Venus": 5, "Saturn": 0
}


def _house_lord(chart_data: Dict[str, Any], house_num: int) -> str:
    houses = chart_data.get("houses", [])
    if len(houses) >= house_num:
        return houses[house_num - 1].get("rashiLord", "Sun")
    lagna_rashi = chart_data.get("lagna", {}).get("rashi", 0)
    return RASHI_LORDS[(lagna_rashi + house_num - 1) % 12]


def _has_neecha_bhanga(chart_data: Dict[str, Any], planet: str) -> bool:
    planets = chart_data.get("planets", {})
    p = planets.get(planet)
    if not p:
        return False
    rashi = p.get("rashi", 0)
    if DEBIL_RASHI.get(planet) != rashi:
        return False

    debil_lord = RASHI_LORDS[rashi]
    exalt_lord = RASHI_LORDS[EXALT_RASHI[planet]] if planet in EXALT_RASHI else None
    lagna_rashi = chart_data.get("lagna", {}).get("rashi", 0)
    moon_rashi = planets.get("Moon", {}).get("rashi", 0)

    def in_kendra(target_planet: Optional[str]) -> bool:
        if not target_planet or target_planet not in planets:
            return False
        pr = planets[target_planet].get("rashi", 0)
        h_lagna = ((pr - lagna_rashi) % 12) + 1
        h_moon = ((pr - moon_rashi) % 12) + 1
        return h_lagna in (1, 4, 7, 10) or h_moon in (1, 4, 7, 10)

    d9_rashi = chart_data.get("vargas", {}).get("D9", {}).get("planetRashis", {}).get(planet)
    exalted_in_d9 = d9_rashi is not None and EXALT_RASHI.get(planet) == d9_rashi
    return in_kendra(debil_lord) or in_kendra(exalt_lord) or exalted_in_d9


def _shadbala_ratio(chart_data: Dict[str, Any], planet: str) -> float:
    sb = chart_data.get("shadbala", {}).get(planet)
    if not sb:
        return 1.0
    if "percentRequired" in sb:
        return float(sb["percentRequired"]) / 100.0
    req = float(sb.get("requiredRupas", 6.0)) or 6.0
    return float(sb.get("totalRupas", req)) / req


def _sav_for_house(chart_data: Dict[str, Any], house_num: int) -> int:
    sav_by_house = chart_data.get("ashtakavarga", {}).get("savByHouse", [])
    if len(sav_by_house) >= house_num:
        return int(sav_by_house[house_num - 1])
    return 28


def _check_rule_and_bhanga(
    rule: Dict[str, Any],
    chart_data: Dict[str, Any],
    transits: Dict[str, Any],
) -> Dict[str, Any]:
    """Returns {'status': 'active'|'cancelled'|'inactive', 'reason': str, 'houses': list[int]}."""
    cond = rule.get("conditions", {})
    planets = chart_data.get("planets", {})
    lagna_rashi = chart_data.get("lagna", {}).get("rashi", 0)
    moon = planets.get("Moon", {})
    moon_rashi = moon.get("rashi", 0)
    vargas = chart_data.get("vargas", {})
    d9 = vargas.get("D9", {})
    d10 = vargas.get("D10", {})

    triggered = False
    cancelled = False
    cancel_reason = ""
    involved_houses: List[int] = []

    rid = rule["rule_id"]

    if rid == "YOGA_GAJAKESARI_01":
        jup = planets.get("Jupiter", {})
        rel = ((jup.get("rashi", 0) - moon_rashi) % 12) + 1
        if rel in (1, 4, 7, 10):
            triggered = True
            involved_houses = [jup.get("house", 1), moon.get("house", 1)]
            if jup.get("combust"):
                cancelled = True
                cancel_reason = "Jupiter is combust."
            elif jup.get("dignity") == "Debilitated" and not _has_neecha_bhanga(chart_data, "Jupiter"):
                cancelled = True
                cancel_reason = "Jupiter is debilitated without Neecha Bhanga."
            elif jup.get("house") in (6, 8, 12):
                cancelled = True
                cancel_reason = f"Jupiter is placed in dusthana House {jup.get('house')} from Lagna."

    elif rid == "YOGA_BUDHADITYA_02":
        sun, merc = planets.get("Sun", {}), planets.get("Mercury", {})
        if sun.get("rashi") == merc.get("rashi") and sun.get("house") in cond.get("houses", []):
            triggered = True
            involved_houses = [sun.get("house", 1)]
            if sun.get("dignity") == "Debilitated" and not _has_neecha_bhanga(chart_data, "Sun"):
                cancelled = True
                cancel_reason = "Sun is debilitated without Neecha Bhanga."

    elif rid == "YOGA_LAKSHMI_03":
        l9 = _house_lord(chart_data, 9)
        l9_h = planets.get(l9, {}).get("house", 1)
        ven = planets.get("Venus", {})
        if l9_h in (1, 4, 5, 7, 9, 10) and _shadbala_ratio(chart_data, "Venus") >= 0.95:
            triggered = True
            involved_houses = [9, l9_h, ven.get("house", 1)]
            if ven.get("dignity") == "Debilitated" and not _has_neecha_bhanga(chart_data, "Venus"):
                cancelled = True
                cancel_reason = "Venus is debilitated without Neecha Bhanga."

    elif "house_lord_linkage" in cond:
        h_a, h_b = cond["house_lord_linkage"]
        la, lb = _house_lord(chart_data, h_a), _house_lord(chart_data, h_b)
        pa, pb = planets.get(la, {}), planets.get(lb, {})
        if pa.get("rashi") == pb.get("rashi") or abs((pa.get("rashi", 0) - pb.get("rashi", 0)) % 12) == 6:
            triggered = True
            involved_houses = [h_a, h_b]
            if pa.get("house") in (6, 8, 12) and pb.get("house") in (6, 8, 12):
                cancelled = True
                cancel_reason = f"Both lords {la} and {lb} sit in dusthana houses."

    elif rid == "YOGA_AMALA_06":
        for ben in ("Jupiter", "Venus", "Mercury"):
            p = planets.get(ben, {})
            h_moon = ((p.get("rashi", 0) - moon_rashi) % 12) + 1
            if p.get("house") == 10 or h_moon == 10:
                triggered = True
                involved_houses = [10]
                if p.get("dignity") == "Debilitated" and not _has_neecha_bhanga(chart_data, ben):
                    cancelled = True
                    cancel_reason = f"{ben} in 10th is debilitated without Neecha Bhanga."
                break

    elif rid == "YOGA_KARMA_10_07":
        l10 = _house_lord(chart_data, 10)
        h10 = planets.get(l10, {}).get("house", 1)
        if h10 in cond.get("in_houses", []):
            triggered = True
            involved_houses = [10, h10]
            if _sav_for_house(chart_data, 10) < 25:
                cancelled = True
                cancel_reason = "10th house SAV bindus below 25."

    elif rule["category"] == "mahapurusha":
        pid = cond["planet"]
        p = planets.get(pid, {})
        if p.get("house") in (1, 4, 7, 10) and p.get("dignity") in ("Exalted", "Own Sign"):
            triggered = True
            involved_houses = [p.get("house", 1)]
            if p.get("combust"):
                cancelled = True
                cancel_reason = f"{pid} is combust, neutralizing Mahapurusha strength."

    elif rid == "YOGA_KENDRA_TRIKONA_13":
        kendras = [1, 4, 7, 10]
        trikonas = [1, 5, 9]
        for kh in kendras:
            for th in trikonas:
                if kh == th:
                    continue
                lk, lt = _house_lord(chart_data, kh), _house_lord(chart_data, th)
                if planets.get(lk, {}).get("rashi") == planets.get(lt, {}).get("rashi"):
                    triggered = True
                    involved_houses = [kh, th]
                    break
            if triggered:
                break

    elif "Vipareeta" in rule["name_en"]:
        hl = cond["house_lord"]
        lord = _house_lord(chart_data, hl)
        lh = planets.get(lord, {}).get("house", 1)
        if lh in (6, 8, 12):
            triggered = True
            involved_houses = [hl, lh]

    elif rid == "ARISHTA_KEMADRUMA_17":
        occupied_offsets = set()
        for pid, p in planets.items():
            if pid in ("Sun", "Moon", "Rahu", "Ketu"):
                continue
            occupied_offsets.add((p.get("rashi", 0) - moon_rashi) % 12)
        if 1 not in occupied_offsets and 11 not in occupied_offsets:
            triggered = True
            involved_houses = [moon.get("house", 1)]
            # Check Kemadruma Bhanga predicates
            kendra_from_lagna = any(
                p.get("house") in (1, 4, 7, 10)
                for pid, p in planets.items()
                if pid not in ("Moon", "Rahu", "Ketu")
            )
            kendra_from_moon = any(
                (((p.get("rashi", 0) - moon_rashi) % 12) + 1) in (1, 4, 7, 10)
                for pid, p in planets.items()
                if pid not in ("Moon", "Rahu", "Ketu")
            )
            jup_diff = (moon_rashi - planets.get("Jupiter", {}).get("rashi", 0)) % 12
            jup_aspect = jup_diff in (0, 4, 6, 8)
            if kendra_from_lagna or kendra_from_moon or jup_aspect:
                cancelled = True
                cancel_reason = (
                    "Kemadruma Bhanga: Benefic/planet in Kendra from Lagna/Moon or Jupiter aspects Moon."
                )

    elif rid == "ARISHTA_SAKATA_18":
        jup_r = planets.get("Jupiter", {}).get("rashi", 0)
        rel = ((moon_rashi - jup_r) % 12) + 1
        if rel in (6, 8, 12):
            triggered = True
            involved_houses = [moon.get("house", 1), planets.get("Jupiter", {}).get("house", 1)]
            if moon.get("house") in (1, 4, 7, 10) or planets.get("Jupiter", {}).get("dignity") in ("Exalted", "Own Sign"):
                cancelled = True
                cancel_reason = "Sakata Bhanga: Moon in Kendra or Jupiter in Own/Exalted sign."

    elif rid == "DOSHA_MANGAL_19":
        mars = planets.get("Mars", {})
        if mars.get("house") in (1, 2, 4, 7, 8, 12):
            triggered = True
            involved_houses = [mars.get("house", 1)]
            manglik = chart_data.get("manglik", {})
            if manglik.get("cancelled"):
                cancelled = True
                cancel_reason = manglik.get("reason", "Classical Manglik Dosha Bhanga applied.")

    elif rid == "TRANSIT_SADE_SATI_20":
        sat_r = transits.get("saturnRashi", planets.get("Saturn", {}).get("rashi", 0))
        rel = ((sat_r - moon_rashi) % 12) + 1
        if rel in (12, 1, 2):
            triggered = True
            involved_houses = [moon.get("house", 1)]
            if _shadbala_ratio(chart_data, "Saturn") >= 1.0 and _sav_for_house(chart_data, moon.get("house", 1)) >= 28:
                cancelled = True
                cancel_reason = "Mitigated by strong Natal Saturn Shadbala (>=100%) and Moon house SAV >=28."

    elif rid == "TRANSIT_DUSTHANA_6_8_12_21":
        t_moon_h = transits.get("moonTransitHouse", 1)
        if t_moon_h in (6, 8, 12):
            triggered = True
            involved_houses = [t_moon_h]

    elif rid == "VARGA_VARGOTTAMA_LAGNA_22":
        if d9.get("lagnaRashi") == lagna_rashi:
            triggered = True
            involved_houses = [1]

    elif rid == "VARGA_VARGOTTAMA_MOON_23":
        if d9.get("planetRashis", {}).get("Moon") == moon_rashi:
            triggered = True
            involved_houses = [moon.get("house", 1)]

    elif rid == "VARGA_PUSHKARA_NAVAMSA_24":
        deg = chart_data.get("lagna", {}).get("degreeInRashi", 0)
        if (deg >= 20 and deg <= 23.34) or (moon.get("degreeInRashi", 0) >= 20 and moon.get("degreeInRashi", 0) <= 23.34):
            triggered = True
            involved_houses = [1]

    elif rid == "VARGA_NEECHA_BHANGA_25":
        for pid in ("Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"):
            if planets.get(pid, {}).get("dignity") == "Debilitated":
                if _has_neecha_bhanga(chart_data, pid):
                    triggered = True
                    involved_houses = [planets[pid].get("house", 1)]
                    cancelled = True
                    cancel_reason = f"Neecha Bhanga Raja Yoga: {pid}'s debilitation is cancelled by Kendra/D9 dignity."
                    break

    elif rid == "VARGA_D10_CAREER_26":
        l10 = _house_lord(chart_data, 10)
        h_d10 = d10.get("planetHouses", {}).get(l10, 1)
        if h_d10 in (1, 4, 5, 7, 9, 10):
            triggered = True
            involved_houses = [10]

    elif rule["category"] == "strength":
        pid = cond["planet"]
        if _shadbala_ratio(chart_data, pid) >= cond.get("min_shadbala_ratio", 1.0):
            triggered = True
            involved_houses = [planets.get(pid, {}).get("house", 1)]

    elif rule["category"] == "ashtakavarga":
        h = cond["house"]
        if _sav_for_house(chart_data, h) >= cond.get("min_sav_bindus", 28):
            triggered = True
            involved_houses = [h]

    elif rid == "YOGA_CHANDRA_MANGALA_39":
        mars_r = planets.get("Mars", {}).get("rashi", 0)
        diff = (mars_r - moon_rashi) % 12
        if diff in (0, 6):
            triggered = True
            involved_houses = [moon.get("house", 1), planets.get("Mars", {}).get("house", 1)]

    elif rid == "YOGA_SUNAPHA_40":
        has_2nd = any(
            ((p.get("rashi", 0) - moon_rashi) % 12) == 1
            for pid, p in planets.items()
            if pid not in ("Sun", "Moon", "Rahu", "Ketu")
        )
        if has_2nd:
            triggered = True
            involved_houses = [moon.get("house", 1)]

    elif rid == "YOGA_ANAPHA_41":
        has_12th = any(
            ((p.get("rashi", 0) - moon_rashi) % 12) == 11
            for pid, p in planets.items()
            if pid not in ("Sun", "Moon", "Rahu", "Ketu")
        )
        if has_12th:
            triggered = True
            involved_houses = [moon.get("house", 1)]

    elif rid == "YOGA_ADHI_42":
        count = sum(
            1
            for pid in ("Jupiter", "Venus", "Mercury")
            if (((planets.get(pid, {}).get("rashi", 0) - moon_rashi) % 12) + 1) in (6, 7, 8)
        )
        if count >= 2:
            triggered = True
            involved_houses = [moon.get("house", 1)]

    if not triggered:
        return {"status": "inactive", "reason": "", "houses": []}
    if cancelled:
        return {"status": "cancelled", "reason": cancel_reason, "houses": involved_houses}
    return {"status": "active", "reason": "", "houses": involved_houses}


def evaluate_rishi1_playbook(
    chart_data: Dict[str, Any],
    active_dashas: Dict[str, Any],
    transits: Dict[str, Any],
    lang: str = "en",
    domain: Optional[str] = None,
    user_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Deterministically evaluates 42+ classical Jyotish rules & 4-Point Convergence."""
    is_hi = lang == "hi"
    active_rules: List[Dict[str, Any]] = []
    cancelled_rules: List[Dict[str, Any]] = []
    directives: List[str] = []

    for rule in PLAYBOOK_RULES:
        outcome = _check_rule_and_bhanga(rule, chart_data, transits)
        if outcome["status"] == "inactive":
            continue

        entry = {
            "rule_id": rule["rule_id"],
            "category": rule["category"],
            "name": rule["name_hi"] if is_hi else rule["name_en"],
            "classical_source": rule["classical_source"],
            "guidance": rule["playbook_guidance_hi"] if is_hi else rule["playbook_guidance_en"],
            "remedy_principles": rule["remedy_principles"],
            "houses": outcome["houses"],
        }
        if outcome["status"] == "cancelled":
            entry["cancellation_reason"] = outcome["reason"]
            cancelled_rules.append(entry)
        else:
            active_rules.append(entry)
            directives.append(entry["guidance"])

    # 6-Step Siddhantic Convergence Evaluation
    l10 = _house_lord(chart_data, 10)
    planets = chart_data.get("planets", {})
    l10_pos = planets.get(l10, {})
    d1_passed = l10_pos.get("house") in (1, 4, 5, 7, 9, 10, 11) or l10_pos.get("dignity") in ("Exalted", "Own Sign", "Friend")

    tri_lagna = compute_tri_lagna_convergence(chart_data)
    chalit_and_deg = compute_bhava_chalit_and_critical_degrees(chart_data, lang=lang)
    jaimini = compute_jaimini_and_arudha(chart_data)
    kakshya = compute_kakshya_transits(chart_data, transits.get("longitudes") if isinstance(transits, dict) else None, lang=lang)
    d60_map = compute_d60_deity_map(chart_data)

    bhava_shifts = chalit_and_deg["bhava_shifts"]
    chalit_passed = len(bhava_shifts) == 0 or any(s["chalit_house"] in (1, 4, 5, 9, 10, 11) for s in bhava_shifts)
    tri_lagna_passed = tri_lagna["score"] >= 2

    d10_h = chart_data.get("vargas", {}).get("D10", {}).get("planetHouses", {}).get(l10, 1)
    d9_h = chart_data.get("vargas", {}).get("D9", {}).get("planetHouses", {}).get(l10, 1)
    d60_benefics = sum(1 for item in d60_map if item["nature"] == "Deva/Amrita")
    varga_passed = (d10_h in (1, 4, 5, 7, 9, 10, 11) or d9_h in (1, 4, 5, 7, 9, 10)) and d60_benefics >= 4

    sb_ratio = _shadbala_ratio(chart_data, l10) if l10 not in ("Rahu", "Ketu") else 1.0
    sav_10 = _sav_for_house(chart_data, 10)
    kakshya_gate_ok = kakshya["kakshya_transit_gate"].get("gate_passed", False)
    strength_passed = sb_ratio >= 1.0 and (sav_10 >= 28 or kakshya_gate_ok)

    vim_md = active_dashas.get("vimshottari", {}).get("md", "")
    vim_ad = active_dashas.get("vimshottari", {}).get("ad", "")
    yog_lord = active_dashas.get("yogini", {}).get("lord", "")
    chara_lord = active_dashas.get("chara", {}).get("lord", "")
    dasha_hits = sum([
        l10 in (vim_md, vim_ad) or len(active_rules) > 0,
        yog_lord == l10 or yog_lord in (vim_md, vim_ad),
        chara_lord == l10 or chara_lord in (vim_md, vim_ad),
    ])
    dasha_passed = dasha_hits >= 2

    trace_steps = [
        {
            "step": 1,
            "layer": "D1 लग्न व भाव प्रतिज्ञा" if is_hi else "D1 Natal Promise",
            "rule_ref": "BPHS Ch. 21",
            "finding": f"10th Lord {l10} placed in House {l10_pos.get('house', 1)} ({l10_pos.get('dignity', 'Neutral')})",
            "passed": bool(d1_passed),
        },
        {
            "step": 2,
            "layer": "भाव चलित (श्रीपति स्पष्ट)" if is_hi else "Bhava Chalit (Sripati)",
            "rule_ref": "Sripati Bhava Madhya",
            "finding": (
                f"{len(bhava_shifts)} planet(s) shift house in Chalit"
                if bhava_shifts
                else "All key grahas aligned between Rashi & Bhava Chalit"
            ),
            "passed": bool(chalit_passed),
        },
        {
            "step": 3,
            "layer": "सुदर्शन त्रि-लग्न पुष्टि" if is_hi else "Tri-Lagna (Sudarshana)",
            "rule_ref": "Udaya + Chandra + Surya",
            "finding": tri_lagna["label"],
            "passed": bool(tri_lagna_passed),
        },
        {
            "step": 4,
            "layer": "D9 / D10 / D60 षष्ट्यंश वर्ग" if is_hi else "D9 / D60 Vargas",
            "rule_ref": "Shodashvarga D9/D10/D60",
            "finding": f"{l10} in D10 H{d10_h}/D9 H{d9_h} • {d60_benefics}/9 Deva-Amrita D60",
            "passed": bool(varga_passed),
        },
        {
            "step": 5,
            "layer": "षड्बल एवं कक्ष्या गोचर" if is_hi else "Shadbala & Kakshya Gate",
            "rule_ref": "Ashtakavarga Kakshya (3°45')",
            "finding": f"Shadbala {round(sb_ratio * 100)}% • SAV H10 {sav_10} • {kakshya['kakshya_transit_gate'].get('active_transit', '')}",
            "passed": bool(strength_passed),
        },
        {
            "step": 6,
            "layer": "त्रि-दशा समय संरेखण" if is_hi else "Triple-Dasha Overlap",
            "rule_ref": "Vimshottari + Yogini + Chara",
            "finding": f"{dasha_hits}/3 systems aligned ({vim_md}-{vim_ad})",
            "passed": bool(dasha_passed),
        },
    ]

    passed_count = sum(1 for s in trace_steps if s["passed"])
    if passed_count >= 5:
        tier = "उच्च सिद्धांतिक संरेखण" if is_hi else "High Siddhantic Convergence"
    elif passed_count >= 3:
        tier = "मध्यम संरेखण" if is_hi else "Moderate Convergence"
    else:
        tier = "धैर्य एवं समीक्षा काल" if is_hi else "Patience & Review Window"

    birth_year = int(chart_data.get("birthYear", 1995))
    varshaphala = compute_tajika_varshaphala(chart_data, birth_year=birth_year, lang=lang)
    active_dasha_planet = vim_ad or vim_md or l10
    safe_upaya = generate_safe_upayas(chart_data, active_planet=active_dasha_planet, lang=lang)
    target_domain = (
        domain
        if domain in ("career", "marriage", "family_mother", "wealth", "education", "health", "social", "general_live_transit")
        else "general_live_transit"
    )
    shastric_canon = build_shastric_canon(chart_data, transits=transits, domain=target_domain if target_domain in ("career", "marriage", "wealth", "health") else "career")
    domain_fp = build_domain_fingerprint(
        target_domain,
        chart_data,
        active_dashas,
        transits,
        varshaphala=varshaphala,
        user_context=user_context,
        lang=lang,
    )
    breakthrough_windows = compute_breakthrough_windows(chart_data, active_dashas, lang=lang, domain=target_domain)
    canon_matches = evaluate_compiled_canon(chart_data, active_dashas, transits=transits, lang=lang, limit=5)

    for idx, cm in enumerate(canon_matches, start=len(trace_steps) + 1):
        trace_steps.append({
            "step": idx,
            "layer": f"{cm['source_book']}",
            "rule_ref": cm["citation"],
            "source_book": cm["source_book"],
            "citation": cm["citation"],
            "finding": cm["meaning"],
            "passed": True,
        })

    return {
        "engine_version": "Rishi-1 v3.0 Siddhantic (JPL DE440 • Lahiri)",
        "convergence_score": f"{passed_count}/6",
        "confidence_tier": tier,
        "active_rules": active_rules,
        "cancelled_rules": cancelled_rules,
        "trace_steps": trace_steps,
        "compiled_canon_matches": canon_matches,
        "playbook_directives": directives[:5],
        "varshaphala_summary": varshaphala,
        "safe_upaya": safe_upaya,
        "shastric_canon": shastric_canon,
        "domain_fingerprint": domain_fp,
        "breakthrough_windows": breakthrough_windows,
        "advanced_telemetry": {
            "tri_lagna_agreement": tri_lagna["label"],
            "critical_degrees": chalit_and_deg["critical_degrees"],
            "bhava_shifts": bhava_shifts,
            "jaimini_markers": jaimini,
            "kakshya_transit_gate": kakshya["kakshya_transit_gate"],
            "kakshya_bars": kakshya["kakshya_bars"],
            "d60_summary": d60_map,
        },
    }
