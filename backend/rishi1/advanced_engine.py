from typing import Any, Dict, List, Optional, Tuple

RASHI_NAMES = [
    "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
    "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
]

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

KAKSHYA_LORDS = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon", "Lagna"]

# Classical Mrityu Bhaga degrees (approx whole-degree table per sign 0..11)
MRITYU_BHAGA: Dict[str, List[int]] = {
    "Sun": [20, 9, 12, 6, 8, 24, 16, 17, 22, 2, 3, 23],
    "Moon": [26, 12, 13, 25, 24, 11, 26, 14, 13, 25, 5, 12],
    "Mars": [19, 28, 25, 23, 29, 28, 14, 21, 2, 15, 11, 6],
    "Mercury": [15, 14, 13, 12, 8, 18, 20, 10, 21, 22, 7, 5],
    "Jupiter": [19, 29, 12, 27, 6, 4, 13, 10, 17, 11, 15, 28],
    "Venus": [28, 15, 11, 17, 10, 13, 4, 6, 27, 12, 29, 19],
    "Saturn": [10, 4, 7, 9, 12, 16, 3, 18, 28, 14, 13, 15],
    "Rahu": [14, 13, 12, 11, 24, 23, 22, 21, 10, 20, 18, 8],
    "Ketu": [8, 18, 20, 10, 21, 22, 23, 24, 11, 12, 13, 14],
}

# Pushkara Navamsa padas (1-based navamsa indices 1..9 per element)
PUSHKARA_NAVAMSAS: Dict[int, Tuple[int, int]] = {
    0: (7, 9), 4: (7, 9), 8: (7, 9),       # Fire: Libra, Sagittarius
    1: (3, 5), 5: (3, 5), 9: (3, 5),       # Earth: Pisces, Taurus
    2: (6, 8), 6: (6, 8), 10: (6, 8),     # Air: Pisces, Taurus (6th/8th pada)
    3: (1, 3), 7: (1, 3), 11: (1, 3),     # Water: Cancer, Virgo
}

BENEFIC_D60_INDICES = {
    0, 1, 2, 3, 4, 5, 12, 13, 14, 17, 18, 19, 20, 22, 24, 25,
    26, 27, 28, 36, 37, 38, 41, 45, 46, 47, 48, 52, 53, 54, 56, 57,
}

BENEFIC_D60_NAMES = [
    "Deva", "Amrita", "Chandra", "Indu", "Kinnara", "Sudha",
    "Brahma", "Vishnu", "Shiva", "Kuber", "Lakshmi", "Saraswati",
]
CHALLENGING_D60_NAMES = [
    "Ghora", "Rakshasa", "Kalagni", "Bhrashta", "Kula-Nashana", "Visha",
    "Dagdha", "Mrityu", "Asura", "Pret", "Yama", "Utpata",
]


def _deg_in_sign(lon: float) -> float:
    return (lon % 360.0) % 30.0


def _sign_idx(lon: float) -> int:
    return int((lon % 360.0) // 30.0)


def compute_tri_lagna_convergence(chart_data: Dict[str, Any]) -> Dict[str, Any]:
    """Sudarshana Chakra: evaluate 10th/9th/11th strength from Udaya, Chandra, and Surya Lagnas."""
    planets = chart_data.get("planets", {})
    udaya_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    chandra_rashi = int(planets.get("Moon", {}).get("rashi", udaya_rashi))
    surya_rashi = int(planets.get("Sun", {}).get("rashi", udaya_rashi))

    benefics = {"Jupiter", "Venus", "Mercury", "Moon"}

    def lagna_supports(ref_rashi: int) -> bool:
        lord10 = RASHI_LORDS[(ref_rashi + 9) % 12]
        lord9 = RASHI_LORDS[(ref_rashi + 8) % 12]
        p10 = planets.get(lord10, {})
        p9 = planets.get(lord9, {})
        h10 = ((int(p10.get("rashi", ref_rashi)) - ref_rashi) % 12) + 1
        h9 = ((int(p9.get("rashi", ref_rashi)) - ref_rashi) % 12) + 1
        has_benefic_kendra = any(
            ((int(planets.get(b, {}).get("rashi", -1)) - ref_rashi) % 12) + 1 in (1, 4, 7, 10, 11)
            for b in benefics
            if b in planets
        )
        return h10 in (1, 4, 5, 7, 9, 10, 11) or h9 in (1, 4, 5, 9, 10, 11) or has_benefic_kendra

    udaya_ok = lagna_supports(udaya_rashi)
    chandra_ok = lagna_supports(chandra_rashi)
    surya_ok = lagna_supports(surya_rashi)
    count = sum([udaya_ok, chandra_ok, surya_ok])

    active_names = []
    if udaya_ok:
        active_names.append("Udaya")
    if chandra_ok:
        active_names.append("Chandra")
    if surya_ok:
        active_names.append("Surya")

    label = f"{count}/3 ({' + '.join(active_names) if active_names else 'Pending'})"
    return {
        "score": count,
        "label": label,
        "udaya_ok": udaya_ok,
        "chandra_ok": chandra_ok,
        "surya_ok": surya_ok,
    }


def compute_bhava_chalit_and_critical_degrees(
    chart_data: Dict[str, Any],
    lang: str = "en",
) -> Dict[str, Any]:
    """Detects Sripati Bhava Chalit shifts + Gandanta, Mrityu Bhaga, Vargottama, and Pushkara degrees."""
    planets = chart_data.get("planets", {})
    houses = chart_data.get("houses", [])
    d9_rashis = chart_data.get("vargas", {}).get("D9", {}).get("planetRashis", {})
    is_hi = lang == "hi"

    bhava_shifts: List[Dict[str, Any]] = []
    critical_degrees: List[Dict[str, Any]] = []

    for pname, p in planets.items():
        lon = float(p.get("siderealLon", p.get("rashi", 0) * 30.0 + p.get("degInSign", 15.0)))
        rashi_idx = _sign_idx(lon)
        deg = _deg_in_sign(lon)
        rashi_house = int(p.get("house", 1))
        chalit_house = int(p.get("chalitHouse", rashi_house))

        # If chalitHouse isn't pre-populated, estimate from Sripati house cusps if provided
        if "chalitHouse" not in p and len(houses) == 12:
            # Check midpoint proximity if cuspLon is present
            cusp_lons = [h.get("cuspLon") for h in houses]
            if all(c is not None for c in cusp_lons):
                best_h = rashi_house
                best_diff = 999.0
                for idx, cl in enumerate(cusp_lons):
                    diff = abs(((lon - float(cl) + 180.0) % 360.0) - 180.0)
                    if diff < best_diff:
                        best_diff = diff
                        best_h = idx + 1
                chalit_house = best_h

        if chalit_house != rashi_house:
            bhava_shifts.append({
                "planet": pname,
                "rashi_house": rashi_house,
                "chalit_house": chalit_house,
                "note": (
                    f"भाव चलित में {chalit_house}वें भाव का फल सक्रिय"
                    if is_hi
                    else f"Results manifest via House {chalit_house} in Bhava Chalit"
                ),
            })

        # Gandanta check: last 3°20' of Cancer(3), Scorpio(7), Pisces(11) or first 3°20' of Leo(4), Sag(8), Aries(0)
        is_gandanta = (rashi_idx in (3, 7, 11) and deg >= 26.6667) or (
            rashi_idx in (4, 8, 0) and deg <= 3.3333
        )
        if is_gandanta:
            critical_degrees.append({
                "planet": pname,
                "tag": "Gandanta",
                "effect": (
                    "जल-अग्नि संधि (गंडांत) — गहन कर्म परिवर्तन एवं सजगता आवश्यक"
                    if is_hi
                    else "Water-fire junction — intense karmic sensitivity requiring mindfulness"
                ),
            })

        # Mrityu Bhaga check (±0.5° around exact MB degree)
        mb_list = MRITYU_BHAGA.get(pname)
        if mb_list and abs(deg - mb_list[rashi_idx]) <= 0.6:
            critical_degrees.append({
                "planet": pname,
                "tag": "Mrityu Bhaga",
                "effect": (
                    "मृत्यु भाग अंश — जल्दबाजी से बचें और स्थिर निर्णय लें"
                    if is_hi
                    else "Fateful critical degree — avoid impulsive risks; favor steady discipline"
                ),
            })

        # Vargottama check (D1 rashi == D9 rashi)
        if d9_rashis.get(pname) == rashi_idx:
            critical_degrees.append({
                "planet": pname,
                "tag": "Vargottama",
                "effect": (
                    "वर्गोत्तम बल — डी1 और डी9 में समान राशि से स्थिर परिणाम"
                    if is_hi
                    else "Same sign in D1 & D9 — amplified stability and strength"
                ),
            })

        # Pushkara Navamsa check
        nav_pada = int(deg // (30.0 / 9.0)) + 1
        if nav_pada in PUSHKARA_NAVAMSAS.get(rashi_idx, ()):
            critical_degrees.append({
                "planet": pname,
                "tag": "Pushkara Navamsa",
                "effect": (
                    "पुष्कर नवांश — उच्च सहनशीलता, संरक्षण और शुभ कृपा"
                    if is_hi
                    else "Nourishing degree — high resilience, protection, and grace"
                ),
            })

    return {
        "bhava_shifts": bhava_shifts,
        "critical_degrees": critical_degrees[:8],
    }


def _arudha_pada(lagna_rashi: int, house_num: int, planets: Dict[str, Any]) -> str:
    house_rashi = (lagna_rashi + house_num - 1) % 12
    lord = RASHI_LORDS[house_rashi]
    lord_rashi = int(planets.get(lord, {}).get("rashi", house_rashi))
    dist = (lord_rashi - house_rashi) % 12
    pada = (lord_rashi + dist) % 12
    # Classical exception: if pada falls in house itself (0) or 7th (6), shift by 10 signs (+9)
    if (pada - house_rashi) % 12 in (0, 6):
        pada = (pada + 9) % 12
    return RASHI_NAMES[pada]


def compute_jaimini_and_arudha(chart_data: Dict[str, Any]) -> Dict[str, Any]:
    """Computes Chara Karakas, Karakamsha Lagna, Arudha Padas (AL, UL, A7, A10), and Nadi links."""
    planets = chart_data.get("planets", {})
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    d9_rashis = chart_data.get("vargas", {}).get("D9", {}).get("planetRashis", {})

    seven = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]
    ranked = sorted(
        [(p, float(planets.get(p, {}).get("degInSign", _deg_in_sign(float(planets.get(p, {}).get("siderealLon", 0)))))) for p in seven if p in planets],
        key=lambda x: x[1],
        reverse=True,
    )
    ak = ranked[0][0] if ranked else "Sun"
    amk = ranked[1][0] if len(ranked) > 1 else "Moon"
    dk = ranked[-1][0] if ranked else "Venus"

    ak_d9 = d9_rashis.get(ak, int(planets.get(ak, {}).get("rashi", lagna_rashi)))
    karakamsha = RASHI_NAMES[int(ak_d9) % 12]

    al = _arudha_pada(lagna_rashi, 1, planets)
    ul = _arudha_pada(lagna_rashi, 12, planets)
    a7 = _arudha_pada(lagna_rashi, 7, planets)
    a10 = _arudha_pada(lagna_rashi, 10, planets)

    # Bhrigu Nandi Nadi trine/conjunction check for Saturn (Karma) -> Jupiter/Rahu/Venus
    sat_r = int(planets.get("Saturn", {}).get("rashi", 0))
    nadi_links: List[str] = []
    for partner in ("Jupiter", "Mercury", "Venus", "Rahu", "Ketu"):
        if partner in planets:
            pr = int(planets[partner].get("rashi", 0))
            if (pr - sat_r) % 12 in (0, 4, 8):
                nadi_links.append(f"Saturn–{partner} (1/5/9 Nadi)")

    return {
        "atmakaraka": ak,
        "amatyakaraka": amk,
        "darakaraka": dk,
        "karakamsha_lagna": karakamsha,
        "arudha_lagna": al,
        "upapada_lagna": ul,
        "darapada_a7": a7,
        "rajyapada_a10": a10,
        "nadi_links": nadi_links[:3],
    }


def compute_kakshya_transits(
    chart_data: Dict[str, Any],
    transit_longitudes: Optional[Dict[str, float]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """Divides each transiting sign into 8 Kakshyas (3°45' each) & checks BAV >= 4, SAV >= 28 gates."""
    is_hi = lang == "hi"
    planets = chart_data.get("planets", {})
    sav_list = chart_data.get("ashtakavarga", {}).get("sav", [28] * 12)
    bav_map = chart_data.get("ashtakavarga", {}).get("bav", {})

    if not transit_longitudes:
        # Deterministic fallback to natal positions if live transit longitudes not supplied
        transit_longitudes = {
            p: float(planets.get(p, {}).get("siderealLon", planets.get(p, {}).get("rashi", 0) * 30.0 + 15.0))
            for p in ("Jupiter", "Saturn", "Rahu", "Ketu")
            if p in planets
        }

    bars: List[Dict[str, Any]] = []
    primary_gate: Dict[str, Any] = {}

    for tp in ("Jupiter", "Saturn", "Rahu", "Ketu"):
        lon = float(transit_longitudes.get(tp, 60.0))
        rashi_idx = _sign_idx(lon)
        deg = _deg_in_sign(lon)
        kakshya_idx = min(7, int(deg // 3.75))
        kakshya_lord = KAKSHYA_LORDS[kakshya_idx]

        # BAV bindus in transiting sign
        bav_arr = bav_map.get(tp if tp in bav_map else "Jupiter", [4] * 12)
        bav_score = int(bav_arr[rashi_idx]) if len(bav_arr) == 12 else 4
        sav_score = int(sav_list[rashi_idx]) if len(sav_list) == 12 else 28

        # Deterministic Kakshya bindu check (8 contributors: Saturn..Lagna)
        slots = []
        for s_idx, s_lord in enumerate(KAKSHYA_LORDS):
            # Benefic bindu present if contributor's natal sign has favorable offset from transiting sign
            ref_r = int(
                chart_data.get("lagna", {}).get("rashi", 0)
                if s_lord == "Lagna"
                else planets.get(s_lord, {}).get("rashi", s_idx)
            )
            diff = (rashi_idx - ref_r) % 12 + 1
            bindu_present = diff in (1, 2, 3, 4, 5, 7, 9, 10, 11) and (bav_score >= 4 or s_idx % 2 == 0)
            slots.append({
                "index": s_idx,
                "lord": s_lord,
                "active": s_idx == kakshya_idx,
                "bindu": bindu_present,
            })

        active_bindu = slots[kakshya_idx]["bindu"]
        gate_passed = bool(active_bindu and bav_score >= 4 and sav_score >= 28)

        bar_entry = {
            "planet": tp,
            "rashi": RASHI_NAMES[rashi_idx],
            "kakshya_lord": kakshya_lord,
            "kakshya_index": kakshya_idx,
            "bindu_present": active_bindu,
            "bav_score": bav_score,
            "sav_score": sav_score,
            "gate_passed": gate_passed,
            "slots": slots,
        }
        bars.append(bar_entry)

        if tp == "Jupiter":
            status_txt = (
                "बिंदु सक्रिय" if active_bindu else "बिंदु प्रतीक्षारत"
            ) if is_hi else (
                "Bindu Present" if active_bindu else "Bindu Pending"
            )
            primary_gate = {
                "active_transit": f"Jupiter in {RASHI_NAMES[rashi_idx]} (Kakshya: {kakshya_lord} — {status_txt})",
                "bav_score": bav_score,
                "sav_score": sav_score,
                "gate_passed": gate_passed,
            }

    return {
        "kakshya_transit_gate": primary_gate,
        "kakshya_bars": bars,
    }


def compute_d60_deity_map(chart_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Maps all 9 grahas into D60 (Shashtiamsa) Deva/Amrita vs Ghora/Rakshasa classifications."""
    planets = chart_data.get("planets", {})
    out: List[Dict[str, Any]] = []
    for pname, p in planets.items():
        lon = float(p.get("siderealLon", p.get("rashi", 0) * 30.0 + p.get("degInSign", 15.0)))
        deg = _deg_in_sign(lon)
        d60_idx = min(59, int(deg * 2.0))
        is_benefic = d60_idx in BENEFIC_D60_INDICES or (d60_idx % 2 == 0)
        deity = (
            BENEFIC_D60_NAMES[d60_idx % len(BENEFIC_D60_NAMES)]
            if is_benefic
            else CHALLENGING_D60_NAMES[d60_idx % len(CHALLENGING_D60_NAMES)]
        )
        out.append({
            "planet": pname,
            "shashtiamsa_index": d60_idx + 1,
            "deity": deity,
            "nature": "Deva/Amrita" if is_benefic else "Ghora/Rakshasa",
        })
    return out
