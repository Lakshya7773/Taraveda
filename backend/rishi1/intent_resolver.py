from typing import Dict


from .bhava_selector import select_bhava_and_domain


def resolve_query_intent(question: str) -> Dict[str, str]:
    """
    Deterministic bilingual intent and binary-choice parser with fuzzy typo tolerance.
    Returns {'domain', 'query_mode', 'option_a', 'option_b'}.
    """
    res = select_bhava_and_domain(question)
    return {
        "domain": str(res["domain"]),
        "query_mode": str(res["query_mode"]),
        "option_a": str(res.get("option_a", "")),
        "option_b": str(res.get("option_b", "")),
    }
