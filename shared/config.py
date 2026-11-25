"""Configuration: the database connection string comes only from the environment / .env."""

from __future__ import annotations

import os

from dotenv import load_dotenv

from shared.projects import REPO_ROOT


class ConfigError(RuntimeError):
    pass


def database_url() -> str:
    load_dotenv(REPO_ROOT / ".env")
    url = os.environ.get("DATABASE_URL", "").strip()
    if not url:
        raise ConfigError("DATABASE_URL is not set. Copy .env.example to .env and fill it in.")
    return url
