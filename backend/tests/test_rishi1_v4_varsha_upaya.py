import unittest
from backend.rishi1.upaya_and_varsha import (
    apply_desha_kala_patra_filter,
    compute_tajika_varshaphala,
    generate_safe_upayas,
    record_resonance_trace,
    select_next_clean_hora,
)


def _sample_chart() -> dict:
    return {
        "lagna": {"rashi": 5},  # Virgo (6th=Aquarius/Saturn, 8th=Aries/Mars, 12th=Leo/Sun, 2nd=Libra/Venus, 7th=Pisces/Jupiter)
        "planets": {
            "Sun": {"rashi": 9, "degInSign": 12.0, "siderealLon": 282.0},
            "Moon": {"rashi": 1, "degInSign": 14.5, "siderealLon": 44.5},
            "Mars": {"rashi": 10, "degInSign": 18.0, "siderealLon": 318.0},
            "Mercury": {"rashi": 5, "degInSign": 20.0, "siderealLon": 170.0},
            "Jupiter": {"rashi": 7, "degInSign": 10.0, "siderealLon": 220.0},
            "Venus": {"rashi": 8, "degInSign": 15.0, "siderealLon": 255.0},
            "Saturn": {"rashi": 2, "degInSign": 8.0, "siderealLon": 68.0},
        },
        "shadbala": {"Mercury": {"percentRequired": 120}, "Saturn": {"percentRequired": 95}},
    }


class TestRishi1V4VarshaUpaya(unittest.TestCase):
    def test_tajika_muntha_and_varsheshvara(self) -> None:
        chart = _sample_chart()
        v = compute_tajika_varshaphala(chart, birth_year=1997, target_year=2026, lang="en")
        # Virgo (5) + 29 years = (5 + 29) % 12 = 10 (Aquarius)
        self.assertEqual(v["completed_years"], 29)
        self.assertEqual(v["muntha_rashi"], "Aquarius")
        self.assertTrue(1 <= v["muntha_house"] <= 12)
        self.assertIn(v["varsheshvara"], ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"])

    def test_dusthana_gemstone_blocking_and_hora(self) -> None:
        chart = _sample_chart()
        # For Virgo Lagna, 8th lord is Mars -> gemstone amplification MUST be blocked
        upaya_mars = generate_safe_upayas(chart, active_planet="Mars", weekday_sun0=4, is_vishti_karana=True, lang="en")
        self.assertTrue(upaya_mars["gemstone_blocked"])
        self.assertIn("Mars", upaya_mars["blocked_planets"])
        self.assertIn("Post-Bhadra", upaya_mars["hora_window"]["window_label"])
        self.assertEqual(upaya_mars["trust_badge"], "Classical Upaya • Zero Commercial Upsells")

        # Hindi output check
        upaya_hi = generate_safe_upayas(chart, active_planet="Mars", weekday_sun0=4, lang="hi")
        self.assertIn("वर्जित", upaya_hi["safety_note"])

    def test_desha_kala_patra_and_resonance_trace(self) -> None:
        txt = apply_desha_kala_patra_filter(7, {"age_years": 32, "marital_status": "married", "occupation_type": "business"}, lang="en")
        self.assertIn("client contracts", txt)
        res = record_resonance_trace({"rating": "helpful", "rule_id": "YOGA_GAJAKESARI_01", "convergence_score": "6/6"})
        self.assertEqual(res["status"], "ok")
        self.assertTrue(res["stored_locally"])


if __name__ == "__main__":
    unittest.main()
