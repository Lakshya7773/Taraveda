import unittest
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrator import BANNED_JARGON_TERMS, synthesize_conversational_reply
from backend.rishi1.shastric_canon import (
    evaluate_double_transit,
    evaluate_graha_avasthas,
    evaluate_three_pillars,
)


def _canon_chart() -> dict:
    return {
        "lagna": {"rashi": 5, "degInSign": 15.0},  # Virgo
        "planets": {
            "Sun": {"rashi": 9, "house": 5, "degInSign": 12.0, "siderealLon": 282.0, "dignity": "Neutral"},
            "Moon": {"rashi": 1, "house": 9, "degInSign": 14.5, "siderealLon": 44.5, "dignity": "Exalted", "nakshatraIndex": 3},
            "Mars": {"rashi": 10, "house": 6, "degInSign": 18.0, "siderealLon": 318.0, "dignity": "Neutral"},
            "Mercury": {"rashi": 5, "house": 1, "degInSign": 14.0, "siderealLon": 164.0, "dignity": "Exalted"},  # Yuva Avastha
            "Jupiter": {"rashi": 1, "house": 9, "degInSign": 15.0, "siderealLon": 45.0, "dignity": "Friend"},
            "Venus": {"rashi": 9, "house": 5, "degInSign": 12.4, "siderealLon": 282.4, "dignity": "Friend"},  # Combust with Sun
            "Saturn": {"rashi": 10, "house": 6, "degInSign": 18.5, "siderealLon": 318.5, "dignity": "Own Sign", "retrograde": True},  # War with Mars (0.5 deg) & Vakri
        },
        "vargas": {"D9": {"planetRashis": {"Mercury": 5}}},
        "shadbala": {"Sun": {"percentRequired": 115}, "Mercury": {"percentRequired": 125}},
        "ashtakavarga": {"sav": [28] * 12, "bav": {"Jupiter": [5] * 12, "Saturn": [4] * 12}},
    }


class TestShastricCanon(unittest.TestCase):
    def test_three_pillars_avasthas_and_double_transit(self) -> None:
        chart = _canon_chart()
        pillars = evaluate_three_pillars(chart, domain="career")
        self.assertEqual(pillars["house"], 10)
        self.assertEqual(pillars["bhavesha"], "Mercury")
        self.assertTrue(pillars["bhavesha_ok"])
        self.assertTrue(pillars["karaka_ok"])

        av = evaluate_graha_avasthas(chart)
        self.assertIn("Mars–Saturn", av["graha_yuddha_pairs"])
        venus_entry = next(g for g in av["grahas"] if g["planet"] == "Venus")
        self.assertTrue(venus_entry["combust"])
        sat_entry = next(g for g in av["grahas"] if g["planet"] == "Saturn")
        self.assertTrue(sat_entry["vakri"])

        # Jupiter in Taurus(1) aspects Virgo Mercury(5); Saturn in Sagittarius(8) aspects Gemini H10 & Virgo Mercury(5) -> Double Transit Active!
        dt = evaluate_double_transit(chart, {"longitudes": {"Jupiter": 45.0, "Saturn": 255.0}}, target_house=10)
        self.assertTrue(dt["double_transit_active"])

    def test_acharya_conversational_output_zero_jargon_en_and_hi(self) -> None:
        chart = _canon_chart()
        dashas = {"vimshottari": {"md": "Mercury", "ad": "Saturn"}, "yogini": {"lord": "Mercury"}, "chara": {"lord": "Mercury"}}
        pkt_en = evaluate_rishi1_playbook(chart, dashas, {"longitudes": {"Jupiter": 45.0, "Saturn": 318.5}}, lang="en")
        self.assertIn("shastric_canon", pkt_en)
        reply_en = synthesize_conversational_reply("Will my career improve?", pkt_en, lang="en")
        self.assertNotIn("°", reply_en["narrative_text"])
        for term in BANNED_JARGON_TERMS:
            self.assertNotIn(term.lower(), reply_en["narrative_text"].lower())

        pkt_hi = evaluate_rishi1_playbook(chart, dashas, {"longitudes": {"Jupiter": 45.0, "Saturn": 318.5}}, lang="hi")
        reply_hi = synthesize_conversational_reply("मेरा करियर कैसा रहेगा?", pkt_hi, lang="hi")
        self.assertNotIn("°", reply_hi["narrative_text"])
        self.assertIn("अगला व्यावहारिक कदम", reply_hi["narrative_text"])


if __name__ == "__main__":
    unittest.main()
