import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_PATH = BASE_DIR / "doc_intelligence.db"

CONFIDENCE_THRESHOLD = 0.70
