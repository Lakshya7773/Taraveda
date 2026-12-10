import sys
import types
import unittest

try:
    import fastapi  # noqa: F401
    import pydantic  # noqa: F401
except ModuleNotFoundError:
    # Offline container shim so backend/main.py routes can be imported and tested directly
    fastapi_mod = types.ModuleType("fastapi")
    responses_mod = types.ModuleType("fastapi.responses")
    pydantic_mod = types.ModuleType("pydantic")

    class _FastAPI:
        def __init__(self, *args, **kwargs):
            self.routes = {}

        def post(self, path: str):
            def deco(fn):
                self.routes[path] = fn
                return fn

            return deco

    class _StreamingResponse:
        def __init__(self, content, media_type=None):
            self.content = content
            self.media_type = media_type

    class _BaseModel:
        def __init__(self, **kwargs):
            annotations = {}
            for cls in reversed(type(self).__mro__):
                annotations.update(getattr(cls, "__annotations__", {}))
            for field in annotations:
                if field in kwargs:
                    setattr(self, field, kwargs[field])
                else:
                    default_val = getattr(type(self), field, None)
                    setattr(self, field, default_val() if callable(default_val) else default_val)

        def model_dump(self):
            return dict(self.__dict__)

    def _Field(default=None, default_factory=None):
        if default_factory is not None:
            return default_factory
        return default

    fastapi_mod.FastAPI = _FastAPI
    responses_mod.StreamingResponse = _StreamingResponse
    pydantic_mod.BaseModel = _BaseModel
    pydantic_mod.Field = _Field
    sys.modules["fastapi"] = fastapi_mod
    sys.modules["fastapi.responses"] = responses_mod
    sys.modules["pydantic"] = pydantic_mod

from backend.main import (
    AskTaraRequest,
    ChartRequest,
    ManglikMatchRequest,
    SamudrikaRequest,
    api_ask_tara,
    api_compatibility,
    api_kundli,
    api_match_manglik,
    api_samudrika,
    api_timeline,
    api_today,
)

try:
    from fastapi.testclient import TestClient
    from backend.main import app

    HAS_TEST_CLIENT = True
except Exception:
    HAS_TEST_CLIENT = False


def _neecha_bhanga_chart() -> dict:
    # Jupiter debilitated in Capricorn (rashi=9) with Saturn in Kendra (rashi=0 from Aries Lagna)
    return {
        "lagna": {"rashi": 0, "degreeInSign": 1.2, "longitude": 1.2},  # borderline Lagna
        "planets": {
            "Sun": {"rashi": 0, "degreeInSign": 15.0, "longitude": 15.0, "isRetrograde": False, "isCombust": False},
            "Moon": {"rashi": 3, "degreeInSign": 14.0, "longitude": 104.0, "isRetrograde": False, "isCombust": False},
            "Mars": {"rashi": 7, "degreeInSign": 18.0, "longitude": 228.0, "isRetrograde": False, "isCombust": False},
            "Mercury": {"rashi": 5, "degreeInSign": 12.0, "longitude": 162.0, "isRetrograde": False, "isCombust": False},
            "Jupiter": {"rashi": 9, "degreeInSign": 10.0, "longitude": 280.0, "isRetrograde": False, "isCombust": False},
            "Venus": {"rashi": 11, "degreeInSign": 20.0, "longitude": 350.0, "isRetrograde": False, "isCombust": False},
            "Saturn": {"rashi": 0, "degreeInSign": 11.0, "longitude": 11.0, "isRetrograde": False, "isCombust": False},
            "Rahu": {"rashi": 2, "degreeInSign": 5.0, "longitude": 65.0, "isRetrograde": True, "isCombust": False},
            "Ketu": {"rashi": 8, "degreeInSign": 5.0, "longitude": 245.0, "isRetrograde": True, "isCombust": False},
        },
        "vargas": {
            "D9": {"lagnaRashi": 0, "planetRashis": {"Jupiter": 3, "Venus": 11}},
            "D10": {"lagnaRashi": 0, "planetRashis": {"Jupiter": 9, "Saturn": 0}},
        },
        "ashtakavarga": {"savByHouse": [30] * 12},
    }


def _chandra_manglik_partner() -> dict:
    # Mars in 8th from Moon (rashi 10 vs Moon rashi 3) and borderline Lagna (1.2 deg)
    return {
        "lagna": {"rashi": 0, "degreeInSign": 1.2, "longitude": 1.2},
        "planets": {
            "Sun": {"rashi": 0, "degreeInSign": 12.0, "longitude": 12.0},
            "Moon": {"rashi": 3, "degreeInSign": 10.0, "longitude": 100.0},
            "Mars": {"rashi": 10, "degreeInSign": 25.0, "longitude": 325.0},
            "Venus": {"rashi": 1, "degreeInSign": 15.0, "longitude": 45.0},
            "Jupiter": {"rashi": 3, "degreeInSign": 12.0, "longitude": 102.0},
            "Saturn": {"rashi": 9, "degreeInSign": 14.0, "longitude": 284.0},
        },
        "houses": [{"house": i + 1, "rashi": i, "rashiLord": "Mars"} for i in range(12)],
    }


class TestE2ERishi1Wiring(unittest.TestCase):
    def _post(self, path: str, payload: dict, direct_fn, req_cls):
        if HAS_TEST_CLIENT:
            try:
                client = TestClient(app)
                resp = client.post(path, json=payload)
                self.assertEqual(resp.status_code, 200)
                return resp.json()
            except RuntimeError:
                # Fallback if httpx is absent in offline test environment
                pass
        return direct_fn(req_cls(**payload))

    def test_all_core_endpoints_en_and_hi(self) -> None:
        chart = _neecha_bhanga_chart()
        dashas = {
            "vimshottari": {"md": "Jupiter", "ad": "Saturn", "pd": "Mercury"},
            "yogini": {"lord": "Jupiter"},
            "chara": {"lord": "Mercury"},
        }
        transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

        for lang in ("en", "hi"):
            base_payload = {
                "chart_data": chart,
                "active_dashas": dashas,
                "transits": transits,
                "lang": lang,
            }
            for path, fn, cls in (
                ("/api/today", api_today, ChartRequest),
                ("/api/kundli", api_kundli, ChartRequest),
                ("/api/timeline", api_timeline, ChartRequest),
            ):
                data = self._post(path, base_payload, fn, cls)
                self.assertIn("narrative_text", data)
                self.assertNotIn("°", data["narrative_text"])
                pkt = data["rishi1_packet"]
                self.assertGreaterEqual(len(pkt["trace_steps"]), 6)
                self.assertTrue(any(st.get("source_book") and st.get("citation") for st in pkt["trace_steps"]))
                self.assertTrue(pkt["convergence_score"].endswith("/6"))
                self.assertIn("safe_upaya", pkt)
                self.assertIn("varshaphala_summary", pkt)

            ask_payload = {**base_payload, "question": "When will my career grow?" if lang == "en" else "मेरा करियर कब आगे बढ़ेगा?"}
            ask_data = self._post("/api/ask-tara", ask_payload, api_ask_tara, AskTaraRequest)
            self.assertNotIn("°", ask_data["narrative_text"])
            self.assertGreaterEqual(len(ask_data["telemetry_stages"]), 4)

    def test_compatibility_tri_manglik_and_samudrika(self) -> None:
        pa = _chandra_manglik_partner()
        pb = _neecha_bhanga_chart()
        for lang in ("en", "hi"):
            compat = self._post(
                "/api/compatibility",
                {"partner_a": pa, "partner_b": pb, "lang": lang},
                api_compatibility,
                ManglikMatchRequest,
            )
            self.assertTrue(compat["partner_a"]["raw_manglik"])
            self.assertIsNotNone(compat["partner_a"]["borderline_lagna_alert"])
            self.assertEqual(len(compat["partner_a"]["references"]), 4)
            self.assertNotIn("°", compat["narrative_text"])
            self.assertGreaterEqual(len(compat["rishi1_packet"]["trace_steps"]), 6)

            manglik = self._post(
                "/api/match/manglik",
                {"partner_a": pa, "partner_b": pb, "lang": lang},
                api_match_manglik,
                ManglikMatchRequest,
            )
            self.assertIn("parihara_reasons", manglik["partner_a"])

        sam = self._post(
            "/api/samudrika",
            {
                "feature_vector": {
                    "scan_type": "palm",
                    "dominant_hand": "Right",
                    "palm_aspect_ratio": 1.15,
                    "finger_to_palm_ratio": 0.85,
                    "index_to_ring": 0.96,
                    "creases": {"life_line_continuity": 0.88, "head_line_continuity": 0.82, "heart_line_continuity": 0.85},
                },
                "natal_chart": pb,
                "lang": "en",
            },
            api_samudrika,
            SamudrikaRequest,
        )
        self.assertIn("narrative_text", sam)
        self.assertIn("samudrika_packet", sam)
        self.assertNotIn("°", sam["narrative_text"])
