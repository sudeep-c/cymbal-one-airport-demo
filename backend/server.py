"""
FastAPI + Google ADK Backend Server for Cymbal One Agentic Mobile Demo.

Exposes:
- REST APIs for stateful airport ecosystem, personas, catalogs, AODB signal triggers,
  HITL proposal approvals, and multimodal text+image chat via Google ADK Runner.
- WebSocket `/ws/events` for live synchronization across the Cymbal One Mobile PWA
  and the Side-by-Side "Systems in Use" Operations Console.
- WebSocket `/ws/live-voice` for bidirectional Gemini Live Native Audio via
  Google ADK `Runner.run_live` + `LiveRequestQueue`.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import traceback
import uuid
from typing import Any, Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from google.adk.agents import LiveRequestQueue
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types as genai_types
from pydantic import BaseModel

from .adk_agents import live_voice_agent, root_orchestrator_agent
from .airport_systems import DUTY_FREE_CATALOG, FNB_CATALOG, LOUNGE_CATALOG, PRANAAM_PACKAGES, STORE
from .config import LOCATION, LIVE_VOICE_MODEL, PROJECT_ID, TEXT_AGENT_MODEL

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("cymbal_backend")

app = FastAPI(title="Cymbal One — Gemini Agent Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Google ADK Session Services & Runners
APP_NAME = "cymbal_one_agentic"
text_session_service = InMemorySessionService()
live_session_service = InMemorySessionService()

text_runner = Runner(
    agent=root_orchestrator_agent,
    app_name=APP_NAME,
    session_service=text_session_service,
)

live_runner = Runner(
    agent=live_voice_agent,
    app_name=f"{APP_NAME}_live",
    session_service=live_session_service,
)

# Active text session tracking (resets when persona switches)
_active_session_ids: dict[str, str] = {"default": f"sess-{uuid.uuid4().hex[:8]}"}


async def _ensure_text_session(user_id: str) -> str:
    sess_id = _active_session_ids.get(user_id)
    if not sess_id:
        sess_id = f"sess-{uuid.uuid4().hex[:8]}"
        _active_session_ids[user_id] = sess_id
    existing = await text_session_service.get_session(
        app_name=APP_NAME, user_id=user_id, session_id=sess_id
    )
    if existing is None:
        await text_session_service.create_session(
            app_name=APP_NAME, user_id=user_id, session_id=sess_id
        )
    return sess_id


# ---------------------------------------------------------------------------
# Request Models
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    message: str
    image_base64: Optional[str] = None
    image_mime_type: Optional[str] = "image/png"
    image_label: Optional[str] = None


class ApproveRequest(BaseModel):
    burn_points: Optional[int] = None
    selected_indices: Optional[list[int]] = None


class CartAddRequest(BaseModel):
    sku: str
    qty: int = 1


class WhatsAppReplyRequest(BaseModel):
    action_id: str = ""
    text: str = ""


# ---------------------------------------------------------------------------
# REST Endpoints
# ---------------------------------------------------------------------------

def _check_adc_valid() -> tuple[bool, str]:
    try:
        import google.auth
        from google.auth.transport.requests import Request

        creds, _ = google.auth.default()
        if not creds.valid:
            creds.refresh(Request())
        return bool(creds.token), "ok"
    except Exception as exc:
        return False, str(exc)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    adc_ok, adc_msg = _check_adc_valid()
    return {
        "status": "ok",
        "project": PROJECT_ID,
        "location": LOCATION,
        "text_model": TEXT_AGENT_MODEL,
        "live_voice_model": LIVE_VOICE_MODEL,
        "adc_valid": adc_ok,
        "adc_message": adc_msg if not adc_ok else "active",
    }


@app.get("/api/state")
async def get_state() -> dict[str, Any]:
    return STORE.snapshot()


@app.get("/api/catalog")
async def get_catalog() -> dict[str, Any]:
    return {
        "duty_free": DUTY_FREE_CATALOG,
        "fnb": FNB_CATALOG,
        "lounges": LOUNGE_CATALOG,
        "pranaam": PRANAAM_PACKAGES,
    }


@app.post("/api/persona/{persona_id}")
async def switch_persona(persona_id: str) -> dict[str, Any]:
    if persona_id not in ("rohan", "priya", "vikram"):
        persona_id = "rohan"
    _active_session_ids["default"] = f"sess-{persona_id}-{uuid.uuid4().hex[:6]}"
    snap = STORE.reset(persona_id)
    STORE.emit_state_update()
    return snap


@app.post("/api/reset")
async def reset_demo() -> dict[str, Any]:
    current_id = STORE.state["persona"]["id"]
    _active_session_ids["default"] = f"sess-{current_id}-{uuid.uuid4().hex[:6]}"
    snap = STORE.reset(current_id)
    STORE.emit_state_update()
    return snap


@app.post("/api/signals/{signal_type}")
async def trigger_signal(signal_type: str) -> dict[str, Any]:
    res = STORE.trigger_signal(signal_type)
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/supply-chain/{event_type}")
async def trigger_supply_chain(event_type: str, target_id: Optional[str] = None) -> dict[str, Any]:
    res = STORE.trigger_supply_chain_event(event_type, target_id=target_id)
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/terminal-ops/{action}")
async def trigger_terminal_ops(action: str) -> dict[str, Any]:
    res = STORE.trigger_terminal_ops(action)
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/whatsapp/reply")
async def whatsapp_reply(body: WhatsAppReplyRequest) -> dict[str, Any]:
    st = STORE.handle_whatsapp_reply(action_id=body.action_id, free_text=body.text)
    return {"state": st}


@app.post("/api/whatsapp/dismiss-banner")
async def whatsapp_dismiss() -> dict[str, Any]:
    return STORE.dismiss_whatsapp_banner()


@app.post("/api/whatsapp/share-cart")
async def whatsapp_share_cart() -> dict[str, Any]:
    return STORE.send_share_cart_whatsapp()


@app.post("/api/proposals/{proposal_id}/approve")
async def approve_proposal_endpoint(proposal_id: str, body: ApproveRequest = ApproveRequest()) -> dict[str, Any]:
    res = STORE.approve_proposal(
        proposal_id,
        burn_points=body.burn_points,
        selected_indices=body.selected_indices,
    )
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/cart/add")
async def cart_add(body: CartAddRequest) -> dict[str, Any]:
    res = STORE.add_to_duty_free_cart(sku=body.sku, qty=body.qty)
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/cart/checkout")
async def cart_checkout() -> dict[str, Any]:
    from .adk_agents import create_duty_free_checkout_proposal
    res = create_duty_free_checkout_proposal()
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/fnb/order/{item_id}")
async def quick_fnb_order(item_id: str) -> dict[str, Any]:
    from .adk_agents import create_fnb_order_proposal
    res = create_fnb_order_proposal(item_id=item_id)
    return {"result": res, "state": STORE.snapshot()}


@app.post("/api/chat")
async def chat_with_adk(req: ChatRequest) -> dict[str, Any]:
    """
    Send a text or multimodal (text + camera/image) prompt to the live
    Google ADK Multi-Agent Orchestrator (`gemini-2.5-flash`).
    """
    user_id = "default"
    session_id = await _ensure_text_session(user_id)

    parts: list[genai_types.Part] = []
    if req.image_base64:
        b64_data = req.image_base64
        if "," in b64_data:
            b64_data = b64_data.split(",", 1)[1]
        img_bytes = base64.b64decode(b64_data)
        parts.append(
            genai_types.Part.from_bytes(
                data=img_bytes,
                mime_type=req.image_mime_type or "image/png",
            )
        )

    persona = STORE.state["persona"]
    flight = STORE.state["flight"]
    context_prefix = (
        f"[Live Context: Traveler={persona['name']} ({persona['tier']} Tier, {persona['card']['variant']} Card), "
        f"Flight={flight['flight_number']} {flight['origin']}→{flight['destination']}, "
        f"Gate={flight['gate']}, Status={flight['status']}, Dwell={flight['dwell_time_mins']}m, "
        f"SecurityWait={flight['security_wait_mins']}m]\n"
    )
    parts.append(genai_types.Part(text=context_prefix + req.message))

    STORE._emit_trace(
        agent="cymbal_concierge_orchestrator",
        event_type="USER_TURN",
        summary=f"Received {'multimodal vision + text' if req.image_base64 else 'text'} prompt: \"{req.message[:80]}\"",
        system="aodb",
        policy="AUTO_READ",
    )

    content = genai_types.Content(role="user", parts=parts)
    reply_chunks: list[str] = []
    proposals_before = set(STORE.proposals.keys())
    trace_head_before = STORE.traces[0]["id"] if STORE.traces else None

    try:
        async for event in text_runner.run_async(
            user_id=user_id,
            session_id=session_id,
            new_message=content,
        ):
            if event.content and event.content.parts:
                for p in event.content.parts:
                    if getattr(p, "text", None) and event.author == root_orchestrator_agent.name:
                        reply_chunks.append(p.text)
    except Exception as exc:
        logger.error("ADK chat error: %s\n%s", exc, traceback.format_exc())
        STORE._emit_trace(
            agent="cymbal_concierge_orchestrator",
            event_type="ERROR",
            summary=f"Gemini Agent execution error: {exc}",
            policy="ERROR",
        )
        return {
            "reply": f"I encountered a temporary connection issue with Gemini ({exc}). Please try again.",
            "new_proposals": [],
            "wayfinder_link": None,
            "state": STORE.snapshot(),
        }

    reply_text = "".join(reply_chunks).strip() or "I've checked your live airport status and prepared the details below."
    new_proposals = [
        STORE.proposals[pid] for pid in STORE.proposals if pid not in proposals_before
    ]

    # Detect if this turn gave directions / indoor wayfinding so UI renders an interactive Map deep-link
    new_traces = []
    for t in STORE.traces:
        if t["id"] == trace_head_before:
            break
        new_traces.append(t)
    called_route = any(t.get("tool") == "get_indoor_terminal_route" for t in new_traces)
    combined_lower = (req.message + " " + reply_text).lower()
    mentions_dir = any(
        k in combined_lower
        for k in [
            "direction",
            "walk",
            "wayfind",
            "travelator",
            "how do i get",
            "how far",
            "physically",
            "where is",
            "route to",
            "elevator core",
            "beauty hall",
            "zone b",
            "east pier",
            "navigate",
            "terminal map",
        ]
    )
    wayfinder_link = None
    if called_route or mentions_dir:
        f = STORE.state["flight"]
        if any(k in combined_lower for k in ["perfume", "duty-free", "duty free", "beauty hall", "chocolate", "shop", "store"]):
            wayfinder_link = {
                "poi_id": "dutyfree",
                "label": "Mumbai Duty-Free & Beauty Hall",
                "walk_mins": 6,
            }
        elif any(k in combined_lower for k in ["lounge", "east wing"]):
            wayfinder_link = {
                "poi_id": "lounge",
                "label": "Cymbal Lounge — East Wing",
                "walk_mins": 4,
            }
        elif any(k in combined_lower for k in ["coffee", "biryani", "food", "restaurant", "dining", "brasserie", "third wave"]):
            wayfinder_link = {
                "poi_id": "fnb",
                "label": "Airside Dining Pier (Bombay Brasserie & Third Wave)",
                "walk_mins": 5,
            }
        elif any(k in combined_lower for k in ["pranaam", "priority", "buggy", "wheelchair", "escort", "assist"]):
            wayfinder_link = {
                "poi_id": "pranaam",
                "label": "Priority Assist Desk & Electric Buggy Bay",
                "walk_mins": 3,
            }
        elif any(k in combined_lower for k in ["security", "biometric", "digiyatra"]):
            wayfinder_link = {
                "poi_id": "security",
                "label": "Security & Biometric Priority Lane",
                "walk_mins": 4,
            }
        else:
            gate_num = "".join(ch for ch in f["gate"] if ch.isdigit()) or "64"
            wayfinder_link = {
                "poi_id": f"gate-{gate_num}",
                "label": f"Boarding {f['gate']} ({f['flight_number']})",
                "walk_mins": f["gate_walk_mins"],
            }

    STORE.emit_state_update()
    return {
        "reply": reply_text,
        "new_proposals": new_proposals,
        "wayfinder_link": wayfinder_link,
        "state": STORE.snapshot(),
    }


# ---------------------------------------------------------------------------
# WebSocket 1: Real-Time Ecosystem Events & ADK Trace Bus
# ---------------------------------------------------------------------------

@app.websocket("/ws/events")
async def events_websocket(ws: WebSocket) -> None:
    await ws.accept()
    queue = STORE.subscribe()
    try:
        # Send immediate initial snapshot
        await ws.send_json({"type": "state_snapshot", "payload": STORE.snapshot()})
        while True:
            msg = await queue.get()
            await ws.send_json(msg)
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.warning("Events WS closed: %s", exc)
    finally:
        STORE.unsubscribe(queue)


# ---------------------------------------------------------------------------
# WebSocket 2: Bidirectional Gemini Live Native Audio via Google ADK `run_live`
# ---------------------------------------------------------------------------

@app.websocket("/ws/live-voice")
async def live_voice_websocket(ws: WebSocket) -> None:
    await ws.accept()
    user_id = f"voice-{STORE.state['persona']['id']}"
    session_id = f"live-{uuid.uuid4().hex[:8]}"

    await live_session_service.create_session(
        app_name=f"{APP_NAME}_live",
        user_id=user_id,
        session_id=session_id,
    )

    live_queue = LiveRequestQueue()
    run_config = RunConfig(
        streaming_mode=StreamingMode.BIDI,
        response_modalities=[genai_types.Modality.AUDIO],
        input_audio_transcription=genai_types.AudioTranscriptionConfig(),
        output_audio_transcription=genai_types.AudioTranscriptionConfig(),
        speech_config=genai_types.SpeechConfig(
            language_code="en-IN",
            voice_config=genai_types.VoiceConfig(
                prebuilt_voice_config=genai_types.PrebuiltVoiceConfig(voice_name="Aoede")
            ),
        ),
    )

    STORE._emit_trace(
        agent="cymbal_live_voice_concierge",
        event_type="LIVE_VOICE_CONNECTED",
        summary=f"Started Google Gemini Live Voice session for {STORE.state['persona']['first_name']}",
        system="aodb",
        policy="LIVE_AUDIO",
    )
    await ws.send_json({"type": "ready", "model": LIVE_VOICE_MODEL})

    async def upstream_from_client() -> None:
        try:
            while True:
                msg = await ws.receive()
                if msg["type"] == "websocket.disconnect":
                    break
                if msg.get("bytes") is not None:
                    pcm_bytes = msg["bytes"]
                    live_queue.send_realtime(
                        genai_types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                    )
                elif msg.get("text") is not None:
                    data = json.loads(msg["text"])
                    kind = data.get("type")
                    if kind == "text" and data.get("text"):
                        STORE._emit_trace(
                            agent="cymbal_live_voice_concierge",
                            event_type="LIVE_VOICE_PROMPT",
                            summary=f"Voice/Prompt turn: \"{data['text'][:70]}\"",
                            policy="LIVE_AUDIO",
                        )
                        live_queue.send_content(
                            genai_types.Content(
                                role="user",
                                parts=[genai_types.Part(text=data["text"])],
                            )
                        )
                    elif kind == "audio_b64" and data.get("data"):
                        raw = base64.b64decode(data["data"])
                        live_queue.send_realtime(
                            genai_types.Blob(data=raw, mime_type="audio/pcm;rate=16000")
                        )
                    elif kind == "end_audio":
                        live_queue.send_audio_stream_end()
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            logger.warning("Live upstream ended: %s", exc)
        finally:
            live_queue.close()

    async def downstream_to_client() -> None:
        try:
            async for event in live_runner.run_live(
                user_id=user_id,
                session_id=session_id,
                live_request_queue=live_queue,
                run_config=run_config,
            ):
                # Input speech transcription
                in_tr = getattr(event, "input_transcription", None)
                if in_tr and getattr(in_tr, "text", None):
                    await ws.send_json({
                        "type": "input_transcript",
                        "text": in_tr.text,
                        "finished": bool(getattr(in_tr, "finished", False)),
                    })

                # Output speech transcription
                out_tr = getattr(event, "output_transcription", None)
                if out_tr and getattr(out_tr, "text", None):
                    await ws.send_json({
                        "type": "output_transcript",
                        "text": out_tr.text,
                        "finished": bool(getattr(out_tr, "finished", False)),
                    })

                # Native Audio PCM chunks (24kHz 16-bit mono)
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        inline = getattr(part, "inline_data", None)
                        if inline and getattr(inline, "data", None):
                            b64_audio = base64.b64encode(inline.data).decode("ascii")
                            await ws.send_json(
                                {
                                    "type": "audio",
                                    "mime_type": inline.mime_type or "audio/pcm;rate=24000",
                                    "data": b64_audio,
                                }
                            )
                        elif getattr(part, "text", None):
                            await ws.send_json({"type": "model_text", "text": part.text})

                if getattr(event, "interrupted", False):
                    await ws.send_json({"type": "interrupted"})
                if getattr(event, "turn_complete", False):
                    await ws.send_json({"type": "turn_complete"})
                    STORE.emit_state_update()
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            logger.error("Live downstream error: %s\n%s", exc, traceback.format_exc())
            try:
                await ws.send_json({"type": "error", "message": str(exc)})
            except Exception:
                pass

    up_task = asyncio.create_task(upstream_from_client())
    down_task = asyncio.create_task(downstream_to_client())
    done, pending = await asyncio.wait(
        [up_task, down_task], return_when=asyncio.FIRST_COMPLETED
    )
    for t in pending:
        t.cancel()

    STORE._emit_trace(
        agent="cymbal_live_voice_concierge",
        event_type="LIVE_VOICE_ENDED",
        summary="Closed Google Gemini Live Voice session",
        policy="LIVE_AUDIO",
    )
