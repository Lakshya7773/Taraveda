import unittest
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrative import build_grounded_narrative


def _sample_chart() -> dict:
    return {
        "lagna": {"rashi": 5},  # Virgo
        "houses": [
            {"rashi": (5 + i) % 12, "rashiLord": ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter", "Mars", "Venus", "Mercury", "Moon", "Sun"][i], "cuspLon": ((5 + i) % 12) * 30.0 + 15.0}
            for i in range(12)
        ],
        "planets": {
            "Sun": {"rashi": 9, "house": 5, "degInSign": 12.0, "siderealLon": 282.0, "dignity": "Neutral"},
            "Moon": {"rashi": 1, "house": 9, "degInSign": 14.5, "siderealLon": 44.5, "dignity": "Exalted"},  # Taurus 14.5 deg (Pushkara)
            "Mars": {"rashi": 10, "house": 6, "degInSign": 18.0, "siderealLon": 318.0, "dignity": "Neutral"},
            "Mercury": {"rashi": 5, "house": 1, "degInSign": 29.4, "siderealLon": 179.4, "dignity": "Exalted"},  # AK
            "Jupiter": {"rashi": 7, "house": 3, "degInSign": 29.0, "siderealLon": 239.0, "dignity": "Friend"},   # Gandanta Scorpio 29 deg
            "Venus": {"rashi": 8, "house": 4, "degInSign": 10.0, "siderealLon": 250.0, "dignity": "Neutral"},
            "Saturn": {"rashi": 2, "house": 10, "chalitHouse": 9, "degInSign": 1.0, "siderealLon": 61.0, "dignity": "Friend"},  # Chalit shift 10 -> 9
            "Rahu": {"rashi": 3, "house": 11, "degInSign": 14.0, "siderealLon": 104.0, "dignity": "Neutral"},
            "Ketu": {"rashi": 9, "house": 5, "degInSign": 14.0, "siderealLon": 284.0, "dignity": "Neutral"},
        },
        "vargas": {
            "D9": {
                "planetRashis": {"Mercury": 5, "Moon": 1, "Saturn": 6, "Jupiter": 11},
                "planetHouses": {"Mercury": 1, "Jupiter": 7},
            },
            "D10": {"planetHouses": {"Mercury": 10, "Jupiter": 1}},
        },
        "shadbala": {"Mercury": {"percentRequired": 125}, "Jupiter": {"percentRequired": 112}},
        "ashtakavarga": {
            "sav": [28, 30, 31, 29, 27, 32, 29, 28, 30, 29, 31, 28],
            "bav": {"Jupiter": [4, 5, 5, 4, 3, 5, 4, 4, 5, 4, 5, 4], "Saturn": [4] * 12},
        },
    }


class TestRishi1V3Advanced(unittest.TestCase):
    def test_v3_tri_lagna_bhava_shift_kakshya_en_and_hi(self) -> None:
        chart = _sample_chart()
        dashas = {
            "vimshottari": {"md": "Mercury", "ad": "Jupiter"},
            "yogini": {"lord": "Mercury"},
            "chara": {"lord": "Mercury"},
        }
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        pkt_en = evaluate_rishi1_playbook(chart, dashas, transits, lang="en")
        self.assertIn("v3.0", pkt_en["engine_version"])
        self.assertTrue(pkt_en["convergence_score"].endswith("/6"))
        self.assertGreaterEqual(len(pkt_en["trace_steps"]), 6)

        adv = pkt_en["advanced_telemetry"]
        self.assertIn("Udaya", adv["tri_lagna_agreement"])
        self.assertEqual(adv["jaimini_markers"]["atmakaraka"], "Mercury")
        self.assertEqual(adv["jaimini_markers"]["karakamsha_lagna"], "Virgo")
        self.assertTrue(any(s["planet"] == "Saturn" and s["chalit_house"] == 9 for s in adv["bhava_shifts"]))
        self.assertTrue(any(c["tag"] == "Gandanta" and c["planet"] == "Jupiter" for c in adv["critical_degrees"]))
        self.assertTrue(any(c["tag"] == "Pushkara Navamsa" and c["planet"] == "Moon" for c in adv["critical_degrees"]))
        self.assertEqual(len(adv["kakshya_bars"]), 4)
        self.assertEqual(len(adv["d60_summary"]), 9)

        pkt_hi = evaluate_rishi1_playbook(chart, dashas, transits, lang="hi")
        nar_hi = build_grounded_narrative("मेरा करियर कैसा रहेगा?", pkt_hi, lang="hi")
        self.assertIn("v3.0", pkt_hi["engine_version"])
        self.assertNotIn("°", nar_hi["answer"])
        self.assertIn("अगला व्यावहारिक कदम", nar_hi["answer"])


if __name__ == "__main__":
    unittest.main()
