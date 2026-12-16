import json
from typing import Any, Dict, Literal, Optional
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .rishi1.evaluator import evaluate_rishi1_playbook
from .rishi1.narrative import LIVE_REASONING_STAGES, build_grounded_narrative
from .rishi1.upaya_and_varsha import apply_desha_kala_patra_filter, record_resonance_trace
from .rishi1.gun_milan_manglik import evaluate_mangal_dosha
from .rishi1.samudrika_engine import evaluate_samudrika_shastra
from .rishi1.narrator import detect_query_domain, synthesize_samudrika_narrative

app = FastAPI(title="TaraVeda Rishi-1 API", version="3.0.0")


class ChartRequest(BaseModel):
    chart_data: Dict[str, Any] = Field(default_factory=dict)
    active_dashas: Dict[str, Any] = Field(default_factory=dict)
    transits: Dict[str, Any] = Field(default_factory=dict)
    lang: Literal["en", "hi"] = "en"
    profile_id: str = "default"
    name: str = ""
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


class SamudrikaRequest(BaseModel):
    feature_vector: Dict[str, Any] = Field(default_factory=dict)
    natal_chart: Optional[Dict[str, Any]] = None
    lang: Literal["en", "hi"] = "en"


@app.post("/api/today")
def api_today(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    brief = build_grounded_narrative("Today's Daily Brief", packet, req.lang)
    return {
        "lang": req.lang,
        "narrative_text": brief["narrative_text"],
        "brief": brief["answer"],
        "upayas": brief["ethical_upayas"],
        "rishi1_packet": packet,
    }


@app.post("/api/kundli")
def api_kundli(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    brief = build_grounded_narrative("Kundli Overview", packet, req.lang)
    return {
        "lang": req.lang,
        "narrative_text": brief["narrative_text"],
        "rishi1_packet": packet,
    }


@app.post("/api/timeline")
def api_timeline(req: ChartRequest) -> Dict[str, Any]:
    packet = evaluate_rishi1_playbook(req.chart_data, req.active_dashas, req.transits, req.lang)
    brief = build_grounded_narrative("Selected Timeline Window", packet, req.lang)
    return {
        "lang": req.lang,
        "narrative_text": brief["narrative_text"],
        "timeline_summary": brief["answer"],
        "rishi1_packet": packet,
    }


@app.post("/api/ask-tara")
def api_ask_tara(req: AskTaraRequest) -> Dict[str, Any]:
    ctx = {
        "profile_id": req.profile_id,
        "name": req.name,
        "age_years": req.age_years,
        "marital_status": req.marital_status,
        "occupation_type": req.occupation_type,
        "focus_domain": req.focus_domain,
        "chart_data": req.chart_data,
        "active_dashas": req.active_dashas,
    }
    routed_domain = detect_query_domain(req.question)
    if routed_domain == "general" and req.focus_domain in ("career", "marriage", "wealth", "education", "health", "social"):
        routed_domain = req.focus_domain
    packet = evaluate_rishi1_playbook(
        req.chart_data,
        req.active_dashas,
        req.transits,
        req.lang,
        domain=routed_domain,
        user_context=ctx,
    )
    synthesis = build_grounded_narrative(req.question, packet, req.lang, user_context=ctx)
    dkp = apply_desha_kala_patra_filter(
        7 if routed_domain == "marriage" else 10,
        ctx,
        req.lang,
    )
    return {
        "lang": req.lang,
        "question": req.question,
        "narrative_text": synthesis["narrative_text"],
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


@app.post("/api/compatibility")
def api_compatibility(req: ManglikMatchRequest) -> Dict[str, Any]:
    pa = evaluate_mangal_dosha(req.partner_a, req.partner_b, req.lang)
    pb = evaluate_mangal_dosha(req.partner_b, req.partner_a, req.lang)
    packet = evaluate_rishi1_playbook(req.partner_a, {}, {}, req.lang)
    summary_q = "How is marriage & partner compatibility?" if req.lang == "en" else "विवाह और जीवनसाथी का तालमेल कैसा रहेगा?"
    brief = build_grounded_narrative(summary_q, packet, req.lang)
    return {
        "lang": req.lang,
        "partner_a": pa,
        "partner_b": pb,
        "narrative_text": brief["narrative_text"],
        "rishi1_packet": packet,
    }


@app.post("/api/samudrika")
def api_samudrika(req: SamudrikaRequest) -> Dict[str, Any]:
    packet = evaluate_samudrika_shastra(req.feature_vector, natal_chart=req.natal_chart, lang=req.lang)
    narrative_text = synthesize_samudrika_narrative(packet, lang=req.lang)
    return {"narrative_text": narrative_text, "samudrika_packet": packet}


@app.post("/api/ask-tara/stream")
def api_ask_tara_stream(req: AskTaraRequest) -> StreamingResponse:
    ctx = {
        "profile_id": req.profile_id,
        "name": req.name,
        "age_years": req.age_years,
        "marital_status": req.marital_status,
        "occupation_type": req.occupation_type,
        "focus_domain": req.focus_domain,
        "chart_data": req.chart_data,
        "active_dashas": req.active_dashas,
    }
    routed_domain = detect_query_domain(req.question)
    packet = evaluate_rishi1_playbook(
        req.chart_data,
        req.active_dashas,
        req.transits,
        req.lang,
        domain=routed_domain,
        user_context=ctx,
    )
    synthesis = build_grounded_narrative(req.question, packet, req.lang, user_context=ctx)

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
