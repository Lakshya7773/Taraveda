import unittest

from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.mentor_state import clear_mentor_decision_state, get_mentor_decision_state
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


class TestPlanetaryMentorWhatIf(unittest.TestCase):
    def test_two_turn_what_if_for_lakshya_and_khushbu(self) -> None:
        lak = _lakshya_chart()
        khu = _khushbu_chart()
        d_lak = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        d_khu = {"vimshottari": {"md": "Venus", "ad": "Mercury"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        cf_outputs = {}
        for name, chart, dashas in (("Lakshya", lak, d_lak), ("Khushbu", khu, d_khu)):
            clear_mentor_decision_state(name)
            ctx = {"name": name, "profile_id": name, "chart_data": chart, "active_dashas": dashas}

            # Turn 1: Binary choice
            q1 = "Which is suitable for me Job or Business?"
            pkt1 = evaluate_rishi1_playbook(chart, dashas, transits, lang="en", domain="career")
            r1 = synthesize_conversational_reply(q1, pkt1, user_context=ctx, lang="en")
            self.assertTrue(r1["suggested_what_if"])
            state = get_mentor_decision_state(name)
            self.assertIsNotNone(state)
            self.assertEqual(state["last_domain"], "career")

            # Turn 2: Elliptical counterfactual follow-up
            q2 = "What if I still choose the other option?"
            pkt2 = evaluate_rishi1_playbook(chart, dashas, transits, lang="en", domain="career")
            r2 = synthesize_conversational_reply(q2, pkt2, user_context=ctx, lang="en")
            txt2 = r2["narrative_text"]
            self.assertIn("Pros", txt2)
            self.assertIn("Cons", txt2)
            self.assertIn("Smart Guardrail", txt2)
            self.assertNotIn("°", txt2)
            cf_outputs[name] = txt2

        self.assertNotEqual(cf_outputs["Lakshya"], cf_outputs["Khushbu"])
