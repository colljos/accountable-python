"""Which copy is running, read from the backend's own environment and never from .env (C8).

None of the three settings is the local copy. All three is the shared app. Some but
not all is a mistake, so the backend stops and names the ones missing.
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field

from sqlalchemy import URL, make_url
from sqlalchemy.exc import ArgumentError

NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")

# Supabase and most hosts give a plain postgresql:// address. SQLAlchemy would pick
# psycopg2 for that, which isn't installed.
POSTGRES_SCHEMES = {"postgres", "postgresql", "postgresql+psycopg"}


class SettingsError(RuntimeError):
    pass


@dataclass(frozen=True)
class Shared:
    """The shared app's settings. The URL hides its password when printed."""

    database_url: URL
    supabase_url: str
    supabase_publishable_key: str


def load() -> Shared | None:
    """The shared app's settings, or None for the local copy."""
    values = {name: os.environ.get(name, "").strip() for name in NAMES}
    missing = [name for name, value in values.items() if not value]
    if len(missing) == len(NAMES):
        return None
    if missing:
        raise SettingsError(
            "Set all three of DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for the shared app, "
            f"or none of them for the local copy. Missing: {_and(missing)}."
        )
    return Shared(
        database_url=_postgres_url(values["DATABASE_URL"]),
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
    )


def _postgres_url(value: str) -> URL:
    # The messages never repeat the address, because it holds the database password.
    try:
        url = make_url(value)
    except ArgumentError:
        raise SettingsError("DATABASE_URL isn't a database address.") from None
    if url.drivername not in POSTGRES_SCHEMES:
        raise SettingsError("DATABASE_URL must be a Postgres address, starting postgresql://.")
    return url.set(drivername="postgresql+psycopg")


def _and(names: list[str]) -> str:
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


DEFAULT_MODEL = "openrouter/free"
DEFAULT_BASE_URL = "https://openrouter.ai/api/v1"


@dataclass(frozen=True)
class OpenRouter:
    """The Copilot's model settings (Z21). The key is never printed, even by accident."""

    api_key: str | None = field(repr=False)
    model: str
    base_url: str


def openrouter(env: Mapping[str, str] | None = None) -> OpenRouter:
    """Read each time the Copilot is used, so a blank or missing setting only ever costs the Copilot (C12).

    No part of this decides which copy runs, and none can stop the backend starting.
    """
    values = os.environ if env is None else env
    key = values.get("OPENROUTER_API_KEY", "").strip()
    base_url = values.get("OPENROUTER_BASE_URL", "").strip() or DEFAULT_BASE_URL
    return OpenRouter(
        api_key=key or None,
        model=values.get("OPENROUTER_MODEL", "").strip() or DEFAULT_MODEL,
        base_url=base_url.rstrip("/"),
    )
