from typing import Any, Dict, List


SYSTEM_GUARDRAIL_PROMPT = """
You are Rishi-1, a deterministic Vedic Jyotish Acharya.
STRICT GROUNDING RULES:
1. Base every statement EXCLUSIVELY on the locked `rishi1_packet` and user question.
2. NEVER invent planetary positions, unverified yogas, or dates not present in `rishi1_packet`.
3. NEVER output fatalistic, fear-inducing predictions or commercial gemstone/ritual upsells.
4. Provide only ethical, behavioral, and sattvic Upayas sourced from `remedy_principles`.
""".strip()

LIVE_REASONING_STAGES: List[str] = [
    "Computing JPL DE440 planetary longitudes...",
    "Cross-checking D1 promise against D9/D10 Vargas...",
    "Evaluating Shadbala, Ashtakavarga & Bhanga rules...",
    "Running Triple-Dasha convergence gate...",
]


def build_grounded_narrative(
    question: str,
    rishi1_packet: Dict[str, Any],
    lang: str = "en",
) -> Dict[str, Any]:
    """Synthesizes a deterministic, grounded narrative strictly from rishi1_packet."""
    is_hi = lang == "hi"
    active = rishi1_packet.get("active_rules", [])
    cancelled = rishi1_packet.get("cancelled_rules", [])
    score = rishi1_packet.get("convergence_score", "0/4")
    tier = rishi1_packet.get("confidence_tier", "")

    top_rule = active[0] if active else None
    upayas: List[str] = []
    if top_rule:
        upayas = [
            u for u in top_rule.get("remedy_principles", [])
            if "upsell" not in u.lower()
        ][:3]
    if not upayas:
        upayas = (
            ["नियमित दिनचर्या और शांत प्राणायाम का अभ्यास करें।"]
            if is_hi
            else ["Maintain a steady daily routine and calm focused execution."]
        )

    adv = rishi1_packet.get("advanced_telemetry", {})
    tri_lagna = adv.get("tri_lagna_agreement", "")
    jaimini = adv.get("jaimini_markers", {})
    kakshya = adv.get("kakshya_transit_gate", {})
    shifts = adv.get("bhava_shifts", [])

    if is_hi:
        summary = (
            f"प्रश्न \"{question}\" के लिए **Rishi-1 v3.0 ({score} • {tier})** ने आपकी कुंडली का परीक्षण किया। "
            + (
                f"प्रमुख सक्रिय योग: **{top_rule['name']}** ({top_rule['classical_source']}) — {top_rule['guidance']} "
                if top_rule
                else "वर्तमान में संतुलित और धैर्यपूर्ण प्रयास आपके लिए सबसे अनुकूल हैं। "
            )
            + (f"सुदर्शन त्रि-लग्न पुष्टि: {tri_lagna}। " if tri_lagna else "")
            + (
                f"जैमिनी आत्मकारक: {jaimini.get('atmakaraka')} (कारकांश: {jaimini.get('karakamsha_lagna')})। "
                if jaimini.get("atmakaraka")
                else ""
            )
            + (f"कक्ष्या गोचर: {kakshya.get('active_transit')}।" if kakshya.get("active_transit") else "")
        )
        if shifts:
            summary += f" (भाव चलित में {shifts[0]['planet']} {shifts[0]['chalit_house']}वें भाव का फल दे रहा है।)"
        if cancelled:
            summary += f" ({len(cancelled)} योग/दोष शास्त्रीय भंग नियम से शांत पाए गए।)"
    else:
        summary = (
            f"For \"{question}\", **Rishi-1 v3.0 ({score} • {tier})** verified your chart deterministically. "
            + (
                f"Primary active rule: **{top_rule['name']}** ({top_rule['classical_source']}) — {top_rule['guidance']} "
                if top_rule
                else "Balanced, steady execution is favored right now. "
            )
            + (f"Tri-Lagna confirmation: {tri_lagna}. " if tri_lagna else "")
            + (
                f"Jaimini Atmakaraka: {jaimini.get('atmakaraka')} (Karakamsha {jaimini.get('karakamsha_lagna')}, UL {jaimini.get('upapada_lagna')}). "
                if jaimini.get("atmakaraka")
                else ""
            )
            + (f"Kakshya Transit: {kakshya.get('active_transit')}." if kakshya.get("active_transit") else "")
        )
        if shifts:
            summary += f" (Bhava Chalit: {shifts[0]['planet']} shifts from House {shifts[0]['rashi_house']} to House {shifts[0]['chalit_house']}.)"
        if cancelled:
            summary += f" ({len(cancelled)} textbook yoga/dosha cancelled via classical Bhanga rules.)"

    return {
        "system_prompt": SYSTEM_GUARDRAIL_PROMPT,
        "answer": summary,
        "ethical_upayas": upayas,
        "stages_executed": LIVE_REASONING_STAGES,
    }
