from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

DOMAIN_MAP: Dict[str, Dict[str, Any]] = {
    "career": {"house": 10, "karakas": ["Sun", "Saturn", "Mercury"], "lineage": ["BPHS Ch. 21", "Saravali"]},
    "marriage": {"house": 7, "karakas": ["Venus", "Jupiter"], "lineage": ["BPHS Ch. 18", "Brihat Jataka"]},
    "wealth": {"house": 2, "karakas": ["Jupiter"], "lineage": ["BPHS Ch. 13", "Phaladeepika"]},
    "health": {"house": 6, "karakas": ["Sun", "Mars"], "lineage": ["BPHS Ch. 17", "Saravali"]},
    "education": {"house": 5, "karakas": ["Mercury", "Jupiter"], "lineage": ["Uttara Kalamrita", "BPHS Ch. 16"]},
}

COMBUST_THRESHOLDS: Dict[str, float] = {
    "Moon": 12.0,
    "Mars": 17.0,
    "Mercury": 14.0,
    "Jupiter": 11.0,
    "Venus": 10.0,
    "Saturn": 15.0,
}

BALADI_ODD = ["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"]
BALADI_EVEN = ["Mrita", "Vriddha", "Yuva", "Kumara", "Bala"]

TARABALA_NAMES = [
    "Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhaka", "Naidhana", "Mitra", "Atimitra"
]


def _circular_dist(a: float, b: float) -> float:
    d = abs((a - b) % 360.0)
    return 360.0 - d if d > 180.0 else d


def _graha_aspects(planet: str, from_rashi: int) -> List[int]:
    targets = {(from_rashi + 6) % 12}  # 7th aspect for all
    if planet == "Mars":
        targets.update({(from_rashi + 3) % 12, (from_rashi + 7) % 12})
    elif planet == "Jupiter":
        targets.update({(from_rashi + 4) % 12, (from_rashi + 8) % 12})
    elif planet == "Saturn":
        targets.update({(from_rashi + 2) % 12, (from_rashi + 9) % 12})
    return sorted(targets)


def _jaimini_rashi_drishti(from_rashi: int) -> List[int]:
    # Movable (0,3,6,9) aspect Fixed except adjacent; Fixed (1,4,7,10) aspect Movable except adjacent; Dual (2,5,8,11) aspect each other
    mod = from_rashi % 3
    if mod == 0:
        return [r for r in (1, 4, 7, 10) if (r - from_rashi) % 12 != 1]
    if mod == 1:
        return [r for r in (0, 3, 6, 9) if (from_rashi - r) % 12 != 1]
    return [r for r in (2, 5, 8, 11) if r != from_rashi]


def evaluate_three_pillars(chart_data: Dict[str, Any], domain: str = "career") -> Dict[str, Any]:
    """Evaluates Bhava (occupancy + Graha/Rashi Drishti), Bhavesha (lord dignity + D9), and Karaka strength."""
    spec = DOMAIN_MAP.get(domain, DOMAIN_MAP["career"])
    house_num = spec["house"]
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    target_rashi = (lagna_rashi + house_num - 1) % 12
    lord = RASHI_LORDS[target_rashi]

    planets = chart_data.get("planets", {})
    benefics = {"Jupiter", "Venus", "Mercury", "Moon"}

    occupants = [
        p for p, info in planets.items()
        if int(info.get("house", ((int(info.get("rashi", 0)) - lagna_rashi) % 12) + 1)) == house_num
    ]
    graha_aspectors = [
        p for p, info in planets.items()
        if target_rashi in _graha_aspects(p, int(info.get("rashi", 0)))
    ]
    rashi_aspectors = [
        p for p, info in planets.items()
        if target_rashi in _jaimini_rashi_drishti(int(info.get("rashi", 0)))
    ]

    bhava_ok = any(p in benefics for p in occupants + graha_aspectors) or len(occupants) > 0

    lord_info = planets.get(lord, {})
    lord_dignity = lord_info.get("dignity", "Neutral")
    d9_rashi = chart_data.get("vargas", {}).get("D9", {}).get("planetRashis", {}).get(lord)
    d9_retained = d9_rashi is not None and int(d9_rashi) == int(lord_info.get("rashi", -1))
    bhavesha_ok = lord_dignity in ("Exalted", "Own Sign", "Moolatrikona", "Friend") or d9_retained

    primary_karaka = spec["karakas"][0]
    karaka_info = planets.get(primary_karaka, {})
    karaka_house = int(karaka_info.get("house", 1))
    karako_bhava_nashaya = karaka_house == house_num and domain in ("marriage", "wealth")
    karaka_sb = float(chart_data.get("shadbala", {}).get(primary_karaka, {}).get("percentRequired", 100.0))
    karaka_ok = (karaka_sb >= 95.0 or karaka_info.get("dignity") in ("Exalted", "Own Sign", "Friend")) and not karako_bhava_nashaya

    aligned = sum([bhava_ok, bhavesha_ok, karaka_ok])
    return {
        "domain": domain,
        "house": house_num,
        "bhava_ok": bhava_ok,
        "bhavesha": lord,
        "bhavesha_ok": bhavesha_ok,
        "karaka": primary_karaka,
        "karaka_ok": karaka_ok,
        "aligned_count": aligned,
        "graha_drishti": graha_aspectors,
        "rashi_drishti": rashi_aspectors,
        "karako_bhava_nashaya_triggered": karako_bhava_nashaya,
        "lineage": spec["lineage"],
    }


def evaluate_graha_avasthas(chart_data: Dict[str, Any]) -> Dict[str, Any]:
    """Computes Baladi Avastha, Vakri (Retrograde), Astangata (Combustion), and Graha Yuddha (War within 1 deg)."""
    planets = chart_data.get("planets", {})
    sun_lon = float(planets.get("Sun", {}).get("siderealLon", 0.0))

    entries: List[Dict[str, Any]] = []
    badges: List[str] = []

    tara_grahas = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"]
    war_pairs: List[str] = []
    for i in range(len(tara_grahas)):
        for j in range(i + 1, len(tara_grahas)):
            p1, p2 = tara_grahas[i], tara_grahas[j]
            if p1 in planets and p2 in planets:
                l1 = float(planets[p1].get("siderealLon", int(planets[p1].get("rashi", 0)) * 30.0 + float(planets[p1].get("degInSign", 15.0))))
                l2 = float(planets[p2].get("siderealLon", int(planets[p2].get("rashi", 0)) * 30.0 + float(planets[p2].get("degInSign", 15.0))))
                if _circular_dist(l1, l2) <= 1.0:
                    war_pairs.append(f"{p1}–{p2}")

    if war_pairs:
        badges.append(f"Graha Yuddha: {', '.join(war_pairs)}")

    for pname, info in planets.items():
        rashi = int(info.get("rashi", 0))
        deg = float(info.get("degInSign", 15.0))
        lon = float(info.get("siderealLon", rashi * 30.0 + deg))
        bracket = min(4, int(deg // 6.0))
        is_odd = (rashi % 2 == 0)  # 0=Aries is odd sign (1st)
        baladi = BALADI_ODD[bracket] if is_odd else BALADI_EVEN[bracket]

        vakri = bool(info.get("retrograde", False)) and pname not in ("Sun", "Moon", "Rahu", "Ketu")
        thresh = COMBUST_THRESHOLDS.get(pname)
        combust = bool(info.get("combust", False)) or (thresh is not None and pname in planets and _circular_dist(lon, sun_lon) <= thresh)

        if baladi == "Yuva" and pname in ("Jupiter", "Saturn", "Mercury", "Venus", "Sun"):
            badges.append(f"{pname}: Yuva Avastha • Full Strength")
        if vakri:
            badges.append(f"{pname}: Vakri (Inner Intensity)")
        if combust:
            badges.append(f"{pname}: Astangata (Combust)")

        entries.append({
            "planet": pname,
            "baladi_avastha": baladi,
            "vakri": vakri,
            "combust": combust,
            "in_graha_yuddha": any(pname in wp for wp in war_pairs),
        })

    return {
        "grahas": entries,
        "graha_yuddha_pairs": war_pairs,
        "badges": badges[:6],
    }


def evaluate_double_transit(
    chart_data: Dict[str, Any],
    transits: Optional[Dict[str, Any]] = None,
    target_house: int = 10,
) -> Dict[str, Any]:
    """Checks Guru-Shani Double Transit gate: simultaneous Jupiter & Saturn aspect/occupancy on target house/lord."""
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    target_rashi = (lagna_rashi + target_house - 1) % 12
    lord = RASHI_LORDS[target_rashi]
    lord_rashi = int(chart_data.get("planets", {}).get(lord, {}).get("rashi", target_rashi))

    t_lons = (transits or {}).get("longitudes", {})
    jup_r = int(t_lons["Jupiter"] // 30) % 12 if "Jupiter" in t_lons else int(chart_data.get("planets", {}).get("Jupiter", {}).get("rashi", 0))
    sat_r = int(t_lons["Saturn"] // 30) % 12 if "Saturn" in t_lons else int(chart_data.get("planets", {}).get("Saturn", {}).get("rashi", 0))

    jup_touches = {jup_r} | set(_graha_aspects("Jupiter", jup_r))
    sat_touches = {sat_r} | set(_graha_aspects("Saturn", sat_r))

    jup_active = target_rashi in jup_touches or lord_rashi in jup_touches
    sat_active = target_rashi in sat_touches or lord_rashi in sat_touches
    double_active = bool(jup_active and sat_active)

    return {
        "target_house": target_house,
        "jupiter_active": jup_active,
        "saturn_active": sat_active,
        "double_transit_active": double_active,
    }


def evaluate_tatkalik_prashna(
    chart_data: Dict[str, Any],
    query_utc_iso: Optional[str] = None,
) -> Dict[str, Any]:
    """Prashna Marga Tatkalik Overlay: computes query-moment IST Lagna & Moon Tarabala."""
    if query_utc_iso:
        dt = datetime.fromisoformat(query_utc_iso.replace("Z", "+00:00"))
    else:
        dt = datetime.now(timezone.utc)
    ist = dt + timedelta(hours=5, minutes=30)
    # Approximate Tatkalik Lagna from local IST hour (each 2h ~ 1 Rashi)
    tatkalik_rashi = int((ist.hour * 60 + ist.minute) // 120) % 12
    natal_moon_nak = int(chart_data.get("planets", {}).get("Moon", {}).get("nakshatraIndex", 0))
    # Deterministic transit nakshatra index for query day
    day_of_year = ist.timetuple().tm_yday
    query_nak = (day_of_year + ist.hour // 6) % 27
    tara_idx = ((query_nak - natal_moon_nak) % 9)
    tara_name = TARABALA_NAMES[tara_idx]
    favorable = tara_name in ("Sampat", "Kshema", "Sadhaka", "Mitra", "Atimitra")

    return {
        "query_ist": ist.strftime("%Y-%m-%d %H:%M IST"),
        "tatkalik_lagna_rashi": tatkalik_rashi,
        "tarabala": tara_name,
        "favorable_moment": favorable,
    }


def build_shastric_canon(
    chart_data: Dict[str, Any],
    transits: Optional[Dict[str, Any]] = None,
    domain: str = "career",
    query_utc_iso: Optional[str] = None,
) -> Dict[str, Any]:
    three_pillars = evaluate_three_pillars(chart_data, domain=domain)
    avasthas = evaluate_graha_avasthas(chart_data)
    double_transit = evaluate_double_transit(chart_data, transits=transits, target_house=three_pillars["house"])
    prashna = evaluate_tatkalik_prashna(chart_data, query_utc_iso=query_utc_iso)

    badges = list(avasthas["badges"])
    if double_transit["double_transit_active"]:
        badges.insert(0, "Double Transit Active")
    if prashna["favorable_moment"]:
        badges.append(f"Prashna Tarabala: {prashna['tarabala']}")

    lineage = list(dict.fromkeys(three_pillars["lineage"] + ["Brihat Jataka", "Uttara Kalamrita", "Prashna Marga"]))

    return {
        "three_pillars": three_pillars,
        "avasthas": avasthas,
        "double_transit": double_transit,
        "prashna_overlay": prashna,
        "badges": badges[:6],
        "scriptural_lineage": lineage,
    }
