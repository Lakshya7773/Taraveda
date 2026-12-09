import unittest
from backend.rishi1.gun_milan_manglik import (
    check_nadi_and_bhakoot_parihara,
    evaluate_mangal_dosha,
)


class TestRishi1V5Manglik(unittest.TestCase):
    def test_chandra_and_bhava_chalit_manglik_with_parihara_en_hi(self) -> None:
        # Mars in Scorpio (7), Lagna Leo (4) deg 1.2 (borderline!), Moon Aries (0) -> 8th from Moon, Chalit H12
        chart_a = {
            "lagna": {"rashi": 4, "degInSign": 1.2},
            "planets": {
                "Mars": {"rashi": 7, "house": 4, "chalitHouse": 12},
                "Moon": {"rashi": 0},  # Mars in 8th from Moon (Chandra Lagna)
                "Venus": {"rashi": 5},
                "Jupiter": {"rashi": 11},  # 9th aspect to Scorpio Mars
            },
        }
        # Partner B also Manglik via Shukra Lagna (7th)
        chart_b = {
            "lagna": {"rashi": 0, "degInSign": 14.0},
            "planets": {
                "Mars": {"rashi": 9, "house": 10},
                "Moon": {"rashi": 4},
                "Venus": {"rashi": 3},  # Capricorn (9) is 7th from Cancer (3)
            },
        }

        res_en = evaluate_mangal_dosha(chart_a, partner_chart_data=chart_b, lang="en")
        self.assertTrue(res_en["raw_manglik"])
        self.assertTrue(any("Chandra Lagna" in t for t in res_en["triggered_from"]))
        self.assertTrue(any("Bhava Chalit" in t for t in res_en["triggered_from"]))
        self.assertEqual(res_en["effective_dosha_level"], "Low / Cancelled")
        self.assertTrue(any("Mutual Manglik cancellation" in r for r in res_en["parihara_reasons"]))
        self.assertIsNotNone(res_en["borderline_lagna_alert"])

        res_hi = evaluate_mangal_dosha(chart_a, partner_chart_data=chart_b, lang="hi")
        self.assertIn("पारंपरिक कुंडली", res_hi["traditional_pandit_note_hi"])
        self.assertIsNotNone(res_hi["borderline_lagna_alert"])

    def test_nadi_and_bhakoot_parihara(self) -> None:
        # Same Nadi ('Adi'), same Nakshatra (0), different Pada (1 vs 2) -> Nadi Parihara!
        # Same Rashi (Aries 0 vs Scorpio 7, 6/8 Bhakoot), same lord Mars -> Bhakoot Parihara!
        res = check_nadi_and_bhakoot_parihara(
            rashi1=0, nak1=0, pada1=1, nadi1="Adi",
            rashi2=7, nak2=0, pada2=2, nadi2="Adi",
        )
        self.assertEqual(res["nadi_score"], 8)
        self.assertTrue(res["nadi_parihara"])
        self.assertEqual(res["bhakoot_score"], 7)
        self.assertTrue(res["bhakoot_parihara"])


if __name__ == "__main__":
    unittest.main()
