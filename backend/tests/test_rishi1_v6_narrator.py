import unittest
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrator import (
    BANNED_JARGON_TERMS,
    build_conversational_rishi1_prompt,
    sanitize_conversational_output,
    synthesize_conversational_reply,
)
from backend.tests.test_rishi1_v3_advanced import _sample_chart


class TestRishi1V6Narrator(unittest.TestCase):
    def test_zero_degrees_and_zero_jargon_in_main_response_en_and_hi(self) -> None:
        chart = _sample_chart()
        dashas = {
            "vimshottari": {"md": "Mercury", "ad": "Jupiter"},
            "yogini": {"lord": "Mercury"},
            "chara": {"lord": "Mercury"},
        }
        pkt_en = evaluate_rishi1_playbook(chart, dashas, {}, lang="en")
        res_en = synthesize_conversational_reply("When will my career pick up?", pkt_en, lang="en")
        text_en = res_en["narrative_text"]

        self.assertNotIn("°", text_en)
        for term in BANNED_JARGON_TERMS:
            self.assertNotIn(term.lower(), text_en.lower())
        self.assertTrue("One Practical Next Step" in text_en or "One Personal Remedy" in text_en)
        # Full technical telemetry remains intact inside rishi1_packet
        self.assertIn("advanced_telemetry", pkt_en)
        self.assertGreaterEqual(len(pkt_en["trace_steps"]), 6)

        pkt_hi = evaluate_rishi1_playbook(chart, dashas, {}, lang="hi")
        res_hi = synthesize_conversational_reply("मेरा करियर कब अच्छा होगा?", pkt_hi, lang="hi")
        text_hi = res_hi["narrative_text"]
        self.assertNotIn("°", text_hi)
        self.assertTrue("अगला व्यावहारिक कदम" in text_hi or "व्यक्तिगत उपाय" in text_hi)

    def test_sanitizer_strips_degrees_and_ratios(self) -> None:
        dirty = "Mars is at 14°22'35\" with 1.32 Rupas and 31 bindus (BPHS Ch. 41) in Vargottama Dusthana."
        clean = sanitize_conversational_output(dirty)
        self.assertNotIn("°", clean)
        self.assertNotIn("Rupas", clean)
        self.assertNotIn("bindus", clean)
        self.assertNotIn("Vargottama", clean)
        self.assertNotIn("Dusthana", clean)
        prompt = build_conversational_rishi1_prompt({"convergence_score": "6/6"}, "Career?", lang="en")
        self.assertIn("ZERO-HALLUCINATION FACT LOCK", prompt)


if __name__ == "__main__":
    unittest.main()
