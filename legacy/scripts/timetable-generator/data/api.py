import os
from typing import List
import requests

from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle

YEAR_ID = 1
API_URL = os.environ.get('API_URL', 'http://172.17.0.1')


def fetch_data(endpoint: str):
    url = f"{API_URL}/api/internal/{endpoint}"
    response = requests.get(url, headers={"Accept": "application/json"})
    response.raise_for_status()
    return response.json()


def fetch_teachers() -> List[Enseignant]:
    data = fetch_data(f'teachers/{YEAR_ID}')
    result: List[Enseignant] = []

    for item in data:
        result.append(Enseignant(item.get('id'), item['code'], item.get('firstname'), item.get('lastname')))
    return result

def fetch_rooms() -> List[Salle]:
    data = fetch_data(f'rooms')
    result: List[Salle] = []

    for item in data:
        result.append(Salle(item.get('id'), item['name'], item['seat_capacity'], item['computer_capacity'], item['exam_capacity']))
    return result

def fetch_teachings() -> List[Matiere]:
    data = fetch_data(f'teachings/{YEAR_ID}')
    result: List[Matiere] = []

    for item in data:
        result.append(Matiere(
            item.get('id'),
            item['apogee_code'],
            item['name']
        ))
    return result

def fetch_groups() -> List[Groupe]:
    promotionsData = fetch_data(f'promotions/{YEAR_ID}')
    result: List[Groupe] = []
    
    for promotion in promotionsData:
        groupsData = fetch_data(f'groups/{promotion["id"]}')
        promotionStudents = 0
        promotion_sous_groupes: List[Groupe] = []
        
        for group in groupsData:
            subGroupsData = fetch_data(f'subgroups/{group["id"]}')
            
            groupStudents = 0
            group_sous_groupes: List[Groupe] = []
            
            for subGroup in subGroupsData:
                sous_groupe = Groupe(
                    subGroup.get('id'),
                    subGroup['name'],
                    subGroup['students_count'],
                    [],
                    TypeGroupe.SOUS_GROUPE,
                    promotion_id=promotion.get('id'),
                    group_id=group.get('id')
                )
                group_sous_groupes.append(sous_groupe)
                groupStudents += subGroup['students_count']
                result.append(sous_groupe)
            
            groupe = Groupe(
                group.get('id'),
                group['name'],
                groupStudents,
                group_sous_groupes,
                TypeGroupe.GROUPE,
                promotion_id=promotion.get('id'),
                group_id=None
            )
            promotion_sous_groupes.append(groupe)
            promotionStudents += groupStudents
            result.append(groupe)
        
        promotion_groupe = Groupe(
            promotion.get('id'),
            promotion['name'],
            promotionStudents,
            promotion_sous_groupes,
            TypeGroupe.PROMOTION,
            promotion_id=promotion.get('id'),
            group_id=None
        )
        result.append(promotion_groupe)
        result.append(promotion_groupe)

    return result

def fetch_time_slots(week_id: int) -> List[Cours]:
    from data.data import get_enseignant, get_groupe, get_matiere, get_salle
    
    data = fetch_data(f'calendar/weeks/{week_id}/slots')['slots']
    result: List[Cours] = []

    for item in data:
        groups: List[Groupe] = []
        teachers: List[Enseignant] = []
        
        if item.get('subgroup_id') is not None:
            groups.append(get_groupe(item['subgroup_id'], TypeGroupe.SOUS_GROUPE))
        elif item.get('group_id') is not None:
            groups.append(get_groupe(item['group_id'], TypeGroupe.GROUPE))
        elif item.get('promotion_id') is not None:
            groups.append(get_groupe(item['promotion_id'], TypeGroupe.PROMOTION))

        for teacher in item['teachers']:
            teachers.append(get_enseignant(teacher['id']))
            
        teaching = get_matiere(item['teaching']['id'])

        raw_type = item.get('type')
        try:
            if isinstance(raw_type, str):
                coursType = TypeCours[raw_type]
            else:
                coursType = TypeCours(raw_type)
        except Exception:
            try:
                coursType = TypeCours(int(raw_type))
            except Exception:
                coursType = raw_type
        
        required_rooms = None
        if item.get('whitelisted_rooms'):
            required_rooms = [get_salle(room_id) for room_id in item['whitelisted_rooms']]
        
        result.append(Cours(
            item.get('id'),
            teaching,
            groups,
            coursType,
            teachers,
            float(item['duration']),
            required_rooms,
            item.get('computers_required', False),
            item.get('nb_rooms', 1)
        ))
        
    return result

def fetch_courses(week_id: int) -> List[Cours]:
    from data.data import get_enseignant, get_groupe, get_matiere, get_salle

    year_id = fetch_data(f'weeks/{week_id}')['year_id']
    promotions_data = fetch_data(f'promotions/{year_id}')

    promotions_ids = [p['id'] for p in promotions_data]
    
    result: List[Cours] = []
    seen_ids = set()  # Pour éviter les doublons

    for promotion_id in promotions_ids:
        data = fetch_data(f'timetables/events?weekId={week_id}&promotionId={promotion_id}')
        for item in data:
            # Éviter les doublons (un cours peut apparaître dans plusieurs promotions)
            if item.get('id') in seen_ids:
                continue
            seen_ids.add(item.get('id'))
            
            groups: List[Groupe] = []
            teachers: List[Enseignant] = []
            
            if item.get('subgroup_id') is not None:
                groups.append(get_groupe(item['subgroup_id'], TypeGroupe.SOUS_GROUPE))
            elif item.get('group_id') is not None:
                groups.append(get_groupe(item['group_id'], TypeGroupe.GROUPE))
            elif item.get('promotion_id') is not None:
                groups.append(get_groupe(item['promotion_id'], TypeGroupe.PROMOTION))

            for teacher in item['teachers']:
                teachers.append(get_enseignant(teacher['id']))
                
            teaching = get_matiere(item['teaching']['id'])

            raw_type = item.get('type')
            try:
                if isinstance(raw_type, str):
                    coursType = TypeCours[raw_type]
                else:
                    coursType = TypeCours(raw_type)
            except Exception:
                try:
                    coursType = TypeCours(int(raw_type))
                except Exception:
                    coursType = raw_type
            
            # Récupérer les salles assignées (pour les cours déjà placés)
            assigned_rooms = None
            if item.get('rooms') and len(item['rooms']) > 0:
                assigned_rooms = [get_salle(room['id']) for room in item['rooms']]
            elif item.get('whitelisted_rooms'):
                assigned_rooms = [get_salle(room_id) for room_id in item['whitelisted_rooms']]
            
            # L'API retourne la durée en minutes, convertir en heures pour être cohérent avec fetch_time_slots
            duration_hours = float(item['duration']) / 60.0
            
            result.append(Cours(
                item.get('id'),
                teaching,
                groups,
                coursType,
                teachers,
                duration_hours,
                assigned_rooms,
                item.get('computers_required', False),
                item.get('nb_rooms', 1),
                item.get('day_id'),
                item.get('start_time')
            ))
        
    return result

def fetch_teacher_availabilities(week_id: int) -> List[tuple]:
    """Fetch teacher unavailabilities for a given week."""
    from models.indispo import IndisponibiliteEnseignant
    from models.jours import Jour
    
    try:
        data = fetch_data(f'calendar/weeks/{week_id}/teachers/available')
        result: List[IndisponibiliteEnseignant] = []
        
        for item in data: # type: ignore
            # Convertir day_id_enum (0-5) en Jour
            day_index = int(item.get('day_id_enum', 0))
            jour_mapping = {0: Jour.LUNDI, 1: Jour.MARDI, 2: Jour.MERCREDI, 3: Jour.JEUDI, 4: Jour.VENDREDI, 5: Jour.SAMEDI}
            jour = jour_mapping.get(day_index, Jour.LUNDI)
            
            result.append(IndisponibiliteEnseignant(
                item.get('id'),
                item['teacher']['code'],
                jour,
                item['available_from'],
                item['available_to']
            ))
        return result
    except Exception as e:
        print(f"Erreur lors de la récupération des indisponibilités enseignants: {e}")
        return []