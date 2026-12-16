from typing import Any, Dict, List, Optional

from .advanced_engine import compute_jaimini_and_arudha, compute_kakshya_transits
from .gun_milan_manglik import evaluate_mangal_dosha
from .shastric_canon import evaluate_double_transit, evaluate_graha_avasthas

RASHI_NAMES_EN = [
    "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
    "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
]
RASHI_NAMES_HI = [
    "मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या",
    "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन",
]
RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]
PLANET_HI = {
    "Sun": "सूर्य", "Moon": "चंद्र", "Mars": "मंगल", "Mercury": "बुध",
    "Jupiter": "बृहस्पति", "Venus": "शुक्र", "Saturn": "शनि", "Rahu": "राहु", "Ketu": "केतु",
}
SIGN_STYLE_EN = [
    "decisive, pioneering, and hands-on",
    "steady, value-driven, and resource-focused",
    "communicative, curious, and multi-skilled",
    "protective, intuitive, and people-centered",
    "expressive, leadership-oriented, and proud of craft",
    "analytical, detail-conscious, and systems-minded",
    "diplomatic, partnership-oriented, and balance-seeking",
    "deep, investigative, and resilient under pressure",
    "principled, big-picture, and mentorship-driven",
    "structured, patient, and long-term oriented",
    "innovative, community-minded, and unconventional",
    "empathetic, imaginative, and reflective",
]
SIGN_STYLE_HI = [
    "निर्णायक, पहल करने वाले और सक्रिय",
    "स्थिर, व्यावहारिक और संसाधन-सजग",
    "संवाद-कुशल, जिज्ञासु और बहु-आयामी",
    "संवेदनशील, सहज और अपनों का ध्यान रखने वाले",
    "आत्मविश्वासी, नेतृत्व-प्रधान और स्पष्ट",
    "विश्लेषणात्मक, सूक्ष्मदर्शी और व्यवस्थित",
    "संतुलित, कूटनीतिक और सहयोगी",
    "गहन, शोध-प्रधान और दबाव में भी अडिग",
    "सिद्धांतवादी, दूरदर्शी और मार्गदर्शक",
    "अनुशासित, धैर्यवान और दीर्घकालिक सोच वाले",
    "नवोन्मेषी, समाज-केंद्रित और स्वतंत्र विचार वाले",
    "सहानुभूतिपूर्ण, कल्पनाशील और शांत चिंतक",
]
HOUSE_THEME_EN = {
    1: "personal initiative and direct presence",
    2: "voice, family values, and accumulated savings",
    3: "self-effort, writing, and short-distance execution",
    4: "home base, emotional peace, and foundational assets",
    5: "creative intelligence, learning, and calculated judgment",
    6: "daily discipline, service, and overcoming competition",
    7: "one-to-one partnerships, public dealing, and contracts",
    8: "deep research, shared resources, and quiet transformation",
    9: "higher learning, ethics, mentors, and long journeys",
    10: "executive responsibility, authority, and craft",
    11: "networks, steady gains, and long-term aspirations",
    12: "behind-the-scenes strategy, foreign links, and renewal",
}
HOUSE_THEME_HI = {
    1: "व्यक्तिगत पहल और सीधी कार्यशैली",
    2: "वाणी, पारिवारिक मूल्य और संचित धन",
    3: "स्व-प्रयास, संवाद और निरंतर मेहनत",
    4: "घर-परिवार, मानसिक शांति और स्थायी संपत्ति",
    5: "रचनात्मक बुद्धि, शिक्षा और सही निर्णय",
    6: "दैनिक अनुशासन, सेवा और चुनौतियों पर जीत",
    7: "साझेदारी, जनसंपर्क और जीवनसाथी से तालमेल",
    8: "गहन शोध, साझा संसाधन और आंतरिक बदलाव",
    9: "उच्च शिक्षा, मार्गदर्शक और भाग्य का साथ",
    10: "कर्मक्षेत्र, प्रतिष्ठा और जिम्मेदार नेतृत्व",
    11: "संपर्क सूत्र, नियमित आय और बड़े लक्ष्य",
    12: "पर्दे के पीछे की रणनीति, दूरस्थ संपर्क और विश्राम",
}
INDU_KALAS = {
    "Sun": 30, "Moon": 16, "Mars": 6, "Mercury": 8,
    "Jupiter": 10, "Venus": 12, "Saturn": 1, "Rahu": 0, "Ketu": 0,
}

# Distinct elemental voice openers so different charts never share boilerplate phrasing
ELEMENT_BASELINE_CAREER_EN = {
    0: "Driven by {sign} energy, you perform best when you own outcomes directly and take bold, visible initiative ({occ}); {amk} sharpens how you convert {theme} into authority.",
    1: "Grounded in {sign} pragmatism, your reputation grows through durable systems, patient craftsmanship, and {theme} ({occ}), backed by {amk} discipline.",
    2: "With {sign} agility leading your work life, ideas, negotiation, and {theme} set you apart ({occ}), while {amk} keeps your trajectory adaptable.",
    3: "Shaped by {sign} depth, you lead through emotional intelligence, quiet research, and {theme} ({occ}), with {amk} guiding long-horizon decisions.",
}
ELEMENT_BASELINE_CAREER_HI = {
    0: "{sign} ऊर्जा से प्रेरित होकर आप सीधी जिम्मेदारी और स्पष्ट पहल के साथ सबसे बेहतर प्रदर्शन करते हैं ({occ}); {amk} आपके {theme} को मजबूत पहचान देता है।",
    1: "{sign} व्यावहारिकता के कारण आपकी साख धैर्य, व्यवस्थित कौशल और {theme} से बढ़ती है ({occ}), जिसे {amk} का स्थिर समर्थन मिलता है।",
    2: "{sign} की संवाद क्षमता आपके काम में नए विचार, तालमेल और {theme} को आगे रखती है ({occ}), तथा {amk} आपको बहुमुखी बनाए रखता है।",
    3: "{sign} की गहरी समझ से आप शांत शोध, संवेदनशील नेतृत्व और {theme} के माध्यम से आगे बढ़ते हैं ({occ}), जिसमें {amk} सही दिशा देता है।",
}

DASHA_VOICE_EN = {
    "Sun": "Under {md}–{ad}, visibility and personal accountability move center stage around {t1} and {t2}.",
    "Moon": "{md}–{ad} brings emotional adaptability and public connection into {t1} alongside {t2}.",
    "Mars": "The {md}–{ad} period fuels decisive action and problem-solving across {t1} and {t2}.",
    "Mercury": "During {md}–{ad}, analytical clarity, skill upgrades, and agreements shape {t1} and {t2}.",
    "Jupiter": "{md}–{ad} widens perspective through mentorship, ethical growth, and {t1} linked with {t2}.",
    "Venus": "In {md}–{ad}, diplomacy, creative refinement, and mutually rewarding ties guide {t1} and {t2}.",
    "Saturn": "{md}–{ad} asks for unhurried structure, endurance, and brick-by-brick progress in {t1} and {t2}.",
    "Rahu": "An unconventional {md}–{ad} stretch accelerates ambition and fresh experimentation around {t1} and {t2}.",
    "Ketu": "{md}–{ad} turns attention inward toward mastery, pruning distractions across {t1} and {t2}.",
}
DASHA_VOICE_HI = {
    "Sun": "{md}–{ad} दशा में आत्मविश्वास और सीधी जिम्मेदारी {t1} व {t2} को प्रमुख बना रही है।",
    "Moon": "{md}–{ad} चरण में मन की सजगता और लोगों से जुड़ाव {t1} व {t2} को प्रभावित कर रहे हैं।",
    "Mars": "{md}–{ad} अवधि में सक्रिय निर्णय और साहस {t1} तथा {t2} में तेजी ला रहे हैं।",
    "Mercury": "{md}–{ad} समय में विश्लेषण, नया कौशल और स्पष्ट संवाद {t1} व {t2} को संवार रहे हैं।",
    "Jupiter": "{md}–{ad} दौर में विवेक, मार्गदर्शन और विस्तार {t1} व {t2} के साथ जुड़ रहे हैं।",
    "Venus": "{md}–{ad} काल में सहज तालमेल, सृजन और संतुलन {t1} व {t2} को बल दे रहे हैं।",
    "Saturn": "{md}–{ad} चरण में धैर्य, नियमबद्ध परिश्रम और ठोस नींव {t1} व {t2} को गढ़ रहे हैं।",
    "Rahu": "{md}–{ad} प्रभाव से नए प्रयोग और महत्वाकांक्षा {t1} तथा {t2} में हलचल ला रहे हैं।",
    "Ketu": "{md}–{ad} समय में भीतर की स्पष्टता और अनावश्यक बोझ हटाने पर {t1} व {t2} केंद्रित हैं।",
}


def _house_of(rashi: int, lagna_rashi: int) -> int:
    return ((rashi - lagna_rashi) % 12) + 1


def _lord_houses(planet: str, lagna_rashi: int) -> List[int]:
    return [h for h in range(1, 13) if RASHI_LORDS[(lagna_rashi + h - 1) % 12] == planet]


def _planet_label(planet: str, lang: str) -> str:
    return PLANET_HI.get(planet, planet) if lang == "hi" else planet


def _sign_label(rashi_idx: int, lang: str) -> str:
    idx = rashi_idx % 12
    return RASHI_NAMES_HI[idx] if lang == "hi" else RASHI_NAMES_EN[idx]


def _sign_style(rashi_idx: int, lang: str) -> str:
    idx = rashi_idx % 12
    return SIGN_STYLE_HI[idx] if lang == "hi" else SIGN_STYLE_EN[idx]


def _house_theme(house: int, lang: str) -> str:
    return HOUSE_THEME_HI.get(house, "जीवन संतुलन") if lang == "hi" else HOUSE_THEME_EN.get(house, "life balance")


def _dignity_label(planet: str, rashi_idx: int) -> str:
    exalt = {"Sun": 0, "Moon": 1, "Mars": 9, "Mercury": 5, "Jupiter": 3, "Venus": 11, "Saturn": 6}
    debil = {"Sun": 6, "Moon": 7, "Mars": 3, "Mercury": 11, "Jupiter": 9, "Venus": 5, "Saturn": 0}
    if exalt.get(planet) == rashi_idx:
        return "Exalted"
    if debil.get(planet) == rashi_idx:
        return "Debilitated"
    if RASHI_LORDS[rashi_idx % 12] == planet:
        return "Own Sign"
    return "Neutral/Friendly"


def _d2_hora_split(chart_data: Dict[str, Any]) -> Dict[str, Any]:
    planets = chart_data.get("planets", {})
    d2 = chart_data.get("vargas", {}).get("D2", {}).get("planetRashis", {})
    sun_hora: List[str] = []
    moon_hora: List[str] = []
    for p_name, p_info in planets.items():
        if p_name in ("Rahu", "Ketu"):
            continue
        rashi = d2.get(p_name)
        if rashi is not None:
            if rashi == 4 or rashi % 2 == 0:
                sun_hora.append(p_name)
            else:
                moon_hora.append(p_name)
        else:
            deg = float(p_info.get("degreeInSign", p_info.get("degInSign", 15.0)))
            pr = int(p_info.get("rashi", 0))
            is_odd = pr % 2 == 0
            in_sun = (is_odd and deg < 15.0) or ((not is_odd) and deg >= 15.0)
            (sun_hora if in_sun else moon_hora).append(p_name)
    return {
        "sun_hora_planets": sun_hora,
        "moon_hora_planets": moon_hora,
        "balance": "Self-earned enterprise" if len(sun_hora) > len(moon_hora) else "Steady accumulation & reserves",
    }


def _indu_lagna(lagna_rashi: int, moon_rashi: int) -> int:
    l9_lagna = RASHI_LORDS[(lagna_rashi + 8) % 12]
    l9_moon = RASHI_LORDS[(moon_rashi + 8) % 12]
    total = INDU_KALAS.get(l9_lagna, 8) + INDU_KALAS.get(l9_moon, 8)
    rem = total % 12 or 12
    return (moon_rashi + rem - 1) % 12


def build_domain_fingerprint(
    domain: str,
    chart_data: Dict[str, Any],
    active_dashas: Dict[str, Any],
    transits: Dict[str, Any],
    varshaphala: Optional[Dict[str, Any]] = None,
    user_context: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """
    Deterministic 4-Anchor Domain Fingerprint for Career, Marriage, Wealth, Health, or General.
    Produces both technical proof anchors (for Trace Drawer) and chart-unique plain-language
    synthesis hooks (for Narrator) with distinct elemental/planet phrasing per chart.
    """
    dom = domain if domain in ("career", "marriage", "family_mother", "wealth", "education", "health", "social", "general_live_transit") else "general_live_transit"
    binary_verdict_text = ""
    recommended_option = ""
    alternate_option = ""
    is_hi = lang == "hi"
    ctx = user_context or {}
    planets = chart_data.get("planets", {})
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    moon_rashi = int(planets.get("Moon", {}).get("rashi", lagna_rashi))
    vargas = chart_data.get("vargas", {})
    sav_by_house = chart_data.get("ashtakavarga", {}).get("savByHouse", [28] * 12)

    jaimini = compute_jaimini_and_arudha(chart_data)
    kakshya = compute_kakshya_transits(chart_data, transits)
    target_h = 10 if dom == "career" else 7 if dom == "marriage" else 11 if dom == "wealth" else 1
    double_transit = evaluate_double_transit(chart_data, transits=transits, target_house=target_h)
    avasthas = evaluate_graha_avasthas(chart_data)
    varsha = varshaphala or {}
    muntha_house = int(varsha.get("muntha_house", 1))

    vim = active_dashas.get("vimshottari", {})
    md = str(vim.get("md", "Sun"))
    ad = str(vim.get("ad", md))
    md_houses = _lord_houses(md, lagna_rashi)
    ad_houses = _lord_houses(ad, lagna_rashi)
    t1 = _house_theme(md_houses[0] if md_houses else 1, lang)
    t2 = _house_theme(ad_houses[0] if ad_houses else 1, lang)
    md_lbl = _planet_label(md, lang)
    ad_lbl = _planet_label(ad, lang)

    chapter_tmpl = (DASHA_VOICE_HI if is_hi else DASHA_VOICE_EN).get(md, (DASHA_VOICE_HI if is_hi else DASHA_VOICE_EN)["Sun"])
    chapter_base = chapter_tmpl.format(md=md_lbl, ad=ad_lbl, t1=t1, t2=t2)

    def _occupants(h_num: int) -> List[str]:
        target_rashi = (lagna_rashi + h_num - 1) % 12
        return [p for p, info in planets.items() if int(info.get("rashi", -1)) == target_rashi]

    if dom == "career":
        h10_rashi = (lagna_rashi + 9) % 12
        l10 = RASHI_LORDS[h10_rashi]
        l10_rashi = int(planets.get(l10, {}).get("rashi", h10_rashi))
        l10_house = _house_of(l10_rashi, lagna_rashi)
        occ10 = _occupants(10)
        d10_rashi = vargas.get("D10", {}).get("planetRashis", {}).get(l10, l10_rashi)
        amk = jaimini["amatyakaraka"]
        biz_score = (2 if l10_house in (3, 7, 11, 9) else 0) + (2 if md in ("Mercury", "Rahu", "Mars", "Venus") else 0) + len(_occupants(7)) + len(_occupants(11))
        job_score = (2 if l10_house in (6, 10, 2, 1) else 0) + (2 if md in ("Saturn", "Sun", "Moon", "Jupiter") else 0) + len(_occupants(6)) + len(_occupants(10))
        favor_biz = biz_score > job_score
        recommended_option = "Independent Business / Enterprise" if favor_biz else "Conventional Salaried Job"
        alternate_option = "Conventional Salaried Job" if favor_biz else "Independent Business / Enterprise"
        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} दशा में अभी नौकरी (Job) की तुलना में **स्वतंत्र व्यवसाय (Business)** अधिक अनुकूल है।"
                if favor_biz
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} दशा में अभी व्यवसाय (Business) की तुलना में **संगठित नौकरी (Job)** अधिक स्थिर परिणाम देगी।"
            )
        else:
            binary_verdict_text = (
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **Business** holds the stronger edge over a conventional **Job** right now."
                if favor_biz
                else f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, a structured **Job** outperforms starting a solo **Business** right now."
            )

        anchor_1 = {
            "house": 10,
            "sign": _sign_label(h10_rashi, lang),
            "lord": l10,
            "lord_placed_house": l10_house,
            "occupants": occ10,
            "work_style_archetype": _sign_style(h10_rashi, lang),
        }
        anchor_2 = {
            "varga": "D10",
            "d10_lord_sign": _sign_label(d10_rashi, lang),
            "d10_dignity": _dignity_label(l10, d10_rashi),
            "amatyakaraka": amk,
        }
        anchor_3 = {"md": md, "md_rules_houses": md_houses, "ad": ad, "ad_rules_houses": ad_houses}
        anchor_4 = {
            "muntha_house": muntha_house,
            "double_transit_active": double_transit["double_transit_active"],
            "kakshya_summary": kakshya["kakshya_transit_gate"]["active_transit"],
        }

        elem = h10_rashi % 4
        if is_hi:
            occ_lbl = ", ".join(_planet_label(p, "hi") for p in occ10) if occ10 else "स्वतंत्र कार्यशैली"
            baseline = ELEMENT_BASELINE_CAREER_HI[elem].format(
                sign=_sign_label(h10_rashi, "hi"),
                occ=occ_lbl,
                amk=_planet_label(amk, "hi"),
                theme=_house_theme(l10_house, "hi"),
            )
            chapter = chapter_base
            yearly_hi_variants = [
                f"इस साल आपका मुंथा बल {_house_theme(muntha_house, 'hi')} पर रोशनी डालता है—पहल करने से नए अवसर खुलेंगे।",
                f"वार्षिक चक्र {_house_theme(muntha_house, 'hi')} में स्थिर अभ्यास की मांग करता है, जिससे दीर्घकालिक लाभ मिलेगा।",
                f"वर्ष का प्रवाह {_house_theme(muntha_house, 'hi')} से संवाद और नेटवर्किंग बढ़ाने का संकेत देता है।",
                f"आने वाले महीनों में {_house_theme(muntha_house, 'hi')} के भीतर शांत रणनीति आपकी स्थिति मजबूत करेगी।",
            ]
            yearly = yearly_hi_variants[elem] + (" दोहरे बड़े ग्रह समर्थन से पदोन्नति के द्वार खुल रहे हैं।" if double_transit["double_transit_active"] else "")
            step_hi_variants = [
                f"{_house_theme(l10_house, 'hi')} को केंद्र में रखकर कोई नई जिम्मेदारी हाथ में लें।",
                f"दैनिक कामकाज में {_house_theme(l10_house, 'hi')} से जुड़ी प्रक्रिया को और व्यवस्थित बनाएं।",
                f"सहयोगियों के साथ {_house_theme(l10_house, 'hi')} पर स्पष्ट चर्चा करके लक्ष्य तय करें।",
                f"गहन एकाग्रता के साथ {_house_theme(l10_house, 'hi')} की गुणवत्ता निखारने पर ध्यान दें।",
            ]
            step = step_hi_variants[elem]
        else:
            occ_lbl = f"with {', '.join(occ10)} visible" if occ10 else "without cluttered distractions"
            baseline = ELEMENT_BASELINE_CAREER_EN[elem].format(
                sign=_sign_label(h10_rashi, "en"),
                occ=occ_lbl,
                amk=amk,
                theme=_house_theme(l10_house, "en"),
            )
            chapter = chapter_base
            yearly_theme = _house_theme(muntha_house, "en") if muntha_house != l10_house else f"House {muntha_house} growth"
            yearly_en_variants = [
                f"Annual momentum lights up {yearly_theme}, favoring bold ownership.",
                f"This year's cycle rewards steady execution around {yearly_theme}.",
                f"Yearly timing highlights {yearly_theme} through sharper positioning and outreach.",
                f"Behind-the-scenes mastery in {yearly_theme} defines this year's arc.",
            ]
            yearly = yearly_en_variants[elem] + (" Dual slow-planet alignment actively backs role elevation." if double_transit["double_transit_active"] else "")
            step_en_variants = [
                f"Lead a visible milestone tied to {_house_theme(l10_house, 'en')}.",
                f"Refine one core workflow connected to {_house_theme(l10_house, 'en')}.",
                f"Align mentors or peers around {_house_theme(l10_house, 'en')} this week.",
                f"Protect uninterrupted deep-work blocks for {_house_theme(l10_house, 'en')}.",
            ]
            step = step_en_variants[elem]

    elif dom == "marriage":
        h7_rashi = (lagna_rashi + 6) % 12
        l7 = RASHI_LORDS[h7_rashi]
        l7_rashi = int(planets.get(l7, {}).get("rashi", h7_rashi))
        l7_house = _house_of(l7_rashi, lagna_rashi)
        occ7 = _occupants(7)
        d9_rashi = vargas.get("D9", {}).get("planetRashis", {}).get(l7, l7_rashi)
        manglik = evaluate_mangal_dosha(chart_data, lang=lang)
        dk = jaimini["darakaraka"]
        ul = jaimini["upapada_lagna"]
        marital_status = str(ctx.get("marital_status", "unmarried")).lower()
        rel_houses = sorted(set(md_houses + ad_houses) & {2, 7, 11})
        l5 = RASHI_LORDS[(lagna_rashi + 4) % 12]
        l9 = RASHI_LORDS[(lagna_rashi + 8) % 12]
        l5_h = _house_of(int(planets.get(l5, {}).get("rashi", (lagna_rashi + 4) % 12)), lagna_rashi)
        l9_h = _house_of(int(planets.get(l9, {}).get("rashi", (lagna_rashi + 8) % 12)), lagna_rashi)
        love_score = (2 if l5_h in (1, 5, 7, 11) or l7_house in (1, 5, 11) else 0) + (2 if md in ("Venus", "Rahu", "Moon") else 0)
        arr_score = (2 if l9_h in (2, 7, 9) or l7_house in (2, 4, 9) else 0) + (2 if md in ("Jupiter", "Saturn", "Sun") else 0)
        favor_love = love_score > arr_score
        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में **स्व-पसंद / प्रेम विवाह** के संकेत अधिक प्रबल हैं।"
                if favor_love
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में **परिवार-समर्थित / पारंपरिक विवाह** (Arranged) अधिक सहज रहेगा।"
            )
        else:
            binary_verdict_text = (
                f"Your {_sign_label(lagna_rashi, 'en')} chart and {md}–{ad} cycle lean toward **self-chosen / Love partnership** rather than a purely formal match."
                if favor_love
                else f"Your {_sign_label(lagna_rashi, 'en')} chart and {md}–{ad} cycle favor **family-guided / Arranged alignment** for long-term harmony."
            )

        anchor_1 = {
            "house": 7,
            "sign": _sign_label(h7_rashi, lang),
            "lord": l7,
            "lord_placed_house": l7_house,
            "occupants": occ7,
            "raw_manglik": manglik["raw_manglik"],
            "effective_dosha_level": manglik["effective_dosha_level"],
            "parihara_summary": manglik["parihara_reasons"],
        }
        anchor_2 = {
            "varga": "D9",
            "d9_7th_lord_sign": _sign_label(d9_rashi, lang),
            "darakaraka": dk,
            "upapada_lagna": ul,
        }
        anchor_3 = {"md": md, "ad": ad, "relationship_houses_activated": rel_houses, "marital_status": marital_status}
        anchor_4 = {
            "muntha_house": muntha_house,
            "kakshya_summary": kakshya["kakshya_transit_gate"]["active_transit"],
            "double_transit_active": double_transit["double_transit_active"],
        }

        elem = h7_rashi % 4
        if is_hi:
            m_note = "मंगल प्रभाव का प्राकृतिक संतुलन मौजूद है।" if (manglik["raw_manglik"] and manglik["parihara_reasons"]) else "साझेदारी का स्वभाव संतुलित है।"
            focus_hi = "दांपत्य सहयोग" if marital_status == "married" else "रिश्ते के चुनाव"
            base_hi = [
                f"{_sign_label(h7_rashi, 'hi')} साझेदारी भाव से आप ऊर्जावान और {_sign_style(h7_rashi, 'hi')} जीवनसाथी पसंद करते हैं; {_planet_label(dk, 'hi')} इसे {_house_theme(l7_house, 'hi')} से जोड़ता है। {m_note}",
                f"{_sign_label(h7_rashi, 'hi')} प्रभाव के कारण रिश्तों में विश्वसनीयता और {_sign_style(h7_rashi, 'hi')} गुण अहम हैं, जिन्हें {_planet_label(dk, 'hi')} व {_house_theme(l7_house, 'hi')} आकार देते हैं। {m_note}",
                f"{_sign_label(h7_rashi, 'hi')} संबंध संकेत दर्शाता है कि खुली बातचीत और {_sign_style(h7_rashi, 'hi')} तालमेल ({_planet_label(dk, 'hi')}) {_house_theme(l7_house, 'hi')} से मजबूत होते हैं। {m_note}",
                f"{_sign_label(h7_rashi, 'hi')} भावनात्मक गहराई से आप {_sign_style(h7_rashi, 'hi')} जुड़ाव चाहते हैं, जो {_planet_label(dk, 'hi')} और {_house_theme(l7_house, 'hi')} पर टिका है। {m_note}",
            ]
            baseline = base_hi[elem]
            chapter = f"{chapter_base} इस समय {focus_hi} पर मुख्य ध्यान है।"
            yearly_hi = [
                f"वार्षिक गति {_house_theme(muntha_house, 'hi')} में स्पष्ट निर्णय लेने की प्रेरणा देती है।",
                f"इस साल {_house_theme(muntha_house, 'hi')} से जुड़ी पारिवारिक सहमति रिश्ते को स्थिरता देगी।",
                f"आगामी महीनों में {_house_theme(muntha_house, 'hi')} पर सहज संवाद गलतफहमियां दूर करेगा।",
                f"वर्ष का संकेत {_house_theme(muntha_house, 'hi')} में आपसी भरोसे को धीरे-धीरे गहरा करने का है।",
            ]
            yearly = yearly_hi[elem]
            step_hi = [
                f"{_house_theme(l7_house, 'hi')} में खुलकर अपनी प्राथमिकता साझा करें; महंगे रत्नों से बचें।",
                f"पारिवारिक तालमेल के लिए {_house_theme(l7_house, 'hi')} पर शांत समय निकालें, दिखावटी उपायों की जरूरत नहीं।",
                f"सच्चे संवाद से {_house_theme(l7_house, 'hi')} को मजबूत करें; अनावश्यक कर्मकांड टालें।",
                f"भावनात्मक धैर्य रखते हुए {_house_theme(l7_house, 'hi')} पर भरोसा बढ़ाएं, किसी महंगे उपाय की आवश्यकता नहीं।",
            ]
            step = step_hi[elem]
        else:
            m_note = "Traditional Mars sensitivity is naturally softened by chart balance." if (manglik["raw_manglik"] and manglik["parihara_reasons"]) else "Partnership temperament holds steady equilibrium."
            focus_en = "shared domestic rhythm" if marital_status == "married" else "partner alignment and readiness"
            base_en = [
                f"A {_sign_label(h7_rashi, 'en')} relationship axis draws you toward {_sign_style(h7_rashi, 'en')} companionship; {dk} and {ul} tie bonds to {_house_theme(l7_house, 'en')}. {m_note}",
                f"Grounded in {_sign_label(h7_rashi, 'en')} loyalty, you seek {_sign_style(h7_rashi, 'en')} steadiness anchored by {dk} across {_house_theme(l7_house, 'en')}. {m_note}",
                f"With {_sign_label(h7_rashi, 'en')} guiding partnerships, mutual curiosity and {_sign_style(h7_rashi, 'en')} dialogue ({dk}, {ul}) blossom through {_house_theme(l7_house, 'en')}. {m_note}",
                f"Intuitive {_sign_label(h7_rashi, 'en')} bonds flourish with {_sign_style(h7_rashi, 'en')} empathy, shaped by {dk} around {_house_theme(l7_house, 'en')}. {m_note}",
            ]
            baseline = base_en[elem]
            chapter = f"{chapter_base} Right now {focus_en} takes priority."
            yearly_en = [
                f"Annual movement through {_house_theme(muntha_house, 'en')} encourages direct clarity.",
                f"This year's cycle in {_house_theme(muntha_house, 'en')} favors grounded family alignment.",
                f"Yearly transit momentum around {_house_theme(muntha_house, 'en')} rewards open conversations.",
                f"Quiet trust-building within {_house_theme(muntha_house, 'en')} defines the year ahead.",
            ]
            yearly = yearly_en[elem]
            step_en = [
                f"Clarify {focus_en} around {_house_theme(l7_house, 'en')} without paid gemstone upsells.",
                f"Protect unhurried quality time tied to {_house_theme(l7_house, 'en')}; skip costly rituals.",
                f"Listen first on topics involving {_house_theme(l7_house, 'en')} and avoid commercial remedies.",
                f"Build {focus_en} patiently via {_house_theme(l7_house, 'en')} with zero paid upsells.",
            ]
            step = step_en[elem]

    elif dom == "wealth":
        h2_rashi = (lagna_rashi + 1) % 12
        h11_rashi = (lagna_rashi + 10) % 12
        l2 = RASHI_LORDS[h2_rashi]
        l11 = RASHI_LORDS[h11_rashi]
        l2_house = _house_of(int(planets.get(l2, {}).get("rashi", h2_rashi)), lagna_rashi)
        l11_house = _house_of(int(planets.get(l11, {}).get("rashi", h11_rashi)), lagna_rashi)
        hora = _d2_hora_split(chart_data)
        indu_idx = _indu_lagna(lagna_rashi, moon_rashi)
        al = jaimini["arudha_lagna"]
        dhana_active = sorted(set(md_houses + ad_houses) & {2, 5, 9, 11})
        expense_active = sorted(set(md_houses + ad_houses) & {6, 8, 12})
        sav2 = int(sav_by_house[1]) if len(sav_by_house) > 1 else 28
        sav11 = int(sav_by_house[10]) if len(sav_by_house) > 10 else 28
        jup_bav = kakshya["kakshya_transit_gate"]["bav_score"]
        favor_invest = bool(dhana_active and jup_bav >= 4 and md in ("Jupiter", "Venus", "Mercury", "Rahu", "Mars") and (l11_house in (1, 2, 5, 9, 11)))
        elem_w = lagna_rashi % 4
        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में अभी **समझदारी भरा निवेश और आय विस्तार** (Investing) बचत से अधिक फल देगा।"
                if favor_invest
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में अभी आक्रामक निवेश की बजाय **सुरक्षित बचत और नकदी संरक्षण** (Saving) बेहतर है।"
            )
        else:
            invest_verdicts = [
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **targeted Investing** beats holding idle cash.",
                f"With {md}–{ad} fueling {_sign_label(lagna_rashi, 'en')} gains, **disciplined asset deployment** outperforms passive saving.",
                f"Your {_sign_label(lagna_rashi, 'en')} cashflow under {md}–{ad} favors **diversified Investing** over low-yield hoarding.",
                f"Intuitive {_sign_label(lagna_rashi, 'en')} timing in {md}–{ad} supports **steady Investing** in vetted assets.",
            ]
            save_verdicts = [
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **liquidity and Saving** outrank aggressive risk.",
                f"Under {md}–{ad}, {_sign_label(lagna_rashi, 'en')} stability comes from **building cash reserves** first.",
                f"Your {_sign_label(lagna_rashi, 'en')} money cycle in {md}–{ad} rewards **capital preservation** over fast bets.",
                f"Calm {_sign_label(lagna_rashi, 'en')} stewardship in {md}–{ad} favors **ring-fenced Saving** right now.",
            ]
            binary_verdict_text = (invest_verdicts if favor_invest else save_verdicts)[elem_w]

        anchor_1 = {"h2_sign": _sign_label(h2_rashi, lang), "h2_lord": l2, "h2_lord_house": l2_house, "h11_sign": _sign_label(h11_rashi, lang), "h11_lord": l11, "h11_lord_house": l11_house}
        anchor_2 = {"varga": "D2", "hora_balance": hora["balance"], "indu_lagna": _sign_label(indu_idx, lang), "arudha_lagna": al}
        anchor_3 = {"md": md, "ad": ad, "dhana_houses_active": dhana_active, "expense_houses_active": expense_active}
        anchor_4 = {"muntha_house": muntha_house, "jupiter_bav_score": jup_bav, "sav_h2_h11": [sav2, sav11]}

        elem = h2_rashi % 4
        if is_hi:
            base_hi = [
                f"{_sign_label(h2_rashi, 'hi')} धन-भाव से आप सक्रिय कमाई और {_sign_label(indu_idx, 'hi')} के जरिये {_house_theme(l11_house, 'hi')} से लाभ कमाते हैं ({hora['balance']})।",
                f"{_sign_label(h2_rashi, 'hi')} बचत-स्वभाव और {_sign_label(indu_idx, 'hi')} संकेतक दिखाते हैं कि {_house_theme(l11_house, 'hi')} से स्थायी पूंजी बनती है ({hora['balance']})।",
                f"{_sign_label(h2_rashi, 'hi')} आय-शैली कई स्रोतों और {_sign_label(indu_idx, 'hi')} के सहारे {_house_theme(l11_house, 'hi')} को बढ़ाती है ({hora['balance']})।",
                f"{_sign_label(h2_rashi, 'hi')} संचय-वृत्ति सहज सूझबूझ और {_sign_label(indu_idx, 'hi')} के साथ {_house_theme(l11_house, 'hi')} से धन लाती है ({hora['balance']})।",
            ]
            baseline = base_hi[elem]
            chapter = f"{chapter_base} " + ("आय भाव सक्रिय होने से बचत बढ़ाने का अच्छा अवसर है।" if dhana_active else "खर्च संतुलित रखना प्राथमिकता है।")
            yearly_hi = [
                f"वार्षिक प्रवाह {_house_theme(muntha_house, 'hi')} पर है—" + ("समझदारी भरा विस्तार लाभ देगा।" if jup_bav >= 4 else "सुरक्षित बचत पर टिके रहें।"),
                f"इस साल {_house_theme(muntha_house, 'hi')} से दीर्घकालिक निवेश को मजबूती मिलेगी।",
                f"आने वाले महीनों में {_house_theme(muntha_house, 'hi')} के भीतर स्मार्ट सौदे लाभकारी रहेंगे।",
                f"सालाना चक्र {_house_theme(muntha_house, 'hi')} में नकदी रिजर्व सुरक्षित रखने का संकेत देता है।",
            ]
            yearly = yearly_hi[elem]
            step_hi = [
                f"{_house_theme(l2_house, 'hi')} के लिए स्वचालित बचत शुरू करें; सट्टे व महंगे रत्नों से बचें।",
                f"नियमित बजट में {_house_theme(l2_house, 'hi')} को प्राथमिकता दें और दिखावटी उपाय टालें।",
                f"आय के नए स्रोत {_house_theme(l2_house, 'hi')} से जोड़ें, किसी महंगे अनुष्ठान की जरूरत नहीं।",
                f"आपातकालीन कोष को {_house_theme(l2_house, 'hi')} के अनुरूप मजबूत रखें और सट्टा टालें।",
            ]
            step = step_hi[elem]
        else:
            base_en = [
                f"Bold {_sign_label(h2_rashi, 'en')} enterprise drives savings alongside {_house_theme(l11_house, 'en')}, anchored by {_sign_label(indu_idx, 'en')} and {al}.",
                f"Patient {_sign_label(h2_rashi, 'en')} stewardship builds reserves through {_house_theme(l11_house, 'en')} with {_sign_label(indu_idx, 'en')} compounding.",
                f"Versatile {_sign_label(h2_rashi, 'en')} cashflow grows via {_house_theme(l11_house, 'en')} and smart {al} positioning.",
                f"Intuitive {_sign_label(h2_rashi, 'en')} resource sense channels {_house_theme(l11_house, 'en')} into {_sign_label(indu_idx, 'en')} stability.",
            ]
            baseline = base_en[elem]
            chapter = f"{chapter_base} " + ("Wealth houses are active for compounding gains." if dhana_active else "Guarding against leakage keeps reserves healthy." if expense_active else "Steady budgeting outperforms risky leaps.")
            yearly_en = [
                f"Annual financial focus falls in {_house_theme(muntha_house, 'en')}; " + ("strong Jupiter support backs negotiated upside." if jup_bav >= 4 else "prioritize liquidity first."),
                f"This year's cycle centers on {_house_theme(muntha_house, 'en')} for durable asset building.",
                f"Yearly momentum around {_house_theme(muntha_house, 'en')} favors diversified revenue streams.",
                f"Quiet reserve protection in {_house_theme(muntha_house, 'en')} keeps cashflow resilient.",
            ]
            yearly = yearly_en[elem]
            step_en = [
                f"Automate a fixed transfer tied to {_house_theme(l2_house, 'en')} and avoid paid gemstone upsells.",
                f"Audit recurring expenses around {_house_theme(l2_house, 'en')} with zero speculative bets.",
                f"Negotiate clear terms in {_house_theme(l2_house, 'en')} and skip commercial remedies.",
                f"Keep emergency liquidity strong via {_house_theme(l2_house, 'en')} rather than chasing quick tips.",
            ]
            step = step_en[elem]

    elif dom == "education":
        h4_rashi = (lagna_rashi + 3) % 12
        h5_rashi = (lagna_rashi + 4) % 12
        l4 = RASHI_LORDS[h4_rashi]
        l5 = RASHI_LORDS[h5_rashi]
        l4_house = _house_of(int(planets.get(l4, {}).get("rashi", h4_rashi)), lagna_rashi)
        l5_house = _house_of(int(planets.get(l5, {}).get("rashi", h5_rashi)), lagna_rashi)
        d24_rashi = vargas.get("D24", {}).get("planetRashis", {}).get(l5, h5_rashi)
        formal_score = (2 if l4_house in (1, 4, 5, 9) or l5_house in (1, 4, 5, 9) else 0) + (2 if md in ("Mercury", "Jupiter", "Sun", "Moon") else 0)
        skill_score = (2 if l5_house in (3, 6, 10, 11) else 0) + (2 if md in ("Mars", "Saturn", "Rahu", "Venus") else 0)
        favor_formal = formal_score >= skill_score
        anchor_1 = {"h4_sign": _sign_label(h4_rashi, lang), "h4_lord": l4, "h4_lord_house": l4_house, "h5_sign": _sign_label(h5_rashi, lang), "h5_lord": l5, "h5_lord_house": l5_house}
        anchor_2 = {"varga": "D24", "d24_5th_lord_sign": _sign_label(d24_rashi, lang), "atmakaraka": jaimini["atmakaraka"]}
        anchor_3 = {"md": md, "ad": ad, "md_rules_houses": md_houses}
        anchor_4 = {"muntha_house": muntha_house, "double_transit_active": double_transit["double_transit_active"]}

        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} में **उच्च अध्ययन / डिग्री और परीक्षा** (Formal Study) अधिक लाभकारी है।"
                if favor_formal
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} में किताबी डिग्री की बजाय **व्यावहारिक कौशल और कार्य अनुभव** (Applied Work) आगे बढ़ाएगा।"
            )
            baseline = f"{_sign_label(h5_rashi, 'hi')} बुद्धि-भाव से आपकी सीखने की शैली {_sign_style(h5_rashi, 'hi')} है और ज्ञान {_house_theme(l5_house, 'hi')} से निखरता है।"
            chapter = f"{chapter_base} " + ("गहन अध्ययन और डिग्री के लिए एकाग्रता अनुकूल है।" if favor_formal else "प्रैक्टिकल प्रोजेक्ट्स से तेजी से महारत मिलेगी।")
            yearly = f"वार्षिक गति {_house_theme(muntha_house, 'hi')} में नई विशेषज्ञता जोड़ने का संकेत दे रही है।"
            step = f"{_house_theme(l4_house, 'hi')} के अनुरूप एक केंद्रित अध्ययन या कौशल लक्ष्य चुनें।"
        else:
            elem_e = lagna_rashi % 4
            study_verdicts = [
                f"With {md}–{ad} energizing your {_sign_label(lagna_rashi, 'en')} chart, **advanced Academic Study** outpaces early routine jobs.",
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **Structured Certification / Higher Studies** builds lasting leverage.",
                f"Your {_sign_label(lagna_rashi, 'en')} intellect under {md}–{ad} favors **Formal Research & Degree credentials** over rushed employment.",
                f"Deep {_sign_label(lagna_rashi, 'en')} focus in {md}–{ad} rewards **Higher Studies & Exam Mastery** right now.",
            ]
            work_verdicts = [
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **Hands-on Applied Work** beats extra classroom theory.",
                f"Under {md}–{ad}, {_sign_label(lagna_rashi, 'en')} growth accelerates through **Practical Field Execution** rather than another degree.",
                f"Your {_sign_label(lagna_rashi, 'en')} momentum in {md}–{ad} favors **Live Projects & Skill Work** over academic delay.",
                f"In {md}–{ad}, {_sign_label(lagna_rashi, 'en')} intuition sharpens fastest via **Applied Work** instead of passive study.",
            ]
            binary_verdict_text = (study_verdicts if favor_formal else work_verdicts)[elem_e]
            base_ed = [
                f"Energetic {_sign_label(h5_rashi, 'en')} curiosity drives {_sign_style(h5_rashi, 'en')} mastery through {_house_theme(l5_house, 'en')}.",
                f"Methodical {_sign_label(h5_rashi, 'en')} comprehension links {_sign_style(h5_rashi, 'en')} depth to {_house_theme(l5_house, 'en')}.",
                f"Agile {_sign_label(h5_rashi, 'en')} synthesis turns {_sign_style(h5_rashi, 'en')} ideas into {_house_theme(l5_house, 'en')}.",
                f"Reflective {_sign_label(h5_rashi, 'en')} absorption anchors {_sign_style(h5_rashi, 'en')} insight within {_house_theme(l5_house, 'en')}.",
            ]
            baseline = base_ed[elem_e]
            chapter = f"{chapter_base} " + ("Academic rigor pays off." if favor_formal else "Live execution sharpens skills fastest.")
            yearly_ed = [
                f"This year's spotlight in {_house_theme(muntha_house, 'en')} rewards bold exam goals.",
                f"Annual discipline around {_house_theme(muntha_house, 'en')} solidifies lasting credentials.",
                f"Yearly momentum in {_house_theme(muntha_house, 'en')} favors writing, testing, and peer exchange.",
                f"Quiet concentration on {_house_theme(muntha_house, 'en')} elevates specialized knowledge.",
            ]
            yearly = yearly_ed[elem_e]
            step_ed = [
                f"Commit to one challenging exam or research milestone in {_house_theme(l4_house, 'en')}.",
                f"Build a daily study checklist tied to {_house_theme(l4_house, 'en')}.",
                f"Pair peer discussion with mock drills around {_house_theme(l4_house, 'en')}.",
                f"Create a quiet portfolio project rooted in {_house_theme(l4_house, 'en')}.",
            ]
            step = step_ed[elem_e]

    elif dom == "social":
        h3_rashi = (lagna_rashi + 2) % 12
        h4_rashi = (lagna_rashi + 3) % 12
        h9_rashi = (lagna_rashi + 8) % 12
        h12_rashi = (lagna_rashi + 11) % 12
        l4 = RASHI_LORDS[h4_rashi]
        l12 = RASHI_LORDS[h12_rashi]
        l4_house = _house_of(int(planets.get(l4, {}).get("rashi", h4_rashi)), lagna_rashi)
        l12_house = _house_of(int(planets.get(l12, {}).get("rashi", h12_rashi)), lagna_rashi)
        al = jaimini["arudha_lagna"]
        move_score = (2 if l4_house in (3, 9, 11, 12) else 0) + (2 if md in ("Rahu", "Venus", "Saturn", "Mercury") else 0) + (1 if any(h in (3, 9, 12) for h in md_houses + ad_houses) else 0)
        stay_score = (2 if l4_house in (1, 2, 4, 10) else 0) + (2 if md in ("Moon", "Jupiter", "Sun") else 0)
        favor_relocate = move_score > stay_score
        anchor_1 = {"h4_sign": _sign_label(h4_rashi, lang), "h4_lord_house": l4_house, "h12_sign": _sign_label(h12_rashi, lang), "h12_lord_house": l12_house}
        anchor_2 = {"varga": "D4", "arudha_lagna": al, "h9_sign": _sign_label(h9_rashi, lang), "h3_sign": _sign_label(h3_rashi, lang)}
        anchor_3 = {"md": md, "ad": ad, "md_rules_houses": md_houses}
        anchor_4 = {"muntha_house": muntha_house, "double_transit_active": double_transit["double_transit_active"]}

        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में **स्थान परिवर्तन / नई जगह जाना** (Relocation) जमे रहने से अधिक प्रगति देगा।"
                if favor_relocate
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl} दशा में अभी **अपने मौजूदा स्थान और परिवार को मजबूत करना** (Staying Put) अधिक लाभकारी है।"
            )
            baseline = f"{_sign_label(h4_rashi, 'hi')} घरेलू धुरी और {al} सामाजिक छवि दिखाते हैं कि आपके संबंध {_house_theme(l4_house, 'hi')} से संतुलित होते हैं।"
            chapter = f"{chapter_base} " + ("नई जगह और बड़े नेटवर्क से अवसर खुल रहे हैं।" if favor_relocate else "जड़ों और पारिवारिक स्थिरता से ही बड़ा लाभ जुड़ेगा।")
            yearly = f"वार्षिक चक्र {_house_theme(muntha_house, 'hi')} में यात्रा, घर या सामाजिक दायरे को आकार दे रहा है।"
            step = f"{_house_theme(l4_house, 'hi')} के अनुरूप परिवार या नेटवर्क के साथ अगला ठोस कदम तय करें।"
        else:
            elem_s = lagna_rashi % 4
            move_verdicts = [
                f"With {md}–{ad} activating outer horizons for {_sign_label(lagna_rashi, 'en')}, **Relocating or expanding abroad** beats staying put.",
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **a strategic Relocation** unlocks fresher growth than remaining static.",
                f"Your {_sign_label(lagna_rashi, 'en')} network under {md}–{ad} favors **Moving into a wider arena** over standing still.",
                f"In {md}–{ad}, {_sign_label(lagna_rashi, 'en')} flow rewards **stepping into a new city or environment**.",
            ]
            stay_verdicts = [
                f"For your {_sign_label(lagna_rashi, 'en')} chart in {md}–{ad}, **Staying Put & strengthening home roots** beats an uprooting move.",
                f"Under {md}–{ad}, {_sign_label(lagna_rashi, 'en')} stability thrives on **Home Consolidation** rather than relocation.",
                f"Your {_sign_label(lagna_rashi, 'en')} base in {md}–{ad} favors **local community ties** over distant travel.",
                f"Calm {_sign_label(lagna_rashi, 'en')} roots in {md}–{ad} reward **Staying anchored at home** right now.",
            ]
            binary_verdict_text = (move_verdicts if favor_relocate else stay_verdicts)[elem_s]
            base_soc = [
                f"Dynamic {_sign_label(h4_rashi, 'en')} roots and {al} visibility tie belonging to {_house_theme(l4_house, 'en')}.",
                f"Grounded {_sign_label(h4_rashi, 'en')} foundations and {al} trust anchor community life in {_house_theme(l4_house, 'en')}.",
                f"Social {_sign_label(h4_rashi, 'en')} adaptability and {al} outreach connect circles through {_house_theme(l4_house, 'en')}.",
                f"Warm {_sign_label(h4_rashi, 'en')} sanctuary and {al} goodwill center your life on {_house_theme(l4_house, 'en')}.",
            ]
            baseline = base_soc[elem_s]
            chapter = f"{chapter_base} " + ("Wider horizons beckon." if favor_relocate else "Local roots pay off.")
            yearly_soc = [
                f"This year's energy in {_house_theme(muntha_house, 'en')} stirs decisive travel or home shifts.",
                f"Annual grounding around {_house_theme(muntha_house, 'en')} strengthens property and family bonds.",
                f"Yearly momentum in {_house_theme(muntha_house, 'en')} expands public alliances and friendships.",
                f"Quiet renewal in {_house_theme(muntha_house, 'en')} shapes your domestic peace.",
            ]
            yearly = yearly_soc[elem_s]
            step_soc = [
                f"Test a short visit tied to {_house_theme(l4_house, 'en')} before signing a lease.",
                f"Upgrade one anchor of domestic stability around {_house_theme(l4_house, 'en')}.",
                f"Reconnect with trusted allies across {_house_theme(l4_house, 'en')} this week.",
                f"Protect family harmony in {_house_theme(l4_house, 'en')} before any big transition.",
            ]
            step = step_soc[elem_s]

    elif dom == "health":
        l1 = RASHI_LORDS[lagna_rashi]
        l1_house = _house_of(int(planets.get(l1, {}).get("rashi", lagna_rashi)), lagna_rashi)
        ak = jaimini["atmakaraka"]
        ak_avastha = next((a for a in avasthas.get("planets", []) if a["planet"] == ak), {"baladi_avastha": "Yuva"})
        sat_kak = next((k for k in kakshya.get("kakshya_bars", []) if k["planet"] == "Saturn"), {"rashi": "Pisces"})
        health_active = sorted(set(md_houses + ad_houses) & {1, 6, 8})
        favor_recovery = bool(health_active or md in ("Saturn", "Rahu", "Ketu", "Moon"))
        if is_hi:
            binary_verdict_text = (
                f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} में अभी **विश्राम, नींद और ऊर्जा संरक्षण** (Recovery) तेज दौड़ से अधिक ज़रूरी है।"
                if favor_recovery
                else f"{_sign_label(lagna_rashi, 'hi')} लग्न और {md_lbl}–{ad_lbl} में आपकी जीवन शक्ति **सक्रिय दिनचर्या और उच्च उत्पादकता** का साथ दे रही है।"
            )
        else:
            binary_verdict_text = (
                f"In {md}–{ad} for your {_sign_label(lagna_rashi, 'en')} constitution, **Recovery & Pacing** outweighs pushing through fatigue right now."
                if favor_recovery
                else f"In {md}–{ad} for your {_sign_label(lagna_rashi, 'en')} constitution, steady **High-Output Vitality** is well-supported."
            )

        anchor_1 = {"lagna_sign": _sign_label(lagna_rashi, lang), "lagna_lord": l1, "lagna_lord_house": l1_house, "houses_checked": [1, 6, 8]}
        anchor_2 = {"vargas": ["D30", "D6"], "atmakaraka": ak, "ak_baladi_avastha": ak_avastha.get("baladi_avastha", "Yuva")}
        anchor_3 = {"md": md, "ad": ad, "vitality_houses_active": health_active}
        anchor_4 = {"muntha_house": muntha_house, "saturn_transit_sign": sat_kak.get("rashi", "Pisces"), "dinacharya_focus": "Morning sunlight, regular sleep timing, and hydration"}

        elem = lagna_rashi % 4
        if is_hi:
            base_hi = [
                f"{_sign_label(lagna_rashi, 'hi')} अग्नि-प्रकृति के कारण आपकी ऊर्जा तेज और {_sign_style(lagna_rashi, 'hi')} है, जो {_house_theme(l1_house, 'hi')} से संतुलित होती है।",
                f"{_sign_label(lagna_rashi, 'hi')} पृथ्वी-तत्व से आपकी शारीरिक नींव स्थिर व {_sign_style(lagna_rashi, 'hi')} है ({_planet_label(ak, 'hi')}, {_house_theme(l1_house, 'hi')})।",
                f"{_sign_label(lagna_rashi, 'hi')} वायु-स्वभाव में मानसिक चुस्ती और {_sign_style(lagna_rashi, 'hi')} लय {_house_theme(l1_house, 'hi')} से जुड़ी रहती है।",
                f"{_sign_label(lagna_rashi, 'hi')} जल-प्रकृति के कारण संवेदनशीलता और {_sign_style(lagna_rashi, 'hi')} सहनशक्ति {_house_theme(l1_house, 'hi')} पर टिकी है।",
            ]
            baseline = base_hi[elem]
            chapter = f"{chapter_base} थकान से बचने के लिए विश्राम ज़रूरी है।"
            yearly_hi = [
                f"वार्षिक गति {_house_theme(muntha_house, 'hi')} में सक्रिय व्यायाम व समय पर भोजन को बढ़ावा देती है (यह केवल जीवनशैली संकेत है)।",
                f"इस साल {_house_theme(muntha_house, 'hi')} के साथ नियमित नींद व पाचन-अनुशासन ऊर्जा बनाए रखेंगे (चिकित्सीय सलाह नहीं)।",
                f"आने वाले महीनों में {_house_theme(muntha_house, 'hi')} में प्राणायाम और स्क्रीन-ब्रेक मन शांत रखेंगे (केवल दिनचर्या मार्गदर्शन)।",
                f"सालाना चक्र {_house_theme(muntha_house, 'hi')} में पर्याप्त जल, गहरी नींद और शांत टहलने पर जोर देता है (जीवनशैली मार्गदर्शन)।",
            ]
            yearly = yearly_hi[elem]
            step_hi = [
                f"सुबह 10 मिनट धूप लें और {_house_theme(l1_house, 'hi')} की दिनचर्या शांत रखें।",
                f"सोने-जागने का समय निश्चित कर {_house_theme(l1_house, 'hi')} में सहजता लाएं।",
                f"दोपहर में हल्की सैर और पानी के साथ {_house_theme(l1_house, 'hi')} को ताजा रखें।",
                f"रात को सोने से पहले 15 मिनट शांत संगीत या ध्यान से {_house_theme(l1_house, 'hi')} को विश्राम दें।",
            ]
            step = step_hi[elem]
        else:
            base_en = [
                f"A {_sign_label(lagna_rashi, 'en')} constitution gives brisk, {_sign_style(lagna_rashi, 'en')} vitality, balanced through {_house_theme(l1_house, 'en')} and {ak} pacing.",
                f"Grounded {_sign_label(lagna_rashi, 'en')} stamina stays steady when daily structure supports {_house_theme(l1_house, 'en')} and {ak} recovery.",
                f"An alert {_sign_label(lagna_rashi, 'en')} nervous system thrives on {_sign_style(lagna_rashi, 'en')} rhythm anchored in {_house_theme(l1_house, 'en')}.",
                f"Sensitive {_sign_label(lagna_rashi, 'en')} resilience deepens when emotional rest protects {_house_theme(l1_house, 'en')} and {ak} balance.",
            ]
            baseline = base_en[elem]
            chapter = f"{chapter_base} Protecting rest alongside effort keeps vitality steady."
            yearly_en = [
                f"Annual timing around {_house_theme(muntha_house, 'en')} rewards morning movement and regular meals (lifestyle guidance only, not medical advice).",
                f"This year's focus in {_house_theme(muntha_house, 'en')} favors disciplined sleep hygiene and hydration (general wellness only).",
                f"Yearly rhythm in {_house_theme(muntha_house, 'en')} calls for breathwork and screen breaks to ease mental load (lifestyle note only).",
                f"Gentle recovery routines around {_house_theme(muntha_house, 'en')} keep energy even across the year (non-medical guidance).",
            ]
            yearly = yearly_en[elem]
            step_en = [
                f"Get 10 minutes of morning sunlight and pair it with {_house_theme(l1_house, 'en')} calm.",
                f"Lock a consistent bedtime to stabilize {_house_theme(l1_house, 'en')} energy.",
                f"Take a short midday walk away from screens to refresh {_house_theme(l1_house, 'en')}.",
                f"Wind down 30 minutes before sleep to protect {_house_theme(l1_house, 'en')} recovery.",
            ]
            step = step_en[elem]

    else:
        if dom == "family_mother":
            h4_rashi = (lagna_rashi + 3) % 12
            l4 = RASHI_LORDS[h4_rashi]
            l4_house = _house_of(int(planets.get(l4, {}).get("rashi", h4_rashi)), lagna_rashi)
            moon_h = _house_of(moon_rashi, lagna_rashi)
            anchor_1 = {"house": 4, "sign": _sign_label(h4_rashi, lang), "lord": l4, "lord_placed_house": l4_house, "moon_house": moon_h}
            anchor_2 = {"varga": "D4", "moon_sign": _sign_label(moon_rashi, lang), "matrikaraka": jaimini.get("amatyakaraka", "Moon")}
            anchor_3 = {"md": md, "ad": ad, "md_rules_houses": md_houses}
            anchor_4 = {"muntha_house": muntha_house, "moon_60d_transit_note": "Fast transit pressure over Moon/4th axis settles as Mars/Rahu aspect eases."}

            if is_hi:
                baseline = (
                    f"माता और घर ({_sign_label(h4_rashi, 'hi')} चतुर्थ भाव, स्वामी {l4} {l4_house}वें भाव में) "
                    f"और {_sign_label(moon_rashi, 'hi')} चंद्र ({moon_h}वें भाव) के बीच भावनात्मक संवेदनशीलता अभी सक्रिय है।"
                )
                chapter = (
                    f"{chapter_base} पिछले कुछ सप्ताहों में {l4} व {moon_h}वें भाव के चंद्र पर तेज़ गोचर के कारण "
                    f"छोटी बातों पर मतभेद या माँ की चिंता बढ़ी हो सकती है।"
                )
                yearly = f"{muntha_house}वें मुंथा भाव में गोचर संतुलित होते ही अगले 4–6 सप्ताह में घरेलू माहौल सहज होने लगेगा।"
                step = f"{l4} और चंद्र शांति के लिए शाम को माँ के साथ {_house_theme(l4_house, 'hi')} से जुड़ी बात शांति से सुनें और सम्मानपूर्वक जल या चाय भेंट करें।"
            else:
                baseline = (
                    f"With {_sign_label(h4_rashi, 'en')} on your 4th-house axis (lord {l4} in house {l4_house}) and "
                    f"{_sign_label(moon_rashi, 'en')} Moon in house {moon_h}, domestic sensitivity is running high."
                )
                chapter = (
                    f"{chapter_base} Recent transit pressure across {l4} and your house-{moon_h} Moon "
                    f"has amplified unspoken expectations around {_house_theme(l4_house, 'en')}."
                )
                yearly = f"As Moon and {l4} transits clear your house-{muntha_house} Muntha axis over 4–6 weeks, friction with mother eases."
                step = f"Calm {l4} & house-{moon_h} Moon tension: pause arguments around {_house_theme(l4_house, 'en')}, keep your space tidy, and share quiet time with your mother."
        else:
            # general_live_transit fallback: inspect top 2 houses receiving live transit hits
            l1 = RASHI_LORDS[lagna_rashi]
            l1_house = _house_of(int(planets.get(l1, {}).get("rashi", lagna_rashi)), lagna_rashi)
            t_longs = transits.get("longitudes", {})
            jup_r = int((float(t_longs.get("Jupiter", 75.0)) % 360.0) / 30.0)
            sat_r = int((float(t_longs.get("Saturn", 340.0)) % 360.0) / 30.0)
            h_jup = _house_of(jup_r, lagna_rashi)
            h_sat = _house_of(sat_r, lagna_rashi)
            anchor_1 = {"lagna_sign": _sign_label(lagna_rashi, lang), "lagna_lord": l1, "lagna_lord_house": l1_house}
            anchor_2 = {"moon_sign": _sign_label(moon_rashi, lang), "atmakaraka": jaimini["atmakaraka"]}
            anchor_3 = {"md": md, "ad": ad, "md_rules_houses": md_houses}
            anchor_4 = {"top_transit_houses": [h_jup, h_sat], "muntha_house": muntha_house}

            if is_hi:
                baseline = f"{_sign_label(lagna_rashi, 'hi')} लग्न और {_sign_label(moon_rashi, 'hi')} चंद्र पर अभी {h_jup}वें व {h_sat}वें भाव का गोचर सक्रिय है।"
                chapter = chapter_base
                yearly = f"वर्तमान में आपका ध्यान {_house_theme(h_jup, 'hi')} और {_house_theme(h_sat, 'hi')} को संतुलित करने पर है।"
                step = f"आज {_house_theme(h_jup, 'hi')} से जुड़ा एक शांत और स्पष्ट कदम उठाएं।"
            else:
                baseline = f"In your {_sign_label(lagna_rashi, 'en')} chart with {_sign_label(moon_rashi, 'en')} Moon, live transits are concentrating on {_house_theme(h_jup, 'en')} and {_house_theme(h_sat, 'en')}."
                chapter = chapter_base
                yearly = f"This window highlights {_house_theme(muntha_house, 'en')} alongside {_house_theme(h_jup, 'en')}."
                step = f"Focus today's main effort on {_house_theme(h_jup, 'en')}."

    return {
        "domain": dom,
        "binary_verdict": binary_verdict_text,
        "recommended_option": recommended_option,
        "alternate_option": alternate_option,
        "anchor_1_bhava_lord": anchor_1,
        "anchor_2_divisional_jaimini": anchor_2,
        "anchor_3_dasha_trigger": anchor_3,
        "anchor_4_transit_window": anchor_4,
        "baseline_pattern": baseline,
        "current_chapter": chapter,
        "yearly_window": yearly,
        "practical_step": step,
    }
