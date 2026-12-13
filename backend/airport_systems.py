"""
Stateful simulated Cymbal Airport Enterprise Systems & Live Flight Ops Signal Engine.

Every read/write by the Google ADK multi-agent system mutates this shared state
and broadcasts real-time events to both the Cymbal One Mobile PWA and the
Side-by-Side "Systems in Use" Operations Console.
"""

from __future__ import annotations

import asyncio
import copy
import time
import uuid
from datetime import datetime, timedelta
from typing import Any, Callable, Coroutine


def _now_iso() -> str:
    return datetime.now().strftime("%H:%M:%S")


def _new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:6].upper()}"


# ---------------------------------------------------------------------------
# Catalogs (Grounded Airport Inventory)
# ---------------------------------------------------------------------------

DUTY_FREE_CATALOG: list[dict[str, Any]] = [
    {
        "sku": "MDF-SM-001",
        "name": "Glenfiddich 18 Year Old Single Malt (1L)",
        "category": "Spirits",
        "brand": "Glenfiddich",
        "price_inr": 7850,
        "mrp_inr": 9200,
        "liters": 1.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Zone B Express Pickup",
        "stock": 14,
        "tags": ["whisky", "single malt", "scotch", "liquor", "gift", "bottle"],
        "image_emoji": "🥃",
        "accent": "#7C2D12",
    },
    {
        "sku": "MDF-SM-002",
        "name": "Johnnie Walker Blue Label (1L)",
        "category": "Spirits",
        "brand": "Johnnie Walker",
        "price_inr": 18900,
        "mrp_inr": 21500,
        "liters": 1.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Zone B Express Pickup",
        "stock": 6,
        "tags": ["whisky", "scotch", "luxury", "gift", "liquor", "bottle"],
        "image_emoji": "🍾",
        "accent": "#1E3A8A",
    },
    {
        "sku": "MDF-PF-003",
        "name": "Jo Malone Wood Sage & Sea Salt Cologne (100ml)",
        "category": "Fragrance",
        "brand": "Jo Malone London",
        "price_inr": 10800,
        "mrp_inr": 12400,
        "liters": 0.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Beauty Hall Counter 3",
        "stock": 9,
        "tags": ["perfume", "fragrance", "cologne", "luxury", "gift", "skincare", "beauty"],
        "image_emoji": "✨",
        "accent": "#75479C",
    },
    {
        "sku": "MDF-PF-004",
        "name": "Estée Lauder Advanced Night Repair Duo (2x50ml)",
        "category": "Skincare",
        "brand": "Estée Lauder",
        "price_inr": 13400,
        "mrp_inr": 16200,
        "liters": 0.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Beauty Hall Counter 3",
        "stock": 11,
        "tags": ["skincare", "serum", "beauty", "gift", "travel exclusive", "perfume"],
        "image_emoji": "🧴",
        "accent": "#9D174D",
    },
    {
        "sku": "MDF-CH-005",
        "name": "Läderach Swiss Artisanal Pralines Travel Box (36 pcs)",
        "category": "Confectionery",
        "brand": "Läderach",
        "price_inr": 3950,
        "mrp_inr": 4500,
        "liters": 0.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Express Gift Hub",
        "stock": 22,
        "tags": ["chocolate", "swiss", "sweets", "family", "gift", "kids"],
        "image_emoji": "🍫",
        "accent": "#78350F",
    },
    {
        "sku": "MDF-CH-006",
        "name": "Lindt Lindor Gold Travel Assortment (500g)",
        "category": "Confectionery",
        "brand": "Lindt",
        "price_inr": 1850,
        "mrp_inr": 2200,
        "liters": 0.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Mumbai Duty Free — Express Gift Hub",
        "stock": 35,
        "tags": ["chocolate", "swiss", "family", "gift", "kids"],
        "image_emoji": "🍬",
        "accent": "#B45309",
    },
    {
        "sku": "MDF-EL-007",
        "name": "Sony WH-1000XM5 Noise-Canceling Travel Headphones",
        "category": "Electronics",
        "brand": "Sony",
        "price_inr": 24990,
        "mrp_inr": 29990,
        "liters": 0.0,
        "terminal": "Mumbai T2 Intl Departures",
        "counter": "Croma Airport Tech Zone — T2",
        "stock": 5,
        "tags": ["headphones", "electronics", "travel", "audio", "flight"],
        "image_emoji": "🎧",
        "accent": "#0F172A",
    },
]

FNB_CATALOG: list[dict[str, Any]] = [
    {
        "item_id": "FNB-01",
        "outlet": "Third Wave Coffee Roasters · T2 Level 4",
        "name": "Artisanal Flat White + Sourdough Avocado Toast",
        "price_inr": 690,
        "prep_mins": 8,
        "gate_delivery_available": True,
        "diet": "Veg",
        "tags": ["coffee", "espresso", "breakfast", "quick", "snack", "cafe"],
        "emoji": "☕",
    },
    {
        "item_id": "FNB-02",
        "outlet": "Bombay Brasserie Airside · T2",
        "name": "Awadhi Dum Biryani & Burhani Raita Travel Box",
        "price_inr": 980,
        "prep_mins": 14,
        "gate_delivery_available": True,
        "diet": "Non-Veg / Veg Option",
        "tags": ["dinner", "lunch", "indian", "biryani", "meal", "warm"],
        "emoji": "🍛",
    },
    {
        "item_id": "FNB-03",
        "outlet": "Tiffin Express · Gate Pier",
        "name": "Masala Chai Flask + Warm Paneer Kathi Roll",
        "price_inr": 520,
        "prep_mins": 7,
        "gate_delivery_available": True,
        "diet": "Veg",
        "tags": ["chai", "tea", "snack", "quick", "indian", "breakfast"],
        "emoji": "🌯",
    },
    {
        "item_id": "FNB-04",
        "outlet": "Noodle Bar & Dimsum · T2 Intl Pier",
        "name": "Steamed Crystal Dimsum Basket + Jasmine Tea",
        "price_inr": 860,
        "prep_mins": 12,
        "gate_delivery_available": True,
        "diet": "Veg",
        "tags": ["asian", "dinner", "healthy", "light", "meal"],
        "emoji": "🥟",
    },
]

LOUNGE_CATALOG: dict[str, dict[str, Any]] = {
    "BOM_T2_INTL": {
        "lounge_id": "LNG-CYM-T2I",
        "name": "Cymbal Lounge — East Wing (International T2)",
        "terminal": "Mumbai International T2",
        "location": "Level 4, near Gate 62 (4 min walk to Gates 64–72)",
        "walk_price_inr": 2500,
        "extension_90m_inr": 1200,
        "occupancy_pct": 64,
        "amenities": ["Live Indian & Global Buffet", "Shower Suites", "Quiet Work Pods", "Barista & Bar", "Flight Telemetry Display"],
        "access_window_hrs": 3,
    },
    "BOM_T2_DOM": {
        "lounge_id": "LNG-CYM-T2D",
        "name": "Cymbal Lounge — Domestic Departures (T2)",
        "terminal": "Mumbai International T2",
        "location": "Level 3, after Biometric Security",
        "walk_price_inr": 1800,
        "extension_90m_inr": 900,
        "occupancy_pct": 58,
        "amenities": ["Hot Buffet", "High-Speed Wi-Fi", "Express Espresso Bar"],
        "access_window_hrs": 2,
    },
    "AMD_T1": {
        "lounge_id": "LNG-CYM-AMD",
        "name": "Cymbal Lounge — Ahmedabad T1",
        "terminal": "Ahmedabad Airport T1",
        "location": "Mezzanine Level, near Gate 4",
        "walk_price_inr": 1600,
        "extension_90m_inr": 800,
        "occupancy_pct": 48,
        "amenities": ["Gujarati & Continental Buffet", "Work Pods", "Refreshment Bar"],
        "access_window_hrs": 2,
    },
}

PRANAAM_PACKAGES: dict[str, dict[str, Any]] = {
    "silver_fasttrack": {
        "package_id": "ESC-FAST",
        "name": "Priority Express Fast-Track",
        "price_inr": 1999,
        "includes": ["Dedicated Escort Officer at Terminal Entry", "Priority Security & Check-in Lane", "Gate Direction Guidance"],
    },
    "platinum_family": {
        "package_id": "ESC-PLAT-FAM",
        "name": "Priority Platinum Meet & Greet (Family + Wheelchair/Buggy)",
        "price_inr": 5499,
        "includes": ["Curbside Welcome & Dedicated Escort", "2 Porters + Electric Buggy / Wheelchair Assistance", "Fast-Track Immigration & Security", "Lounge & Gate Escort"],
    },
    "porter_assist": {
        "package_id": "ESC-PORT",
        "name": "Dedicated Baggage Porter Assistance",
        "price_inr": 799,
        "includes": ["Curbside luggage pickup to check-in counter", "Up to 4 check-in bags"],
    },
}


# ---------------------------------------------------------------------------
# Initial Persona Presets
# ---------------------------------------------------------------------------

def _build_persona_state(persona_id: str) -> dict[str, Any]:
    if persona_id == "priya":
        return {
            "persona": {
                "id": "priya",
                "name": "Priya Deshmukh",
                "first_name": "Priya",
                "role": "Family International Traveler",
                "tier": "Silver",
                "tier_progress_pct": 72,
                "points_balance": 4850,
                "points_value_inr": 1212,
                "card": {
                    "name": "Cymbal One Co-Brand Platinum Credit Card",
                    "variant": "Platinum",
                    "masked_number": "•••• 4821",
                    "earn_rate_pct": 3.0,
                    "lounge_quota_total": 8,
                    "lounge_quota_remaining": 4,
                    "pranaam_vouchers_remaining": 1,
                    "porter_vouchers_remaining": 2,
                    "valet_vouchers_remaining": 2,
                    "bnpl_limit_inr": 50000,
                },
                "travelers": [
                    {"name": "Priya Deshmukh", "type": "Adult"},
                    {"name": "Meera Deshmukh", "type": "Senior (Wheelchair)"},
                    {"name": "Suresh Deshmukh", "type": "Senior"},
                ],
                "avatar_initials": "PD",
            },
            "flight": {
                "flight_number": "EK 507",
                "airline": "Emirates",
                "origin": "BOM",
                "origin_city": "Mumbai",
                "destination": "DXB",
                "destination_city": "Dubai",
                "airport_code": "BOM_T2_INTL",
                "terminal": "Mumbai International · Terminal 2",
                "scheduled_departure": "22:30",
                "estimated_departure": "22:30",
                "boarding_time": "21:45",
                "gate": "Gate 68",
                "gate_walk_mins": 11,
                "status": "ON_TIME",
                "delay_mins": 0,
                "security_wait_mins": 16,
                "digiyatra_wait_mins": 4,
                "dwell_time_mins": 175,
                "journey_phase": "PRE_ARRIVAL",
                "baggage_belt": "TBD",
                "pnr": "EK7H92",
            },
            "bookings": [],
            "duty_free_cart": {
                "cart_id": "CART-PRIYA-01",
                "share_link": "https://cymbalone.app/share/CART-PRIYA-01",
                "shared_with": ["Ananya (Sister · Pune)"],
                "pickup_slot": "20:45 — T2 Zone B Express Counter",
                "items": [],
                "customs_limit_inr": 50000,
                "customs_limit_liters": 2.0,
            },
            "fnb_orders": [],
            "systems": {
                "aodb": {
                    "status": "NOMINAL",
                    "last_signal": "Flight EK 507 on schedule · T2 Intl Pier Gate 68",
                    "security_queue_status": "NORMAL (16m standard · 4m Biometric)",
                    "active_alerts": [],
                },
                "lounge_one": {
                    "lounge_name": "Cymbal Lounge — East Wing (T2 Intl)",
                    "occupancy_pct": 61,
                    "active_passes": [],
                    "last_event": "Ready — 4 complimentary Co-Brand Platinum visits available",
                },
                "pranaam_dispatch": {
                    "available_officers": 7,
                    "active_dispatches": [],
                    "last_event": "Standby — Wheelchair & electric buggy fleet ready at T2 Gate 4",
                },
                "duty_free_oms": {
                    "counter_status": "OPEN · Express Pickup <3m",
                    "reserved_orders": [],
                    "last_event": "Share Your Cart channel active for Priya + Ananya",
                },
                "fnb_kitchen": {
                    "active_orders": [],
                    "gate_runners_online": 14,
                    "last_event": "All T2 airside kitchens operating at <12m prep SLA",
                },
                "rewards_engine": {
                    "last_event": "Synced Cymbal Silver Tier (4,850 pts) + Co-Brand Platinum",
                    "ledger": [
                        {"time": "09:10", "label": "Flight Booking BOM→DXB (EK 507)", "points": "+1,420 pts", "type": "earn"},
                    ],
                },
            },
        }

    if persona_id == "vikram":
        return {
            "persona": {
                "id": "vikram",
                "name": "Vikram Mehta",
                "first_name": "Vikram",
                "role": "Logged-In Commuter · En Route (18m away) · WhatsApp Active",
                "tier": "Classic",
                "tier_progress_pct": 42,
                "points_balance": 1920,
                "points_value_inr": 480,
                "past_history": {
                    "logged_in": True,
                    "trips_last_6m": 6,
                    "usual_fnb": "Third Wave Flat White + Avocado Toast",
                    "preferred_lane": "Biometric Lane / Priority Fast-Track",
                    "whatsapp_opt_in": True,
                    "en_route_eta_mins": 18,
                    "summary": "6 prior AMD↔BOM trips · Usual: Third Wave Flat White · WhatsApp Alerts ON",
                },
                "card": {
                    "name": "Cymbal One Co-Brand Platinum Credit Card",
                    "variant": "Platinum",
                    "masked_number": "•••• 7734",
                    "earn_rate_pct": 3.0,
                    "lounge_quota_total": 8,
                    "lounge_quota_remaining": 2,
                    "pranaam_vouchers_remaining": 0,
                    "porter_vouchers_remaining": 1,
                    "valet_vouchers_remaining": 1,
                    "bnpl_limit_inr": 35000,
                },
                "travelers": [{"name": "Vikram Mehta", "type": "Adult"}],
                "avatar_initials": "VM",
            },
            "flight": {
                "flight_number": "6E 512",
                "airline": "IndiGo",
                "origin": "AMD",
                "origin_city": "Ahmedabad",
                "destination": "BOM",
                "destination_city": "Mumbai",
                "airport_code": "AMD_T1",
                "terminal": "Ahmedabad Airport · Terminal 1",
                "scheduled_departure": "18:40",
                "estimated_departure": "18:40",
                "boarding_time": "18:05",
                "gate": "Gate 05",
                "gate_walk_mins": 6,
                "status": "ON_TIME",
                "delay_mins": 0,
                "security_wait_mins": 14,
                "digiyatra_wait_mins": 3,
                "dwell_time_mins": 50,
                "journey_phase": "EN_ROUTE_CAB",
                "baggage_belt": "Belt 3 (BOM T2)",
                "pnr": "6E9K4M",
            },
            "bookings": [
                {
                    "booking_id": "CAB-AMD-201",
                    "service_type": "cab",
                    "title": "Cymbal Airport Express Cab (BOM T2 Arrival)",
                    "subtitle": "Mumbai International T2 Pickup → BKC · Sedan",
                    "slot": "20:15 Arrival Pickup",
                    "status": "CONFIRMED",
                    "price_inr": 740,
                    "covered_by": "Paid via Cymbal One",
                    "qr_code": "CYM-CAB-201-BOM",
                }
            ],
            "duty_free_cart": {
                "cart_id": "CART-VIKRAM-01",
                "share_link": "https://cymbalone.app/share/CART-VIKRAM-01",
                "shared_with": [],
                "pickup_slot": "Domestic Transit — Not Applicable",
                "items": [],
                "customs_limit_inr": 50000,
                "customs_limit_liters": 2.0,
            },
            "fnb_orders": [],
            "systems": {
                "aodb": {
                    "status": "TIGHT_DWELL",
                    "last_signal": "Flight 6E 512 boarding in 50 mins · AMD T1 Gate 05",
                    "security_queue_status": "MODERATE (14m standard · 3m Biometric)",
                    "active_alerts": [],
                },
                "lounge_one": {
                    "lounge_name": "Cymbal Lounge — Ahmedabad T1",
                    "occupancy_pct": 48,
                    "active_passes": [],
                    "last_event": "2 complimentary Co-Brand Platinum visits remaining",
                },
                "pranaam_dispatch": {
                    "available_officers": 5,
                    "active_dispatches": [],
                    "last_event": "Fast-track security escorts available at AMD T1 Entry Gate 2",
                },
                "duty_free_oms": {
                    "counter_status": "DOMESTIC FLIGHT (F&B & Retail Active)",
                    "reserved_orders": [],
                    "last_event": "Domestic corridor retail active",
                },
                "fnb_kitchen": {
                    "active_orders": [],
                    "gate_runners_online": 8,
                    "last_event": "Gate 05 express delivery active (7m prep)",
                },
                "rewards_engine": {
                    "last_event": "Synced Cymbal Classic Tier (1,920 pts)",
                    "ledger": [
                        {"time": "16:20", "label": "BOM Arrival Cab Pre-Booking", "points": "+22 pts", "type": "earn"},
                    ],
                },
            },
        }

    # Default: Rohan (Gold Tier, Co-Brand Signature, Mumbai T2 -> London, pre-booked services ready for Delay Recovery!)
    return {
        "persona": {
            "id": "rohan",
            "name": "Rohan Malhotra",
            "first_name": "Rohan",
            "role": "Frequent International Business Flyer",
            "tier": "Gold",
            "tier_progress_pct": 88,
            "points_balance": 14650,
            "points_value_inr": 3662,
            "card": {
                "name": "Cymbal One Co-Brand Signature Credit Card",
                "variant": "Signature",
                "masked_number": "•••• 9042",
                "earn_rate_pct": 7.0,
                "lounge_quota_total": 16,
                "lounge_quota_remaining": 11,
                "pranaam_vouchers_remaining": 3,
                "porter_vouchers_remaining": 4,
                "valet_vouchers_remaining": 4,
                "bnpl_limit_inr": 150000,
            },
            "travelers": [{"name": "Rohan Malhotra", "type": "Adult (Business)"}],
            "avatar_initials": "RM",
        },
        "flight": {
            "flight_number": "AI 131",
            "airline": "Air India",
            "origin": "BOM",
            "origin_city": "Mumbai",
            "destination": "LHR",
            "destination_city": "London Heathrow",
            "airport_code": "BOM_T2_INTL",
            "terminal": "Mumbai International · Terminal 2",
            "scheduled_departure": "21:45",
            "estimated_departure": "21:45",
            "boarding_time": "21:00",
            "gate": "Gate 64",
            "gate_walk_mins": 7,
            "status": "ON_TIME",
            "delay_mins": 0,
            "security_wait_mins": 12,
            "digiyatra_wait_mins": 3,
            "dwell_time_mins": 65,
            "journey_phase": "AIRSIDE",
            "baggage_belt": "LHR T2 Belt 6",
            "pnr": "AI8Q2Z",
        },
        "bookings": [
            {
                "booking_id": "LNG-PASS-881",
                "service_type": "lounge",
                "title": "Cymbal Lounge — East Wing (T2 Intl)",
                "subtitle": "Express Entry Active · Window: 19:30 – 21:00",
                "slot": "19:30 – 21:00",
                "status": "ACTIVE",
                "price_inr": 0,
                "covered_by": "Co-Brand Signature Complimentary (10 left)",
                "qr_code": "CYM-LNG-881-T2I",
            },
            {
                "booking_id": "DF-PKP-402",
                "service_type": "duty_free",
                "title": "Mumbai Duty-Free Express Pickup",
                "subtitle": "Glenfiddich 18YO (1L) · Zone B Counter",
                "slot": "20:30 Pickup",
                "status": "RESERVED",
                "price_inr": 7850,
                "covered_by": "Pre-ordered · 7% Cymbal Points Earned",
                "qr_code": "CYM-MDF-402-ZB",
            },
            {
                "booking_id": "FNB-DEL-319",
                "service_type": "fnb",
                "title": "Bombay Brasserie — Gate Delivery",
                "subtitle": "Awadhi Dum Biryani Box → Gate 64",
                "slot": "20:40 Delivery to Gate 64",
                "status": "SCHEDULED",
                "price_inr": 980,
                "covered_by": "Paid via Co-Brand Signature",
                "qr_code": "CYM-FNB-319-G64",
            },
        ],
        "duty_free_cart": {
            "cart_id": "CART-ROHAN-01",
            "share_link": "https://cymbalone.app/share/CART-ROHAN-01",
            "shared_with": ["Neha (Wife · Mumbai)"],
            "pickup_slot": "20:30 — T2 Zone B Express Counter",
            "items": [
                {
                    "sku": "MDF-SM-001",
                    "name": "Glenfiddich 18 Year Old Single Malt (1L)",
                    "price_inr": 7850,
                    "liters": 1.0,
                    "qty": 1,
                    "added_by": "Rohan",
                    "emoji": "🥃",
                }
            ],
            "customs_limit_inr": 50000,
            "customs_limit_liters": 2.0,
        },
        "fnb_orders": [
            {
                "order_id": "FNB-DEL-319",
                "outlet": "Bombay Brasserie Airside · T2",
                "item": "Awadhi Dum Biryani & Burhani Raita Travel Box",
                "delivery_target": "Gate 64",
                "eta": "20:40",
                "status": "SCHEDULED",
                "price_inr": 980,
            }
        ],
        "systems": {
            "aodb": {
                "status": "NOMINAL",
                "last_signal": "Flight AI 131 On Time · Gate 64 · Dwell Window 65 mins",
                "security_queue_status": "NORMAL (12m standard · 3m Biometric)",
                "active_alerts": [],
            },
            "lounge_one": {
                "lounge_name": "Cymbal Lounge — East Wing (T2 Intl)",
                "occupancy_pct": 64,
                "active_passes": [
                    {"pass_id": "LNG-PASS-881", "guest": "Rohan Malhotra", "window": "19:30 – 21:00", "status": "CHECKED_IN"}
                ],
                "last_event": "Checked in Rohan Malhotra (Co-Brand Signature ₹0)",
            },
            "pranaam_dispatch": {
                "available_officers": 8,
                "active_dispatches": [],
                "last_event": "T2 International Escort Desk Active",
            },
            "duty_free_oms": {
                "counter_status": "OPEN · Zone B Express",
                "reserved_orders": [
                    {"order_id": "DF-PKP-402", "item": "Glenfiddich 18YO (1L)", "pickup_slot": "20:30", "status": "PACKED"}
                ],
                "last_event": "Order DF-PKP-402 packed for 20:30 Zone B pickup",
            },
            "fnb_kitchen": {
                "active_orders": [
                    {"order_id": "FNB-DEL-319", "item": "Awadhi Dum Biryani Box", "gate": "Gate 64", "eta": "20:40", "status": "SCHEDULED"}
                ],
                "gate_runners_online": 16,
                "last_event": "Scheduled FNB-DEL-319 for Gate 64 at 20:40",
            },
            "rewards_engine": {
                "last_event": "Gold Tier Active (14,650 pts) · Co-Brand Signature 7% Earn",
                "ledger": [
                    {"time": "19:15", "label": "Mumbai Duty-Free Pre-Order (7%)", "points": "+549 pts", "type": "earn"},
                    {"time": "19:32", "label": "Cymbal Lounge T2 Entry (Signature Perk)", "points": "₹0 Covered", "type": "perk"},
                ],
            },
        },
    }


def _build_initial_supply_chain() -> dict[str, Any]:
    return {
        "perishables": [
            {
                "item_id": "PER-01",
                "name": "Third Wave Artisanal Croissant & Avocado Toast",
                "outlet": "Third Wave Coffee Roasters · T2 Level 4",
                "stock": 14,
                "expiry_mins": 110,
                "status": "NORMAL",
                "base_price_inr": 690,
                "offer_price_inr": 690,
                "discount_pct": 0,
                "emoji": "🥐",
                "diet": "Veg",
            },
            {
                "item_id": "PER-02",
                "name": "Bombay Brasserie Fresh Awadhi Biryani Batch",
                "outlet": "Bombay Brasserie Airside · T2",
                "stock": 9,
                "expiry_mins": 95,
                "status": "NORMAL",
                "base_price_inr": 980,
                "offer_price_inr": 980,
                "discount_pct": 0,
                "emoji": "🍛",
                "diet": "Non-Veg / Veg",
            },
            {
                "item_id": "PER-03",
                "name": "Crystal Dimsum & Jasmine Tea Bento",
                "outlet": "Noodle Bar · T2 Intl Pier",
                "stock": 7,
                "expiry_mins": 85,
                "status": "NORMAL",
                "base_price_inr": 860,
                "offer_price_inr": 860,
                "discount_pct": 0,
                "emoji": "🥟",
                "diet": "Veg",
            },
        ],
        "retail_stock": [
            {
                "sku": "MDF-PF-003",
                "name": "Jo Malone Wood Sage & Sea Salt (100ml)",
                "category": "Fragrance",
                "stock": 0,
                "status": "OUT_OF_STOCK",
                "base_price_inr": 10800,
                "offer_price_inr": 10800,
                "discount_pct": 0,
                "emoji": "✨",
                "wishlist_match": True,
            },
            {
                "sku": "MDF-CH-005",
                "name": "Läderach Swiss Artisanal Pralines (36 pcs)",
                "category": "Confectionery",
                "stock": 22,
                "status": "NORMAL",
                "base_price_inr": 3950,
                "offer_price_inr": 3950,
                "discount_pct": 0,
                "emoji": "🍫",
                "wishlist_match": False,
            },
            {
                "sku": "MDF-SM-001",
                "name": "Glenfiddich 18 Year Old Single Malt (1L)",
                "category": "Spirits",
                "stock": 14,
                "status": "NORMAL",
                "base_price_inr": 7850,
                "offer_price_inr": 7850,
                "discount_pct": 0,
                "emoji": "🥃",
                "wishlist_match": True,
            },
        ],
        "active_offers": [],
    }


def _build_initial_terminal_ops() -> dict[str, Any]:
    return {
        "east_lounge_occ_pct": 64,
        "east_lounge_wait_mins": 4,
        "west_lounge_occ_pct": 41,
        "west_lounge_walk_mins": 4,
        "fnb_throughput_delta_pct": 0,
        "fnb_backlog_mins": 9,
        "underutilized_outlets": "Third Wave Express & Tiffin Kiosk (7m prep)",
        "sentiment_score": 4.6,
        "sentiment_label": "POSITIVE",
        "sentiment_quotes": [
            "Smooth Biometric Lane entry at T2 today",
            "Cymbal Lounge East Wing buffet & coffee are great",
        ],
        "playbook_status": "IDLE",  # IDLE | ALERT_READY | EXECUTED | RECOVERED
        "diverted_flyers_count": 0,
        "vouchers_issued_count": 0,
        "last_playbook_action": "Monitoring lounge entry queues, F&B POS throughput & live flyer sentiment",
    }


def _build_initial_whatsapp(persona_first_name: str, flight_num: str) -> dict[str, Any]:
    return {
        "unread_count": 0,
        "active_banner": None,
        "messages": [
            {
                "id": _new_id("WA"),
                "sender": "bot",
                "timestamp": _now_iso()[:5],
                "text": (
                    f"Namaste {persona_first_name} 🙏 You're connected to **Cymbal One Official** on WhatsApp "
                    f"for flight **{flight_num}**. We'll ping you here with live queue alerts, alternate lounge upgrades, or instant dining vouchers."
                ),
                "quick_replies": [],
            }
        ],
    }


# ---------------------------------------------------------------------------
# Stateful Store + Real-Time Broadcast Bus
# ---------------------------------------------------------------------------

class AirportEcosystemStore:
    """In-memory stateful simulator for all Cymbal One & Airport Systems."""

    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue] = set()
        self.reset("rohan")

    def reset(self, persona_id: str = "rohan") -> dict[str, Any]:
        self.state: dict[str, Any] = _build_persona_state(persona_id)
        self.state["supply_chain"] = _build_initial_supply_chain()
        self.state["terminal_ops"] = _build_initial_terminal_ops()
        self.state["whatsapp"] = _build_initial_whatsapp(
            self.state["persona"]["first_name"], self.state["flight"]["flight_number"]
        )
        self.proposals: dict[str, dict[str, Any]] = {}
        self.traces: list[dict[str, Any]] = []
        self.proactive_alerts: list[dict[str, Any]] = []
        self.chat_history: list[dict[str, Any]] = []
        self.system_pulse: dict[str, str] = {}
        self._emit_trace(
            agent="system_bus",
            event_type="SESSION_INIT",
            summary=f"Initialized Cymbal One ecosystem for {self.state['persona']['name']} ({self.state['flight']['flight_number']})",
            system="aodb",
        )
        return self.snapshot()

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self._subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self._subscribers.discard(q)

    def broadcast(self, event_type: str, payload: dict[str, Any]) -> None:
        msg = {"type": event_type, "timestamp": _now_iso(), "payload": payload}
        for q in list(self._subscribers):
            try:
                q.put_nowait(msg)
            except Exception:
                pass

    def _pulse(self, system_key: str) -> None:
        self.system_pulse[system_key] = str(time.time())

    def _emit_trace(
        self,
        agent: str,
        event_type: str,
        summary: str,
        tool: str | None = None,
        system: str | None = None,
        policy: str = "AUTO_READ",
        latency_ms: int | None = None,
        details: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        entry = {
            "id": _new_id("TRC"),
            "timestamp": _now_iso(),
            "agent": agent,
            "event_type": event_type,
            "summary": summary,
            "tool": tool,
            "system": system,
            "policy": policy,
            "latency_ms": latency_ms,
            "details": details or {},
        }
        self.traces.insert(0, entry)
        self.traces = self.traces[:60]
        if system:
            self._pulse(system)
        self.broadcast("adk_trace", entry)
        return entry

    def emit_state_update(self) -> None:
        self.broadcast("state_snapshot", self.snapshot())

    def snapshot(self) -> dict[str, Any]:
        cart = self.state["duty_free_cart"]
        cart_total = sum(i["price_inr"] * i["qty"] for i in cart["items"])
        cart_liters = round(sum(i["liters"] * i["qty"] for i in cart["items"]), 2)
        return {
            **copy.deepcopy(self.state),
            "duty_free_summary": {
                "total_inr": cart_total,
                "total_liters": cart_liters,
                "within_customs_inr": cart_total <= cart["customs_limit_inr"],
                "within_customs_liters": cart_liters <= cart["customs_limit_liters"],
                "item_count": sum(i["qty"] for i in cart["items"]),
            },
            "proposals": list(self.proposals.values()),
            "proactive_alerts": list(self.proactive_alerts),
            "traces": self.traces[:30],
            "system_pulse": copy.deepcopy(self.system_pulse),
        }

    # -----------------------------------------------------------------------
    # Grounded Tool Operations (Called by Google ADK Agents)
    # -----------------------------------------------------------------------

    def get_flight_and_dwell_status(self) -> dict[str, Any]:
        f = self.state["flight"]
        p = self.state["persona"]
        dwell = f["dwell_time_mins"]
        net_margin = dwell - f["security_wait_mins"] - f["gate_walk_mins"]
        if net_margin < 25:
            dwell_band = "TIGHT_RISK"
            recommendation = "Security queue + walk time leave minimal margin. Recommend Priority Fast-Track + Gate-Delivered Express F&B."
        elif dwell >= 120:
            dwell_band = "EXTENDED_GOLDEN_WINDOW"
            recommendation = "Extended airside dwell window. Ideal for Cymbal Lounge access/extension, Duty-Free pre-order/Share-Your-Cart, and relaxed dining."
        else:
            dwell_band = "BALANCED_AIRSIDE"
            recommendation = "Comfortable dwell window for Cymbal Lounge quick visit or Duty-Free express pickup and F&B pre-order."

        self._pulse("aodb")
        return {
            "traveler": p["name"],
            "tier": p["tier"],
            "flight": f,
            "net_airside_margin_mins": net_margin,
            "dwell_band": dwell_band,
            "dwell_recommendation": recommendation,
            "active_bookings": self.state["bookings"],
        }

    def get_indoor_terminal_route(
        self,
        destination: str = "boarding_gate",
        step_free: bool = False,
    ) -> dict[str, Any]:
        """Compute multi-level indoor wayfinding route inside Mumbai T2 or Ahmedabad T1."""
        f = self.state["flight"]
        p = self.state["persona"]
        has_senior = any("Senior" in t.get("type", "") or "Wheelchair" in t.get("type", "") for t in p["travelers"])
        accessible = step_free or has_senior
        has_duty_free = any(b["service_type"] == "duty_free" for b in self.state["bookings"]) or len(self.state["duty_free_cart"]["items"]) > 0

        if f["airport_code"] == "AMD_T1":
            origin_label = "AMD T1 Security Entry (Mezzanine)"
            dest_label = f["gate"] if destination == "boarding_gate" else destination
            walk_mins = f["gate_walk_mins"] + (2 if accessible else 0)
            steps = [
                f"Start at {origin_label} (Security wait: {f['security_wait_mins']}m · Biometric {f['digiyatra_wait_mins']}m).",
                "Pass Cymbal Lounge on your left (Mezzanine Level).",
                "Take Elevator Bank B (step-free)" if accessible else "Take Escalator B down to Concourse Level.",
                f"Walk 180m straight past Third Wave Express to reach {dest_label}.",
            ]
        else:
            origin_label = (
                "Cymbal Lounge — East Wing (T2 Level 4)"
                if f["journey_phase"] == "AIRSIDE"
                else "Mumbai T2 Departure Curbside Gate 4 (Level 4)"
            )
            dest_label = f["gate"] if destination == "boarding_gate" else destination
            walk_mins = f["gate_walk_mins"] + (3 if has_duty_free else 0) + (2 if accessible else 0)
            steps = [f"Start from {origin_label}."]
            if f["journey_phase"] != "AIRSIDE":
                steps.append(
                    f"Proceed through Biometric / Security Zone A ({f['digiyatra_wait_mins']}m Biometric vs {f['security_wait_mins']}m standard)."
                )
            if has_duty_free:
                steps.append("Optional 3-min waypoint: Stop at Mumbai Duty-Free Zone B Express Counter to collect your pre-ordered QR bag.")
            if accessible:
                steps.append("Use Step-Free Elevator Core C / Priority Electric Buggy Lane along the East Pier (zero stairs).")
            else:
                steps.append("Follow Travelator East Pier past Bombay Brasserie & Third Wave Coffee.")
            steps.append(f"Arrive at {dest_label} ({f['flight_number']} · ETD {f['estimated_departure']}).")

        self._pulse("aodb")
        return {
            "terminal": f["terminal"],
            "origin": origin_label,
            "destination": dest_label,
            "estimated_walk_mins": walk_mins,
            "step_free_accessible": accessible,
            "buggy_available": True,
            "duty_free_waypoint_included": has_duty_free,
            "steps": steps,
        }

    def check_lounge_and_card_perks(self, airport_code: str | None = None) -> dict[str, Any]:
        code = airport_code or self.state["flight"]["airport_code"]
        lounge = LOUNGE_CATALOG.get(code, LOUNGE_CATALOG["BOM_T2_INTL"])
        card = self.state["persona"]["card"]
        travelers_count = len(self.state["persona"]["travelers"])
        free_entries = min(travelers_count, card["lounge_quota_remaining"])
        paid_entries = max(0, travelers_count - free_entries)
        self._pulse("lounge_one")
        self._pulse("rewards_engine")
        return {
            "lounge": lounge,
            "card_name": card["name"],
            "card_variant": card["variant"],
            "lounge_quota_remaining": card["lounge_quota_remaining"],
            "pranaam_vouchers_remaining": card["pranaam_vouchers_remaining"],
            "porter_vouchers_remaining": card["porter_vouchers_remaining"],
            "valet_vouchers_remaining": card["valet_vouchers_remaining"],
            "travelers_count": travelers_count,
            "complimentary_lounge_guests": free_entries,
            "paid_lounge_guests": paid_entries,
            "additional_guest_cost_inr": paid_entries * lounge["walk_price_inr"],
            "points_balance": self.state["persona"]["points_balance"],
            "earn_rate_pct": card["earn_rate_pct"],
        }

    def search_duty_free_catalog(self, query: str = "", max_price_inr: int | None = None) -> dict[str, Any]:
        q = query.lower().strip()
        matches = []
        for item in DUTY_FREE_CATALOG:
            if max_price_inr is not None and item["price_inr"] > max_price_inr:
                continue
            if not q:
                matches.append(item)
            else:
                haystack = " ".join([item["name"], item["category"], item["brand"], *item["tags"]]).lower()
                if any(tok in haystack for tok in q.split()):
                    matches.append(item)
        if not matches:
            matches = DUTY_FREE_CATALOG[:4]
        self._pulse("duty_free_oms")
        cart = self.state["duty_free_cart"]
        current_liters = sum(i["liters"] * i["qty"] for i in cart["items"])
        current_inr = sum(i["price_inr"] * i["qty"] for i in cart["items"])
        return {
            "matches": matches[:5],
            "current_cart_inr": current_inr,
            "remaining_customs_inr": max(0, cart["customs_limit_inr"] - current_inr),
            "current_cart_liters": current_liters,
            "remaining_liquor_liters": max(0.0, round(cart["customs_limit_liters"] - current_liters, 2)),
            "share_cart_link": cart["share_link"],
        }

    def add_to_duty_free_cart(self, sku: str, qty: int = 1, added_by: str | None = None) -> dict[str, Any]:
        item = next((x for x in DUTY_FREE_CATALOG if x["sku"].upper() == sku.upper()), None)
        if not item:
            return {"status": "error", "message": f"SKU {sku} not found in Mumbai Duty-Free catalog."}
        cart = self.state["duty_free_cart"]
        actor = added_by or self.state["persona"]["first_name"]
        existing = next((c for c in cart["items"] if c["sku"] == item["sku"] and c["added_by"] == actor), None)
        if existing:
            existing["qty"] += qty
        else:
            cart["items"].append(
                {
                    "sku": item["sku"],
                    "name": item["name"],
                    "price_inr": item["price_inr"],
                    "liters": item["liters"],
                    "qty": qty,
                    "added_by": actor,
                    "emoji": item["image_emoji"],
                }
            )
        total_inr = sum(i["price_inr"] * i["qty"] for i in cart["items"])
        total_liters = round(sum(i["liters"] * i["qty"] for i in cart["items"]), 2)
        self.state["systems"]["duty_free_oms"]["last_event"] = (
            f"{actor} added {item['name']} (Cart ₹{total_inr:,} · {total_liters}L)"
        )
        self._pulse("duty_free_oms")
        self.emit_state_update()
        return {
            "status": "added_to_draft_cart",
            "item": item["name"],
            "added_by": actor,
            "cart_total_inr": total_inr,
            "cart_liters": total_liters,
            "within_customs_allowance": total_inr <= cart["customs_limit_inr"] and total_liters <= cart["customs_limit_liters"],
            "share_cart_link": cart["share_link"],
        }

    def search_airside_fnb(self, query: str = "") -> dict[str, Any]:
        q = query.lower().strip()
        matches = []
        for item in FNB_CATALOG:
            if not q:
                matches.append(item)
            else:
                haystack = " ".join([item["name"], item["outlet"], *item["tags"]]).lower()
                if any(tok in haystack for tok in q.split()):
                    matches.append(item)
        if not matches:
            matches = FNB_CATALOG
        self._pulse("fnb_kitchen")
        return {
            "gate": self.state["flight"]["gate"],
            "dwell_time_mins": self.state["flight"]["dwell_time_mins"],
            "menu": matches,
        }

    def create_hitl_proposal(
        self,
        proposal_type: str,
        title: str,
        subtitle: str,
        items: list[dict[str, Any]],
        use_points: int = 0,
    ) -> dict[str, Any]:
        """
        Creates a Tier-2 Human-in-the-Loop (HITL) proposal card.
        No money or points are deducted until the traveler explicitly approves it.
        """
        proposal_id = _new_id("PROP")
        card = self.state["persona"]["card"]
        gross_inr = sum(int(i.get("price_inr", 0)) for i in items)
        perks_savings_inr = sum(int(i.get("perk_savings_inr", 0)) for i in items)
        max_burn_pts = min(use_points, self.state["persona"]["points_balance"])
        points_discount_inr = min(gross_inr, max_burn_pts // 4)
        net_payable_inr = max(0, gross_inr - points_discount_inr)
        points_earned = int(round(net_payable_inr * (card["earn_rate_pct"] / 100.0)))

        proposal = {
            "proposal_id": proposal_id,
            "proposal_type": proposal_type,  # "trip_bundle" | "delay_recovery" | "fast_track" | "duty_free_checkout" | "fnb_order"
            "title": title,
            "subtitle": subtitle,
            "status": "PENDING_APPROVAL",
            "created_at": _now_iso(),
            "items": items,
            "gross_inr": gross_inr,
            "perks_savings_inr": perks_savings_inr,
            "points_burned": max_burn_pts,
            "points_discount_inr": points_discount_inr,
            "net_payable_inr": net_payable_inr,
            "points_earned": points_earned,
            "payment_method": f"{card['name']} ({card['masked_number']})",
            "bnpl_eligible": net_payable_inr >= 2000,
        }
        self.proposals[proposal_id] = proposal
        self._emit_trace(
            agent="rewards_payments_agent",
            event_type="HITL_GATE_CREATED",
            summary=f"Awaiting traveler approval for '{title}' (Net ₹{net_payable_inr:,}, Perk Savings ₹{perks_savings_inr:,})",
            tool="create_hitl_proposal",
            system="rewards_engine",
            policy="AWAITING_USER_APPROVAL",
            details={"proposal_id": proposal_id, "net_payable_inr": net_payable_inr},
        )
        self.emit_state_update()
        return proposal

    def approve_proposal(
        self,
        proposal_id: str,
        burn_points: int | None = None,
        selected_indices: list[int] | None = None,
    ) -> dict[str, Any]:
        proposal = self.proposals.get(proposal_id)
        if not proposal:
            # Allow approving latest pending proposal if user says "approve it"
            pending = [p for p in self.proposals.values() if p["status"] == "PENDING_APPROVAL"]
            if not pending:
                return {"status": "error", "message": "No pending proposal found to approve."}
            proposal = pending[-1]
            proposal_id = proposal["proposal_id"]

        if proposal["status"] == "APPROVED":
            return {"status": "already_approved", "proposal": proposal}

        # Filter to user-selected items (checkboxes on HITL card)
        all_items = proposal["items"]
        if selected_indices is not None:
            valid_idx = [i for i in selected_indices if 0 <= i < len(all_items)]
            if not valid_idx:
                return {"status": "error", "message": "Please select at least one item to approve."}
            active_items = [all_items[i] for i in valid_idx]
            for idx, item in enumerate(all_items):
                item["selected"] = idx in valid_idx
        else:
            active_items = all_items
            for item in all_items:
                item["selected"] = True

        # Recompute totals strictly from selected items
        proposal["gross_inr"] = sum(int(i.get("price_inr", 0)) for i in active_items)
        proposal["perks_savings_inr"] = sum(int(i.get("perk_savings_inr", 0)) for i in active_items)

        pts = (
            max(0, min(int(burn_points), self.state["persona"]["points_balance"]))
            if burn_points is not None
            else min(proposal["points_burned"], self.state["persona"]["points_balance"])
        )
        proposal["points_burned"] = min(pts, proposal["gross_inr"] * 4)
        proposal["points_discount_inr"] = min(proposal["gross_inr"], proposal["points_burned"] // 4)
        proposal["net_payable_inr"] = max(0, proposal["gross_inr"] - proposal["points_discount_inr"])
        proposal["points_earned"] = int(
            round(proposal["net_payable_inr"] * (self.state["persona"]["card"]["earn_rate_pct"] / 100.0))
        )

        proposal["status"] = "APPROVED"
        proposal["approved_at"] = _now_iso()
        persona = self.state["persona"]
        card = persona["card"]
        systems = self.state["systems"]
        executed_actions: list[str] = []

        for item in active_items:
            action = item.get("action_type", "")
            if action == "book_lounge":
                if card["lounge_quota_remaining"] > 0 and item.get("uses_card_perk"):
                    guests = int(item.get("guests", 1))
                    used = min(guests, card["lounge_quota_remaining"])
                    card["lounge_quota_remaining"] -= used
                bid = _new_id("LNG")
                booking = {
                    "booking_id": bid,
                    "service_type": "lounge",
                    "title": item["title"],
                    "subtitle": item.get("subtitle", "Express QR Entry Active"),
                    "slot": item.get("slot", "Active 3h Window"),
                    "status": "CONFIRMED",
                    "price_inr": item.get("price_inr", 0),
                    "covered_by": item.get("badge", "Co-Brand Card Perk"),
                    "qr_code": f"CYM-{bid}",
                }
                self.state["bookings"].append(booking)
                systems["lounge_one"]["active_passes"].append(
                    {"pass_id": bid, "guest": persona["name"], "window": booking["slot"], "status": "ISSUED"}
                )
                systems["lounge_one"]["occupancy_pct"] = min(96, systems["lounge_one"]["occupancy_pct"] + 2)
                systems["lounge_one"]["last_event"] = f"Issued Express Pass {bid} for {persona['name']}"
                self._pulse("lounge_one")
                executed_actions.append(f"Issued Lounge Express QR ({bid})")

            elif action == "extend_lounge":
                for b in self.state["bookings"]:
                    if b["service_type"] == "lounge":
                        b["slot"] = item.get("slot", "19:30 – 22:30 (Extended +90m)")
                        b["subtitle"] = f"Extended Access Active · {b['slot']}"
                        b["status"] = "EXTENDED"
                for lp in systems["lounge_one"]["active_passes"]:
                    lp["window"] = item.get("slot", "19:30 – 22:30 (+90m)")
                    lp["status"] = "EXTENDED"
                systems["lounge_one"]["last_event"] = f"Extended stay +90m for {persona['name']} (Complimentary Delay Protection)"
                self._pulse("lounge_one")
                executed_actions.append("Extended Cymbal Lounge T2 stay by +90m")

            elif action in ("book_pranaam", "book_fasttrack"):
                if card["pranaam_vouchers_remaining"] > 0 and item.get("uses_card_perk"):
                    card["pranaam_vouchers_remaining"] -= 1
                bid = _new_id("ESC")
                officer = "Arjun Kulkarni (Escort #14)" if persona["id"] != "vikram" else "Sneha Patel (Escort #08)"
                booking = {
                    "booking_id": bid,
                    "service_type": "pranaam",
                    "title": item["title"],
                    "subtitle": f"Escort: {officer} · {item.get('subtitle', 'Meet & Greet')}",
                    "slot": item.get("slot", "Terminal Entry Curbside"),
                    "status": "DISPATCHED",
                    "price_inr": item.get("price_inr", 0),
                    "covered_by": item.get("badge", "Priority Concierge"),
                    "qr_code": f"CYM-{bid}",
                }
                self.state["bookings"].append(booking)
                systems["pranaam_dispatch"]["active_dispatches"].append(
                    {"dispatch_id": bid, "guest": persona["name"], "officer": officer, "type": item["title"], "status": "EN_ROUTE"}
                )
                systems["pranaam_dispatch"]["available_officers"] = max(1, systems["pranaam_dispatch"]["available_officers"] - 1)
                systems["pranaam_dispatch"]["last_event"] = f"Dispatched {officer} for {persona['name']} ({bid})"
                self._pulse("pranaam_dispatch")
                executed_actions.append(f"Dispatched Escort Officer {officer} ({bid})")

            elif action == "book_valet":
                if card["valet_vouchers_remaining"] > 0 and item.get("uses_card_perk"):
                    card["valet_vouchers_remaining"] -= 1
                bid = _new_id("VLT")
                booking = {
                    "booking_id": bid,
                    "service_type": "valet",
                    "title": item["title"],
                    "subtitle": item.get("subtitle", "T2 Departure Level Lane 3 Valet Drop"),
                    "slot": item.get("slot", "Curbside Arrival"),
                    "status": "CONFIRMED",
                    "price_inr": item.get("price_inr", 0),
                    "covered_by": item.get("badge", "Cymbal Valet"),
                    "qr_code": f"CYM-{bid}",
                }
                self.state["bookings"].append(booking)
                systems["pranaam_dispatch"]["last_event"] = f"Valet bay reserved at T2 Lane 3 ({bid})"
                self._pulse("pranaam_dispatch")
                executed_actions.append(f"Reserved Valet Parking ({bid})")

            elif action == "reschedule_duty_free":
                new_slot = item.get("slot", "22:00 Pickup")
                self.state["duty_free_cart"]["pickup_slot"] = f"{new_slot} — T2 Zone B Express Counter"
                for b in self.state["bookings"]:
                    if b["service_type"] == "duty_free":
                        b["slot"] = new_slot
                        b["status"] = "RESCHEDULED"
                for ro in systems["duty_free_oms"]["reserved_orders"]:
                    ro["pickup_slot"] = new_slot
                    ro["status"] = "SLOT_SHIFTED"
                systems["duty_free_oms"]["last_event"] = f"Shifted Duty-Free pickup to {new_slot} (cold-hold active)"
                self._pulse("duty_free_oms")
                executed_actions.append(f"Shifted Mumbai Duty-Free pickup to {new_slot}")

            elif action == "checkout_duty_free":
                bid = _new_id("MDF")
                cart = self.state["duty_free_cart"]
                summary_names = ", ".join(f"{i['qty']}x {i['name'].split('(')[0].strip()}" for i in cart["items"]) or item["title"]
                booking = {
                    "booking_id": bid,
                    "service_type": "duty_free",
                    "title": "Mumbai Duty-Free Express Pickup",
                    "subtitle": summary_names,
                    "slot": cart["pickup_slot"],
                    "status": "CONFIRMED",
                    "price_inr": item.get("price_inr", 0),
                    "covered_by": f"Customs Verified · {len(cart['items'])} item(s)",
                    "qr_code": f"CYM-{bid}",
                }
                self.state["bookings"].append(booking)
                systems["duty_free_oms"]["reserved_orders"].append(
                    {"order_id": bid, "item": summary_names, "pickup_slot": cart["pickup_slot"], "status": "PACKING"}
                )
                systems["duty_free_oms"]["last_event"] = f"Confirmed Duty-Free order {bid} — packing for Express Counter"
                self._pulse("duty_free_oms")
                executed_actions.append(f"Confirmed Duty-Free Order ({bid})")

            elif action == "reroute_fnb":
                new_gate = self.state["flight"]["gate"]
                new_eta = item.get("slot", "22:05")
                for b in self.state["bookings"]:
                    if b["service_type"] == "fnb":
                        b["subtitle"] = f"Awadhi Dum Biryani Box → {new_gate} (Rerouted)"
                        b["slot"] = f"{new_eta} Delivery to {new_gate}"
                        b["status"] = "REROUTED"
                for o in self.state["fnb_orders"]:
                    o["delivery_target"] = new_gate
                    o["eta"] = new_eta
                    o["status"] = "REROUTED"
                for ko in systems["fnb_kitchen"]["active_orders"]:
                    ko["gate"] = new_gate
                    ko["eta"] = new_eta
                    ko["status"] = "REROUTED"
                systems["fnb_kitchen"]["last_event"] = f"Rerouted Gate Delivery FNB-DEL-319 to {new_gate} ({new_eta})"
                self._pulse("fnb_kitchen")
                executed_actions.append(f"Rerouted F&B Gate Delivery to {new_gate}")

            elif action == "order_fnb":
                bid = _new_id("FNB")
                gate = self.state["flight"]["gate"]
                booking = {
                    "booking_id": bid,
                    "service_type": "fnb",
                    "title": item["title"],
                    "subtitle": f"Gate Delivery → {gate} · {item.get('subtitle', 'Airside Express')}",
                    "slot": item.get("slot", f"10m Express to {gate}"),
                    "status": "PREPARING",
                    "price_inr": item.get("price_inr", 0),
                    "covered_by": "Cymbal One Gate Delivery",
                    "qr_code": f"CYM-{bid}",
                }
                self.state["bookings"].append(booking)
                self.state["fnb_orders"].append(
                    {"order_id": bid, "outlet": item.get("subtitle", "Airside Cafe"), "item": item["title"], "delivery_target": gate, "eta": "10 mins", "status": "PREPARING", "price_inr": item.get("price_inr", 0)}
                )
                systems["fnb_kitchen"]["active_orders"].append(
                    {"order_id": bid, "item": item["title"], "gate": gate, "eta": "10 mins", "status": "PREPARING"}
                )
                systems["fnb_kitchen"]["last_event"] = f"Kitchen firing {bid} — runner assigned to {gate}"
                self._pulse("fnb_kitchen")
                executed_actions.append(f"Dispatched F&B order {bid} to {gate}")

        # Update Cymbal Rewards ledger
        if proposal["points_burned"] > 0:
            persona["points_balance"] = max(0, persona["points_balance"] - proposal["points_burned"])
            systems["rewards_engine"]["ledger"].insert(
                0, {"time": _now_iso()[:5], "label": f"Redeemed on {proposal['title']}", "points": f"-{proposal['points_burned']} pts", "type": "burn"}
            )
        if proposal["points_earned"] > 0:
            persona["points_balance"] += proposal["points_earned"]
            systems["rewards_engine"]["ledger"].insert(
                0, {"time": _now_iso()[:5], "label": f"{proposal['title']} ({card['earn_rate_pct']}% Earn)", "points": f"+{proposal['points_earned']} pts", "type": "earn"}
            )
        persona["points_value_inr"] = persona["points_balance"] // 4
        systems["rewards_engine"]["last_event"] = (
            f"Settled ₹{proposal['net_payable_inr']:,} · Balance {persona['points_balance']:,} pts"
        )
        self._pulse("rewards_engine")

        # Mark related proactive alerts resolved
        for alert in self.proactive_alerts:
            if alert.get("proposal_id") == proposal_id:
                alert["status"] = "RESOLVED"

        self._emit_trace(
            agent="cymbal_concierge_orchestrator",
            event_type="HITL_APPROVED_EXECUTED",
            summary=f"Traveler approved '{proposal['title']}' → Executed {len(executed_actions)} system actions",
            tool="approve_proposal",
            system="rewards_engine",
            policy="USER_APPROVED",
            details={"actions": executed_actions, "net_payable_inr": proposal["net_payable_inr"]},
        )
        self.emit_state_update()
        return {
            "status": "approved_and_executed",
            "proposal_id": proposal_id,
            "executed_actions": executed_actions,
            "net_payable_inr": proposal["net_payable_inr"],
            "points_earned": proposal["points_earned"],
            "new_points_balance": persona["points_balance"],
        }

    # -----------------------------------------------------------------------
    # Live Flight Ops & Terminal Signal Injectors (Side-by-Side Systems Console)
    # -----------------------------------------------------------------------

    def trigger_signal(self, signal_type: str) -> dict[str, Any]:
        f = self.state["flight"]
        p = self.state["persona"]
        systems = self.state["systems"]

        if signal_type == "flight_delay":
            old_gate = f["gate"]
            new_gate = "Gate 72" if old_gate != "Gate 72" else "Gate 74"
            f["status"] = "DELAYED"
            f["delay_mins"] = 90
            f["estimated_departure"] = "23:15" if f["scheduled_departure"] == "21:45" else "00:00"
            f["boarding_time"] = "22:30" if f["scheduled_departure"] == "21:45" else "23:15"
            f["gate"] = new_gate
            f["gate_walk_mins"] = 12
            f["dwell_time_mins"] = f["dwell_time_mins"] + 90
            systems["aodb"]["status"] = "DISRUPTION_ACTIVE"
            systems["aodb"]["last_signal"] = (
                f"FLIGHT OPS ALERT: {f['flight_number']} delayed +90m (ETD {f['estimated_departure']}) · Gate reassigned {old_gate} → {new_gate}"
            )
            systems["aodb"]["active_alerts"].insert(0, systems["aodb"]["last_signal"])
            self._pulse("aodb")

            self._emit_trace(
                agent="airport_ops_dwell_agent",
                event_type="FLIGHT_OPS_SIGNAL",
                summary=f"Received live Flight Ops delay signal (+90m) & gate move ({old_gate}→{new_gate}). Dwell window expanded to {f['dwell_time_mins']} mins.",
                tool="ingest_flight_ops_signal",
                system="aodb",
                policy="AUTO_READ",
            )

            # Build autonomous multi-system recovery proposal
            recovery_items: list[dict[str, Any]] = []
            has_lounge = any(b["service_type"] == "lounge" for b in self.state["bookings"])
            if has_lounge:
                recovery_items.append(
                    {
                        "action_type": "extend_lounge",
                        "title": "Extend Cymbal Lounge T2 Access (+90 mins)",
                        "subtitle": "New Window: 19:30 – 22:30 · Delay Protection",
                        "slot": "19:30 – 22:30 (+90m)",
                        "price_inr": 0,
                        "perk_savings_inr": 1200,
                        "badge": "₹0 Delay Protection",
                        "uses_card_perk": True,
                    }
                )
            else:
                lounge = LOUNGE_CATALOG.get(f["airport_code"], LOUNGE_CATALOG["BOM_T2_INTL"])
                free = p["card"]["lounge_quota_remaining"] > 0
                recovery_items.append(
                    {
                        "action_type": "book_lounge",
                        "title": lounge["name"],
                        "subtitle": "Turn 90m delay into relaxed lounge dwell",
                        "slot": "Active 3h Express Pass",
                        "price_inr": 0 if free else lounge["walk_price_inr"],
                        "perk_savings_inr": lounge["walk_price_inr"] if free else 0,
                        "badge": f"₹0 {p['card']['variant']} Card" if free else "Express Pass",
                        "uses_card_perk": free,
                        "guests": 1,
                    }
                )

            if any(b["service_type"] == "duty_free" for b in self.state["bookings"]):
                recovery_items.append(
                    {
                        "action_type": "reschedule_duty_free",
                        "title": "Shift Mumbai Duty-Free Pickup Slot",
                        "subtitle": "Zone B Express Counter · Keep items chilled & held",
                        "slot": "22:00 Pickup",
                        "price_inr": 0,
                        "perk_savings_inr": 0,
                        "badge": "Auto-Synced Retail",
                    }
                )

            if any(b["service_type"] == "fnb" for b in self.state["bookings"]):
                recovery_items.append(
                    {
                        "action_type": "reroute_fnb",
                        "title": f"Reroute F&B Gate Delivery → {new_gate}",
                        "subtitle": f"Shift Bombay Brasserie Biryani delivery to {new_gate} at 22:05",
                        "slot": "22:05",
                        "price_inr": 0,
                        "perk_savings_inr": 0,
                        "badge": "Kitchen Rerouted",
                    }
                )

            proposal = self.create_hitl_proposal(
                proposal_type="delay_recovery",
                title=f"1-Tap Delay Recovery ({f['flight_number']} +90m)",
                subtitle=f"Dwell window expanded to {f['dwell_time_mins']}m · Gate moved {old_gate} → {new_gate}",
                items=recovery_items,
            )

            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "warning",
                "title": f"Flight {f['flight_number']} Delayed 90m · Gate {old_gate} → {new_gate}",
                "message": f"Gemini detected your dwell time jumped to {f['dwell_time_mins']} mins and prepared a 1-tap recovery plan across {len(recovery_items)} airport systems.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"signal": signal_type, "alert": alert, "proposal": proposal}

        if signal_type == "security_spike":
            f["security_wait_mins"] = 38
            f["digiyatra_wait_mins"] = 11
            systems["aodb"]["status"] = "QUEUE_SURGE"
            systems["aodb"]["security_queue_status"] = "CRITICAL SURGE (38m standard · 11m Biometric)"
            systems["aodb"]["last_signal"] = (
                f"QUEUE SURGE: Security wait jumped to 38 mins at {f['terminal']}"
            )
            systems["aodb"]["active_alerts"].insert(0, systems["aodb"]["last_signal"])
            self._pulse("aodb")

            self._emit_trace(
                agent="airport_ops_dwell_agent",
                event_type="QUEUE_SPIKE_DETECTED",
                summary=f"Security wait spiked to 38m vs {f['dwell_time_mins']}m dwell time. Drafting Priority Fast-Track + Gate Express Coffee.",
                tool="evaluate_security_risk",
                system="aodb",
                policy="AUTO_READ",
            )

            has_voucher = p["card"]["pranaam_vouchers_remaining"] > 0
            items = [
                {
                    "action_type": "book_fasttrack",
                    "title": "Priority Express Fast-Track Escort",
                    "subtitle": "Skip 38m security queue → Priority lane (5 mins)",
                    "slot": "Immediate Curbside / Security Entry",
                    "price_inr": 0 if has_voucher else 1999,
                    "perk_savings_inr": 1999 if has_voucher else 0,
                    "badge": "₹0 Co-Brand Voucher" if has_voucher else "Express Protection",
                    "uses_card_perk": has_voucher,
                },
                {
                    "action_type": "order_fnb",
                    "title": "Third Wave Flat White + Avocado Toast",
                    "subtitle": "Third Wave Coffee Roasters · Skip cafe queue",
                    "slot": f"8m Delivery to {f['gate']}",
                    "price_inr": 690,
                    "perk_savings_inr": 0,
                    "badge": f"Gate {f['gate'].replace('Gate ', '')} Runner",
                },
            ]
            proposal = self.create_hitl_proposal(
                proposal_type="fast_track",
                title="Beat the 38-Min Security Surge",
                subtitle=f"Protect boarding for {f['flight_number']} + skip dining lines",
                items=items,
                use_points=min(800, p["points_balance"]),
            )
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "critical",
                "title": f"Security Queue Spike: 38 mins at {f['terminal']}",
                "message": (
                    f"{'Even before you arrive (18m away in cab), ' if p['id'] == 'vikram' else ''}"
                    "boarding margin dropped critically! Tap to dispatch Priority Fast-Track (saves ~30 mins) and send your usual coffee to the gate."
                ),
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)

            # For logged-in commuter Vikram (en route with past history), also send a live Pre-Arrival WhatsApp alert!
            if p["id"] == "vikram":
                self._push_whatsapp_message(
                    banner_title="Cymbal One Official · Live Security Queue (38m)",
                    banner_preview="Before you reach AMD T1: Security spiked to 38m. Tap to lock Fast-Track from your cab!",
                    text=(
                        f"🚨 **Pre-Arrival Alert for {p['first_name']} ({f['flight_number']})**\n"
                        f"You're ~18 mins from **Ahmedabad T1**, and Security just surged to **38 mins**.\n\n"
                        f"Based on your last 6 trips, want me to lock **Priority Fast-Track (5m lane)** and your usual **Third Wave Flat White** at Gate 05 before you step out of the cab?"
                    ),
                    quick_replies=[
                        {"id": "vikram_prearrival_fasttrack", "label": "1 · Lock Priority Fast-Track (₹1,999)"},
                        {"id": "claim_150_credit", "label": "2 · Claim ₹150 Fast-Lane Credit + Coffee"},
                    ],
                )

            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"signal": signal_type, "alert": alert, "proposal": proposal}

        if signal_type == "family_cart_add":
            actor = self.state["duty_free_cart"]["shared_with"][0].split("(")[0].strip() if self.state["duty_free_cart"]["shared_with"] else "Family Member"
            res = self.add_to_duty_free_cart("MDF-CH-005", qty=1, added_by=actor)
            self._emit_trace(
                agent="dutyfree_dining_agent",
                event_type="SHARED_CART_SYNC",
                summary=f"{actor} added Läderach Swiss Pralines (₹3,950) via Share Your Cart. Customs check: PASS.",
                tool="sync_shared_cart",
                system="duty_free_oms",
                policy="AUTO_READ",
            )
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "info",
                "title": f"Share Your Cart: {actor} added Swiss Pralines!",
                "message": f"Läderach Artisanal Pralines (₹3,950) added to your Mumbai Duty-Free cart. Total ₹{res['cart_total_inr']:,} — comfortably within ₹50,000 customs limit.",
                "proposal_id": None,
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"signal": signal_type, "alert": alert, "cart_result": res}

        if signal_type == "boarding_alert":
            f["status"] = "BOARDING_SOON"
            f["dwell_time_mins"] = 22
            systems["aodb"]["status"] = "BOARDING_CALL"
            systems["aodb"]["last_signal"] = (
                f"BOARDING CALL: {f['flight_number']} opens at {f['gate']} in 10 mins ({f['gate_walk_mins']}m walk from Lounge)"
            )
            self._pulse("aodb")
            self._emit_trace(
                agent="airport_ops_dwell_agent",
                event_type="BOARDING_NUDGE",
                summary=f"Calculated {f['gate_walk_mins']}m walk to {f['gate']} + 3m Duty-Free pickup stop. Triggered departure walk alert.",
                tool="compute_gate_walk_eta",
                system="aodb",
                policy="AUTO_READ",
            )
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "info",
                "title": f"Time to Walk to {f['gate']} ({f['gate_walk_mins']} min walk)",
                "message": f"Boarding for {f['flight_number']} begins in 10 mins. Stop by Mumbai Duty-Free Zone B Express on the way—your pickup QR is ready in My Trips.",
                "proposal_id": None,
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"signal": signal_type, "alert": alert}

        return {"status": "unknown_signal", "signal": signal_type}

    # -----------------------------------------------------------------------
    # Supply Chain & Dynamic Personalized Offer Engine (Perishables + Retail)
    # -----------------------------------------------------------------------

    def get_supply_chain_offers(self) -> dict[str, Any]:
        sc = self.state["supply_chain"]
        return {
            "active_offers": sc["active_offers"],
            "perishables": sc["perishables"],
            "retail_stock": sc["retail_stock"],
        }

    def trigger_supply_chain_event(
        self, event_type: str, target_id: str | None = None
    ) -> dict[str, Any]:
        sc = self.state["supply_chain"]
        p = self.state["persona"]
        f = self.state["flight"]

        if event_type == "perishable_surplus":
            item = next(
                (x for x in sc["perishables"] if target_id and x["item_id"] == target_id),
                sc["perishables"][0],
            )
            item["stock"] = 18
            item["expiry_mins"] = 55
            item["status"] = "SURPLUS_EXPIRING"
            item["discount_pct"] = 35
            item["offer_price_inr"] = int(round(item["base_price_inr"] * 0.65))
            savings = item["base_price_inr"] - item["offer_price_inr"]

            self._emit_trace(
                agent="supply_chain_offers_agent",
                event_type="PERISHABLE_SURPLUS_DETECTED",
                summary=(
                    f"Kitchen surplus: {item['stock']}x {item['name']} expiring in {item['expiry_mins']}m. "
                    f"Generated 35% Zero-Waste Flash Offer for {p['first_name']} ({f['dwell_time_mins']}m dwell)."
                ),
                tool="price_perishable_surplus",
                system="fnb_kitchen",
                policy="AUTO_READ",
            )

            proposal = self.create_hitl_proposal(
                proposal_type="perishable_flash_offer",
                title=f"35% Flash Fresh Offer → {f['gate']}",
                subtitle=f"Zero-Waste Kitchen Surplus · Expires in {item['expiry_mins']} mins",
                items=[
                    {
                        "action_type": "order_fnb",
                        "title": item["name"],
                        "subtitle": f"{item['outlet']} · Fresh Batch ({item['stock']} left)",
                        "slot": f"8m Express Delivery → {f['gate']}",
                        "price_inr": item["offer_price_inr"],
                        "perk_savings_inr": savings,
                        "badge": f"35% Fresh Flash Off (Save ₹{savings})",
                    }
                ],
            )
            offer_card = {
                "offer_id": _new_id("OFR"),
                "category": "perishable_surplus",
                "headline": f"35% Off Fresh {item['name'].split(' ')[0]} · Zero-Waste Flash",
                "reason": f"Matched to {p['first_name']} ({f['dwell_time_mins']}m dwell · {f['gate']}) — {item['stock']} fresh units expiring in {item['expiry_mins']}m",
                "price_inr": item["offer_price_inr"],
                "mrp_inr": item["base_price_inr"],
                "discount_pct": 35,
                "proposal_id": proposal["proposal_id"],
                "timestamp": _now_iso(),
            }
            sc["active_offers"].insert(0, offer_card)
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "info",
                "title": f"Fresh Kitchen Flash Offer: 35% Off to {f['gate']}",
                "message": f"{item['name']} is just ₹{item['offer_price_inr']} (was ₹{item['base_price_inr']}) — fresh surplus ready in 8 mins for your {f['dwell_time_mins']}m dwell window.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"event": event_type, "offer": offer_card, "proposal": proposal, "alert": alert}

        if event_type == "perishable_low":
            item = next(
                (x for x in sc["perishables"] if target_id and x["item_id"] == target_id),
                sc["perishables"][1],
            )
            item["stock"] = 2
            item["expiry_mins"] = 40
            item["status"] = "LOW_SCARCITY"
            item["discount_pct"] = 0
            item["offer_price_inr"] = item["base_price_inr"]

            self._emit_trace(
                agent="supply_chain_offers_agent",
                event_type="PERISHABLE_SCARCITY",
                summary=f"Low fresh stock (only 2 left): {item['name']}. Pushed {p['tier']} Tier VIP Priority Reserve to {p['first_name']}.",
                tool="trigger_vip_scarcity_hold",
                system="fnb_kitchen",
                policy="AUTO_READ",
            )
            proposal = self.create_hitl_proposal(
                proposal_type="perishable_vip_hold",
                title=f"VIP Priority Reserve (Last 2 Portions)",
                subtitle=f"{item['outlet']} · {p['tier']} Tier Early Lock before kitchen close",
                items=[
                    {
                        "action_type": "order_fnb",
                        "title": item["name"],
                        "subtitle": f"Last 2 fresh boxes · Priority Gate Runner → {f['gate']}",
                        "slot": f"12m Delivery → {f['gate']}",
                        "price_inr": item["base_price_inr"],
                        "perk_savings_inr": 0,
                        "badge": f"{p['tier']} Tier Priority Hold",
                    }
                ],
            )
            offer_card = {
                "offer_id": _new_id("OFR"),
                "category": "perishable_low",
                "headline": f"Last 2 Fresh Portions · {p['tier']} Priority Reserve",
                "reason": f"Scarcity trigger — removed discount & prioritized {p['tier']} tier traveler at {f['gate']}",
                "price_inr": item["base_price_inr"],
                "mrp_inr": item["base_price_inr"],
                "discount_pct": 0,
                "proposal_id": proposal["proposal_id"],
                "timestamp": _now_iso(),
            }
            sc["active_offers"].insert(0, offer_card)
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "warning",
                "title": f"Only 2 Fresh Portions Left · {item['name'].split(' ')[0]} {item['name'].split(' ')[1]}",
                "message": f"As a {p['tier']} member, reserve 1 of the final 2 hot boxes now for direct delivery to {f['gate']}.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"event": event_type, "offer": offer_card, "proposal": proposal, "alert": alert}

        if event_type == "retail_back_in_stock":
            item = next(
                (x for x in sc["retail_stock"] if target_id and x["sku"] == target_id),
                sc["retail_stock"][0],
            )
            item["stock"] = 24
            item["status"] = "BACK_IN_STOCK"
            item["discount_pct"] = 10
            item["offer_price_inr"] = int(round(item["base_price_inr"] * 0.90))
            savings = item["base_price_inr"] - item["offer_price_inr"]
            self.add_to_duty_free_cart(item["sku"], qty=1, added_by="Restock Alert")

            self._emit_trace(
                agent="supply_chain_offers_agent",
                event_type="RETAIL_RESTOCK_SIGNAL",
                summary=f"Inventory Restock (+24 units): {item['name']} back at T2 Beauty Hall. Personalized 10% {p['tier']} offer pushed to {p['first_name']}.",
                tool="notify_back_in_stock",
                system="duty_free_oms",
                policy="AUTO_READ",
            )
            proposal = self.create_hitl_proposal(
                proposal_type="retail_restock_offer",
                title=f"Back in Stock: {item['name'].split('(')[0].strip()}",
                subtitle=f"Restocked at Mumbai T2 Duty-Free · Held for {f['flight_number']}",
                items=[
                    {
                        "action_type": "checkout_duty_free",
                        "title": item["name"],
                        "subtitle": f"Mumbai T2 Beauty Hall Express · 10% {p['tier']} Restock Exclusive",
                        "slot": self.state["duty_free_cart"]["pickup_slot"],
                        "price_inr": item["offer_price_inr"],
                        "perk_savings_inr": savings,
                        "badge": f"Back-in-Stock 10% Off (Save ₹{savings:,})",
                    }
                ],
            )
            offer_card = {
                "offer_id": _new_id("OFR"),
                "category": "retail_back_in_stock",
                "headline": f"Back in Stock (+24): {item['name'].split('(')[0].strip()}",
                "reason": f"Wishlist match for {p['first_name']} ({p['tier']} Tier) — auto-added to Share Cart with 10% off",
                "price_inr": item["offer_price_inr"],
                "mrp_inr": item["base_price_inr"],
                "discount_pct": 10,
                "proposal_id": proposal["proposal_id"],
                "timestamp": _now_iso(),
            }
            sc["active_offers"].insert(0, offer_card)
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "info",
                "title": f"Back in Stock at T2 Duty-Free: {item['name'].split('(')[0].strip()}",
                "message": f"24 units just arrived! Reserve yours at ₹{item['offer_price_inr']:,} (10% {p['tier']} off + {p['card']['earn_rate_pct']}% Cymbal Points) for 3-min Express pickup.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"event": event_type, "offer": offer_card, "proposal": proposal, "alert": alert}

        if event_type == "retail_overstock":
            item = next(
                (x for x in sc["retail_stock"] if target_id and x["sku"] == target_id),
                sc["retail_stock"][1],
            )
            item["stock"] = 56
            item["status"] = "OVERSTOCK"
            item["discount_pct"] = 25
            item["offer_price_inr"] = int(round(item["base_price_inr"] * 0.75))
            savings = item["base_price_inr"] - item["offer_price_inr"]
            self.add_to_duty_free_cart(item["sku"], qty=1, added_by="Overstock Promo")

            self._emit_trace(
                agent="supply_chain_offers_agent",
                event_type="RETAIL_OVERSTOCK_PROMO",
                summary=f"High stock (56 units): {item['name']}. Generated 25% Share-Your-Cart Bundle Offer for {p['first_name']}.",
                tool="generate_overstock_bundle",
                system="duty_free_oms",
                policy="AUTO_READ",
            )
            proposal = self.create_hitl_proposal(
                proposal_type="retail_overstock_offer",
                title="25% Off Duty-Free Gift Bundle",
                subtitle=f"High-Inventory Clearance · Fits inside your ₹50k Customs Limit",
                items=[
                    {
                        "action_type": "checkout_duty_free",
                        "title": item["name"],
                        "subtitle": "Mumbai T2 Express Gift Hub · Ideal Share-Your-Cart add-on",
                        "slot": self.state["duty_free_cart"]["pickup_slot"],
                        "price_inr": item["offer_price_inr"],
                        "perk_savings_inr": savings,
                        "badge": f"25% Overstock Flash (Save ₹{savings:,})",
                    }
                ],
            )
            offer_card = {
                "offer_id": _new_id("OFR"),
                "category": "retail_overstock",
                "headline": f"25% Off Overstock Deal: {item['name'].split('(')[0].strip()}",
                "reason": f"56 units in T2 hub — targeted to {p['first_name']}'s Share Your Cart with customs verified",
                "price_inr": item["offer_price_inr"],
                "mrp_inr": item["base_price_inr"],
                "discount_pct": 25,
                "proposal_id": proposal["proposal_id"],
                "timestamp": _now_iso(),
            }
            sc["active_offers"].insert(0, offer_card)
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "info",
                "title": f"Personalized 25% Off: {item['name'].split('(')[0].strip()}",
                "message": f"Special airport offer: ₹{item['offer_price_inr']:,} (save ₹{savings:,}) — added to your Share Your Cart for Express Pickup.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"event": event_type, "offer": offer_card, "proposal": proposal, "alert": alert}

        if event_type == "retail_low_stock":
            item = next(
                (x for x in sc["retail_stock"] if target_id and x["sku"] == target_id),
                sc["retail_stock"][2],
            )
            item["stock"] = 2
            item["status"] = "LOW_STOCK"
            item["discount_pct"] = 0
            item["offer_price_inr"] = item["base_price_inr"]

            self._emit_trace(
                agent="supply_chain_offers_agent",
                event_type="RETAIL_SCARCITY_LOCK",
                summary=f"Low stock alert (2 bottles left): {item['name']}. Pushed VIP Express Lock to {p['first_name']}.",
                tool="trigger_retail_scarcity_lock",
                system="duty_free_oms",
                policy="AUTO_READ",
            )
            proposal = self.create_hitl_proposal(
                proposal_type="retail_scarcity_lock",
                title="Last 2 Bottles · Express Reserve",
                subtitle=f"Zone B Duty-Free · Lock at ₹{item['base_price_inr']:,} before sellout",
                items=[
                    {
                        "action_type": "checkout_duty_free",
                        "title": item["name"],
                        "subtitle": f"Only 2 units remaining in T2 · 1.0L (Customs OK)",
                        "slot": self.state["duty_free_cart"]["pickup_slot"],
                        "price_inr": item["base_price_inr"],
                        "perk_savings_inr": 0,
                        "badge": f"Last 2 Units · {p['card']['earn_rate_pct']}% Points",
                    }
                ],
            )
            offer_card = {
                "offer_id": _new_id("OFR"),
                "category": "retail_low_stock",
                "headline": f"Last 2 Bottles Left: {item['name'].split('(')[0].strip()}",
                "reason": f"Low inventory scarcity — instant lock-in pushed to {p['tier']} traveler before boarding",
                "price_inr": item["base_price_inr"],
                "mrp_inr": item["base_price_inr"],
                "discount_pct": 0,
                "proposal_id": proposal["proposal_id"],
                "timestamp": _now_iso(),
            }
            sc["active_offers"].insert(0, offer_card)
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "warning",
                "title": f"Almost Gone (2 Left): {item['name'].split('(')[0].strip()}",
                "message": f"Only 2 bottles left at Mumbai T2 Zone B. Lock yours now for Express Pickup & earn {p['card']['earn_rate_pct']}% Cymbal Points.",
                "proposal_id": proposal["proposal_id"],
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"event": event_type, "offer": offer_card, "proposal": proposal, "alert": alert}

        return {"status": "unknown_supply_chain_event", "event": event_type}

    # -----------------------------------------------------------------------
    # Terminal Manager Command: Lounge Wait, F&B Throughput, Sentiment & WhatsApp
    # -----------------------------------------------------------------------

    def _push_whatsapp_message(
        self,
        banner_title: str,
        banner_preview: str,
        text: str,
        quick_replies: list[dict[str, str]] | None = None,
        qr_code: str | None = None,
        qr_title: str | None = None,
        wayfinder_poi_id: str | None = None,
    ) -> dict[str, Any]:
        wa = self.state["whatsapp"]
        msg = {
            "id": _new_id("WA"),
            "sender": "bot",
            "timestamp": _now_iso()[:5],
            "text": text,
            "quick_replies": quick_replies or [],
            "qr_code": qr_code,
            "qr_title": qr_title,
            "wayfinder_poi_id": wayfinder_poi_id,
        }
        wa["messages"].append(msg)
        wa["unread_count"] = wa.get("unread_count", 0) + 1
        wa["active_banner"] = {
            "id": msg["id"],
            "title": banner_title,
            "preview": banner_preview,
            "timestamp": "now",
        }
        return msg

    def dismiss_whatsapp_banner(self) -> dict[str, Any]:
        self.state["whatsapp"]["active_banner"] = None
        self.state["whatsapp"]["unread_count"] = 0
        self.emit_state_update()
        return self.snapshot()

    def send_share_cart_whatsapp(self) -> dict[str, Any]:
        p = self.state["persona"]
        cart = self.state["duty_free_cart"]
        actor = cart["shared_with"][0] if cart["shared_with"] else "Ananya (Sister · Pune)"
        self._push_whatsapp_message(
            banner_title="Cymbal One Duty-Free · Share Your Cart",
            banner_preview=f"Shared cart link sent to {actor} on WhatsApp!",
            text=(
                f"🛍️ **Mumbai Duty-Free · Share Your Cart**\n"
                f"Sent your live cart link (`{cart['share_link']}`) to **{actor}** on WhatsApp—no app install needed!\n\n"
                f"Current allowance left: **₹{max(0, 50000 - sum(i['price_inr']*i['qty'] for i in cart['items'])):,}**."
            ),
            quick_replies=[
                {"id": "share_cart_family_add", "label": f"Simulate {actor.split(' ')[0]} Adding Swiss Pralines"},
            ],
        )
        self._emit_trace(
            agent="dutyfree_dining_agent",
            event_type="WHATSAPP_SHARE_CART",
            summary=f"Sent Share Your Cart WhatsApp card for {p['first_name']} to {actor}",
            tool="send_share_cart_whatsapp",
            system="duty_free_oms",
            policy="AUTO_READ",
        )
        self.emit_state_update()
        return self.snapshot()

    def trigger_terminal_ops(self, action: str) -> dict[str, Any]:
        ops = self.state["terminal_ops"]
        p = self.state["persona"]
        f = self.state["flight"]

        if action == "simulate_congestion":
            ops["east_lounge_occ_pct"] = 94
            ops["east_lounge_wait_mins"] = 26
            ops["west_lounge_occ_pct"] = 41
            ops["fnb_throughput_delta_pct"] = -42
            ops["fnb_backlog_mins"] = 28
            ops["sentiment_score"] = 2.6
            ops["sentiment_label"] = "NEGATIVE"
            ops["sentiment_quotes"] = [
                "\"Cymbal Lounge East Wing queue is 25+ mins right now!\"",
                "\"Main food court packed before evening international bank\"",
                "\"Need faster dining options near East Pier gates\"",
            ]
            ops["playbook_status"] = "ALERT_READY"
            ops["last_playbook_action"] = (
                "ALERT: East Wing Lounge 94% (26m wait) · F&B throughput -42% · Sentiment dipped to 2.6★. Playbook ready for Duty Manager approval."
            )
            self.state["systems"]["lounge_one"]["occupancy_pct"] = 94
            self._pulse("lounge_one")
            self._emit_trace(
                agent="terminal_ops_playbook_agent",
                event_type="CONGESTION_SENTIMENT_ALERT",
                summary="Detected Lounge East Wing 94% (26m wait), F&B throughput -42%, and live sentiment drop (2.6★). Playbook drafted for Terminal Manager.",
                tool="diagnose_terminal_congestion",
                system="lounge_one",
                policy="AWAITING_USER_APPROVAL",
            )
            self.emit_state_update()
            return {"action": action, "terminal_ops": ops}

        if action == "execute_playbook":
            if ops["playbook_status"] == "IDLE":
                # Auto-prime congestion metrics if presenter clicks Execute directly
                ops["east_lounge_occ_pct"] = 94
                ops["east_lounge_wait_mins"] = 26
                ops["fnb_throughput_delta_pct"] = -42
                ops["fnb_backlog_mins"] = 28
                ops["sentiment_score"] = 2.6
                ops["sentiment_label"] = "NEGATIVE"

            ops["playbook_status"] = "EXECUTED"
            ops["diverted_flyers_count"] = ops.get("diverted_flyers_count", 0) + 18
            ops["vouchers_issued_count"] = ops.get("vouchers_issued_count", 0) + 12
            ops["last_playbook_action"] = (
                "PLAYBOOK EXECUTED: Diverting Gold/Silver flyers → West Wing Quiet Lounge (41% full) & pushing ₹600 Dining / ₹150 Fast-Lane vouchers via App + WhatsApp."
            )

            # Push rich WhatsApp Business diversion card onto the phone!
            self._push_whatsapp_message(
                banner_title="Cymbal One Official · Skip the 26m Lounge Wait!",
                banner_preview="Instant upgrade to West Wing Quiet Lounge (41% full) or ₹600 Dining Voucher →",
                text=(
                    f"Namaste {p['first_name']} 🙏 **Cymbal Lounge East Wing** currently has a **26-min wait (94% full)**.\n\n"
                    f"We've unlocked instant VIP alternatives for **{f['flight_number']}**:\n"
                    f"• **West Wing Quiet Lounge** (41% full · 4-min walk · Instant QR)\n"
                    f"• **₹600 Dining / Coffee Voucher** at Third Wave Express or Tiffin Kiosk (7-min prep)\n"
                    f"• **₹150 Fast-Lane Credit** to bypass queues"
                ),
                quick_replies=[
                    {"id": "divert_west_lounge", "label": "1 · Switch to West Wing Lounge (41% · 4m)"},
                    {"id": "claim_600_voucher", "label": "2 · Claim ₹600 Dining Voucher (7m prep)"},
                    {"id": "claim_150_credit", "label": "3 · Claim ₹150 Fast-Lane Credit"},
                ],
            )

            # Also add a clean notification banner inside Cymbal One
            alert = {
                "alert_id": _new_id("ALT"),
                "severity": "warning",
                "title": "East Wing Lounge Busy (26m Wait) · Instant Upgrade Ready",
                "message": "Switch to West Wing Quiet Lounge (41% full, 4m walk) or claim a ₹600 Third Wave / Tiffin comfort voucher via WhatsApp or Cymbal One.",
                "proposal_id": None,
                "status": "ACTIVE",
                "timestamp": _now_iso(),
            }
            self.proactive_alerts.insert(0, alert)

            self._emit_trace(
                agent="terminal_ops_playbook_agent",
                event_type="PLAYBOOK_DISPATCHED",
                summary=f"Duty Manager executed Decongestion Playbook → Pushed WhatsApp + App diversion options to {p['first_name']} & 18 airside flyers.",
                tool="execute_decongestion_playbook",
                system="lounge_one",
                policy="USER_APPROVED",
            )
            self.broadcast("proactive_alert", alert)
            self.emit_state_update()
            return {"action": action, "terminal_ops": ops}

        return {"status": "unknown_terminal_ops_action", "action": action}

    def handle_whatsapp_reply(self, action_id: str = "", free_text: str = "") -> dict[str, Any]:
        wa = self.state["whatsapp"]
        ops = self.state["terminal_ops"]
        p = self.state["persona"]
        f = self.state["flight"]
        txt = free_text.strip().lower()

        if not action_id:
            if txt in ("1", "lounge", "west", "west wing") or "lounge" in txt:
                action_id = "divert_west_lounge"
            elif txt in ("2", "600", "voucher", "dining", "coffee") or "600" in txt or "voucher" in txt:
                action_id = "claim_600_voucher"
            elif txt in ("3", "150", "fast", "credit") or "150" in txt:
                action_id = "claim_150_credit"
            elif "fast" in txt or "pranaam" in txt:
                action_id = "vikram_prearrival_fasttrack"

        # Record user's outgoing WhatsApp bubble
        user_label_map = {
            "divert_west_lounge": "1 · Switch to West Wing Quiet Lounge (41% full)",
            "claim_600_voucher": "2 · Claim ₹600 Dining Voucher (Third Wave / Tiffin)",
            "claim_150_credit": "3 · Claim ₹150 Fast-Lane Credit",
            "vikram_prearrival_fasttrack": "1 · Lock Priority Fast-Track before arrival",
            "share_cart_family_add": "Ananya added Läderach Swiss Pralines (₹3,950)",
        }
        wa["messages"].append(
            {
                "id": _new_id("WA"),
                "sender": "user",
                "timestamp": _now_iso()[:5],
                "text": free_text.strip() or user_label_map.get(action_id, "Confirm"),
                "quick_replies": [],
            }
        )
        wa["active_banner"] = None
        wa["unread_count"] = 0

        if action_id == "divert_west_lounge":
            bid = _new_id("WLNG")
            booking = {
                "booking_id": bid,
                "service_type": "lounge",
                "title": "West Wing Quiet Lounge (Upgraded Diversion)",
                "subtitle": "41% Occupancy · Instant Walk-in · 4m walk from East Pier",
                "slot": "Active Now · Priority Access",
                "status": "UPGRADED",
                "price_inr": 0,
                "covered_by": "Terminal Manager VIP Diversion (₹0)",
                "qr_code": f"CYM-{bid}-WEST",
            }
            self.state["bookings"].insert(0, booking)
            ops["east_lounge_occ_pct"] = 79
            ops["east_lounge_wait_mins"] = 9
            ops["west_lounge_occ_pct"] = 48
            ops["sentiment_score"] = 4.5
            ops["sentiment_label"] = "RECOVERED"
            ops["playbook_status"] = "RECOVERED"
            ops["sentiment_quotes"] = [
                "\"Got moved to West Wing Quiet Lounge on WhatsApp in 10 seconds — zero queue!\"",
                "\"Love the instant lounge upgrade + 3D map directions\"",
            ]
            ops["last_playbook_action"] = (
                f"CLOSED LOOP: {p['first_name']} diverted to West Wing ({bid}). East Wing load eased 94%→79% · Sentiment rebounded 2.6★→4.5★."
            )
            self._push_whatsapp_message(
                banner_title="West Wing Lounge QR Pass Ready",
                banner_preview="Instant walk-in pass issued & synced to My Trips",
                text=(
                    f"✅ **Confirmed, {p['first_name']}!** Your **West Wing Quiet Lounge** Express Pass is live (₹0 VIP Upgrade) and synced to **Cymbal One → My Trips**.\n\n"
                    f"Walk time: **4 mins** via Central Plaza. Tap below to open the 3D Indoor Map straight to West Wing Lounge!"
                ),
                qr_code=booking["qr_code"],
                qr_title="West Wing Quiet Lounge · Express QR",
                wayfinder_poi_id="west_lounge",
            )
            wa["active_banner"] = None
            wa["unread_count"] = 0
            self._emit_trace(
                agent="terminal_ops_playbook_agent",
                event_type="WHATSAPP_DIVERSION_ACCEPTED",
                summary=f"{p['first_name']} accepted West Wing Lounge diversion via WhatsApp ({bid}). East Wing 94%→79%, Sentiment 2.6★→4.5★.",
                tool="issue_alternate_lounge_pass",
                system="lounge_one",
                policy="USER_APPROVED",
            )

        elif action_id in ("claim_600_voucher", "claim_150_credit"):
            is_600 = action_id == "claim_600_voucher"
            amt = 600 if is_600 else 150
            bid = _new_id("VCH")
            title = (
                "₹600 Instant Comfort Dining Voucher"
                if is_600
                else "₹150 Fast-Lane Express F&B Credit"
            )
            booking = {
                "booking_id": bid,
                "service_type": "fnb",
                "title": title,
                "subtitle": "Valid at Third Wave Express & Tiffin Kiosk (7m prep · Zero Queue)",
                "slot": "Redeemable Immediately",
                "status": "ACTIVE",
                "price_inr": 0,
                "covered_by": f"Cymbal Comfort Voucher (-₹{amt})",
                "qr_code": f"CYM-{bid}-{amt}",
            }
            self.state["bookings"].insert(0, booking)
            ops["fnb_throughput_delta_pct"] = -12
            ops["fnb_backlog_mins"] = 11
            ops["east_lounge_occ_pct"] = max(78, ops["east_lounge_occ_pct"] - 12)
            ops["sentiment_score"] = 4.5
            ops["sentiment_label"] = "RECOVERED"
            ops["playbook_status"] = "RECOVERED"
            ops["sentiment_quotes"] = [
                f"\"Instant ₹{amt} WhatsApp voucher for Third Wave Express saved our layover!\"",
                "\"Picked up fresh coffee in 7 mins instead of waiting 28 mins at food court\"",
            ]
            ops["last_playbook_action"] = (
                f"CLOSED LOOP: {p['first_name']} claimed ₹{amt} voucher ({bid}) → F&B throughput rebalanced (-42%→-12%) · Sentiment 2.6★→4.5★."
            )
            self._push_whatsapp_message(
                banner_title=f"₹{amt} Voucher Ready",
                banner_preview="Valid at Third Wave Express & Tiffin Kiosk",
                text=(
                    f"🎉 **Your ₹{amt} Instant Comfort Voucher is active!**\n"
                    f"Redeem at **Third Wave Express** or **Tiffin Kiosk** (only **7-min prep** right now) and also synced in **Cymbal One → My Trips**."
                ),
                qr_code=booking["qr_code"],
                qr_title=f"{title} · Scan at Counter",
                wayfinder_poi_id="fnb",
            )
            wa["active_banner"] = None
            wa["unread_count"] = 0
            self._emit_trace(
                agent="terminal_ops_playbook_agent",
                event_type="WHATSAPP_VOUCHER_CLAIMED",
                summary=f"{p['first_name']} claimed ₹{amt} voucher via WhatsApp ({bid}). F&B throughput rebalanced -42%→-12%, Sentiment 2.6★→4.5★.",
                tool="issue_comfort_voucher",
                system="fnb_kitchen",
                policy="USER_APPROVED",
            )

        elif action_id == "vikram_prearrival_fasttrack":
            bid = _new_id("ESC")
            booking = {
                "booking_id": bid,
                "service_type": "pranaam",
                "title": "Priority Express Fast-Track (Pre-Arrival Lock)",
                "subtitle": "Escort: Sneha Patel (Escort #08) waiting at AMD T1 Entry Gate 2",
                "slot": "Ready on Cab Arrival (18m)",
                "status": "DISPATCHED",
                "price_inr": 1999,
                "covered_by": "Booked via WhatsApp · Co-Brand Platinum",
                "qr_code": f"CYM-{bid}-AMD",
            }
            self.state["bookings"].insert(0, booking)
            self._push_whatsapp_message(
                banner_title="Priority Fast-Track Dispatched",
                banner_preview="Sneha Patel (Escort #08) will meet you at Entry Gate 2",
                text=(
                    f"✅ **Locked before arrival, {p['first_name']}!**\n"
                    f"Escort Officer **Sneha Patel (Escort #08)** will meet you at **AMD T1 Entry Gate 2** in 18 mins to escort you through the **5-min priority lane** (skipping the 38m queue)."
                ),
                qr_code=booking["qr_code"],
                qr_title="Priority Fast-Track · AMD T1 Gate 2",
                wayfinder_poi_id="security",
            )
            wa["active_banner"] = None
            wa["unread_count"] = 0
            self._emit_trace(
                agent="concierge_lounge_agent",
                event_type="WHATSAPP_PREARRIVAL_BOOKED",
                summary=f"Vikram locked Priority Fast-Track via WhatsApp from cab ({bid}) 18m prior to arrival.",
                tool="dispatch_prearrival_fasttrack",
                system="pranaam_dispatch",
                policy="USER_APPROVED",
            )

        elif action_id == "share_cart_family_add":
            self.trigger_signal("family_cart_add")
            self._push_whatsapp_message(
                banner_title="Share Your Cart Updated",
                banner_preview="Ananya added Läderach Swiss Pralines (₹3,950)",
                text=(
                    "🍫 **Ananya (Sister · Pune)** just added **Läderach Swiss Artisanal Pralines (₹3,950)** to your Mumbai T2 Duty-Free cart!\n"
                    "Customs allowance check: **PASS** (well within ₹50,000). Ready for 3-min Express Pickup."
                ),
                wayfinder_poi_id="dutyfree",
            )
            wa["active_banner"] = None
            wa["unread_count"] = 0

        else:
            self._push_whatsapp_message(
                banner_title="Cymbal One Official",
                banner_preview="Reply 1, 2, or 3 to select an instant option",
                text="Got it! Tap any quick-reply button above (or reply **1** for West Wing Lounge, **2** for ₹600 Dining Voucher, or **3** for ₹150 Fast-Lane Credit).",
            )
            wa["active_banner"] = None
            wa["unread_count"] = 0

        # Resolve related alerts
        for a in self.proactive_alerts:
            if "Lounge Busy" in a["title"] or (action_id == "vikram_prearrival_fasttrack" and "Security Queue" in a["title"]):
                a["status"] = "RESOLVED"

        self.emit_state_update()
        return self.snapshot()


# Singleton store shared across FastAPI endpoints & ADK tools
STORE = AirportEcosystemStore()
