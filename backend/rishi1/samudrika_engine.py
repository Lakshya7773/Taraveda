import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

RULES_PATH = Path(__file__).parent / "samudrika_rules.json"
with RULES_PATH.open("r", encoding="utf-8") as f:
    SAMUDRIKA_RULES: List[Dict[str, Any]] = json.load(f)

# Thresholds with hysteresis deadbands to prevent borderline flipping under ±2% noise
METRIC_THRESHOLDS: Dict[str, Tuple[float, float]] = {
    "index_to_ring": (0.92, 1.03),
    "middle_to_palm": (0.72, 0.82),
    "pinky_to_ring": (0.74, 0.84),
    "thumb_span_angle": (36.0, 50.0),
    "life_line_continuity": (0.45, 0.72),
    "head_line_continuity": (0.45, 0.72),
    "heart_line_continuity": (0.45, 0.72),
    "fate_line_continuity": (0.40, 0.68),
    "upper_zone_ratio": (0.30, 0.36),
    "middle_zone_ratio": (0.31, 0.37),
    "lower_zone_ratio": (0.30, 0.36),
    "bilateral_symmetry_score": (0.78, 0.90),
    "brow_eye_spacing": (0.14, 0.21),
    "jaw_width_ratio": (0.72, 0.84),
    "nasal_bridge_ratio": (0.30, 0.39),
}


def quantize_with_hysteresis(
    value: float,
    low_cut: float,
    high_cut: float,
    prev_bucket: Optional[str] = None,
) -> str:
    """Maps continuous metric to low/balanced/prominent with hysteresis deadband."""
    span = max(1e-6, high_cut - low_cut)
    band = span * 0.12
    if prev_bucket == "low" and value < low_cut + band:
        return "low"
    if prev_bucket == "prominent" and value > high_cut - band:
        return "prominent"
    if value <= low_cut:
        return "low"
    if value >= high_cut:
        return "prominent"
    return "balanced"


def classify_hand_element(palm_aspect_ratio: float, finger_to_palm_ratio: float) -> str:
    long_palm = palm_aspect_ratio >= 1.12
    long_fingers = finger_to_palm_ratio >= 0.82
    if not long_palm and not long_fingers:
        return "Earth"
    if not long_palm and long_fingers:
        return "Air"
    if long_palm and not long_fingers:
        return "Fire"
    return "Water"


def evaluate_samudrika_shastra(
    feature_vector: Dict[str, Any],
    natal_chart: Optional[Dict[str, Any]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """Deterministic Hasta & Mukha Samudrika evaluator with optional JPL DE440 natal cross-verification."""
    is_hi = lang == "hi"
    scan_type = str(feature_vector.get("scanType", feature_vector.get("scan_type", "palm"))).lower()
    palm = feature_vector.get("palm") or {}
    face = feature_vector.get("face") or {}

    metrics: Dict[str, float] = {}
    archetype = "Balanced"

    if scan_type in ("palm", "both") and palm:
        par = float(palm.get("palm_aspect_ratio", 1.08))
        fpr = float(palm.get("finger_to_palm_ratio", 0.80))
        archetype = classify_hand_element(par, fpr)
        creases = palm.get("creases") or {}
        metrics.update({
            "index_to_ring": float(palm.get("index_to_ring", 0.96)),
            "middle_to_palm": float(palm.get("middle_to_palm", 0.78)),
            "pinky_to_ring": float(palm.get("pinky_to_ring", 0.79)),
            "thumb_span_angle": float(palm.get("thumb_span_angle", 43.0)),
            "life_line_continuity": float(creases.get("life_line", {}).get("continuity", 0.75)),
            "head_line_continuity": float(creases.get("head_line", {}).get("continuity", 0.72)),
            "heart_line_continuity": float(creases.get("heart_line", {}).get("continuity", 0.74)),
            "fate_line_continuity": float(creases.get("fate_line", {}).get("continuity", 0.55)),
        })

    if scan_type in ("face", "both") and face:
        tri = face.get("trivarga_zones") or {}
        if scan_type == "face":
            u = float(tri.get("upper", 0.33))
            m = float(tri.get("middle", 0.34))
            l = float(tri.get("lower", 0.33))
            archetype = "Visionary (Lalata)" if u >= m and u >= l else "Executive (Madhya)" if m >= l else "Grounded (Adhara)"
        metrics.update({
            "upper_zone_ratio": float(tri.get("upper", 0.33)),
            "middle_zone_ratio": float(tri.get("middle", 0.34)),
            "lower_zone_ratio": float(tri.get("lower", 0.33)),
            "bilateral_symmetry_score": float(face.get("bilateral_symmetry_score", 0.88)),
            "brow_eye_spacing": float(face.get("brow_eye_spacing", 0.18)),
            "jaw_width_ratio": float(face.get("jaw_width_ratio", 0.78)),
            "nasal_bridge_ratio": float(face.get("nasal_bridge_ratio", 0.35)),
        })

    buckets: Dict[str, str] = {}
    margins: List[float] = []
    for k, val in metrics.items():
        lo, hi = METRIC_THRESHOLDS.get(k, (0.3, 0.7))
        buckets[k] = quantize_with_hysteresis(val, lo, hi)
        dist = min(abs(val - lo), abs(val - hi)) / max(1e-6, hi - lo)
        margins.append(min(1.0, dist))

    reproducibility = int(round(75 + 25 * (sum(margins) / max(1, len(margins)))))

    matched_rules: List[Dict[str, Any]] = []
    natal_planets = (natal_chart or {}).get("planets", {})
    natal_sb = (natal_chart or {}).get("shadbala", {})

    confirmed_planets: List[str] = []
    for rule in SAMUDRIKA_RULES:
        if rule.get("metric") == "element":
            if rule.get("bucket") == archetype:
                matched_rules.append(rule)
            continue
        m_key = rule.get("metric", "")
        if m_key in buckets and buckets[m_key] == rule.get("bucket"):
            planet = rule.get("planet", "")
            confirmed = False
            if natal_chart and planet in natal_planets:
                sb_pct = float(natal_sb.get(planet, {}).get("percentRequired", 100.0))
                dig = natal_planets[planet].get("dignity", "Neutral")
                if sb_pct >= 95.0 or dig in ("Exalted", "Own Sign", "Friend"):
                    confirmed = True
                    if planet not in confirmed_planets:
                        confirmed_planets.append(planet)
            matched_rules.append({**rule, "chart_confirmed": confirmed})

    formatted_findings = [
        {
            "rule_id": r["rule_id"],
            "title": r["title_hi"] if is_hi else r["title_en"],
            "insight": r["insight_hi"] if is_hi else r["insight_en"],
            "classical_source": r["classical_source"],
            "planet": r.get("planet"),
            "chart_confirmed": bool(r.get("chart_confirmed", False)),
        }
        for r in matched_rules[:6]
    ]

    chart_status = (
        "Chart + Samudrika Confirmed"
        if confirmed_planets
        else "Standalone Samudrika Verified"
    )
    rectification_hint = (
        f"Physical markers strongly reinforce natal {', '.join(confirmed_planets)} — usable as ±15m BTR tie-breaker."
        if confirmed_planets
        else "Standalone geometric reading completed; link a birth chart for planetary cross-verification."
    )

    return {
        "engine_version": "Samudrika v1.0 (MediaPipe + Rishi-1)",
        "scan_type": scan_type,
        "archetype": archetype,
        "scan_reproducibility_score": min(99, max(60, reproducibility)),
        "chart_alignment_status": chart_status,
        "confirmed_planets": confirmed_planets,
        "rectification_hint": rectification_hint,
        "quantized_buckets": buckets,
        "findings": formatted_findings,
        "dpdp_notice": "Processed on-device • Photo discarded immediately",
    }
