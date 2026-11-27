"""Settings read from the environment."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def db_path() -> Path:
    """The SQLite file: ACCOUNTABLE_DB when set, else data/accountable.db."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value) if value else REPO_ROOT / "data" / "accountable.db"


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))
