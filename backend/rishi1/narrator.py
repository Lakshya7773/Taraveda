import json
import re
from typing import Any, Dict, List, Optional

from .intent_resolver import resolve_query_intent
from .counterfactual_engine import evaluate_counterfactual, is_what_if_query, resolve_counterfactual_target
from .mentor_state import get_mentor_decision_state, save_mentor_decision_state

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

def detect_query_domain(question: str) -> str:
    """Routes incoming English/Hindi/Hinglish queries into 6 life domains."""
    return resolve_query_intent(question)["domain"]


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


def _dedupe_trigrams(text: str) -> str:
    """Removes duplicate sentences that repeat any 3-word phrase, while always preserving bullet headers."""
    lines = text.split("\n")
    seen_trigrams = set()
    out_lines: List[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            out_lines.append(line)
            continue
        if stripped.startswith("•") and ":" in stripped:
            hdr, body = stripped.split(":", 1)
            hdr_full = f"{hdr}:"
            sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body.strip()) if s.strip()]
            kept: List[str] = []
            for idx, s in enumerate(sentences):
                sw = re.findall(r"[a-zA-Z0-9\u0900-\u097F]+", s.lower())
                st = {" ".join(sw[i : i + 3]) for i in range(max(0, len(sw) - 2))}
                # Always keep the first sentence of a bullet; drop subsequent sentences that repeat >=2 trigrams
                if idx == 0 or len(st & seen_trigrams) < 2:
                    kept.append(s)
                    seen_trigrams.update(st)
            out_lines.append(f"{hdr_full} {' '.join(kept)}".strip())
            continue

        words = re.findall(r"[a-zA-Z0-9\u0900-\u097F]+", stripped.lower())
        trigrams = {" ".join(words[i : i + 3]) for i in range(max(0, len(words) - 2))}
        seen_trigrams.update(trigrams)
        out_lines.append(line)
    return "\n".join(out_lines)


def synthesize_conversational_reply(
    question: str,
    rishi1_packet: Dict[str, Any],
    user_context: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """Deterministically synthesizes a warm, zero-jargon Planetary Mentor reply (Standard 5-Part or What-If Pros/Cons)."""
    is_hi = lang == "hi"
    ctx = user_context or {}
    profile_id = str(ctx.get("profile_id", ctx.get("name", "default")))
    session_id = str(ctx.get("session_id", "default"))
    prior_state = get_mentor_decision_state(profile_id, session_id)

    active = rishi1_packet.get("active_rules", [])
    safe_upaya = rishi1_packet.get("safe_upaya", {})
    fp = rishi1_packet.get("domain_fingerprint") or {}
    bw = rishi1_packet.get("breakthrough_windows") or {}
    intent = resolve_query_intent(question)
    routed_domain = fp.get("domain") or intent["domain"]
    query_mode = intent["query_mode"]
    top_rule = active[0] if active else None

    user_name = str(ctx.get("name", ""))
    greet_en = f"{user_name}, " if user_name else ""
    greet_hi = f"{user_name}, " if user_name else ""

    # Mode B: Counterfactual "What If" evaluation
    if is_what_if_query(question, prior_state):
        cf_target = resolve_counterfactual_target(question, prior_state)
        chart_stub = ctx.get("chart_data") or {"lagna": {"rashi": 1}, "planets": {}, "ashtakavarga": {"savByHouse": [28] * 12}}
        dasha_stub = ctx.get("active_dashas") or {"vimshottari": {"md": bw.get("current_phase", {}).get("md_lord", "Rahu"), "ad": bw.get("current_phase", {}).get("ad_lord", "Saturn")}}
        cf = evaluate_counterfactual(
            cf_target["target_option"],
            cf_target["domain"],
            chart_stub,
            dasha_stub,
            mentor_state=prior_state,
            lang=lang,
        )
        if is_hi:
            raw_text = (
                f"{greet_hi}{cf['assessment']}\n\n"
                f"• **पक्ष (Pros — कुंडली का सहारा):** {cf['pros'][0]} {cf['pros'][1]}\n"
                f"• **चुनौतियाँ (Cons — संभावित घर्षण):** {cf['cons'][0]} {cf['cons'][1]}\n\n"
                f"**इसे सुरक्षित कैसे बनाएं (Smart Guardrail):** {cf['guardrail']}"
            )
        else:
            raw_text = (
                f"{greet_en}{cf['assessment']}\n\n"
                f"• **Pros (What supports you in your chart):** {cf['pros'][0]} {cf['pros'][1]}\n"
                f"• **Cons (Where you will face friction):** {cf['cons'][0]} {cf['cons'][1]}\n\n"
                f"**How to Make It Work (Smart Guardrail):** {cf['guardrail']}"
            )
        narrative_text = sanitize_conversational_output(_dedupe_trigrams(raw_text))
        prompt = build_conversational_rishi1_prompt(rishi1_packet, question, user_context=user_context, lang=lang)
        return {
            "system_prompt": prompt,
            "narrative_text": narrative_text,
            "answer": narrative_text,
            "ethical_upayas": [safe_upaya.get("behavioral_upaya")] if safe_upaya.get("behavioral_upaya") else [],
            "suggested_what_if": "",
        }

    # Mode A: Standard / Binary Choice / 5-Part Synthesis
    verdict = fp.get("binary_verdict", "")
    baseline = fp.get("baseline_pattern", "")
    chapter = fp.get("current_chapter", "")
    yearly = fp.get("yearly_window", "")
    cp = bw.get("current_phase", {})
    win = bw.get("breakthrough_window", {})
    act = bw.get("action_matrix", {})
    rec_opt = fp.get("recommended_option") or ""
    alt_opt = fp.get("alternate_option") or ""
    suggested_what_if = (
        f"What if I choose {alt_opt} instead?"
        if alt_opt
        else (f"What if I don't wait until {cp.get('end_date_label', 'then')}?" if query_mode == "timing_window" and cp.get("end_date_label") else "")
    )

    # Save decision context for follow-up "What If" turns
    if rec_opt or query_mode in ("binary_choice", "timing_window"):
        save_mentor_decision_state(
            profile_id,
            {
                "last_domain": routed_domain,
                "recommended_option": rec_opt or (win.get("range_label", "Wait for peak window")),
                "alternate_option": alt_opt or "Proceeding Immediately",
                "breakthrough_date": cp.get("end_date_label") or win.get("start_label", ""),
            },
            session_id=session_id,
        )

    if query_mode == "timing_window" and bw:
        if is_hi:
            raw_text = (
                f"{greet_hi}आपकी कुंडली के अनुसार आपका प्रमुख प्रगति काल **{win['range_label']}** के बीच बन रहा है — {win['mechanism']}\n\n"
                f"• **अभी ऐसा क्यों लग रहा है:** {cp['why_current_phase']}\n"
                f"• **यह चरण कब तक रहेगा:** वर्तमान दबाव वाला चरण **{cp['end_date_label']}** तक धीरे-धीरे कम होकर नए अवसरों में बदलेगा।\n"
                f"• **क्या करें (What to Lean Into):** {act['what_to_do'][0]} साथ ही, {act['what_to_do'][1]}\n"
                f"• **क्या टालें (What to Avoid):** {act['what_to_avoid'][0]} इसके अलावा, {act['what_to_avoid'][1]}\n\n"
                f"**व्यक्तिगत उपाय (One Personal Remedy):** {act['personalized_upaya']}"
            )
        else:
            raw_text = (
                f"{greet_en}your chart points to a clear breakthrough window between **{win['range_label']}**, where {win['mechanism']}\n\n"
                f"• **Why this is happening right now:** {cp['why_current_phase']}\n"
                f"• **How long this current phase lasts:** The present testing sub-period tapers off by **{cp['end_date_label']}**, clearing space for forward momentum.\n"
                f"• **What to Lean Into:** {act['what_to_do'][0]} Also, {act['what_to_do'][1]}\n"
                f"• **What to Avoid:** {act['what_to_avoid'][0]} In addition, {act['what_to_avoid'][1]}\n\n"
                f"**One Personal Remedy:** {act['personalized_upaya']}"
            )
    elif is_hi:
        lead = verdict if (query_mode == "binary_choice" and verdict) else (baseline or (top_rule["guidance"] if top_rule else ""))
        show_text = baseline if (query_mode == "binary_choice" and baseline) else (chapter or (top_rule["guidance"] if top_rule else ""))
        end_lbl = cp.get("end_date_label", "")
        next_step = fp.get("practical_step") or safe_upaya.get("behavioral_upaya", "")
        bullets: List[str] = [
            f"• **कुंडली का संकेत:** {show_text}",
            f"• **वर्तमान दशा और अवधि:** {yearly}" + (f" (वर्तमान चरण **{end_lbl}** तक रहेगा)" if end_lbl else ""),
        ]
        if query_mode == "binary_choice":
            do_line = act.get("what_to_do", [""])[0] if act else ""
            avoid_line = act.get("what_to_avoid", [""])[0] if act else ""
            if do_line:
                bullets.append(f"• **क्या करें (What to Lean Into):** {do_line}")
            if avoid_line:
                bullets.append(f"• **क्या टालें (What to Avoid):** {avoid_line}")
        cue = f"\n\n*यदि आप दूसरा विकल्प आज़माना चाहते हैं, तो पूछें: \"{suggested_what_if}\"*" if suggested_what_if else ""
        step_tail = f"\n\n**अगला व्यावहारिक कदम:** {next_step}" if (query_mode != "binary_choice" and next_step) else ""
        raw_text = f"{greet_hi}{lead}\n\n" + "\n".join(bullets) + step_tail + cue
    else:
        lead = verdict if (query_mode == "binary_choice" and verdict) else (baseline or (top_rule["guidance"] if top_rule else ""))
        show_text = baseline if (query_mode == "binary_choice" and baseline) else (chapter or (top_rule["guidance"] if top_rule else ""))
        end_lbl = cp.get("end_date_label", "")
        next_step = fp.get("practical_step") or safe_upaya.get("behavioral_upaya", "")
        bullets = [
            f"• **What your chart shows:** {show_text}",
            f"• **Current Dasha & timing:** {yearly}" + (f" (This phase runs until **{end_lbl}**.)" if end_lbl else ""),
        ]
        if query_mode == "binary_choice":
            do_line = act.get("what_to_do", [""])[0] if act else ""
            avoid_line = act.get("what_to_avoid", [""])[0] if act else ""
            if do_line:
                bullets.append(f"• **What to Lean Into:** {do_line}")
            if avoid_line:
                bullets.append(f"• **What to Avoid:** {avoid_line}")
        cue = f"\n\n*If you are considering the other path instead, ask \"{suggested_what_if}\" and I will walk you through the exact pros and cons for your chart.*" if suggested_what_if else ""
        step_tail = f"\n\n**One Practical Next Step:** {next_step}" if (query_mode != "binary_choice" and next_step) else ""
        raw_text = f"{greet_en}{lead}\n\n" + "\n".join(bullets) + step_tail + cue

    narrative_text = sanitize_conversational_output(_dedupe_trigrams(raw_text))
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
        "suggested_what_if": suggested_what_if,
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
