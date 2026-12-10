import copy
import unittest
from backend.rishi1.samudrika_engine import evaluate_samudrika_shastra
from backend.tests.test_rishi1_v3_advanced import _sample_chart


def _sample_feature_vector() -> dict:
    return {
        "scanType": "palm",
        "dominantHand": "Right",
        "palm": {
            "palm_aspect_ratio": 1.04,   # Earth / Air
            "finger_to_palm_ratio": 0.86, # Air
            "index_to_ring": 1.07,       # prominent Guru
            "middle_to_palm": 0.85,      # prominent Shani
            "pinky_to_ring": 0.87,       # prominent Budha
            "thumb_span_angle": 54.0,    # prominent Mars
            "creases": {
                "life_line": {"continuity": 0.82, "curvature": 0.4, "forks": 0},
                "head_line": {"continuity": 0.80, "curvature": 0.3, "forks": 1},
                "heart_line": {"continuity": 0.79, "curvature": 0.5, "forks": 0},
                "fate_line": {"continuity": 0.74, "curvature": 0.2, "forks": 0},
            },
        },
    }


class TestSamudrikaReproducibility(unittest.TestCase):
    def test_two_percent_noise_yields_identical_rules_en_and_hi(self) -> None:
        base_fv = _sample_feature_vector()
        noisy_fv = copy.deepcopy(base_fv)
        noisy_fv["palm"]["index_to_ring"] *= 1.02
        noisy_fv["palm"]["middle_to_palm"] *= 0.98
        noisy_fv["palm"]["creases"]["head_line"]["continuity"] *= 0.98

        res1 = evaluate_samudrika_shastra(base_fv, natal_chart=None, lang="en")
        res2 = evaluate_samudrika_shastra(noisy_fv, natal_chart=None, lang="en")

        self.assertEqual(res1["archetype"], "Air")
        self.assertEqual(res1["quantized_buckets"], res2["quantized_buckets"])
        self.assertEqual([f["rule_id"] for f in res1["findings"]], [f["rule_id"] for f in res2["findings"]])
        self.assertGreaterEqual(res1["scan_reproducibility_score"], 75)

        res_hi = evaluate_samudrika_shastra(base_fv, natal_chart=None, lang="hi")
        self.assertIn("वायु हस्त", res_hi["findings"][0]["title"])

    def test_natal_chart_cross_verification(self) -> None:
        fv = _sample_feature_vector()
        chart = _sample_chart()
        res = evaluate_samudrika_shastra(fv, natal_chart=chart, lang="en")
        self.assertEqual(res["chart_alignment_status"], "Chart + Samudrika Confirmed")
        self.assertIn("Mercury", res["confirmed_planets"])
        self.assertIn("BTR tie-breaker", res["rectification_hint"])


if __name__ == "__main__":
    unittest.main()
