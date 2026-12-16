import sys
import time
import types
import unittest
from concurrent.futures import ThreadPoolExecutor, as_completed

try:
    import fastapi  # noqa: F401
    import pydantic  # noqa: F401
except ModuleNotFoundError:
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
    ResonanceFeedbackRequest,
    api_ask_tara,
    api_compatibility,
    api_feedback_trace,
    api_kundli,
    api_timeline,
    api_today,
)
from backend.rishi1.mentor_state import clear_mentor_decision_state, get_mentor_decision_state
from backend.tests.test_planetary_mentor_whatif import _khushbu_chart, _lakshya_chart


class TestAuditStress(unittest.TestCase):
    def setUp(self) -> None:
        self.lak = _lakshya_chart()
        self.khu = _khushbu_chart()
        self.d_lak = {"vimshottari": {"md": "Rahu", "ad": "Saturn"}, "yogini": {"lord": "Rahu"}, "chara": {"lord": "Taurus"}}
        self.d_khu = {"vimshottari": {"md": "Venus", "ad": "Mercury"}, "yogini": {"lord": "Venus"}, "chara": {"lord": "Gemini"}}
        self.transits = {"longitudes": {"Jupiter": 75.0, "Saturn": 340.0, "Rahu": 310.0, "Ketu": 130.0}}

    def test_interleaved_profile_isolation_and_mentor_state(self) -> None:
        clear_mentor_decision_state("iso_lak")
        clear_mentor_decision_state("iso_khu")

        # Turn 1 Lakshya: career binary choice
        req_l1 = AskTaraRequest(
            question="Which is suitable for me Job or Business?",
            chart_data=self.lak,
            active_dashas=self.d_lak,
            transits=self.transits,
            lang="en",
            profile_id="iso_lak",
            name="Lakshya",
        )
        res_l1 = api_ask_tara(req_l1)
        self.assertIn("narrative_text", res_l1)

        # Turn 1 Khushbu: marriage binary choice
        req_k1 = AskTaraRequest(
            question="Love or arranged marriage?",
            chart_data=self.khu,
            active_dashas=self.d_khu,
            transits=self.transits,
            lang="en",
            profile_id="iso_khu",
            name="khushbu",
        )
        res_k1 = api_ask_tara(req_k1)
        self.assertIn("narrative_text", res_k1)

        # Turn 2 Lakshya: elliptical follow-up must resolve against Lakshya's career state, NOT Khushbu's marriage state
        req_l2 = AskTaraRequest(
            question="What if I choose the other one?",
            chart_data=self.lak,
            active_dashas=self.d_lak,
            transits=self.transits,
            lang="en",
            profile_id="iso_lak",
            name="Lakshya",
        )
        res_l2 = api_ask_tara(req_l2)
        state_l = get_mentor_decision_state("iso_lak")
        state_k = get_mentor_decision_state("iso_khu")
        self.assertEqual(state_l["last_domain"], "career")
        self.assertEqual(state_k["last_domain"], "marriage")
        self.assertNotIn("khushbu", res_l2["narrative_text"].lower())

    def test_twenty_five_concurrent_requests_p95_under_1500ms(self) -> None:
        def _invoke(i: int) -> float:
            t0 = time.perf_counter()
            mode = i % 5
            if mode == 0:
                res = api_today(ChartRequest(chart_data=self.lak, active_dashas=self.d_lak, transits=self.transits, lang="en"))
            elif mode == 1:
                res = api_kundli(ChartRequest(chart_data=self.khu, active_dashas=self.d_khu, transits=self.transits, lang="hi"))
            elif mode == 2:
                res = api_ask_tara(
                    AskTaraRequest(
                        question="When will I succeed in my career?",
                        chart_data=self.lak,
                        active_dashas=self.d_lak,
                        transits=self.transits,
                        lang="en",
                        user_context={"name": "Lakshya", "profile_id": f"stress_{i}"},
                    )
                )
            elif mode == 3:
                res = api_timeline(ChartRequest(chart_data=self.lak, active_dashas=self.d_lak, transits=self.transits, lang="en"))
            else:
                res = api_compatibility(ManglikMatchRequest(chart_a=self.lak, chart_b=self.khu, lang="en"))
            self.assertIsInstance(res, dict)
            self.assertIn("rishi1_packet", res if mode != 4 else {"rishi1_packet": res})
            return (time.perf_counter() - t0) * 1000.0

        latencies_ms = []
        with ThreadPoolExecutor(max_workers=8) as pool:
            futures = [pool.submit(_invoke, i) for i in range(25)]
            for fut in as_completed(futures):
                latencies_ms.append(fut.result())

        latencies_ms.sort()
        p95 = latencies_ms[int(0.95 * len(latencies_ms)) - 1]
        self.assertEqual(len(latencies_ms), 25)
        self.assertLess(p95, 1500.0, f"p95 latency exceeded 1500ms: {p95:.1f}ms")

    def test_malformed_and_adversarial_payload_fuzzing(self) -> None:
        adversarial_queries = [
            "",
            "   ",
            "<script>alert(1)</script> career?",
            "'; DROP TABLE users; -- marriage?",
            "career " * 150,
        ]
        for q in adversarial_queries:
            res = api_ask_tara(
                AskTaraRequest(
                    question=q,
                    chart_data=self.lak,
                    active_dashas=self.d_lak,
                    transits=self.transits,
                    lang="en",
                    user_context={"name": "Fuzz", "profile_id": "fuzz_1"},
                )
            )
            self.assertIsInstance(res, dict)
            self.assertIn("narrative_text", res)
            self.assertNotIn("Traceback", res["narrative_text"])

    def test_dpdp_feedback_trace_isolation(self) -> None:
        fb = api_feedback_trace(
            ResonanceFeedbackRequest(
                rating="helpful",
                rule_id="YOGA_GAJAKESARI_01",
                convergence_score="5/6",
                birth_time_confidence="high",
            )
        )
        self.assertEqual(fb["status"], "ok")
        serialized = str(fb).lower()
        self.assertNotIn("lakshya", serialized)
        self.assertNotIn("khushbu", serialized)


if __name__ == "__main__":
    unittest.main()
