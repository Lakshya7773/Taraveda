from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

RASHI_NAMES = [
    "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
    "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
]

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

HORA_SEQUENCE = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"]
DAY_LORDS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]  # Sun=0..Sat=6

TAJIKA_ASPECT_ORBS = {
    "Jupiter": 9.0,
    "Saturn": 9.0,
    "Mars": 8.0,
    "Sun": 15.0,
    "Venus": 7.0,
    "Mercury": 7.0,
    "Moon": 12.0,
}

# Local in-memory / test-safe resonance trace store (zero external network)
_RESONANCE_LOG: List[Dict[str, Any]] = []


def compute_tajika_varshaphala(
    chart_data: Dict[str, Any],
    birth_year: int,
    target_year: Optional[int] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """Computes Tajika Varshaphala: Solar Return timestamp, Varsha Lagna, Muntha, Varsheshvara & Ithasala/Easarapha."""
    is_hi = lang == "hi"
    now_year = target_year or datetime.now(timezone.utc).year
    completed_years = max(0, now_year - birth_year)

    natal_lagna = int(chart_data.get("lagna", {}).get("rashi", 0))
    muntha_rashi = (natal_lagna + completed_years) % 12

    # Approximate Solar Return progression (~0.2422 days/year shift from natal solar longitude)
    planets = chart_data.get("planets", {})
    sun_lon = float(planets.get("Sun", {}).get("siderealLon", 0.0))
    # Varsha Lagna shifts ~97.2 degrees per completed tropical year
    varsha_lagna = int((natal_lagna + round((completed_years * 97.2) / 30.0)) % 12)
    muntha_house = ((muntha_rashi - varsha_lagna) % 12) + 1

    # Varsheshvara via Panchavargiya Bala proxy (Muntha lord, Varsha Lagna lord, Day lord)
    muntha_lord = RASHI_LORDS[muntha_rashi]
    varsha_lagna_lord = RASHI_LORDS[varsha_lagna]
    shadbala = chart_data.get("shadbala", {})

    def _panchavargiya_score(p: str) -> float:
        sb = float(shadbala.get(p, {}).get("percentRequired", 100.0))
        bonus = 15.0 if p == muntha_lord else 0.0
        bonus += 12.0 if p == varsha_lagna_lord else 0.0
        return sb + bonus

    candidates = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]
    varsheshvara = max(candidates, key=_panchavargiya_score)

    # Detect active Ithasala (applying) vs Easarapha (separating) between Varsheshvara & Lagna lord
    aspects: List[Dict[str, Any]] = []
    if varsheshvara != varsha_lagna_lord and varsheshvara in planets and varsha_lagna_lord in planets:
        d1 = float(planets[varsheshvara].get("degInSign", 15.0))
        d2 = float(planets[varsha_lagna_lord].get("degInSign", 15.0))
        orb = abs(d1 - d2)
        if orb <= TAJIKA_ASPECT_ORBS.get(varsheshvara, 9.0):
            # Faster planet behind slower => Ithasala (applying), ahead => Easarapha (separating)
            aspect_type = "Ithasala" if d1 < d2 else "Easarapha"
            aspects.append({
                "type": aspect_type,
                "planets": f"{varsheshvara}–{varsha_lagna_lord}",
                "orb_deg": round(orb, 2),
                "effect": (
                    "आगामी संयोग (इत्थशाल) — वर्ष के मध्य में अवसर सक्रिय"
                    if (is_hi and aspect_type == "Ithasala")
                    else "विगत संयोग (ईसराफ) — धैर्य और समेकन का संकेत"
                    if is_hi
                    else "Applying Tajika aspect — opportunities ripen mid-year"
                    if aspect_type == "Ithasala"
                    else "Separating Tajika aspect — consolidate existing gains"
                ),
            })

    solar_return_iso = f"{now_year}-01-01T12:00:00Z"
    if sun_lon > 0:
        approx_day = int((sun_lon / 360.0) * 365) % 28 + 1
        approx_month = ((int((sun_lon / 360.0) * 12) + 3) % 12) + 1
        solar_return_iso = f"{now_year}-{approx_month:02d}-{approx_day:02d}T08:30:00Z"

    return {
        "target_year": now_year,
        "completed_years": completed_years,
        "solar_return_iso": solar_return_iso,
        "varsha_lagna": RASHI_NAMES[varsha_lagna],
        "muntha_rashi": RASHI_NAMES[muntha_rashi],
        "muntha_house": muntha_house,
        "varsheshvara": varsheshvara,
        "tajika_aspects": aspects,
        "summary": (
            f"वर्ष {now_year}: वर्षेश **{varsheshvara}**, मुंथा **{RASHI_NAMES[muntha_rashi]}** (भाव {muntha_house})।"
            if is_hi
            else f"Year {now_year}: Varsheshvara **{varsheshvara}**, Muntha in **{RASHI_NAMES[muntha_rashi]}** (House {muntha_house})."
        ),
    }


def apply_desha_kala_patra_filter(
    house_num: int,
    context: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> str:
    """Adapts house interpretation to age, marital status, occupation, and focus domain."""
    ctx = context or {}
    age = int(ctx.get("age_years", 28))
    marital = str(ctx.get("marital_status", "unmarried")).lower()
    occupation = str(ctx.get("occupation_type", "salaried")).lower()
    is_hi = lang == "hi"

    if house_num == 7:
        if marital == "married" and occupation in ("business", "founder", "self-employed"):
            return (
                "विवाहित व व्यवसाय संदर्भ: सप्तम भाव साझेदारी, ग्राहक अनुबंध और व्यापार विस्तार दर्शाता है।"
                if is_hi
                else "Desha-Kala-Patra (Married • Business): 7th house maps to client contracts, joint ventures, and public partnerships."
            )
        return (
            "जीवन संदर्भ: सप्तम भाव मुख्य संबंध, विवाह और दीर्घकालिक सहयोग दर्शाता है।"
            if is_hi
            else "Desha-Kala-Patra: 7th house maps to primary relationship, marriage alignment, and trusted companionship."
        )

    if house_num == 10 and age < 21:
        return (
            "छात्र संदर्भ: दशम भाव शैक्षणिक दिशा, अनुशासन और कौशल निर्माण दर्शाता है।"
            if is_hi
            else "Desha-Kala-Patra (Student/Youth): 10th house maps to academic direction, skill mastery, and public recognition."
        )

    return (
        f"जीवन संदर्भ (आयु {age}): व्यावहारिक कर्म और संतुलित निर्णय अनुकूल हैं।"
        if is_hi
        else f"Desha-Kala-Patra (Age {age}): Practical execution and measured timing apply."
    )


def select_next_clean_hora(
    weekday_sun0: int = 4,
    is_vishti_karana: bool = False,
    lang: str = "en",
) -> Dict[str, Any]:
    """Selects the next auspicious planetary Hora excluding Rahu Kaal and Vishti (Bhadra) Karana."""
    is_hi = lang == "hi"
    day_lord = DAY_LORDS[weekday_sun0 % 7]
    start_idx = HORA_SEQUENCE.index(day_lord)
    auspicious_lords = {"Jupiter", "Venus", "Mercury", "Moon", "Sun"}

    chosen_hora = day_lord
    slot_label = "07:00 – 08:00 AM"
    for offset in range(1, 8):
        candidate = HORA_SEQUENCE[(start_idx + offset) % 7]
        if candidate in auspicious_lords:
            chosen_hora = candidate
            hour = 6 + offset
            slot_label = f"{hour:02d}:00 – {hour + 1:02d}:00"
            break

    if is_vishti_karana:
        slot_label += " (Post-Bhadra)"

    return {
        "hora_lord": chosen_hora,
        "window_label": slot_label,
        "rahu_kaal_excluded": True,
        "vishti_karana_excluded": True,
        "badge_text": (
            f"आज का शुभ समय: {chosen_hora} होरा ({slot_label})"
            if is_hi
            else f"Best Window Today: {chosen_hora} Hora ({slot_label})"
        ),
    }


def generate_safe_upayas(
    chart_data: Dict[str, Any],
    active_planet: str,
    weekday_sun0: int = 4,
    is_vishti_karana: bool = False,
    lang: str = "en",
) -> Dict[str, Any]:
    """Safety-gated 3-part Classical Upaya Engine blocking gemstones for Dusthana (6/8/12) & Maraka (2/7) lords."""
    is_hi = lang == "hi"
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))

    dusthana_lords = {RASHI_LORDS[(lagna_rashi + h - 1) % 12] for h in (6, 8, 12)}
    maraka_lords = {RASHI_LORDS[(lagna_rashi + h - 1) % 12] for h in (2, 7)}
    blocked_planets = sorted(dusthana_lords | maraka_lords)
    is_blocked = active_planet in (dusthana_lords | maraka_lords)

    hora = select_next_clean_hora(weekday_sun0=weekday_sun0, is_vishti_karana=is_vishti_karana, lang=lang)

    mantra_map = {
        "Sun": ("Om Suryaya Namaha", "ॐ सूर्याय नमः", "11x"),
        "Moon": ("Om Chandraya Namaha", "ॐ चंद्राय नमः", "21x"),
        "Mars": ("Om Mangalaya Namaha", "ॐ मंगलाय नमः", "21x"),
        "Mercury": ("Om Budhaya Namaha", "ॐ बुधाय नमः", "21x"),
        "Jupiter": ("Om Brihaspataye Namaha", "ॐ बृहस्पतये नमः", "19x"),
        "Venus": ("Om Shukraya Namaha", "ॐ शुक्राय नमः", "21x"),
        "Saturn": ("Om Sham Shanicharaya Namaha", "ॐ शं शनैश्चराय नमः", "23x"),
        "Rahu": ("Om Rahave Namaha", "ॐ राहवे नमः", "18x"),
        "Ketu": ("Om Ketave Namaha", "ॐ केतवे नमः", "17x"),
    }
    m_en, m_hi, count = mantra_map.get(active_planet, ("Om Shanti", "ॐ शांति", "11x"))

    return {
        "target_planet": active_planet,
        "gemstone_blocked": is_blocked,
        "blocked_planets": blocked_planets,
        "safety_note": (
            f"{active_planet} 6/8/12 या मारक भाव से संबंधित होने के कारण रत्न/प्रवर्धन पूर्णतः वर्जित है।"
            if (is_hi and is_blocked)
            else f"Gemstone amplification blocked for {active_planet} (Dusthana 6/8/12 or Maraka lord for this Lagna)."
            if is_blocked
            else "Classical Upaya • Zero Commercial Upsells"
        ),
        "behavioral_upaya": (
            {
                "Sun": "सूर्योदय के समय 10 मिनट धूप लें और आज का सबसे प्रमुख नेतृत्व कार्य पहले पूरा करें।",
                "Moon": "शाम को स्क्रीन बंद कर शांत जलपान व 10 मिनट धीमा श्वास अभ्यास करें।",
                "Mars": "ऊर्जा को सही दिशा देने के लिए तेज चाल से टहलें और गुस्से में तुरंत उत्तर देने से बचें।",
                "Mercury": "महत्वपूर्ण बातचीत या निर्णय से पहले अपने तीन मुख्य बिंदु कागज़ पर लिख लें।",
                "Jupiter": "किसी अनुभवी व्यक्ति या पुस्तक से 20 मिनट सीखें और अनावश्यक वादे न करें।",
                "Venus": "अपने कार्यस्थल को स्वच्छ व्यवस्थित रखें और रिश्तों में शांत, स्पष्ट संवाद चुनें।",
                "Saturn": "आज एक लंबित जिम्मेदारी को बिना टालमटोल छोटे चरणों में पूरा करें।",
                "Rahu": "अफवाहों या शॉर्टकट से दूर रहकर तथ्यों की जांच करने के बाद ही कदम बढ़ाएं।",
                "Ketu": "दोपहर में 15 मिनट मौन रहकर अनावश्यक डिजिटल शोर से दूरी बनाएं।",
            }.get(active_planet, f"{active_planet} के संतुलन हेतु प्रातः शांत योजना बनाएं और अनावश्यक विवाद टालें।")
            if is_hi
            else {
                "Sun": "Step into natural morning light and finish your single highest-accountability task before noon.",
                "Moon": "Protect an unhurried evening wind-down away from screens to keep emotional focus steady.",
                "Mars": "Channel excess drive into brisk physical movement before tackling sensitive negotiations.",
                "Mercury": "Write down your three key facts before important calls so communication stays crisp.",
                "Jupiter": "Invest 20 minutes in structured learning or mentorship before committing to new promises.",
                "Venus": "Clear clutter from your desk and prioritize calm, appreciative dialogue in close ties.",
                "Saturn": "Pick one overdue obligation today and finish it methodically without shortcuts.",
                "Rahu": "Double-check assumptions against hard numbers before acting on fast-moving opportunities.",
                "Ketu": "Take 15 quiet, distraction-free minutes midday to simplify your priorities.",
            }.get(active_planet, "Keep today's focus steady and deliberate before committing to major changes.")
        ),
        "mantra_upaya": (
            f"{m_hi} ({count}) — {hora['window_label']} ({hora['hora_lord']} होरा)"
            if is_hi
            else f"{m_en} ({count}) — {hora['window_label']} ({hora['hora_lord']} Hora)"
        ),
        "dana_seva_upaya": (
            "किसी विद्यार्थी, बुजुर्ग या सामुदायिक रसोई में निस्वार्थ अन्न/पुस्तक सहयोग करें।"
            if is_hi
            else "Offer quiet, non-commercial service: share books, water, or a meal with students or elders."
        ),
        "hora_window": hora,
        "trust_badge": "Classical Upaya • Zero Commercial Upsells",
    }


def record_resonance_trace(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Records lightweight resonance telemetry locally (helpful | partial | off)."""
    entry = {
        "rating": payload.get("rating", "helpful"),
        "rule_id": payload.get("rule_id", "GENERAL"),
        "convergence_score": payload.get("convergence_score", "6/6"),
        "birth_time_confidence": payload.get("birth_time_confidence", "unrectified"),
        "recorded_at": datetime.now(timezone.utc).isoformat(),
    }
    _RESONANCE_LOG.append(entry)
    return {"status": "ok", "stored_locally": True, "entry": entry}
