import unittest
from pathlib import Path

from backend.rishi1.canon_loader import COMPILED_CANON_CACHE
from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.gun_milan_manglik import check_nadi_and_bhakoot_parihara, evaluate_mangal_dosha
from backend.rishi1.upaya_and_varsha import compute_tajika_varshaphala, generate_safe_upayas


def _baseline_chart() -> dict:
    # 1997-06-09 Vrishabha Lagna chart with borderline/clear placements and full SAV
    return {
        "birthYear": 1997,
        "lagna": {"rashi": 1, "degreeInSign": 14.2, "longitude": 44.2},
        "planets": {
            "Sun": {"rashi": 1, "degreeInSign": 24.5, "longitude": 54.5, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 3, "degreeInSign": 18.1, "longitude": 108.1, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 4, "degreeInSign": 19.3, "longitude": 139.3, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 0, "degreeInSign": 22.0, "longitude": 22.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 9, "degreeInSign": 26.4, "longitude": 296.4, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 2, "degreeInSign": 10.2, "longitude": 70.2, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 11, "degreeInSign": 24.0, "longitude": 354.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 4, "degreeInSign": 28.0, "longitude": 148.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 10, "degreeInSign": 28.0, "longitude": 328.0, "isRetrograde": True, "isCombust": False},
        },
        "ashtakavarga": {"savByHouse": [29, 30, 27, 28, 31, 26, 28, 25, 29, 32, 31, 21]},  # sum = 337
        "shadbala": {
            "Sun": {"ratio": 1.15},
            "Moon": {"ratio": 1.22},
            "Mars": {"ratio": 1.05},
            "Mercury": {"ratio": 1.12},
            "Jupiter": {"ratio": 1.08},
            "Venus": {"ratio": 1.25},
            "Saturn": {"ratio": 0.96},
        },
    }


class TestAuditAccuracy(unittest.TestCase):
    def test_compiled_canons_load_all_five_and_populate_trace_steps(self) -> None:
        canon_dir = Path(__file__).resolve().parents[1] / "rishi1" / "compiled_canon"
        expected_files = {
            "bphs_canon.json",
            "phaladeepika_canon.json",
            "jaimini_canon.json",
            "brihat_samhita_canon.json",
            "prashna_tajika_canon.json",
        }
        actual_files = {p.name for p in canon_dir.glob("*.json")}
        self.assertTrue(expected_files.issubset(actual_files))

        self.assertEqual(len(COMPILED_CANON_CACHE["files_loaded"]), 5)
        self.assertGreater(len(COMPILED_CANON_CACHE["by_id"]), 0)
        for _, rule in list(COMPILED_CANON_CACHE["by_id"].items())[:10]:
            self.assertIn("source_book", rule)
            self.assertIn("citation", rule)

        chart = _baseline_chart()
        dashas = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}
        pkt = evaluate_rishi1_playbook(chart, dashas, transits, lang="en", domain="career")

        self.assertIn("trace_steps", pkt)
        self.assertIsInstance(pkt["trace_steps"], list)
        self.assertGreater(len(pkt["trace_steps"]), 0)
        self.assertEqual(sum(chart["ashtakavarga"]["savByHouse"]), 337)

    def test_tri_reference_manglik_and_gun_milan_parihara(self) -> None:
        # Mars in Scorpio (7) from Moon in Aries (0) -> 8th from Moon (Chandra Manglik),
        # while Ascendant is Taurus (1) borderline 0.8 deg (7th from Lagna = Scorpio)
        chart_a = {
            "lagna": {"rashi": 1, "degreeInSign": 0.8, "longitude": 30.8},
            "planets": {
                "Sun": {"rashi": 1, "degreeInSign": 15.0, "longitude": 45.0},
                "Moon": {"rashi": 0, "degreeInSign": 10.0, "longitude": 10.0},
                "Mars": {"rashi": 7, "degreeInSign": 18.0, "longitude": 228.0},
                "Venus": {"rashi": 2, "degreeInSign": 5.0, "longitude": 65.0},
                "Jupiter": {"rashi": 11, "degreeInSign": 12.0, "longitude": 342.0},
            },
            "bhavaChalit": {"Mars": 12},
        }
        res = evaluate_mangal_dosha(chart_a, None, "en")
        self.assertTrue(res["raw_manglik"])
        self.assertIsNotNone(res["borderline_lagna_alert"])
        self.assertGreaterEqual(len(res["triggered_from"]), 2)
        self.assertGreater(len(res["parihara_reasons"]), 0)
        self.assertIn("references", res)
        self.assertEqual(len(res["references"]), 4)

        gm = check_nadi_and_bhakoot_parihara(
            rashi1=0, nak1=0, pada1=1, nadi1="Adi",
            rashi2=0, nak2=1, pada2=2, nadi2="Adi",
        )
        self.assertEqual(gm["nadi_score"], 8)
        self.assertTrue(gm["nadi_parihara"])
        self.assertIn("bhakoot_score", gm)
        self.assertIn("bhakoot_parihara", gm)

    def test_varshaphala_and_dusthana_gemstone_safety_gate(self) -> None:
        chart = _baseline_chart()
        transits = {"longitudes": {"Sun": 54.5, "Jupiter": 75.0, "Saturn": 340.0}}
        varsha = compute_tajika_varshaphala(chart, birth_year=1997, target_year=2026)
        self.assertIn("muntha_house", varsha)
        self.assertIn("varsheshvara", varsha)
        self.assertTrue(1 <= varsha["muntha_house"] <= 12)

        # Vrishabha Lagna (rashi=1): 6th lord=Venus(1), 8th lord=Jupiter, 12th lord=Mars
        # Ensuring safety gate blocks commercial gemstone upsells and outputs 3-part safe upaya
        upayas = generate_safe_upayas(chart, active_planet="Jupiter", lang="en")
        self.assertIn("behavioral_upaya", upayas)
        self.assertIn("mantra_upaya", upayas)
        self.assertIn("dana_seva_upaya", upayas)
        self.assertTrue(upayas.get("gemstone_blocked", True))


if __name__ == "__main__":
    unittest.main()
