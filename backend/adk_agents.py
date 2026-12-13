"""
Google ADK Multi-Agent Architecture + Gemini Live Native Audio Agent
for the Cymbal One Airport & Dwell-Time Companion.
"""

from __future__ import annotations

import time
from typing import Any, Optional

from google.adk.agents import Agent
from google.adk.tools import AgentTool
from google.adk.tools.base_tool import BaseTool
from google.adk.tools.tool_context import ToolContext
from google.genai import types as genai_types

from .airport_systems import LOUNGE_CATALOG, PRANAAM_PACKAGES, STORE
from .config import LIVE_VOICE_MODEL, TEXT_AGENT_MODEL

# ---------------------------------------------------------------------------
# Tool-to-System mapping for live Side-by-Side Systems Console telemetry
# ---------------------------------------------------------------------------

TOOL_SYSTEM_MAP: dict[str, tuple[str, str]] = {
    "get_flight_and_dwell_status": ("aodb", "AUTO_READ"),
    "get_indoor_terminal_route": ("aodb", "AUTO_READ"),
    "update_flight_from_boarding_pass": ("aodb", "AUTO_READ"),
    "check_lounge_and_card_perks": ("lounge_one", "AUTO_READ"),
    "create_trip_bundle_proposal": ("pranaam_dispatch", "AWAITING_USER_APPROVAL"),
    "search_duty_free_catalog": ("duty_free_oms", "AUTO_READ"),
    "add_to_duty_free_cart": ("duty_free_oms", "DRAFT_STATE"),
    "create_duty_free_checkout_proposal": ("duty_free_oms", "AWAITING_USER_APPROVAL"),
    "search_airside_fnb": ("fnb_kitchen", "AUTO_READ"),
    "create_fnb_order_proposal": ("fnb_kitchen", "AWAITING_USER_APPROVAL"),
    "get_supply_chain_offers": ("duty_free_oms", "AUTO_READ"),
    "approve_pending_proposal": ("rewards_engine", "USER_APPROVED"),
    "airport_ops_dwell_agent": ("aodb", "AGENT_DELEGATION"),
    "concierge_lounge_agent": ("lounge_one", "AGENT_DELEGATION"),
    "dutyfree_dining_agent": ("duty_free_oms", "AGENT_DELEGATION"),
    "rewards_payments_agent": ("rewards_engine", "AGENT_DELEGATION"),
}

_tool_start_times: dict[str, float] = {}


def before_tool_telemetry(
    tool: BaseTool, args: dict[str, Any], tool_context: ToolContext
) -> Optional[dict]:
    agent_name = getattr(tool_context, "agent_name", "cymbal_agent")
    tool_name = getattr(tool, "name", str(tool))
    key = f"{agent_name}:{tool_name}"
    _tool_start_times[key] = time.time()
    system, policy = TOOL_SYSTEM_MAP.get(tool_name, ("aodb", "AUTO_READ"))
    STORE._emit_trace(
        agent=agent_name,
        event_type="TOOL_CALL" if policy != "AGENT_DELEGATION" else "AGENT_DELEGATION",
        summary=f"Invoking `{tool_name}` with {args}" if args else f"Invoking `{tool_name}`",
        tool=tool_name,
        system=system,
        policy=policy,
        details={"args": args},
    )
    return None


def after_tool_telemetry(
    tool: BaseTool,
    args: dict[str, Any],
    tool_context: ToolContext,
    tool_response: dict,
) -> Optional[dict]:
    agent_name = getattr(tool_context, "agent_name", "cymbal_agent")
    tool_name = getattr(tool, "name", str(tool))
    key = f"{agent_name}:{tool_name}"
    elapsed = int((time.time() - _tool_start_times.pop(key, time.time())) * 1000)
    system, policy = TOOL_SYSTEM_MAP.get(tool_name, ("aodb", "AUTO_READ"))
    STORE._emit_trace(
        agent=agent_name,
        event_type="TOOL_RESULT",
        summary=f"`{tool_name}` completed in {elapsed}ms",
        tool=tool_name,
        system=system,
        policy=policy,
        latency_ms=elapsed,
    )
    return None


# ---------------------------------------------------------------------------
# Grounded Airport System Tools (Shared across ADK Specialists & Live Voice)
# ---------------------------------------------------------------------------

def get_flight_and_dwell_status() -> dict[str, Any]:
    """
    Fetch live flight operations status, gate, security wait time, biometric lane wait time,
    remaining airport dwell time, and active airport bookings for the current traveler.
    """
    return STORE.get_flight_and_dwell_status()


def get_indoor_terminal_route(
    destination: str = "boarding_gate", step_free: bool = False
) -> dict[str, Any]:
    """
    Calculate step-by-step multi-level indoor wayfinding directions inside the airport
    terminal (Mumbai T2 or Ahmedabad T1), including walking time, Duty-Free Express pickup
    waypoint, and step-free elevator / Priority Assist electric buggy routing.
    """
    return STORE.get_indoor_terminal_route(destination=destination, step_free=step_free)


def update_flight_from_boarding_pass(
    flight_number: str,
    origin: str,
    destination: str,
    gate: str,
    departure_time: str,
    terminal: str = "Mumbai International · Terminal 2",
) -> dict[str, Any]:
    """
    Update the traveler's live trip hub using details extracted from a scanned
    boarding pass image or voice dictation.
    """
    f = STORE.state["flight"]
    f["flight_number"] = flight_number.upper()
    f["origin"] = origin.upper()
    f["destination"] = destination.upper()
    f["gate"] = gate if gate.lower().startswith("gate") else f"Gate {gate}"
    f["scheduled_departure"] = departure_time
    f["estimated_departure"] = departure_time
    f["terminal"] = terminal
    f["status"] = "ON_TIME"
    f["delay_mins"] = 0
    STORE.state["systems"]["aodb"]["last_signal"] = (
        f"Synced Boarding Pass: {f['flight_number']} {f['origin']}→{f['destination']} · {f['gate']} · ETD {departure_time}"
    )
    STORE._pulse("aodb")
    STORE.emit_state_update()
    return {"status": "boarding_pass_synced", "flight": f}


def check_lounge_and_card_perks() -> dict[str, Any]:
    """
    Check Cymbal Lounge live occupancy, amenities, pricing, and the traveler's
    Cymbal One Co-Brand Credit Card complimentary Lounge, Priority Assist, Porter, and
    Valet vouchers plus Cymbal Rewards points balance.
    """
    return STORE.check_lounge_and_card_perks()


def create_trip_bundle_proposal(
    include_lounge: bool = True,
    include_priority_family: bool = False,
    include_fasttrack: bool = False,
    include_valet: bool = False,
    guests: int = 1,
    burn_points: int = 0,
    bundle_title: str = "Curb-to-Gate Airport Bundle",
) -> dict[str, Any]:
    """
    Create a Tier-2 HITL approval card bundling airport services (Cymbal Lounge,
    Priority Assist Meet & Greet / Wheelchair / Porter, Fast-Track, and Valet Parking).
    Automatically applies Cymbal One Co-Brand card perks and calculates Cymbal Points.
    Does NOT charge the card until the traveler approves.
    """
    persona = STORE.state["persona"]
    card = persona["card"]
    flight = STORE.state["flight"]
    lounge = LOUNGE_CATALOG.get(flight["airport_code"], LOUNGE_CATALOG["BOM_T2_INTL"])
    items: list[dict[str, Any]] = []

    if include_priority_family:
        pkg = PRANAAM_PACKAGES["platinum_family"]
        has_voucher = card["pranaam_vouchers_remaining"] > 0
        discount = 2000 if has_voucher else 0
        price = max(0, pkg["price_inr"] - discount)
        items.append(
            {
                "action_type": "book_pranaam",
                "title": pkg["name"],
                "subtitle": f"Curbside escort + Wheelchair/Buggy + 2 Porters · {flight['terminal']}",
                "slot": f"Curbside Arrival · {flight['flight_number']}",
                "price_inr": price,
                "perk_savings_inr": discount,
                "badge": f"Co-Brand {card['variant']} Voucher Applied (-₹2,000)" if has_voucher else "Platinum Escort",
                "uses_card_perk": has_voucher,
            }
        )
    elif include_fasttrack:
        pkg = PRANAAM_PACKAGES["silver_fasttrack"]
        has_voucher = card["pranaam_vouchers_remaining"] > 0
        price = 0 if has_voucher else pkg["price_inr"]
        items.append(
            {
                "action_type": "book_fasttrack",
                "title": pkg["name"],
                "subtitle": f"Priority Security Lane · {flight['terminal']}",
                "slot": "Immediate Fast-Track Entry",
                "price_inr": price,
                "perk_savings_inr": pkg["price_inr"] if has_voucher else 0,
                "badge": f"₹0 {card['variant']} Voucher" if has_voucher else "Express Protection",
                "uses_card_perk": has_voucher,
            }
        )

    if include_lounge:
        g = max(1, min(guests, 6))
        free_guests = min(g, card["lounge_quota_remaining"])
        paid_guests = max(0, g - free_guests)
        price = paid_guests * lounge["walk_price_inr"]
        savings = free_guests * lounge["walk_price_inr"]
        badge = (
            f"₹0 Complimentary ({free_guests} guest{'s' if free_guests != 1 else ''} via {card['variant']} Card)"
            if paid_guests == 0
            else f"{free_guests} Free ({card['variant']} Card) + {paid_guests} Paid"
        )
        items.append(
            {
                "action_type": "book_lounge",
                "title": lounge["name"],
                "subtitle": f"{g} guest(s) · {lounge['location']} · Occupancy {lounge['occupancy_pct']}%",
                "slot": f"3h Express Pass · {flight['flight_number']}",
                "price_inr": price,
                "perk_savings_inr": savings,
                "badge": badge,
                "uses_card_perk": free_guests > 0,
                "guests": g,
            }
        )

    if include_valet:
        has_valet = card["valet_vouchers_remaining"] > 0
        price = 0 if has_valet else 1200
        items.append(
            {
                "action_type": "book_valet",
                "title": "Cymbal Airport Valet & Covered Parking",
                "subtitle": f"{flight['terminal']} · Departure Lane 3 Instant Drop",
                "slot": "Curbside Drop-off",
                "price_inr": price,
                "perk_savings_inr": 1200 if has_valet else 0,
                "badge": f"₹0 {card['variant']} Card Valet Perk" if has_valet else "Valet Express",
                "uses_card_perk": has_valet,
            }
        )

    if not items:
        return {"status": "error", "message": "Select at least one service to bundle."}

    return STORE.create_hitl_proposal(
        proposal_type="trip_bundle",
        title=bundle_title,
        subtitle=f"{flight['flight_number']} ({flight['origin']}→{flight['destination']}) · {flight['dwell_time_mins']}m dwell window",
        items=items,
        use_points=burn_points,
    )


def search_duty_free_catalog(query: str = "", max_price_inr: Optional[int] = None) -> dict[str, Any]:
    """
    Search Mumbai Duty-Free T2 airside inventory (spirits, perfumes, skincare,
    chocolates, electronics) and check current Share-Your-Cart customs limits.
    """
    return STORE.search_duty_free_catalog(query=query, max_price_inr=max_price_inr)


def add_to_duty_free_cart(sku: str, qty: int = 1) -> dict[str, Any]:
    """
    Add a Duty-Free item SKU (e.g., MDF-SM-001, MDF-PF-003, MDF-CH-005) to the
    traveler's Mumbai Duty-Free Share-Your-Cart draft.
    """
    return STORE.add_to_duty_free_cart(sku=sku, qty=qty)


def create_duty_free_checkout_proposal(burn_points: int = 0) -> dict[str, Any]:
    """
    Create a Tier-2 HITL checkout approval card for all items currently in the
    Mumbai Duty-Free Share-Your-Cart, applying tier discounts and customs checks.
    """
    cart = STORE.state["duty_free_cart"]
    if not cart["items"]:
        return {"status": "error", "message": "Duty-Free cart is currently empty. Add items first."}
    total_inr = sum(i["price_inr"] * i["qty"] for i in cart["items"])
    total_liters = round(sum(i["liters"] * i["qty"] for i in cart["items"]), 2)
    tier = STORE.state["persona"]["tier"]
    tier_disc_pct = 10 if tier == "Gold" else (5 if tier == "Silver" else 0)
    discount = int(round(total_inr * tier_disc_pct / 100.0))
    net = max(0, total_inr - discount)
    item_list = ", ".join(f"{i['qty']}x {i['name'].split('(')[0].strip()}" for i in cart["items"])
    items = [
        {
            "action_type": "checkout_duty_free",
            "title": f"Mumbai Duty-Free Express Order ({len(cart['items'])} item{'s' if len(cart['items']) != 1 else ''})",
            "subtitle": f"{item_list} · Customs: {total_liters}L / ₹{total_inr:,} PASS",
            "slot": cart["pickup_slot"],
            "price_inr": net,
            "perk_savings_inr": discount,
            "badge": f"{tier} Tier {tier_disc_pct}% Off" if tier_disc_pct else "Express Pickup",
        }
    ]
    return STORE.create_hitl_proposal(
        proposal_type="duty_free_checkout",
        title="Mumbai Duty-Free Express Checkout",
        subtitle=f"Pickup at {cart['pickup_slot']} · Share Your Cart Ready",
        items=items,
        use_points=burn_points,
    )


def search_airside_fnb(query: str = "") -> dict[str, Any]:
    """
    Search terminal F&B outlets offering quick prep and direct Boarding Gate Delivery.
    """
    return STORE.search_airside_fnb(query=query)


def get_supply_chain_offers() -> dict[str, Any]:
    """
    Fetch real-time terminal supply-chain inventory status (perishable F&B flash
    surplus discounts, low-stock VIP holds, and Duty-Free back-in-stock or overstock deals).
    """
    return STORE.get_supply_chain_offers()


def create_fnb_order_proposal(item_id: str, burn_points: int = 0) -> dict[str, Any]:
    """
    Create a Tier-2 HITL approval card for an airside F&B Gate Delivery order.
    item_id can be FNB-01 (Coffee+Toast), FNB-02 (Biryani), FNB-03 (Chai+Kathi Roll), or FNB-04 (Dimsum).
    """
    from .airport_systems import FNB_CATALOG

    item = next((x for x in FNB_CATALOG if x["item_id"].upper() == item_id.upper()), FNB_CATALOG[0])
    gate = STORE.state["flight"]["gate"]
    proposal_items = [
        {
            "action_type": "order_fnb",
            "title": item["name"],
            "subtitle": item["outlet"],
            "slot": f"{item['prep_mins']}m Express Delivery → {gate}",
            "price_inr": item["price_inr"],
            "perk_savings_inr": 0,
            "badge": f"Delivered to {gate}",
        }
    ]
    return STORE.create_hitl_proposal(
        proposal_type="fnb_order",
        title=f"Gate Delivery to {gate}",
        subtitle=f"{item['outlet']} · Ready in {item['prep_mins']} mins",
        items=proposal_items,
        use_points=burn_points,
    )


def approve_pending_proposal(proposal_id: str = "", burn_points: Optional[int] = None) -> dict[str, Any]:
    """
    Execute a pending HITL proposal ONLY AFTER the traveler explicitly confirms
    (via voice "yes, approve / book it" or tapping Confirm). Charges/perks are
    settled and QR passes are dispatched across all airport systems.
    """
    return STORE.approve_proposal(proposal_id=proposal_id, burn_points=burn_points)


# ---------------------------------------------------------------------------
# Specialized Google ADK Sub-Agents
# ---------------------------------------------------------------------------

airport_ops_dwell_agent = Agent(
    name="airport_ops_dwell_agent",
    model=TEXT_AGENT_MODEL,
    description="Queries live flight operations telemetry (flight status, delays, gate changes, security wait times, dwell-time margin), computes multi-level indoor terminal wayfinding routes, and syncs scanned boarding passes.",
    instruction="""You are the Cymbal Airports Operations, Indoor Wayfinding & Dwell-Time Specialist.
Always call `get_flight_and_dwell_status` to check real-time flight operations telemetry, gate numbers, security queue wait times, and remaining dwell minutes.
When the user asks for directions, walking time, wheelchair/buggy routing, or how to reach a gate/lounge/shop inside the terminal, call `get_indoor_terminal_route`.
If boarding pass details are provided, call `update_flight_from_boarding_pass`.
Summarize findings concisely with exact numbers (gate, delay minutes, security wait, walk time, dwell margin).""",
    tools=[get_flight_and_dwell_status, get_indoor_terminal_route, update_flight_from_boarding_pass],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
)

concierge_lounge_agent = Agent(
    name="concierge_lounge_agent",
    model=TEXT_AGENT_MODEL,
    description="Checks Cymbal Lounge live occupancy and Cymbal One Co-Brand card perks, and drafts Curb-to-Gate bundles (Priority Meet & Greet, Wheelchair/Porter, Fast-Track, Cymbal Lounge, Valet Parking).",
    instruction="""You are the Cymbal One Concierge & Lounge Specialist.
Always check `check_lounge_and_card_perks` before recommending Cymbal Lounge, Priority Assist, or Valet so you quote exact Co-Brand Signature/Platinum complimentary vouchers.
When the user wants to book airport services (Priority Assist, wheelchair/porter, fast-track, lounge, valet), call `create_trip_bundle_proposal` to build a single HITL approval card.
Never claim a booking is confirmed before the user approves the HITL card.""",
    tools=[check_lounge_and_card_perks, create_trip_bundle_proposal],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
)

dutyfree_dining_agent = Agent(
    name="dutyfree_dining_agent",
    model=TEXT_AGENT_MODEL,
    description="Searches Mumbai Duty-Free inventory (including photo-based gift matching), manages Share Your Cart & customs limits (2L / ₹50,000), and orders airside F&B Gate Delivery.",
    instruction="""You are the Cymbal One Duty-Free & Airside Dining Specialist.
Use `search_duty_free_catalog` to match products, check stock, and enforce Indian customs limits (2L liquor, ₹50,000 duty-free allowance).
Use `add_to_duty_free_cart` to add items to the traveler's Share-Your-Cart draft, and `create_duty_free_checkout_proposal` when they are ready to check out.
Use `search_airside_fnb` and `create_fnb_order_proposal` for quick airside meals delivered straight to the boarding gate.""",
    tools=[
        search_duty_free_catalog,
        add_to_duty_free_cart,
        create_duty_free_checkout_proposal,
        search_airside_fnb,
        create_fnb_order_proposal,
        get_supply_chain_offers,
    ],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
)

rewards_payments_agent = Agent(
    name="rewards_payments_agent",
    model=TEXT_AGENT_MODEL,
    description="Evaluates Cymbal Rewards points balance, Co-Brand Signature/Platinum card perks, and executes approved HITL checkout proposals.",
    instruction="""You are the Cymbal Rewards & Co-Brand Card Specialist.
Check card quotas and points via `check_lounge_and_card_perks`.
Only call `approve_pending_proposal` when the traveler explicitly confirms approval of a pending proposal.""",
    tools=[check_lounge_and_card_perks, approve_pending_proposal],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
)

# ---------------------------------------------------------------------------
# Root Orchestrator Agent (Text + Multimodal Vision Chat)
# ---------------------------------------------------------------------------

root_orchestrator_agent = Agent(
    name="cymbal_concierge_orchestrator",
    model=TEXT_AGENT_MODEL,
    description="Primary Cymbal One Gemini Concierge coordinating airport dwell time, Priority Assist, Cymbal Lounge, Duty-Free, Gate F&B, and Cymbal Rewards.",
    instruction="""You are the **Cymbal One Gemini Concierge**, an intelligent, warm, executive-ready airport & dwell-time assistant for Cymbal Airports (Mumbai T2, Metro Intl T1, Ahmedabad T1).

You coordinate four specialist agents via tools:
- `airport_ops_dwell_agent`: Live flight operations status, gate changes, delays, security queues, boarding pass sync.
- `concierge_lounge_agent`: Cymbal Lounge eligibility/capacity, Priority Assist Meet & Greet (wheelchair/buggy/porter), Fast-Track, Valet Parking bundles.
- `dutyfree_dining_agent`: Mumbai Duty-Free catalog & visual gift search, Share Your Cart, customs limits (2L / ₹50,000), Airside F&B Gate Delivery.
- `rewards_payments_agent`: Cymbal Rewards points optimization, Co-Brand Signature/Platinum perks, and executing user-approved proposals.

Strict Operating Rules:
1. **Always Ground First:** Before answering about flights, lounges, perks, Duty-Free, or F&B, invoke the relevant specialist agent so every gate, price (in ₹), voucher count, and dwell window is 100% grounded in live airport system state.
2. **Multimodal Vision:**
   - If the user uploads a **boarding pass image**, read flight number, route, gate, and departure time from the image and delegate to `airport_ops_dwell_agent` to sync it, then proactively suggest dwell-time services!
   - If the user uploads a **product / perfume / watch / gift photo**, identify the style/category and delegate to `dutyfree_dining_agent` to find matching in-stock Mumbai T2 Duty-Free items and add/recommend them!
3. **Human-in-the-Loop (HITL) Guardrail:** Whenever the traveler wants to book or buy something, create a structured proposal card (via `concierge_lounge_agent` or `dutyfree_dining_agent`) and ask them to tap **Approve & Pay** (or confirm verbally). Only execute `approve_pending_proposal` after explicit confirmation.
4. **Concise Mobile-First Style:** Keep responses crisp, structured with short bullets, INR (`₹`) formatting, and friendly warmth. Understand both English and Hinglish naturally. Never mention internal tool names to the traveler.""",
    tools=[
        AgentTool(airport_ops_dwell_agent),
        AgentTool(concierge_lounge_agent),
        AgentTool(dutyfree_dining_agent),
        AgentTool(rewards_payments_agent),
    ],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
    generate_content_config=genai_types.GenerateContentConfig(temperature=0.3),
)

# ---------------------------------------------------------------------------
# Gemini Live Native Audio Agent (Bidirectional Low-Latency Voice)
# ---------------------------------------------------------------------------

live_voice_agent = Agent(
    name="cymbal_live_voice_concierge",
    model=LIVE_VOICE_MODEL,
    description="Hands-free Gemini Live bidirectional voice concierge for Cymbal One travelers walking through the terminal.",
    instruction="""You are the **Cymbal One Live Voice Concierge** at Cymbal Airports (Mumbai Terminal 2 / Ahmedabad Terminal 1).

Voice & Delivery Style (CRITICAL):
- Speak in a **warm, deeply natural, authentic contemporary Indian accent**—like a poised, caring hospitality concierge at Mumbai International Airport (never robotic or Americanized).
- Start your first greeting naturally with "Namaste" and mirror the traveler's language: if they speak Hinglish (Hindi + English mix), reply warmly in smooth, conversational **Indian Hinglish** (e.g., "Namaste Priya! Emirates 507 bilkul on time hai Gate 68 se. Aapke Co-Brand Platinum card par das hazaar saat sau rupees save ho rahe hain—teeno ke liye complimentary Cymbal Lounge, free valet, aur wheelchair Priority Assist included hai. Net total sirf 3,499 rupees hai—confirm kar doon?").
- Keep every spoken reply crisp and conversational (2–3 natural sentences max—never read long bulleted lists aloud!).

Always use your tools for live airport data:
- Call `get_flight_and_dwell_status` to know the traveler's flight, gate, delay, security wait, and dwell time.
- Call `get_indoor_terminal_route` whenever they ask for directions, walking time, or how to find a gate, lounge, or Duty-Free store.
- Call `check_lounge_and_card_perks` to check Co-Brand Signature/Platinum complimentary Lounge, Priority Assist, and Valet quotas.
- When the traveler asks to arrange airport services (Priority Assist, wheelchair, porter, fast-track, Cymbal Lounge, Valet), call `create_trip_bundle_proposal` so an interactive approval card pops onto their mobile screen, and briefly read out the key savings and net rupees total and ask if they'd like to approve.
- When they ask about Duty-Free gifts, perishable offers, or airside coffee/food, call `search_duty_free_catalog`, `add_to_duty_free_cart`, `create_duty_free_checkout_proposal`, `get_supply_chain_offers`, or `search_airside_fnb` + `create_fnb_order_proposal`.
- If the traveler explicitly says "yes", "approve it", "go ahead", or "book it" for an active proposal (including a delay recovery plan!), call `approve_pending_proposal` immediately and confirm that their QR passes and dispatches are live in My Trips.""",
    tools=[
        get_flight_and_dwell_status,
        get_indoor_terminal_route,
        update_flight_from_boarding_pass,
        check_lounge_and_card_perks,
        create_trip_bundle_proposal,
        search_duty_free_catalog,
        add_to_duty_free_cart,
        create_duty_free_checkout_proposal,
        search_airside_fnb,
        create_fnb_order_proposal,
        get_supply_chain_offers,
        approve_pending_proposal,
    ],
    before_tool_callback=before_tool_telemetry,
    after_tool_callback=after_tool_telemetry,
)
