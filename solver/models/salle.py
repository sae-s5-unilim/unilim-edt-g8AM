from dataclasses import dataclass


@dataclass
class Salle:
    id: int
    numero: str
    capacite: int
    ordinateurs: int
    capacite_examen: int

    def peut_accueillir(self, nombre_etudiants: int, pour_examen: bool = False) -> bool:
        capacite_requise = self.capacite_examen if pour_examen else self.capacite
        return nombre_etudiants <= capacite_requise
