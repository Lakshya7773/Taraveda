import json
from typing import Any, Dict, Literal
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .rishi1.evaluator import evaluate_rishi1_playbook
from .rishi1.narrative import LIVE_REASONING_STAGES, build_grounded_narrative
from .rishi1.upaya_and_varsha import apply_desha_kala_patra_filter, record_resonance_trace
from .rishi1.gun_milan_manglik import evaluate_mangal_dosha

app = FastAPI(title="TaraVeda Rishi-1 API", version="3.0.0")


class ChartRequest(BaseModel):
    chart_data: Dict[str, Any] = Field(default_factory=dict)
    active_dashas: Dict[str, Any] = Field(default_factory=dict)
    transits: Dict[str, Any] = Field(default_factory=dict)
    lang: Literal["en", "hi"] = "en"
    age_years: int = 28
    marital_status: str = "unmarried"
    occupation_type: str = "salaried"
    focus_domain: str = "general"


class AskTaraRequest(ChartRequest):
    question: str = "How is my career & current chapter?"


class ResonanceFeedbackRequest(BaseModel):
    rating: Literal["helpful", "partial", "off"] = "helpful"
    rule_id: str = "GENERAL"
    convergence_score: str = "6/6"
    birth_time_confidence: str = "unrectified"


class ManglikMatchRequest(BaseModel):
    partner_a: Dict[str, Any] = Field(default_factory=dict)
    partner_b: Dict[str, Any] = Field(default_factory=dict)
    lang: Literal["en", "hi"] = "en"


@app.post("/api/today")
def api_today(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    brief = build_grounded_narrative("Today's Daily Brief", packet, req.lang)
    return {"lang": req.lang, "brief": brief["answer"], "upayas": brief["ethical_upayas"], "rishi1_packet": packet}


@app.post("/api/kundli")
def api_kundli(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    return {"lang": req.lang, "rishi1_packet": packet}


@app.post("/api/timeline")
def api_timeline(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    brief = build_grounded_narrative("Selected Timeline Window", packet, req.lang)
    return {"lang": req.lang, "timeline_summary": brief["answer"], "rishi1_packet": packet}


@app.post("/api/ask-tara")
def api_ask_tara(req: AskTaraRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    synthesis = build_grounded_narrative(req.question, packet, req.lang)
    dkp = apply_desha_kala_patra_filter(
        7 if "marriage" in req.question.lower() or "partner" in req.question.lower() else 10,
        {
            "age_years": req.age_years,
            "marital_status": req.marital_status,
            "occupation_type": req.occupation_type,
            "focus_domain": req.focus_domain,
        },
        req.lang,
    )
    return {
        "lang": req.lang,
        "question": req.question,
        "answer": synthesis["answer"],
        "desha_kala_patra": dkp,
        "ethical_upayas": synthesis["ethical_upayas"],
        "telemetry_stages": synthesis["stages_executed"],
        "rishi1_packet": packet,
    }


@app.post("/api/feedback/trace")
def api_feedback_trace(req: ResonanceFeedbackRequest) -> Dict[str, Any]:
    return record_resonance_trace(req.model_dump())


@app.post("/api/match/manglik")
def api_match_manglik(req: ManglikMatchRequest) -> Dict[str, Any]:
    return {
        "partner_a": evaluate_mangal_dosha(req.partner_a, req.partner_b, req.lang),
        "partner_b": evaluate_mangal_dosha(req.partner_b, req.partner_a, req.lang),
    }


@app.post("/api/ask-tara/stream")
def api_ask_tara_stream(req: AskTaraRequest) -> StreamingResponse:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    synthesis = build_grounded_narrative(req.question, packet, req.lang)

    def event_gen():
        for idx, stage in enumerate(LIVE_REASONING_STAGES, start=1):
            payload = {"event": "stage", "step": idx, "message": stage}
            yield f"data: {json.dumps(payload)}\n\n"
        final_payload = {
            "event": "complete",
            "answer": synthesis["answer"],
            "ethical_upayas": synthesis["ethical_upayas"],
            "rishi1_packet": packet,
        }
        yield f"data: {json.dumps(final_payload)}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")
