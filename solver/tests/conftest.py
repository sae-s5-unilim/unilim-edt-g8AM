"""Rend les modules du worker importables depuis les tests, et ouvre la base si elle est là."""

from __future__ import annotations

import os
import sys
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture(scope="session")
def database_url() -> str:
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        pytest.skip("DATABASE_URL absente : tests sur la base ignorés.")
    return url


@pytest.fixture
def conn(database_url: str) -> Iterator[object]:
    """Connexion annulée à la fin : les tests ne laissent aucune trace dans la base."""
    import psycopg
    from psycopg.rows import dict_row

    # lock_timeout : un test qui attendrait un verrou échoue en 5 s au lieu de rester bloqué.
    connection = psycopg.connect(
        database_url,
        row_factory=dict_row,
        autocommit=False,
        connect_timeout=10,
        options="-c lock_timeout=5000",
    )
    try:
        yield connection
    finally:
        connection.rollback()
        connection.close()


@pytest.fixture
def tag() -> str:
    """
    Suffixe unique par test.

    Les noms de salles et d'années sont uniques dans toute la base : sans suffixe, deux tests
    qui se chevauchent s'attendent l'un l'autre sur la contrainte d'unicité.
    """
    return uuid.uuid4().hex[:8]
