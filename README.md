# Cymbal One — Agentic Airport & Dwell-Time Companion

An interactive mobile web app (PWA) and side-by-side live operations console demonstrating **Cymbal One powered by Google Gemini**—turning airport dwell time, live flight disruptions, congestion playbooks, and retail/perishable supply-chain signals into proactive, one-tap traveler experiences with strict Human-in-the-Loop (HITL) approval.

## Architecture

![Cymbal One Agentic Airport Architecture](frontend/public/cymbal_one_architecture.svg)

Source diagram DSL: [`architecture/cymbal_one_architecture.dendrite`](architecture/cymbal_one_architecture.dendrite)

## 3 Featured Traveler Journeys

1. **Rohan (Boarding-Pass-First · `AI 131 BOM→LHR`)**: Live +90m delay & Gate 72 reassignment → 1-tap recovery across Cymbal Lounge, Duty-Free pickup, and Gate 72 dining → 3D Cymbal Indoor Wayfinder → Terminal Manager congestion & sentiment playbook (`94% wait / 2.6★ → 4.5★`) via verified WhatsApp lounge diversion → Wishlist restock alert.
2. **Vikram (Logged-In Commuter En Route · `6E 512 AMD→BOM`)**: 18 mins away in cab with 6 prior trips → 38m security surge → Pre-arrival WhatsApp alert → Per-item HITL checkboxes with live Cymbal Points recalculation → Perishable F&B zero-waste 35% flash pricing & low-stock VIP priority hold.
3. **Priya (Family International Travel · `EK 507 BOM→DXB`)**: Hands-free Indian English / Hinglish Gemini Live Voice for wheelchair Priority Assist escort, valet, and 3-guest Cymbal Lounge (auto-applying ₹10,700 Co-Brand Platinum perks) → Step-free 3D elevator map (`LIFT C`) → Gemini Vision (`Snap & Shop`) → WhatsApp **Share Your Cart** with automatic Indian customs validation.

See [`CYMBAL_ONE_3_JOURNEY_SCRIPTS.md`](CYMBAL_ONE_3_JOURNEY_SCRIPTS.md) for the full presenter cue sheet.

## Quick Start

### Prerequisites
- Python 3.11+ with `google-adk`, `google-genai`, `fastapi`, `uvicorn`, `websockets`
- Node.js 20+ and `npm`
- Authenticated Google Cloud ADC (`gcloud auth application-default login`)

### Run Locally
```bash
export GOOGLE_CLOUD_PROJECT="your-gcp-project-id"
export GOOGLE_CLOUD_LOCATION="us-central1"
export GOOGLE_GENAI_USE_VERTEXAI="True"

# Install frontend dependencies (first time only)
cd frontend && npm install && cd ..

# Launch backend (:8081) + frontend (:5174)
./start.sh
```

Open `http://localhost:5174` in your browser.

## Baseline Tag
This baseline release is tagged **`v1.0-cymbal-one-baseline`** for clean rollback at any time:
```bash
git checkout v1.0-cymbal-one-baseline
```
