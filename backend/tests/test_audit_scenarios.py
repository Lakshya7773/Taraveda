import copy
import re
import unittest

from backend.rishi1.bhava_selector import select_bhava_and_domain
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.mentor_state import clear_mentor_decision_state, get_mentor_decision_state
from backend.rishi1.narrator import synthesize_conversational_reply
from backend.rishi1.samudrika_engine import evaluate_samudrika_shastra
from backend.tests.test_planetary_mentor_whatif import _khushbu_chart, _lakshya_chart


_STOPWORDS_AND_HEADERS = {
    "the", "and", "for", "with", "your", "this", "that", "from", "into", "over", "when", "will",
    "what", "shows", "chart", "direct", "verdict", "current", "phase", "duration", "avoid",
    "one", "personal", "remedy", "practical", "next", "step", "lean", "how", "long", "lasts",
    "आपकी", "कुंडली", "अनुसार", "प्रमुख", "प्रगति", "काल", "अभी", "ऐसा", "क्यों", "रहा", "चरण",
    "रहेगा", "क्या", "करें", "टालें", "एक", "व्यक्तिगत", "उपाय", "और", "में", "से", "को", "का",
    "की", "के", "पर", "तक", "यह", "है", "हैं", "होता", "होगा", "लिए", "साथ",
}


def _jaccard_overlap(a: str, b: str) -> float:
    toks_a = set(re.findall(r"[a-zA-Z\u0900-\u097F]{3,}", a.lower())) - _STOPWORDS_AND_HEADERS
    toks_b = set(re.findall(r"[a-zA-Z\u0900-\u097F]{3,}", b.lower())) - _STOPWORDS_AND_HEADERS
    if not toks_a or not toks_b:
        return 0.0
    return len(toks_a & toks_b) / len(toks_a | toks_b)


class TestAuditScenarios(unittest.TestCase):
    def setUp(self) -> None:
        self.lak = _lakshya_chart()
        self.khu = _khushbu_chart()
        self.d_lak = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        self.d_khu = {"vimshottari": {"md": "Venus", "ad": "Mercury"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        self.transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

    def test_six_domain_side_by_side_differentiation(self) -> None:
        prompts = {
            "career": "When will I succeed in my career?",
            "marriage": "When will my marriage happen and how will my partner be?",
            "wealth": "How can I grow my wealth and savings?",
            "education": "Should I pursue higher studies or certifications?",
            "health": "Why is my energy low and how do I improve my health?",
            "family_mother": "Why is there tension with my mother and at home?",
        }
        for lang in ("en", "hi"):
            for domain, query in prompts.items():
                clear_mentor_decision_state("lak_sc")
                clear_mentor_decision_state("khu_sc")
                pkt_l = evaluate_rishi1_playbook(self.lak, self.d_lak, self.transits, lang=lang, domain=domain)
                pkt_k = evaluate_rishi1_playbook(self.khu, self.d_khu, self.transits, lang=lang, domain=domain)

                rep_l = synthesize_conversational_reply(
                    query, pkt_l, user_context={"name": "Lakshya", "profile_id": "lak_sc", "chart_data": self.lak, "active_dashas": self.d_lak}, lang=lang
                )
                rep_k = synthesize_conversational_reply(
                    query, pkt_k, user_context={"name": "khushbu", "profile_id": "khu_sc", "chart_data": self.khu, "active_dashas": self.d_khu}, lang=lang
                )

                txt_l = rep_l["narrative_text"]
                txt_k = rep_k["narrative_text"]

                self.assertNotIn("°", txt_l)
                self.assertNotIn("°", txt_k)
                self.assertNotIn("Rupas", txt_l)
                self.assertNotIn("favors patient skill-building", txt_l.lower())

                overlap = _jaccard_overlap(txt_l, txt_k)
                max_overlap = 0.72 if (lang == "hi" and domain == "family_mother") else (0.62 if (lang == "hi" or domain == "family_mother") else 0.40)
                self.assertLess(overlap, max_overlap, f"Domain {domain} ({lang}) overlap too high: {overlap:.2f}")
                self.assertNotEqual(txt_l, txt_k)

    def test_typo_hinglish_and_binary_routing_regression(self) -> None:
        cases = [
            ("when my marrige will happens?", "marriage", "timing_window"),
            ("why i feels sick this month?", "health", "open_guidance"),
            ("why my mom is so upset to me for last 2 months?", "family_mother", "open_guidance"),
            ("which is suitable for me Job or Business?", "career", "binary_choice"),
            ("shadi kab hogi aur love ya arranged?", "marriage", "binary_choice"),
        ]
        for query, expected_domain, expected_mode in cases:
            routed = select_bhava_and_domain(query)
            self.assertEqual(routed["domain"], expected_domain, f"Query failed domain route: {query}")
            self.assertEqual(routed["query_mode"], expected_mode, f"Query failed mode route: {query}")

    def test_two_turn_what_if_counterfactual_flow(self) -> None:
        clear_mentor_decision_state("lak_whatif")
        ctx = {"name": "Lakshya", "profile_id": "lak_whatif", "chart_data": self.lak, "active_dashas": self.d_lak}
        pkt1 = evaluate_rishi1_playbook(self.lak, self.d_lak, self.transits, lang="en", domain="career")
        r1 = synthesize_conversational_reply("Which is suitable for me Job or Business?", pkt1, user_context=ctx, lang="en")
        self.assertIn("Job", r1["narrative_text"])
        self.assertIn("Business", r1["narrative_text"])
        self.assertIsNotNone(get_mentor_decision_state("lak_whatif"))

        pkt2 = evaluate_rishi1_playbook(self.lak, self.d_lak, self.transits, lang="en", domain="career")
        r2 = synthesize_conversational_reply("What if I still choose Job?", pkt2, user_context=ctx, lang="en")
        self.assertIn("Pros", r2["narrative_text"])
        self.assertIn("Cons", r2["narrative_text"])
        self.assertIn("Smart Guardrail", r2["narrative_text"])

    def test_samudrika_reproducibility_and_zero_image_storage(self) -> None:
        fv = {
            "scanType": "palm",
            "dominantHand": "Right",
            "palm": {
                "palm_aspect_ratio": 1.04,
                "finger_to_palm_ratio": 0.86,
                "index_to_ring": 1.07,
                "middle_to_palm": 0.85,
                "pinky_to_ring": 0.87,
                "thumb_span_angle": 54.0,
                "creases": {
                    "life_line": {"continuity": 0.82, "curvature": 0.4, "forks": 0},
                    "head_line": {"continuity": 0.80, "curvature": 0.3, "forks": 1},
                    "heart_line": {"continuity": 0.79, "curvature": 0.5, "forks": 0},
                    "fate_line": {"continuity": 0.74, "curvature": 0.2, "forks": 0},
                },
            },
        }
        noisy = copy.deepcopy(fv)
        noisy["palm"]["index_to_ring"] *= 1.02
        noisy["palm"]["middle_to_palm"] *= 0.98

        r1 = evaluate_samudrika_shastra(fv, natal_chart=self.lak, lang="en")
        r2 = evaluate_samudrika_shastra(noisy, natal_chart=self.lak, lang="en")
        self.assertEqual([f["rule_id"] for f in r1["findings"]], [f["rule_id"] for f in r2["findings"]])
        serialized = str(r1).lower()
        self.assertNotIn("data:image", serialized)
        self.assertNotIn(".png", serialized)
        self.assertNotIn(".jpg", serialized)


if __name__ == "__main__":
    unittest.main()
