import re
import unittest

from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.intent_resolver import resolve_query_intent
from backend.rishi1.mentor_state import clear_mentor_decision_state
from backend.rishi1.narrator import synthesize_conversational_reply


def _lakshya_chart() -> dict:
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


class TestBinaryPhrasing(unittest.TestCase):
    def test_exact_user_phrasings_lakshya_and_khushbu(self) -> None:
        lak = _lakshya_chart()
        khu = _khushbu_chart()
        d_lak = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        d_khu = {"vimshottari": {"md": "Venus", "ad": "Mercury"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        phrasings = [
            "which is suitable for me Job or Business?",
            "JOB OR BUSINESS",
            "Should I do naukri or start my own vyapar?",
        ]

        for name, chart, dashas in (("Lakshya", lak, d_lak), ("Khushbu", khu, d_khu)):
            for q in phrasings:
                clear_mentor_decision_state(name)
                intent = resolve_query_intent(q)
                self.assertEqual(intent["domain"], "career")
                self.assertEqual(intent["query_mode"], "binary_choice")
                self.assertEqual(intent["option_a"], "Job")
                self.assertEqual(intent["option_b"], "Business")

                pkt = evaluate_rishi1_playbook(chart, dashas, transits, lang="en", domain="career")
                res = synthesize_conversational_reply(
                    q,
                    pkt,
                    user_context={"name": name, "profile_id": name, "chart_data": chart, "active_dashas": dashas},
                    lang="en",
                )
                txt = res["narrative_text"]
                self.assertIn("job", txt.lower())
                self.assertIn("business", txt.lower())
                self.assertRegex(txt, r"202[6-9]")
                self.assertNotIn("°", txt)
                self.assertIn("What to Lean Into", txt)
                self.assertIn("What to Avoid", txt)

                # Zero repeated 3-word phrases across lines
                lines = [ln.strip() for ln in txt.split("\n") if ln.strip()]
                seen = set()
                for ln in lines:
                    words = re.findall(r"[a-z0-9]+", ln.lower())
                    for i in range(max(0, len(words) - 2)):
                        tri = f"{words[i]} {words[i+1]} {words[i+2]}"
                        self.assertNotIn(tri, seen, f"Repeated 3-gram '{tri}' in:\n{txt}")
                    for i in range(max(0, len(words) - 2)):
                        seen.add(f"{words[i]} {words[i+1]} {words[i+2]}")
