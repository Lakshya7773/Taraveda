from typing import Any, Dict, List, Optional
from .narrator import (
    build_conversational_rishi1_prompt,
    sanitize_conversational_output,
    synthesize_conversational_reply,
)

SYSTEM_GUARDRAIL_PROMPT = build_conversational_rishi1_prompt({}, "", {}, "en")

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
    user_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Synthesizes a deterministic, zero-jargon conversational narrative from rishi1_packet."""
    res = synthesize_conversational_reply(question, rishi1_packet, user_context=user_context, lang=lang)
    res["stages_executed"] = LIVE_REASONING_STAGES
    return res
