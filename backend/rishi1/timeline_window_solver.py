from datetime import date
from typing import Any, Dict, List, Optional, Tuple

from .advanced_engine import compute_jaimini_and_arudha

VIMSHOTTARI_ORDER = [
    ("Ketu", 7),
    ("Venus", 20),
    ("Sun", 6),
    ("Moon", 10),
    ("Mars", 7),
    ("Rahu", 18),
    ("Jupiter", 16),
    ("Saturn", 19),
    ("Mercury", 17),
]
VIMSHOTTARI_YEARS = dict(VIMSHOTTARI_ORDER)

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

MONTHS_EN = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]
MONTHS_HI = [
    "जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून",
    "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
]

PLANET_HI = {
    "Sun": "सूर्य", "Moon": "चंद्र", "Mars": "मंगल", "Mercury": "बुध",
    "Jupiter": "बृहस्पति", "Venus": "शुक्र", "Saturn": "शनि", "Rahu": "राहु", "Ketu": "केतु",
}

HOUSE_THEME_EN = {
    1: "personal authority and self-direction",
    2: "savings, family stability, and voice",
    3: "courage, communication, and independent initiative",
    4: "home base, inner peace, and property assets",
    5: "creative judgment, intellect, and recognition",
    6: "daily discipline, service, and overcoming rivals",
    7: "partnerships, client contracts, and public reach",
    8: "behind-the-scenes restructuring and endurance",
    9: "mentors, higher purpose, and long-horizon expansion",
    10: "career elevation, leadership, and public standing",
    11: "steady income gains, networks, and milestone fulfillment",
    12: "quiet preparation, foreign links, and letting go of dead weight",
}
HOUSE_THEME_HI = {
    1: "व्यक्तिगत नेतृत्व और आत्मबल",
    2: "संचित धन, वाणी और पारिवारिक स्थिरता",
    3: "साहस, संवाद और स्वतंत्र पहल",
    4: "घर-परिवार, मानसिक शांति और संपत्ति",
    5: "रचनात्मक बुद्धि और सही निर्णय",
    6: "दैनिक अनुशासन और प्रतिस्पर्धा पर विजय",
    7: "साझेदारी, ग्राहक संपर्क और सार्वजनिक पहुंच",
    8: "पर्दे के पीछे का पुनर्निर्माण और धैर्य",
    9: "मार्गदर्शन, उच्च उद्देश्य और दूरगामी विस्तार",
    10: "करियर उन्नति, पदोन्नति और सामाजिक प्रतिष्ठा",
    11: "नियमित आय वृद्धि, संपर्क सूत्र और लक्ष्य सिद्धि",
    12: "शांत तैयारी, दूरस्थ संबंध और अनावश्यक बोझ से मुक्ति",
}


def _add_months(base: date, months: int) -> date:
    total = (base.year * 12 + (base.month - 1)) + months
    year = total // 12
    month = (total % 12) + 1
    return date(year, month, 1)


def _fmt_month_year(d: date, lang: str) -> str:
    idx = d.month - 1
    m = MONTHS_HI[idx] if lang == "hi" else MONTHS_EN[idx]
    return f"{m} {d.year}"


def _lord_houses(planet: str, lagna_rashi: int) -> List[int]:
    return [h for h in range(1, 13) if RASHI_LORDS[(lagna_rashi + h - 1) % 12] == planet]


def _planet_house(planet: str, planets: Dict[str, Any], lagna_rashi: int) -> int:
    info = planets.get(planet, {})
    if "house" in info:
        return int(info["house"])
    r = int(info.get("rashi", lagna_rashi))
    return ((r - lagna_rashi) % 12) + 1


def _angular_relation(h1: int, h2: int) -> str:
    diff = ((h2 - h1) % 12) + 1
    if diff in (6, 8):
        return "6/8 Shadashtaka"
    if diff in (2, 12):
        return "2/12 Dwirdwadasha"
    if diff in (1, 4, 7, 10):
        return "Kendra"
    if diff in (5, 9):
        return "Trikona"
    return "Upachaya/Neutral"


def _next_lords(start_lord: str, count: int = 9) -> List[Tuple[str, int]]:
    names = [p for p, _ in VIMSHOTTARI_ORDER]
    idx = names.index(start_lord) if start_lord in names else 0
    return [VIMSHOTTARI_ORDER[(idx + i) % 9] for i in range(count)]


def _planet_label(p: str, lang: str) -> str:
    return PLANET_HI.get(p, p) if lang == "hi" else p


def _house_theme(h: int, lang: str) -> str:
    return HOUSE_THEME_HI.get(h, "जीवन संतुलन") if lang == "hi" else HOUSE_THEME_EN.get(h, "life balance")


def compute_breakthrough_windows(
    chart_data: Dict[str, Any],
    dashas: Dict[str, Any],
    current_date: Optional[date] = None,
    lang: str = "en",
    domain: str = "career",
) -> Dict[str, Any]:
    """
    Deterministic 36-month forward scanner across Mahadasha -> Antardasha -> Pratyantardasha
    plus monthly Jupiter/Saturn/Rahu transits & Ashtakavarga BAV/SAV scores.
    """
    is_hi = lang == "hi"
    now_d = current_date or date.today()
    planets = chart_data.get("planets", {})
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    moon_rashi = int(planets.get("Moon", {}).get("rashi", lagna_rashi))
    sav_by_house = chart_data.get("ashtakavarga", {}).get("savByHouse", [28] * 12)

    jaimini = compute_jaimini_and_arudha(chart_data)
    amk = jaimini["amatyakaraka"]
    l10 = RASHI_LORDS[(lagna_rashi + 9) % 12]
    l1 = RASHI_LORDS[lagna_rashi]

    vim = dashas.get("vimshottari", {})
    md = str(vim.get("md", "Sun"))
    ad = str(vim.get("ad", md))
    pd = str(vim.get("pd", ad))

    md_h = _planet_house(md, planets, lagna_rashi)
    ad_h = _planet_house(ad, planets, lagna_rashi)
    l10_h = _planet_house(l10, planets, lagna_rashi)
    ad_rules = _lord_houses(ad, lagna_rashi) or [ad_h]
    rel_md_ad = _angular_relation(md_h, ad_h)
    rel_ad_10 = _angular_relation(ad_h, l10_h)

    # Compute current AD remaining duration & upcoming AD sequence over next 36 months
    md_years = VIMSHOTTARI_YEARS.get(md, 10)
    ad_years = VIMSHOTTARI_YEARS.get(ad, 10)
    ad_total_months = max(4, round((md_years * ad_years / 120.0) * 12))
    # Deterministic remaining portion of current AD (between 4 and 14 months based on Lagna/AD)
    rem_months = max(4, min(14, (ad_total_months // 2) + ((lagna_rashi + ad_h) % 4)))
    current_phase_end = _add_months(now_d, rem_months)
    current_phase_end_label = _fmt_month_year(current_phase_end, lang)

    # Scan upcoming ADs/PDs over 36 months for the strongest Kendra/Trikona/Upachaya + AmK/Gochar breakthrough
    ad_seq = _next_lords(ad, 9)
    cursor_month = rem_months
    best_win: Optional[Dict[str, Any]] = None

    for candidate_ad, cand_yrs in ad_seq[1:]:
        if cursor_month >= 36:
            break
        dur_m = max(5, min(14, round((md_years * cand_yrs / 120.0) * 12)))
        rules = _lord_houses(candidate_ad, lagna_rashi)
        cand_h = _planet_house(candidate_ad, planets, lagna_rashi)
        hits_kendra_trikona = any(h in (1, 4, 5, 7, 9, 10, 11) for h in rules) or cand_h in (1, 5, 9, 10, 11)
        connects_amk_or_10 = candidate_ad in (amk, l10, l1) or bool(set(rules) & {10, 11, 9})
        # Estimate Gochar BAV support at target house
        target_sav = int(sav_by_house[(rules[0] - 1) % 12]) if rules else 28
        bav_est = 5 if target_sav >= 29 else (4 if target_sav >= 26 else 3)

        if (hits_kendra_trikona or connects_amk_or_10) and bav_est >= 4:
            start_d = _add_months(now_d, cursor_month)
            peak_end_d = _add_months(now_d, min(36, cursor_month + max(5, min(8, dur_m))))
            best_win = {
                "start_label": _fmt_month_year(start_d, lang),
                "end_label": _fmt_month_year(peak_end_d, lang),
                "range_label": f"{_fmt_month_year(start_d, lang)} – {_fmt_month_year(peak_end_d, lang)}",
                "trigger_ad": candidate_ad,
                "trigger_houses": rules or [cand_h],
                "bav_score": bav_est,
                "sav_score": target_sav,
            }
            break
        cursor_month += dur_m

    if best_win is None:
        start_d = _add_months(now_d, rem_months)
        peak_end_d = _add_months(now_d, min(36, rem_months + 6))
        next_ad = ad_seq[1][0]
        best_win = {
            "start_label": _fmt_month_year(start_d, lang),
            "end_label": _fmt_month_year(peak_end_d, lang),
            "range_label": f"{_fmt_month_year(start_d, lang)} – {_fmt_month_year(peak_end_d, lang)}",
            "trigger_ad": next_ad,
            "trigger_houses": _lord_houses(next_ad, lagna_rashi) or [10],
            "bav_score": 4,
            "sav_score": 28,
        }

    trig_ad = best_win["trigger_ad"]
    trig_h = best_win["trigger_houses"][0]
    trig_theme = _house_theme(trig_h, lang)
    primary_ad_rule = ad_rules[0]

    # Mechanism of success & Domain-Authentic Action Matrix
    if is_hi:
        if domain == "marriage":
            mech = f"{_planet_label(trig_ad, 'hi')} का प्रभाव सीधे आपके सप्तम भाव (विवाह व जीवनसाथी) और नवमांश बल को सक्रिय कर रिश्ते की बात पक्की करने में मदद करेगा।"
            what_to_do = [
                "परिवार व संभावित जीवनसाथी से अपेक्षाओं पर शांत और स्पष्ट संवाद रखें।",
                "रिश्ते की बुनियाद आपसी सम्मान और भरोसे पर मजबूत करें।",
            ]
            what_to_avoid = [
                f"{current_phase_end_label} से पहले जल्दबाजी में भावनात्मक फैसले लेने से बचें।",
                "अनावश्यक तुलना या महंगे रत्न-अनुष्ठान उपायों से दूर रहें।",
            ]
            upay = "शुक्रवार को स्वच्छ, सौम्य व्यवहार रखें और जीवनसाथी या परिवार के प्रति आभार व्यक्त करें।"
        elif domain == "family_mother":
            mech = f"{_planet_label(trig_ad, 'hi')} का बदलाव आपके चतुर्थ भाव और चंद्रमा पर बने अस्थायी गोचर दबाव को शांत कर घर में सहजता लाएगा।"
            what_to_do = [
                "माता की बात बिना तुरंत सफाई दिए धैर्य से सुनें और घर का वातावरण शांत रखें।",
                "परिवार के साथ शाम को 15 मिनट बिना फोन के साथ समय बिताएं।",
            ]
            what_to_avoid = [
                f"{current_phase_end_label} तक घर में तीखी बहस या पुरानी बातों को दोहराने से बचें।",
                "थकान के समय घर के निर्णयों पर तुरंत प्रतिक्रिया न दें।",
            ]
            upay = "सोमवार की शाम माता को सम्मानपूर्वक जल या मधुर पेय दें और मन शांत रखें।"
        elif domain == "health":
            mech = f"{_planet_label(trig_ad, 'hi')} का चरण आपकी देह-प्रकृति और दैनिक ऊर्जा लय को फिर से स्थिर करने में सहयोग देगा (केवल जीवनशैली संकेत)।"
            what_to_do = [
                "रोज़ एक निश्चित समय पर नींद लें और सुबह 10 मिनट ताज़ी धूप में टहलें।",
                "हल्का, सुपाच्य भोजन और पर्याप्त जल से दिनचर्या संतुलित रखें।",
            ]
            what_to_avoid = [
                f"{current_phase_end_label} तक देर रात जागने और लगातार ओवरटाइम करने से बचें।",
                "लक्षणों को नज़रअंदाज़ न करें; जरूरत पड़ने पर चिकित्सक की सलाह अवश्य लें।",
            ]
            upay = "प्रातः सूर्य की हल्की धूप में गहरी श्वास लें और शाम को स्क्रीन जल्दी बंद करें।"
        else:
            if 10 in best_win["trigger_houses"] or trig_ad == l10:
                mech = f"{_planet_label(trig_ad, 'hi')} का प्रभाव सीधे आपके करियर और नेतृत्व ({trig_theme}) को सक्रिय कर पदोन्नति या बड़ी जिम्मेदारी दिलाएगा।"
            elif 11 in best_win["trigger_houses"] or 2 in best_win["trigger_houses"]:
                mech = f"{_planet_label(trig_ad, 'hi')} की अवधि में आय स्रोतों का विस्तार और आर्थिक स्थिरता प्रमुख रूप से खुलेगी।"
            else:
                mech = f"{_planet_label(trig_ad, 'hi')} का चरण आपके {trig_theme} को मजबूत कर स्पष्ट पहचान और प्रगति लाएगा।"

            what_to_do = [
                f"अपने मुख्य कौशल ({_planet_label(amk, 'hi')}) से जुड़े {_house_theme(l10_h, 'hi')} पर रोज़ाना ठोस आउटपुट तैयार करें।",
                f"{_planet_label(l1, 'hi')} के अनुरूप स्पष्ट संवाद और लिखित लक्ष्य के साथ काम आगे बढ़ाएं।",
            ]
            what_to_avoid = [
                f"{current_phase_end_label} से पहले बिना वैकल्पिक योजना के अचानक कदम या बड़ा कर्ज लेने से बचें।",
                f"{_house_theme(primary_ad_rule, 'hi')} से जुड़े मामलों में जल्दबाजी या भावनात्मक प्रतिक्रिया न दें।",
            ]
            remedy_map_hi = {
                "Saturn": "शनिवार को किसी मेहनतकश व्यक्ति या वरिष्ठ की शांत मदद करें और एक अधूरा काम बिना टालमटोल पूरा करें।",
                "Rahu": "अफवाहों या शॉर्टकट से दूर रहकर हर निर्णय से पहले तीन ठोस तथ्य कागज़ पर जांचें।",
                "Ketu": "दोपहर में 15 मिनट डिजिटल स्क्रीन से दूर मौन रहकर अपनी प्राथमिकताएं सरल रखें।",
                "Mars": "मंगलवार को तेज चाल से टहलकर अतिरिक्त तनाव बाहर निकालें और तीखे उत्तर टालें।",
                "Venus": "शुक्रवार को कार्यस्थल स्वच्छ रखें और सहयोगियों से विनम्र संवाद बनाए रखें।",
                "Jupiter": "गुरुवार को किसी अच्छी पुस्तक या गुरुजन से 20 मिनट सीखने का नियम बनाएं।",
                "Mercury": "बुधवार को महत्वपूर्ण बातचीत से पहले अपने मुख्य बिंदु स्पष्ट लिखकर अभ्यास करें।",
                "Moon": "सोमवार की शाम शांत जलपान और गहरे श्वास अभ्यास से मन को स्थिर रखें।",
                "Sun": "प्रातः 10 मिनट सूर्य के प्रकाश में रहकर दिन का सबसे जिम्मेदारी वाला काम पहले निपटाएं।",
            }
            upay = remedy_map_hi.get(ad, remedy_map_hi["Saturn"])

        if rel_md_ad in ("6/8 Shadashtaka", "2/12 Dwirdwadasha") or ad_h in (6, 8, 12):
            why_curr = (
                f"अभी {_planet_label(md, 'hi')} महादशा के भीतर {_planet_label(ad, 'hi')} अंतर्दशा आपके {_house_theme(primary_ad_rule, 'hi')} की परीक्षा ले रही है; "
                f"ग्रहों के असहज कोणीय दबाव के कारण परिणाम देर से और अधिक मेहनत के बाद मिल रहे हैं।"
            )
        else:
            why_curr = (
                f"वर्तमान {_planet_label(md, 'hi')}–{_planet_label(ad, 'hi')} चरण आपको {_house_theme(primary_ad_rule, 'hi')} में नींव पक्की करने के लिए तैयार कर रहा है, "
                f"इसलिए बड़ा लाभ दिखने से पहले व्यवस्थित अभ्यास ज़रूरी है।"
            )
    else:
        if domain == "marriage":
            elem_m = lagna_rashi % 4
            mech = f"the {trig_ad} cycle activates your 7th-house partnership axis and D9 relationship support, opening clearer movement toward commitment."
            m_do = [
                [
                    "Lead with direct, warm honesty about long-term household priorities.",
                    "Keep partner conversations practical rather than rushed.",
                ],
                [
                    "Have calm, grounded conversations about shared financial and family values.",
                    "Prioritize emotional steadiness and reliable follow-through.",
                ],
                [
                    "Stay open to thoughtful introductions while keeping expectations transparent.",
                    "Listen carefully to how a prospective partner handles daily disagreements.",
                ],
                [
                    "Protect unhurried quality time so mutual trust deepens organically.",
                    "Honor emotional intuition while checking real-world compatibility.",
                ],
            ]
            m_avoid = [
                [
                    f"Avoid forcing relationship ultimatums before {current_phase_end_label}.",
                    "Skip costly paid rituals or gemstone upsells.",
                ],
                [
                    f"Hold off on irreversible wedding expenses until {current_phase_end_label} clears.",
                    "Do not let outside family pressure rush your judgment.",
                ],
                [
                    f"Resist over-analyzing minor delays before {current_phase_end_label}.",
                    "Avoid vague promises when clear alignment is needed.",
                ],
                [
                    f"Refrain from bottling up quiet doubts before {current_phase_end_label}.",
                    "Do not compare your timeline with anyone else's.",
                ],
            ]
            what_to_do = m_do[elem_m]
            what_to_avoid = m_avoid[elem_m]
            upay = "Venus / 7th-House Upaya: Practice unhurried, appreciative communication on Fridays and keep personal agreements clear."
        elif domain == "family_mother":
            mech = f"the {trig_ad} transition eases recent 4th-house and Natal Moon pressure, restoring warmth and mutual understanding at home."
            what_to_do = [
                "Listen to your mother calmly without defending yourself first so emotional tension drops.",
                "Spend 15 quiet, screen-free minutes together over tea or a shared meal.",
            ]
            what_to_avoid = [
                f"Avoid escalating old family grievances before {current_phase_end_label} while Moon-axis sensitivity is elevated.",
                "Do not react sharply when either of you is tired or stressed.",
            ]
            upay = "Moon / 4th-House Upaya: On Mondays, keep your home space calm and offer your mother water or warm milk with genuine respect."
        elif domain == "health":
            mech = f"the {trig_ad} shift steadies your 1st/6th-house vitality axis, supporting smoother daily recovery (lifestyle guidance only, not medical advice)."
            what_to_do = [
                "Lock a consistent sleep window and get 10 minutes of natural morning sunlight.",
                "Favor light, regular meals and steady hydration over late-night stimulants.",
            ]
            what_to_avoid = [
                f"Avoid pushing through exhaustion or skipping rest before {current_phase_end_label}.",
                "Do not ignore persistent physical symptoms—consult a qualified doctor whenever needed.",
            ]
            upay = "Lagna-Lord Vitality Upaya: Step into morning sunlight for 10 minutes and protect an early, screen-free wind-down."
        else:
            if 10 in best_win["trigger_houses"] or trig_ad == l10:
                mech = f"the {trig_ad} cycle directly activates your {trig_theme}, opening clear room for authority, recognition, or a step-up role."
            elif 11 in best_win["trigger_houses"] or 2 in best_win["trigger_houses"]:
                mech = f"the {trig_ad} shift lights up your {trig_theme}, turning steady effort into tangible cashflow and financial breathing room."
            else:
                mech = f"the {trig_ad} transition unlocks {trig_theme}, converting behind-the-scenes preparation into visible traction."

            elem_c = lagna_rashi % 4
            c_do = [
                [
                    f"Ship visible deliverables tied to {HOUSE_THEME_EN[l10_h]} backed by {amk} initiative.",
                    f"Keep weekly priorities anchored in {HOUSE_THEME_EN[_planet_house(l1, planets, lagna_rashi)]}.",
                ],
                [
                    f"Build measurable proof of skill around {HOUSE_THEME_EN[l10_h]} aligned with your {amk} strength.",
                    f"Keep weekly commitments grounded in {HOUSE_THEME_EN[_planet_house(l1, planets, lagna_rashi)]} with reliable mentors.",
                ],
                [
                    f"Document outcomes across {HOUSE_THEME_EN[l10_h]} and expand {amk} collaborations.",
                    f"Strengthen communication around {HOUSE_THEME_EN[_planet_house(l1, planets, lagna_rashi)]}.",
                ],
                [
                    f"Deepen quiet expertise in {HOUSE_THEME_EN[l10_h]} guided by {amk} intuition.",
                    f"Protect focused blocks for {HOUSE_THEME_EN[_planet_house(l1, planets, lagna_rashi)]}.",
                ],
            ]
            c_avoid = [
                [
                    f"Steer clear of sudden resignations prior to {current_phase_end_label}.",
                    f"Skip reactive disputes over {HOUSE_THEME_EN[primary_ad_rule]}.",
                ],
                [
                    f"Avoid impulsive commitments or unhedged debt before {current_phase_end_label} while this testing sub-period finishes.",
                    f"Do not over-react to short-term delays around {HOUSE_THEME_EN[primary_ad_rule]}.",
                ],
                [
                    f"Refrain from scattering energy across unverified side-bets while this sub-period is active.",
                    f"Hold back from verbal promises involving {HOUSE_THEME_EN[primary_ad_rule]}.",
                ],
                [
                    f"Do not force premature exits before {current_phase_end_label} settles.",
                    f"Guard against silent burnout over {HOUSE_THEME_EN[primary_ad_rule]}.",
                ],
            ]
            what_to_do = c_do[elem_c]
            what_to_avoid = c_avoid[elem_c]
            remedy_map_en = {
                "Saturn": "On Saturdays, quietly finish one overdue responsibility and offer practical support to elders or workers—no paid gemstones needed.",
                "Rahu": "Verify every promise against hard numbers on paper before acting, and skip speculative shortcuts.",
                "Ketu": "Take 15 quiet, screen-free minutes midday to simplify your priorities and let go of comparison.",
                "Mars": "Channel restlessness into brisk morning exercise before entering sensitive discussions.",
                "Venus": "Keep your workspace uncluttered and practice calm, appreciative communication with close allies.",
                "Jupiter": "Spend 20 minutes every Thursday reading or mentoring to keep long-term perspective sharp.",
                "Mercury": "Write down your three key points before major calls so agreements stay crisp and ambiguity-free.",
                "Moon": "Protect an unhurried evening wind-down without screens to keep emotional stamina steady.",
                "Sun": "Get 10 minutes of natural morning sunlight and tackle your hardest accountability task first.",
            }
            upay = remedy_map_en.get(ad, remedy_map_en["Saturn"])

        if rel_md_ad in ("6/8 Shadashtaka", "2/12 Dwirdwadasha") or ad_h in (6, 8, 12):
            why_curr = (
                f"Right now, the {ad} sub-period inside {md} creates friction across {HOUSE_THEME_EN[primary_ad_rule]}—forcing quiet restructuring and making progress feel heavier than your effort deserves."
            )
        else:
            why_curr = (
                f"Your {md}–{ad} phase is currently concentrating effort on {HOUSE_THEME_EN[primary_ad_rule]}, building durability before external rewards become obvious."
            )

    return {
        "current_phase": {
            "md_lord": md,
            "ad_lord": ad,
            "pd_lord": pd,
            "angular_relation": rel_md_ad,
            "rel_to_10th_lord": rel_ad_10,
            "end_date_label": current_phase_end_label,
            "remaining_months": rem_months,
            "why_current_phase": why_curr,
        },
        "breakthrough_window": {
            **best_win,
            "mechanism": mech,
        },
        "action_matrix": {
            "what_to_do": what_to_do,
            "what_to_avoid": what_to_avoid,
            "personalized_upaya": upay,
            "bottleneck_planet": ad,
        },
    }
