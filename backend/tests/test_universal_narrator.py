import re
import unittest

from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.intent_resolver import resolve_query_intent
from backend.rishi1.narrator import synthesize_conversational_reply

BANNED_BOILERPLATE = [
    "favors patient skill-building",
    "a slightly slower pace right now",
    "staying consistent with trusted mentors",
    "15-minute structured morning routine",
]


def _lakshya_chart() -> dict:
    # Vrishabha Lagna (rashi=1), Rahu Dasha
    return {
        "birthYear": 1997,
        "lagna": {"rashi": 1, "degreeInSign": 14.0, "longitude": 44.0},
        "planets": {
            "Sun": {"rashi": 1, "degreeInSign": 24.0, "longitude": 54.0, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 3, "degreeInSign": 18.0, "longitude": 108.0, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 4, "degreeInSign": 19.0, "longitude": 139.0, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 0, "degreeInSign": 22.0, "longitude": 22.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 9, "degreeInSign": 26.0, "longitude": 296.0, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 2, "degreeInSign": 10.0, "longitude": 70.0, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 11, "degreeInSign": 24.0, "longitude": 354.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 4, "degreeInSign": 28.0, "longitude": 148.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 10, "degreeInSign": 28.0, "longitude": 328.0, "isRetrograde": True, "isCombust": False},
        },
        "ashtakavarga": {"savByHouse": [29, 30, 27, 28, 31, 26, 28, 25, 29, 32, 31, 21]},
    }


def _khushbu_chart() -> dict:
    # Mithuna Lagna (rashi=2), Venus Dasha
    return {
        "birthYear": 1998,
        "lagna": {"rashi": 2, "degreeInSign": 8.0, "longitude": 68.0},
        "planets": {
            "Sun": {"rashi": 7, "degreeInSign": 11.0, "longitude": 221.0, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 8, "degreeInSign": 15.0, "longitude": 255.0, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 10, "degreeInSign": 5.0, "longitude": 305.0, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 6, "degreeInSign": 19.0, "longitude": 199.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 11, "degreeInSign": 12.0, "longitude": 342.0, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 6, "degreeInSign": 25.0, "longitude": 205.0, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 0, "degreeInSign": 9.0, "longitude": 9.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 3, "degreeInSign": 20.0, "longitude": 110.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 9, "degreeInSign": 20.0, "longitude": 290.0, "isRetrograde": True, "isCombust": False},
        },
        "ashtakavarga": {"savByHouse": [28, 26, 30, 27, 29, 28, 32, 24, 30, 29, 31, 23]},
    }


def _similarity(a: str, b: str) -> float:
    ta = set(re.findall(r"[a-zA-Z0-9]+", a.lower()))
    tb = set(re.findall(r"[a-zA-Z0-9]+", b.lower()))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / float(len(ta | tb))


class TestUniversalNarrator(unittest.TestCase):
    def test_lakshya_vs_khushbu_across_all_6_domains(self) -> None:
        lakshya = _lakshya_chart()
        khushbu = _khushbu_chart()
        d_lak = {"vimshottari": {"md": "Rahu", "ad": "Jupiter"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        d_khu = {"vimshottari": {"md": "Venus", "ad": "Saturn"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        queries = [
            ("career", "Job or Business?"),
            ("marriage", "Love or arranged marriage, and when is timing strong?"),
            ("wealth", "Should I focus on saving or investing right now?"),
            ("education", "Higher studies or practical work?"),
            ("health", "How is my energy and stress balance right now?"),
            ("social", "Will relocating or staying put work better for me?"),
        ]

        for expected_domain, q in queries:
            intent = resolve_query_intent(q)
            self.assertEqual(intent["domain"], expected_domain)

            pkt_lak = evaluate_rishi1_playbook(lakshya, d_lak, transits, lang="en", domain=expected_domain)
            pkt_khu = evaluate_rishi1_playbook(khushbu, d_khu, transits, lang="en", domain=expected_domain)

            res_lak = synthesize_conversational_reply(q, pkt_lak, lang="en")["narrative_text"]
            res_khu = synthesize_conversational_reply(q, pkt_khu, lang="en")["narrative_text"]

            for txt, pkt in ((res_lak, pkt_lak), (res_khu, pkt_khu)):
                self.assertNotIn("°", txt)
                for bp in BANNED_BOILERPLATE:
                    self.assertNotIn(bp, txt.lower())
                self.assertGreaterEqual(len(pkt["trace_steps"]), 6)

            sim = _similarity(res_lak, res_khu)
            self.assertLess(
                sim,
                0.30,
                f"Expected <30% similarity for {expected_domain}, got {sim:.2%}\nLakshya: {res_lak}\nKhushbu: {res_khu}",
            )
