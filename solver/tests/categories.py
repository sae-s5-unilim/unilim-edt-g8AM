"""Limites des catégories de personnel de départ, telles que la migration les crée en base."""

from __future__ import annotations

from typing import Any

ENSEIGNANT: dict[str, Any] = {
    "categorie": "Enseignant",
    "plafond_semaine": 35 * 60,
    "plafond_jour": 7 * 60,
    "max_consecutifs": 3,
}
ENSEIGNANT_CHERCHEUR: dict[str, Any] = {
    "categorie": "Enseignant-chercheur",
    "plafond_semaine": 15 * 60,
    "plafond_jour": 4 * 60,
    "max_consecutifs": 2,
}
VACATAIRE: dict[str, Any] = {
    "categorie": "Vacataire",
    "plafond_semaine": 20 * 60,
    "plafond_jour": 6 * 60,
    "max_consecutifs": 3,
    "regrouper_jours": True,
}
