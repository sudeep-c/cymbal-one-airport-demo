import os

PROJECT_ID = os.environ.get("GOOGLE_CLOUD_PROJECT", "your-gcp-project-id")
LOCATION = os.environ.get("GOOGLE_CLOUD_LOCATION", "us-central1")
USE_VERTEXAI = os.environ.get("GOOGLE_GENAI_USE_VERTEXAI", "True")

# Ensure environment variables are set for google-adk / google-genai
os.environ["GOOGLE_CLOUD_PROJECT"] = PROJECT_ID
os.environ["GOOGLE_CLOUD_LOCATION"] = LOCATION
os.environ["GOOGLE_GENAI_USE_VERTEXAI"] = USE_VERTEXAI

# Live Gemini models
TEXT_AGENT_MODEL = os.environ.get("CYMBAL_TEXT_MODEL", "gemini-2.5-flash")
LIVE_VOICE_MODEL = os.environ.get("CYMBAL_LIVE_MODEL", "gemini-live-2.5-flash-native-audio")

BACKEND_HOST = os.environ.get("BACKEND_HOST", "0.0.0.0")
BACKEND_PORT = int(os.environ.get("BACKEND_PORT", "8081"))
