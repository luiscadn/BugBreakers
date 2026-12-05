from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed"
PANEL_PUBLIC = ROOT / "frontend" / "panel" / "public"
APP_PUBLIC = ROOT / "frontend" / "app" / "public"
