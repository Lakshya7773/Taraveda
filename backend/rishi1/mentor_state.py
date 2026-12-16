from typing import Any, Dict, Optional

_MENTOR_DECISION_STORE: Dict[str, Dict[str, Any]] = {}


def _key(profile_id: str, session_id: str = "default") -> str:
    return f"{profile_id or 'default'}:{session_id or 'default'}"


def save_mentor_decision_state(
    profile_id: str,
    state: Dict[str, Any],
    session_id: str = "default",
) -> Dict[str, Any]:
    k = _key(profile_id, session_id)
    _MENTOR_DECISION_STORE[k] = dict(state)
    return _MENTOR_DECISION_STORE[k]


def get_mentor_decision_state(
    profile_id: str,
    session_id: str = "default",
) -> Optional[Dict[str, Any]]:
    return _MENTOR_DECISION_STORE.get(_key(profile_id, session_id))


def clear_mentor_decision_state(
    profile_id: str,
    session_id: str = "default",
) -> None:
    _MENTOR_DECISION_STORE.pop(_key(profile_id, session_id), None)
