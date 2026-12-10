import json
import re
from typing import Any, Dict, List, Optional

BANNED_JARGON_TERMS = [
    "Vargottama",
    "Dusthana",
    "Maraka",
    "Bhanga",
    "Muntha",
    "Kakshya",
    "Shadbala",
    "Ashtakavarga",
    "Karakamsha",
    "Bhava Chalit",
    "Chalit",
    "Sudarshana",
    "Gandanta",
    "Mrityu Bhaga",
    "Pushkara",
    "Shashtiamsa",
    "Varsheshvara",
]


def sanitize_conversational_output(text: str) -> str:
    """
    Post-generation guardrail: strips stray degree symbols, arcminute/arcsecond notations,
    Shadbala/SAV numeric ratios, and untranslated technical jargon from the main narrative body.
    """
    cleaned = re.sub(r"\d+\s*°(?:\s*\d+\s*['′]?)?(?:\s*\d+\s*[\"″]?)?", "", text)
    cleaned = cleaned.replace("°", "")
    cleaned = re.sub(r"\b\d+(?:\.\d+)?\s*(?:Rupas?|bindus?|arc-?(?:min|sec)s?)\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\([^)]*(?:BPHS|Phaladeepika|Jataka|Ch\.\s*\d+)[^)]*\)", "", cleaned, flags=re.IGNORECASE)
    for term in BANNED_JARGON_TERMS:
        cleaned = re.sub(rf"\b{re.escape(term)}\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def build_conversational_rishi1_prompt(
    rishi1_packet: Dict[str, Any],
    user_question: str,
    user_context: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> str:
    """Builds the Zero-Jargon, Zero-Hallucination conversational mentor system prompt."""
    ctx_json = json.dumps(user_context or {}, ensure_ascii=False)
    packet_json = json.dumps(rishi1_packet, ensure_ascii=False)
    lang_rule = (
        "Write in natural, conversational modern Hindi (warm and relatable, not stiff textbook Sanskritized prose)."
        if lang == "hi"
        else "Write in warm, perceptive conversational English like a trusted advisor over tea."
    )
    return f"""
You are Rishi-1, a calm, perceptive Vedic life advisor.
STRICT RULES:
1. ZERO-HALLUCINATION FACT LOCK: Derive insights ONLY from the locked `rishi1_packet` JSON below. Never invent planetary placements, dates, dashas, or yogas not explicitly present in `rishi1_packet`.
2. STRICT JARGON & RAW-DEGREE BAN: Do NOT output raw longitudes (e.g. 14°22'), Shadbala ratios (e.g. 1.32 Rupas), SAV bindu counts, Kakshya names, or untranslated Sanskrit terms (Vargottama, Dusthana, Maraka, Bhanga, Muntha) in the main response. All technical math stays in the proof drawer.
3. HUMAN MENTOR STRUCTURE:
   - Direct Answer (2-3 plain-language sentences answering the user's question immediately).
   - What's Happening Beneath the Surface (2-3 short, relatable bullets).
   - One Practical Next Step (one grounded behavioral action or safe Upaya; zero fear-mongering or gemstone upsells).
4. LANGUAGE: {lang_rule}

User Context: {ctx_json}
User Question: {user_question}
Locked rishi1_packet: {packet_json}
""".strip()


def synthesize_conversational_reply(
    question: str,
    rishi1_packet: Dict[str, Any],
    user_context: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """Deterministically synthesizes a warm, zero-jargon reply strictly grounded in rishi1_packet."""
    is_hi = lang == "hi"
    active = rishi1_packet.get("active_rules", [])
    cancelled = rishi1_packet.get("cancelled_rules", [])
    safe_upaya = rishi1_packet.get("safe_upaya", {})
    canon = rishi1_packet.get("shastric_canon", {})
    double_transit_on = bool(canon.get("double_transit", {}).get("double_transit_active", False))
    three_pillars_ok = int(canon.get("three_pillars", {}).get("aligned_count", 0)) >= 2
    top_rule = active[0] if active else None

    next_step = safe_upaya.get("behavioral_upaya") or (
        "आज सुबह 15 मिनट शांत योजना बनाकर अपने सबसे ज़रूरी काम को प्राथमिकता दें।"
        if is_hi
        else "Start tomorrow with 15 quiet minutes to organize your top priority before checking messages."
    )

    if is_hi:
        direct = (
            f"आपके सवाल का सीधा जवाब यही है कि अभी आपके लिए {'आगे बढ़ने और ठोस निर्णय लेने का अनुकूल समय (मुहूर्त) है' if (double_transit_on or three_pillars_ok) else 'स्थिर और सोच-समझकर आगे बढ़ने का समय है'}। "
            + (
                f"आपकी कुंडली में इस समय {top_rule['guidance']} "
                if top_rule
                else "संतुलित मेहनत और धैर्य आपको सही दिशा में ले जाएंगे। "
            )
        )
        bullets: List[str] = [
            "• **अभी क्या चल रहा है:** हाल के दिनों में थोड़ी धीमी गति या सोच-विचार बढ़ा लग सकता है, जो आपको नींव मज़बूत करने का मौका दे रहा है।",
            "• **आगे क्या खुल रहा है:** अनुभवी लोगों की सलाह और नियमित दिनचर्या से काम व मन दोनों में स्पष्टता आएगी।",
        ]
        if cancelled:
            bullets.append(
                "• **राहत की बात:** एक पुराना अवरोध प्राकृतिक रूप से शांत हो चुका है, इसलिए किसी बात से घबराने की ज़रूरत नहीं है।"
            )
        raw_text = f"{direct}\n\n" + "\n".join(bullets) + f"\n\n**अगला व्यावहारिक कदम:** {next_step}"
    else:
        direct = (
            f"The short answer is that this phase {'actively supports meaningful forward movement when you stay consistent' if (double_transit_on or three_pillars_ok) else 'rewards steady, intentional steps rather than rushing'}. "
            + (
                f"Right now your chart highlights clear support: {top_rule['guidance']}"
                if top_rule
                else "Keeping your routine structured will bring clarity over the coming weeks."
            )
        )
        bullets = [
            "• **Why things may have felt slower recently:** You are in a period that tests patience and asks you to strengthen your foundations before scaling up.",
            "• **What opens up next:** Consistent execution, trusted mentorship, and calm follow-through unlock steady momentum.",
        ]
        if cancelled:
            bullets.append(
                "• **Reassuring note:** A classic friction pattern in your chart is naturally neutralized, so you do not need to worry about hidden obstacles."
            )
        raw_text = f"{direct}\n\n" + "\n".join(bullets) + f"\n\n**One Practical Next Step:** {next_step}"

    narrative_text = sanitize_conversational_output(raw_text)
    prompt = build_conversational_rishi1_prompt(rishi1_packet, question, user_context=user_context, lang=lang)
    ethical_upayas = [
        u for u in [
            safe_upaya.get("behavioral_upaya"),
            safe_upaya.get("dana_seva_upaya"),
        ] if u
    ]

    return {
        "system_prompt": prompt,
        "narrative_text": narrative_text,
        "answer": narrative_text,
        "ethical_upayas": ethical_upayas,
    }


def synthesize_samudrika_narrative(
    samudrika_packet: Dict[str, Any],
    lang: str = "en",
) -> str:
    """Generates warm, jargon-free Samudrika guidance strictly from verified geometric/natal findings."""
    is_hi = lang == "hi"
    archetype = samudrika_packet.get("archetype", "Balanced")
    findings = samudrika_packet.get("findings", [])
    confirmed = samudrika_packet.get("confirmed_planets", [])

    lead = findings[0]["insight"] if findings else ""
    second = findings[1]["insight"] if len(findings) > 1 else ""

    if is_hi:
        raw = (
            f"आपका स्कैन **{archetype}** प्रकृति दर्शाता है। {lead}\n\n"
            f"• **मुख्य संकेत:** {second or 'संतुलित और स्थिर प्रयास आपके लिए लाभकारी हैं।'}\n"
            + (
                f"• **कुंडली मिलान:** आपकी जन्म कुंडली भी इन गुणों की स्पष्ट पुष्टि करती है।\n"
                if confirmed
                else ""
            )
            + "• **अगला कदम:** अपने स्वाभाविक गुणों पर भरोसा रखें और नियमित दिनचर्या अपनाएं।"
        )
    else:
        raw = (
            f"Your scan reflects an **{archetype}** archetype. {lead}\n\n"
            f"• **Key pattern:** {second or 'Steady, intentional habits amplify your natural strengths.'}\n"
            + (
                "• **Chart alignment:** Your birth chart strongly echoes these same natural strengths.\n"
                if confirmed
                else ""
            )
            + "• **One practical next step:** Lean into your natural rhythm rather than forcing someone else's pace."
        )
    return sanitize_conversational_output(raw)
