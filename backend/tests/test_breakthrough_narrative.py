import re
import unittest
from datetime import date

from backend.rishi1.evaluator import evaluate_rishi1_playbook
from backend.rishi1.narrator import synthesize_conversational_reply
from backend.rishi1.timeline_window_solver import compute_breakthrough_windows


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


class TestBreakthroughNarrative(unittest.TestCase):
    def test_lakshya_and_khushbu_5_arc_timing_en_and_hi(self) -> None:
        lak = _lakshya_chart()
        khu = _khushbu_chart()
        d_lak = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        d_khu = {"vimshottari": {"md": "Venus", "ad": "Mercury"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        for lang in ("en", "hi"):
            q = "When will I succeed in my career and life?" if lang == "en" else "मुझे करियर और जीवन में सफलता कब मिलेगी?"
            pkt_lak = evaluate_rishi1_playbook(lak, d_lak, transits, lang=lang, domain="career")
            pkt_khu = evaluate_rishi1_playbook(khu, d_khu, transits, lang=lang, domain="career")

            bw_lak = compute_breakthrough_windows(lak, d_lak, current_date=date(2026, 12, 13), lang=lang)
            bw_khu = compute_breakthrough_windows(khu, d_khu, current_date=date(2026, 12, 13), lang=lang)
            self.assertNotEqual(bw_lak["breakthrough_window"]["range_label"], bw_khu["breakthrough_window"]["range_label"])

            txt_lak = synthesize_conversational_reply(q, pkt_lak, user_context={"name": "Lakshya"}, lang=lang)["narrative_text"]
            txt_khu = synthesize_conversational_reply(q, pkt_khu, user_context={"name": "Khushbu"}, lang=lang)["narrative_text"]

            for txt in (txt_lak, txt_khu):
                self.assertNotIn("°", txt)
                self.assertNotIn("favors patient skill-building", txt.lower())
                self.assertNotIn("15-minute structured morning routine", txt.lower())
                self.assertRegex(txt, r"202[6-9]")
                if lang == "en":
                    self.assertIn("Why this is happening right now", txt)
                    self.assertIn("How long this current phase lasts", txt)
                    self.assertIn("What to Lean Into", txt)
                    self.assertIn("What to Avoid", txt)
                    self.assertIn("One Personal Remedy", txt)
                else:
                    self.assertIn("अभी ऐसा क्यों लग रहा है", txt)
                    self.assertIn("यह चरण कब तक रहेगा", txt)
                    self.assertIn("क्या करें", txt)
                    self.assertIn("क्या टालें", txt)
                    self.assertIn("व्यक्तिगत उपाय", txt)
