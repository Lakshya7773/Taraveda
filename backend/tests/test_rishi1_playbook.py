import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.rishi1.evaluator import evaluate_rishi1_playbook


def _make_base_chart(lagna_rashi: int = 0):
    lords = [
        "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
        "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
    ]
    houses = [{"house": i + 1, "rashi": (lagna_rashi + i) % 12, "rashiLord": lords[(lagna_rashi + i) % 12]} for i in range(12)]
    return {
        "lagna": {"rashi": lagna_rashi, "degreeInRashi": 12.5},
        "houses": houses,
        "planets": {
            "Sun": {"rashi": 0, "house": 1, "dignity": "Exalted", "combust": False, "degreeInRashi": 10.0},
            "Moon": {"rashi": 3, "house": 4, "dignity": "Own Sign", "combust": False, "degreeInRashi": 14.0},
            "Mars": {"rashi": 9, "house": 10, "dignity": "Exalted", "combust": False, "degreeInRashi": 20.0},
            "Mercury": {"rashi": 0, "house": 1, "dignity": "Friend", "combust": False, "degreeInRashi": 22.0},
            "Jupiter": {"rashi": 3, "house": 4, "dignity": "Exalted", "combust": False, "degreeInRashi": 5.0},
            "Venus": {"rashi": 11, "house": 12, "dignity": "Exalted", "combust": False, "degreeInRashi": 18.0},
            "Saturn": {"rashi": 6, "house": 7, "dignity": "Exalted", "combust": False, "degreeInRashi": 15.0},
            "Rahu": {"rashi": 1, "house": 2, "dignity": "Neutral", "combust": False, "degreeInRashi": 11.0},
            "Ketu": {"rashi": 7, "house": 8, "dignity": "Neutral", "combust": False, "degreeInRashi": 11.0},
        },
        "vargas": {
            "D9": {"lagnaRashi": lagna_rashi, "planetRashis": {"Moon": 3, "Jupiter": 3}, "planetHouses": {"Saturn": 10, "Mars": 10}},
            "D10": {"lagnaRashi": lagna_rashi, "planetHouses": {"Saturn": 10, "Mars": 10}},
        },
        "shadbala": {
            p: {"percentRequired": 122, "totalRupas": 7.5, "requiredRupas": 6.0}
            for p in ("Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn")
        },
        "ashtakavarga": {"savByHouse": [32, 30, 28, 31, 29, 26, 30, 25, 31, 33, 32, 26]},
        "manglik": {"isManglik": False, "cancelled": True, "reason": "Mars is Exalted in House 10."},
    }


def test_fixture_1_raja_dhana_4_of_4_convergence():
    chart = _make_base_chart(lagna_rashi=0)  # Aries Lagna -> 10th lord Saturn in 7th (Exalted), Mars in 10th (Exalted)
    dashas = {
        "vimshottari": {"md": "Saturn", "ad": "Jupiter"},
        "yogini": {"lord": "Saturn"},
        "chara": {"lord": "Saturn"},
    }
    transits = {"jupiterRashi": 3, "saturnRashi": 11, "moonTransitHouse": 1}

    pkt_en = evaluate_rishi1_playbook(chart, dashas, transits, lang="en")
    pkt_hi = evaluate_rishi1_playbook(chart, dashas, transits, lang="hi")

    assert pkt_en["convergence_score"] == "4/4"
    assert pkt_en["confidence_tier"] == "High Classical Convergence"
    assert len(pkt_en["active_rules"]) >= 5
    assert json.dumps(pkt_en)
    assert json.dumps(pkt_hi, ensure_ascii=False)
    assert pkt_hi["active_rules"][0]["name"]
    assert pkt_hi["active_rules"][0]["guidance"]
    print("\nSAMPLE_RISHI1_PACKET:\n" + json.dumps(pkt_en, indent=2))


def test_fixture_2_neecha_bhanga_verification():
    chart = _make_base_chart(lagna_rashi=0)
    # Jupiter debilitated in Capricorn (9), but Saturn (its lord) is in Kendra House 7 (Exalted) -> Neecha Bhanga!
    chart["planets"]["Jupiter"] = {"rashi": 9, "house": 10, "dignity": "Debilitated", "combust": False, "degreeInRashi": 8.0}
    dashas = {"vimshottari": {"md": "Jupiter", "ad": "Saturn"}, "yogini": {"lord": "Saturn"}, "chara": {"lord": "Saturn"}}
    pkt = evaluate_rishi1_playbook(chart, dashas, {}, lang="en")

    cancelled_ids = {r["rule_id"]: r for r in pkt["cancelled_rules"]}
    assert "VARGA_NEECHA_BHANGA_25" in cancelled_ids
    assert "Neecha Bhanga" in cancelled_ids["VARGA_NEECHA_BHANGA_25"]["cancellation_reason"]


def test_fixture_3_kemadruma_bhanga_verification():
    chart = _make_base_chart(lagna_rashi=0)
    # Moon in Cancer (3); ensure Gemini (2) and Leo (4) have no non-Sun/Node planets -> Kemadruma triggered
    # Meanwhile Sun/Mars/Saturn/Jupiter are in Kendra houses -> Kemadruma Bhanga!
    dashas = {"vimshottari": {"md": "Moon", "ad": "Jupiter"}, "yogini": {"lord": "Moon"}, "chara": {"lord": "Moon"}}
    pkt = evaluate_rishi1_playbook(chart, dashas, {}, lang="en")

    cancelled_ids = {r["rule_id"]: r for r in pkt["cancelled_rules"]}
    assert "ARISHTA_KEMADRUMA_17" in cancelled_ids
    assert "Kemadruma Bhanga" in cancelled_ids["ARISHTA_KEMADRUMA_17"]["cancellation_reason"]
