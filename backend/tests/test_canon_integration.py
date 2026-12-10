import unittest
from backend.rishi1.canon_loader import COMPILED_CANON_CACHE
from backend.rishi1.canon_predicates import BOUND_CANON_RULES, evaluate_compiled_canon
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrator import synthesize_conversational_reply
from backend.tests.test_rishi1_v3_advanced import _sample_chart


class TestCanonIntegration(unittest.TestCase):
    def test_compiled_canon_files_loaded_and_bound(self) -> None:
        files = COMPILED_CANON_CACHE["files_loaded"]
        self.assertEqual(len(files), 5)
        self.assertIn("bphs_canon.json", files)
        self.assertGreaterEqual(len(BOUND_CANON_RULES), 80)
        # Verify all 6 bphs_canon.json rules are marked bound
        for rule_id, item in COMPILED_CANON_CACHE["by_id"].items():
            self.assertFalse(item["needs_predicate_binding"], f"{rule_id} should be bound")

    def test_bound_rules_fire_with_provenance_and_clean_narrator(self) -> None:
        chart = _sample_chart()
        dashas = {
            "vimshottari": {"md": "Mercury", "ad": "Jupiter"},
            "yogini": {"lord": "Mercury"},
            "chara": {"lord": "Mercury"},
        }
        sam_vec = {
            "archetype": "Air",
            "quantized_buckets": {"index_to_ring": "prominent", "head_line_continuity": "prominent"},
        }
        matches = evaluate_compiled_canon(chart, dashas, {}, sam_vec, lang="en", limit=8)
        self.assertGreater(len(matches), 0)
        self.assertTrue(all("source_book" in m and "citation" in m for m in matches))

        pkt_en = evaluate_rishi1_playbook(chart, dashas, {}, lang="en")
        self.assertGreater(len(pkt_en["trace_steps"]), 6)
        reply_en = synthesize_conversational_reply("How is my career?", pkt_en, lang="en")
        self.assertNotIn("°", reply_en["narrative_text"])

        pkt_hi = evaluate_rishi1_playbook(chart, dashas, {}, lang="hi")
        reply_hi = synthesize_conversational_reply("मेरा करियर कैसा है?", pkt_hi, lang="hi")
        self.assertNotIn("°", reply_hi["narrative_text"])


if __name__ == "__main__":
    unittest.main()
