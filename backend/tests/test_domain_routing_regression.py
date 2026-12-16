import re
import unittest

from backend.rishi1.bhava_selector import select_bhava_and_domain
from backend.rishi1.evaluator import evaluate_rishi1_playbook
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


def _assert_no_duplicate_sentences(testcase: unittest.TestCase, text: str) -> None:
    parts = [s.strip().lower() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if len(s.strip()) > 20]
    testcase.assertEqual(len(parts), len(set(parts)), f"Duplicate sentence found in:\n{text}")


class TestDomainRoutingRegression(unittest.TestCase):
    def test_exact_live_user_prompts_on_lakshya(self) -> None:
        lak = _lakshya_chart()
        dashas = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        # 1. Typo "marrige" -> marriage, zero job/business
        q1 = "when my marrige will happens?"
        sel1 = select_bhava_and_domain(q1)
        self.assertEqual(sel1["domain"], "marriage")
        pkt1 = evaluate_rishi1_playbook(lak, dashas, transits, lang="en", domain=str(sel1["domain"]))
        txt1 = synthesize_conversational_reply(q1, pkt1, user_context={"name": "Lakshya"}, lang="en")["narrative_text"]
        self.assertNotIn("job", txt1.lower())
        self.assertNotIn("business", txt1.lower())
        self.assertIn("7th-house", txt1.lower())
        _assert_no_duplicate_sentences(self, txt1)

        # 2. "why i feels sick this month?" -> health, zero Job vs. Business
        q2 = "why i feels sick this month?"
        sel2 = select_bhava_and_domain(q2)
        self.assertEqual(sel2["domain"], "health")
        pkt2 = evaluate_rishi1_playbook(lak, dashas, transits, lang="en", domain=str(sel2["domain"]))
        txt2 = synthesize_conversational_reply(q2, pkt2, user_context={"name": "Lakshya"}, lang="en")["narrative_text"]
        self.assertNotIn("job vs", txt2.lower())
        self.assertNotIn("business", txt2.lower())
        self.assertIn("vitality", txt2.lower())
        _assert_no_duplicate_sentences(self, txt2)

        # 3. "why my mom is so upset to me for last 2 months?" -> family_mother, 4th house/Moon + Moon Upaya
        q3 = "why my mom is so upset to me for last 2 months?"
        sel3 = select_bhava_and_domain(q3)
        self.assertEqual(sel3["domain"], "family_mother")
        pkt3 = evaluate_rishi1_playbook(lak, dashas, transits, lang="en", domain=str(sel3["domain"]))
        txt3 = synthesize_conversational_reply(q3, pkt3, user_context={"name": "Lakshya"}, lang="en")["narrative_text"]
        self.assertNotIn("job vs", txt3.lower())
        self.assertNotIn("business", txt3.lower())
        self.assertIn("moon", txt3.lower())
        self.assertIn("4th-house", txt3.lower())
        _assert_no_duplicate_sentences(self, txt3)

        # 4. Completely open question with no domain keyword -> general_live_transit (never career)
        q4 = "what is going on with me?"
        sel4 = select_bhava_and_domain(q4)
        self.assertEqual(sel4["domain"], "general_live_transit")
