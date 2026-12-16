import re
from typing import Any, Dict, List, Optional

RASHI_LORDS = [
    "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
    "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
]

WHAT_IF_MARKERS = (
    "what if",
    "suppose",
    "instead",
    "still choose",
    "still do",
    "still go",
    "what about",
    "other option",
    "other one",
    "kya hoga agar",
    "agar main",
    "but i want to",
    "don't wait",
    "dont wait",
)


def is_what_if_query(
    question: str,
    mentor_state: Optional[Dict[str, Any]] = None,
) -> bool:
    q = re.sub(r"[^\w\s'\u0900-\u097F]", " ", (question or "").lower())
    q = re.sub(r"\s+", " ", q).strip()
    if any(m in q for m in WHAT_IF_MARKERS):
        return True
    if mentor_state and mentor_state.get("alternate_option"):
        alt = str(mentor_state["alternate_option"]).lower()
        alt_tokens = [t for t in alt.split() if len(t) >= 3]
        if any(t in q for t in alt_tokens) and ("?" in (question or "") or "still" in q or "if" in q):
            return True
    return False


def resolve_counterfactual_target(
    question: str,
    mentor_state: Optional[Dict[str, Any]] = None,
) -> Dict[str, str]:
    q = (question or "").lower()
    domain = str((mentor_state or {}).get("last_domain", "career"))
    alt = str((mentor_state or {}).get("alternate_option", "Conventional Salaried Job"))
    rec = str((mentor_state or {}).get("recommended_option", "Independent Business / Enterprise"))

    if "job" in q or "naukri" in q or "salaried" in q:
        target = "Conventional Salaried Job"
        domain = "career"
    elif "business" in q or "vyapar" in q or "startup" in q:
        target = "Independent Business / Enterprise"
        domain = "career"
    elif "wait" in q or "immediate" in q or "now" in q:
        target = f"Proceeding Immediately (before {(mentor_state or {}).get('breakthrough_date', 'the peak window')})"
    elif "abroad" in q or "relocate" in q or "move" in q:
        target = "Relocating / Moving Abroad"
        domain = "social"
    elif "stay" in q:
        target = "Staying Put at Home"
        domain = "social"
    elif "love" in q:
        target = "Love / Self-Chosen Partnership"
        domain = "marriage"
    elif "arranged" in q:
        target = "Family-Guided / Arranged Marriage"
        domain = "marriage"
    elif "invest" in q:
        target = "Active Investing"
        domain = "wealth"
    elif "sav" in q:
        target = "Conservative Saving"
        domain = "wealth"
    else:
        target = alt

    return {"target_option": target, "domain": domain, "recommended_option": rec}


def _planet_house(planet: str, planets: Dict[str, Any], lagna_rashi: int) -> int:
    info = planets.get(planet, {})
    if "house" in info:
        return int(info["house"])
    r = int(info.get("rashi", lagna_rashi))
    return ((r - lagna_rashi) % 12) + 1


def evaluate_counterfactual(
    target_option: str,
    domain: str,
    chart_data: Dict[str, Any],
    active_dashas: Dict[str, Any],
    mentor_state: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """
    Evaluates the alternate 'What If' path against Lagna lordships, D10/D9/D2/D24,
    active MD-AD angular relations, and Ashtakavarga bindus to return concrete Pros, Cons,
    and a smart Guardrail.
    """
    is_hi = lang == "hi"
    planets = chart_data.get("planets", {})
    lagna_rashi = int(chart_data.get("lagna", {}).get("rashi", 0))
    sav = chart_data.get("ashtakavarga", {}).get("savByHouse", [28] * 12)
    vim = active_dashas.get("vimshottari", {})
    md = str(vim.get("md", "Rahu"))
    ad = str(vim.get("ad", "Saturn"))
    md_h = _planet_house(md, planets, lagna_rashi)
    ad_h = _planet_house(ad, planets, lagna_rashi)
    angle = ((ad_h - md_h) % 12) + 1
    is_68 = angle in (6, 8)
    bt_date = str((mentor_state or {}).get("breakthrough_date", "the next Dasha shift"))

    l6 = RASHI_LORDS[(lagna_rashi + 5) % 12]
    l7 = RASHI_LORDS[(lagna_rashi + 6) % 12]
    l10 = RASHI_LORDS[(lagna_rashi + 9) % 12]
    l6_h = _planet_house(l6, planets, lagna_rashi)
    l10_h = _planet_house(l10, planets, lagna_rashi)
    sav6 = int(sav[5]) if len(sav) > 5 else 28
    sav11 = int(sav[10]) if len(sav) > 10 else 28

    is_job = "job" in target_option.lower() or "salaried" in target_option.lower()
    is_biz = "business" in target_option.lower() or "enterprise" in target_option.lower()

    if is_hi:
        if is_job:
            assessment = f"यदि आप **{target_option}** चुनते हैं, तो आपकी वर्तमान {md}–{ad} दशा इसे एक स्थिर सुरक्षा कवच की तरह चलाएगी, लेकिन भीतर से स्वतंत्रता की चाह बनी रहेगी।"
            pros: List[str] = [
                f"षष्ठ भाव बल ({sav6} अंक) और {l6} की स्थिति शुरुआती नकदी प्रवाह को सुरक्षित रखकर अनावश्यक वित्तीय उतार-चढ़ाव से बचाती है।",
                f"{ad} चरण में नियमित मासिक वेतन आपको बिना दबाव के अपने मुख्य कौशल निखारने का समय देता है।",
            ]
            cons: List[str] = [
                f"दशमेश {l10} ({l10_h}वें भाव से जुड़ा) और {'6/8 कोणीय दबाव' if is_68 else 'वर्तमान गोचर'} के कारण कठोर बॉस या धीमी पदोन्नति 8–10 महीनों में बेचैनी दे सकती है।",
                "स्वतंत्र निर्णय की कमी से अपनी क्षमता पूरी तरह उपयोग न होने का अहसास हो सकता है।",
            ]
            guardrail = f"नौकरी को केवल {bt_date} तक पूंजी और अनुभव जोड़ने के 12-माह के सुरक्षित पुल (runway) की तरह उपयोग करें; लंबे लॉक-इन बॉन्ड साइन न करें।"
        elif is_biz:
            assessment = f"यदि आप **{target_option}** अभी शुरू करते हैं, तो {md}–{ad} दशा तेज़ सीख तो देगी, पर शुरुआती नकदी अनुशासन की कड़ी परीक्षा लेगी।"
            pros = [
                f"लाभ भाव ({sav11} अंक) और सप्तमेश {l7} स्वतंत्र पहचान तथा सीधे ग्राहक संबंध बनाने की मजबूत क्षमता देते हैं।",
                "अपनी शर्तों पर काम करने से रचनात्मक ऊर्जा और दीर्घकालिक संपत्ति निर्माण तेज होता है।",
            ]
            cons = [
                f"{'6/8 दशा कोण' if is_68 else 'अस्थायी गोचर दबाव'} शुरुआती 6–9 महीनों में भुगतान में देरी या साझेदारों से मतभेद ला सकता है।",
                "बिना पर्याप्त रिजर्व के बड़ा निश्चित खर्च (fixed overhead) मानसिक दबाव बढ़ा सकता है।",
            ]
            guardrail = f"{bt_date} तक कम-लागत (asset-light) मॉडल पर काम करें और उधार की पूंजी से बचें।"
        else:
            assessment = f"यदि आप **{target_option}** का रास्ता चुनते हैं, तो आपकी {md}–{ad} दशा मिश्रित परिणाम देगी—अतिरिक्त सावधानी ज़रूरी होगी।"
            pros = [
                "तत्काल अनुभव मिलने से वास्तविक स्थिति और प्राथमिकताओं की स्पष्ट परीक्षा हो जाती है।",
                f"आपकी लग्न शक्ति और {ad} प्रभाव अनुकूल भागों में त्वरित सीख देते हैं।",
            ]
            cons = [
                f"{'6/8 दशा तनाव' if is_68 else 'कमजोर गोचर संरेखण'} के कारण उम्मीद से अधिक समय और मेहनत लग सकती है।",
                "बिना बैकअप योजना के कदम उठाने पर अस्थायी थकान या भटकाव आ सकता है।",
            ]
            guardrail = f"{bt_date} तक छोटे, पलटने योग्य (reversible) कदम उठाएं और बड़ा जोखिम टालें।"
    else:
        if is_job:
            assessment = f"If you still choose **{target_option}**, your active {md}–{ad} cycle treats it as a steady income shield rather than your final destination."
            pros = [
                f"Your 6th-house service structure ({l6} in House {l6_h}) protects monthly cashflow and insulates you from early revenue volatility.",
                f"During {ad}, predictable responsibilities free up mental bandwidth to sharpen domain mastery without financial panic.",
            ]
            cons = [
                f"Because your 10th lord ({l10} in House {l10_h}) and {'6/8 angular pressure' if is_68 else 'current Dasha tension'} push for autonomy, rigid hierarchy can trigger restlessness after 8–10 months.",
                "Over-committing to a slow-moving corporate track risks delaying independent authority.",
            ]
            guardrail = f"Use a salaried role strictly as a 12-month capital runway until {bt_date}, and avoid signing long lock-in employment bonds."
        elif is_biz:
            assessment = f"If you jump into **{target_option}** right now, your {md}–{ad} cycle rewards initiative while testing cashflow patience."
            pros = [
                f"Your 7th/11th enterprise indicators ({l7} and {sav11} SAV support) back direct client ownership and scalable upside.",
                "Independent execution aligns naturally with your chart's long-term leadership arc.",
            ]
            cons = [
                f"{'A 6/8 Dasha angle' if is_68 else 'Transitional transit pressure'} can stretch payment cycles and test early partner agreements.",
                "Heavy fixed overhead before your peak window risks avoidable stress.",
            ]
            guardrail = f"Keep your venture asset-light with zero unhedged debt until {bt_date}, validating revenue on small pilots first."
        else:
            assessment = f"If you proceed with **{target_option}**, your {md}–{ad} cycle gives fast real-world feedback alongside clear guardrails to watch."
            pros = [
                "Immediate action builds concrete data and removes guesswork quickly.",
                f"Your {md}–{ad} alignment supports learning by doing when scope stays controlled.",
            ]
            cons = [
                f"{'6/8 sub-period friction' if is_68 else 'Transitional Gochar timing'} means results require extra follow-through and patience.",
                "Rushing irreversible commitments before clarity settles increases rework.",
            ]
            guardrail = f"Keep commitments modular and reversible until {bt_date}, reviewing progress every 30 days."

    return {
        "target_option": target_option,
        "domain": domain,
        "assessment": assessment,
        "pros": pros,
        "cons": cons,
        "guardrail": guardrail,
    }
