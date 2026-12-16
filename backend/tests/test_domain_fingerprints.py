import re
import unittest

from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrator import detect_query_domain, synthesize_conversational_reply


def _chart_aries_saturn_phase() -> dict:
    return {
        "birthYear": 1994,
        "lagna": {"rashi": 0, "degreeInSign": 11.0, "longitude": 11.0},
        "planets": {
            "Sun": {"rashi": 0, "degreeInSign": 15.0, "longitude": 15.0, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 3, "degreeInSign": 14.0, "longitude": 104.0, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 9, "degreeInSign": 22.0, "longitude": 292.0, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 11, "degreeInSign": 8.0, "longitude": 338.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 6, "degreeInSign": 19.0, "longitude": 199.0, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 1, "degreeInSign": 25.0, "longitude": 55.0, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 10, "degreeInSign": 6.0, "longitude": 306.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 7, "degreeInSign": 12.0, "longitude": 222.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 1, "degreeInSign": 12.0, "longitude": 42.0, "isRetrograde": True, "isCombust": False},
        },
        "ashtakavarga": {"savByHouse": [29, 31, 27, 28, 30, 26, 29, 25, 28, 32, 31, 21]},
    }


def _chart_scorpio_venus_phase() -> dict:
    return {
        "birthYear": 1989,
        "lagna": {"rashi": 7, "degreeInSign": 18.0, "longitude": 228.0},
        "planets": {
            "Sun": {"rashi": 4, "degreeInSign": 9.0, "longitude": 129.0, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 11, "degreeInSign": 21.0, "longitude": 351.0, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 2, "degreeInSign": 4.0, "longitude": 64.0, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 5, "degreeInSign": 16.0, "longitude": 166.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 2, "degreeInSign": 24.0, "longitude": 84.0, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 6, "degreeInSign": 13.0, "longitude": 193.0, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 8, "degreeInSign": 27.0, "longitude": 267.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 9, "degreeInSign": 15.0, "longitude": 285.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 3, "degreeInSign": 15.0, "longitude": 105.0, "isRetrograde": True, "isCombust": False},
        },
        "ashtakavarga": {"savByHouse": [26, 25, 30, 27, 29, 28, 31, 24, 30, 27, 33, 27]},
    }


def _token_overlap(a: str, b: str) -> float:
    ta = set(re.findall(r"[\w\u0900-\u097F]+", a.lower()))
    tb = set(re.findall(r"[\w\u0900-\u097F]+", b.lower()))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / float(len(ta | tb))


class TestDomainFingerprints(unittest.TestCase):
    def test_intent_router_en_hinglish_hi(self) -> None:
        self.assertEqual(detect_query_domain("When will I get a job promotion?"), "career")
        self.assertEqual(detect_query_domain("Meri naukri aur vyapar kaisa rahega?"), "career")
        self.assertEqual(detect_query_domain("मेरा विवाह कब होगा?"), "marriage")
        self.assertEqual(detect_query_domain("Shaadi aur partner compatibility?"), "marriage")
        self.assertEqual(detect_query_domain("How are my savings and paisa flow?"), "wealth")
        self.assertEqual(detect_query_domain("मेरी सेहत और ऊर्जा कैसी रहेगी?"), "health")

    def test_two_charts_distinct_across_all_4_domains_en_and_hi(self) -> None:
        c1 = _chart_aries_saturn_phase()
        c2 = _chart_scorpio_venus_phase()
        d1 = {"vimshottari": {"md": "Saturn", "ad": "Mercury"}, "yogini": {"lord": "Saturn"}, "chara": {"lord": "Aries"}}
        d2 = {"vimshottari": {"md": "Venus", "ad": "Jupiter"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Scorpio"}}
        t1 = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}
        t2 = {"longitudes": {"Jupiter": 135.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        questions = {
            "career": {"en": "How will my career and work grow?", "hi": "मेरा करियर और नौकरी कैसी रहेगी?"},
            "marriage": {"en": "What does my chart show for marriage?", "hi": "मेरे विवाह और जीवनसाथी का योग कैसा है?"},
            "wealth": {"en": "How is my wealth and financial flow?", "hi": "मेरा धन और आर्थिक स्थिति कैसी रहेगी?"},
            "health": {"en": "How is my health and daily vitality?", "hi": "मेरी सेहत और ऊर्जा कैसी रहेगी?"},
        }

        for domain, q_map in questions.items():
            for lang in ("en", "hi"):
                pkt1 = evaluate_rishi1_playbook(c1, d1, t1, lang=lang, domain=domain, user_context={"marital_status": "unmarried"})
                pkt2 = evaluate_rishi1_playbook(c2, d2, t2, lang=lang, domain=domain, user_context={"marital_status": "married"})

                for pkt in (pkt1, pkt2):
                    fp = pkt["domain_fingerprint"]
                    self.assertEqual(fp["domain"], domain)
                    self.assertTrue(fp["anchor_1_bhava_lord"])
                    self.assertTrue(fp["anchor_2_divisional_jaimini"])
                    self.assertTrue(fp["anchor_3_dasha_trigger"])
                    self.assertTrue(fp["anchor_4_transit_window"])

                r1 = synthesize_conversational_reply(q_map[lang], pkt1, lang=lang)["narrative_text"]
                r2 = synthesize_conversational_reply(q_map[lang], pkt2, lang=lang)["narrative_text"]

                self.assertNotIn("°", r1)
                self.assertNotIn("°", r2)
                overlap = _token_overlap(r1, r2)
                self.assertLess(
                    overlap,
                    0.35,
                    f"Expected <35% overlap for {domain}/{lang}, got {overlap:.2%}\nR1: {r1}\nR2: {r2}",
                )
