#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="${PYTHON_BIN:-$HOME/.local/share/uv/tools/google-adk/bin/python}"

export GOOGLE_CLOUD_PROJECT="${GOOGLE_CLOUD_PROJECT:-your-gcp-project-id}"
export GOOGLE_CLOUD_LOCATION="${GOOGLE_CLOUD_LOCATION:-us-central1}"
export GOOGLE_GENAI_USE_VERTEXAI="${GOOGLE_GENAI_USE_VERTEXAI:-True}"

echo "Starting Cymbal One Gemini Agent Backend on :8081..."
cd "$ROOT_DIR"
"$PYTHON_BIN" -m uvicorn backend.server:app --host 0.0.0.0 --port 8081 &
BACKEND_PID=$!

echo "Starting Cymbal One Mobile PWA & Console on :5174..."
cd "$ROOT_DIR/frontend"
npm run dev -- --host 0.0.0.0 --port 5174 &
FRONTEND_PID=$!

trap 'kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true' EXIT
wait
