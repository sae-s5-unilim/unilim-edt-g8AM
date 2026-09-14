import socket
import os
from typing import Any, Dict, List
from flask import Flask, jsonify, request

from data.api import fetch_rooms, fetch_time_slots, fetch_courses
from generation import do_generation

app = Flask(__name__)
APP_PORT = 5000

# URL de l'API pour envoyer les résultats
API_URL = os.environ.get('API_URL', 'http://172.17.0.1')
APP_PORT = int(os.environ.get('APP_PORT', APP_PORT))
APP_HOST = os.environ.get('APP_HOST', '0.0.0.0')

RESPONSE_TIMEOUT = 300  # seconds

# List of available constraints (excludes overlap constraints which are always active)
CONSTRAINTS = [
    {
        'id': 'USE_CONSTRAINT_SATURDAY',
        'name': 'Pas de samedi',
        'description': 'Évite de placer des cours le samedi',
        'enabled': True,
    },
    {
        'id': 'USE_CONSTRAINT_INDISPO_TEACHERS',
        'name': 'Indisponibilités enseignants',
        'description': 'Respecte les créneaux d\'indisponibilité des enseignants',
        'enabled': True,
    },
    {
        'id': 'USE_CONSTRAINT_INDISPO_ROOMS',
        'name': 'Indisponibilités salles',
        'description': 'Respecte les créneaux d\'indisponibilité des salles',
        'enabled': True,
    },
    {
        'id': 'USE_CONSTRAINT_ROOM_TOO_SMALL',
        'name': 'Capacité salles',
        'description': 'Assure que la salle a une capacité suffisante pour le groupe',
        'enabled': True,
    },
    {
        'id': 'USE_CONSTRAINT_ROOM_TOO_SMALL_PC',
        'name': 'Ordinateurs en salle',
        'description': 'Vérifie la disponibilité d\'ordinateurs si requis',
        'enabled': True,
    },
    {
        'id': 'USE_CONSTRAINT_REQUIRED_ROOM',
        'name': 'Salles requises',
        'description': 'Respecte les salles spécifiques requises pour un cours',
        'enabled': True,
    },
    {
        'id': 'USE_PREF_CM_MORNING',
        'name': 'CM le matin (préférence)',
        'description': 'Préfère placer les cours magistraux le matin',
        'enabled': False,
    },
    {
        'id': 'USE_PREF_17_19H',
        'name': 'Éviter 17h30-19h30 (préférence)',
        'description': 'Préfère éviter les créneaux tardifs de 17h30 à 19h30',
        'enabled': True,
    },
    {
        'id': 'USE_PREF_GROUP_COURSES',
        'name': 'Grouper les cours (préférence)',
        'description': 'Préfère grouper les cours d\'un même groupe sur la même journée',
        'enabled': False,
    },
    {
        'id': 'USE_PREF_THURSDAY_AFTERNOON',
        'name': 'Éviter jeudi après-midi (préférence)',
        'description': 'Préfère éviter les cours jeudi après-midi',
        'enabled': True,
    },
    {
        'id': 'USE_PREF_COURSES_MORNING',
        'name': 'Tous les cours le matin (préférence)',
        'description': 'Préfère placer tous les cours le matin (non activé par défaut)',
        'enabled': False,
    },
]

def run_generation(week_id: int, constraints: Dict[str, bool] = None, from_scratch: bool = True) -> Dict[str, Any]:
    """Run timetable generation and return the result."""
    try:
        # Load base data (teachers, groups, subjects)
        import data.data as data_module
        
        # Charger les données de base depuis l'API (salles, matières, groupes, enseignants)
        data_module.load_data()
        
        # Fetch courses for the week
        if from_scratch:
            cours = fetch_time_slots(week_id)
        else:
            cours = fetch_courses(week_id)
        
        salles = data_module.salles
        
        # Check if there are courses to generate
        if not cours:
            return {
                'success': False,
                'errors': ['Aucun cours à générer pour cette semaine.']
            }
        
        # Check if there are rooms available
        if not salles:
            return {
                'success': False,
                'errors': ['Aucune salle disponible pour la génération.']
            }
        
        # Load unavailabilities from API
        data_module.load_unavailabilities(week_id)
        indisponibilites_enseignants = data_module.indisponibilites_enseignants
        indisponibilites_salles = data_module.indisponibilites_salles
        
        # Run generation with constraints
        result = do_generation(
            cours, 
            salles, 
            indisponibilites_enseignants, 
            indisponibilites_salles,
            constraints=constraints
        )
        
        events = result.get('events', [])
        errors = result.get('errors', [])
        
        # Return response with events and errors
        return {
            'success': len(events) > 0,
            'events': events,
            'errors': errors
        }
        
    except Exception as e:
        print(f"Error while generate timetable: {e}")
        import traceback
        traceback.print_exc()
        return {
            'success': False,
            'errors': [f"Erreur lors de la génération: {str(e)}"]
        }

@app.route('/constraints', methods=['GET'])
def get_constraints():
    """Get list of available constraints"""
    return jsonify({
        'constraints': CONSTRAINTS
    }), 200

@app.route('/years/<int:yearId>/weeks/<int:weekId>/generate', methods=['POST'])
def generate_year(yearId: int, weekId: int):
    # Get constraints from request body
    data = request.get_json() or {}
    constraints = data.get('constraints', None)
    
    # Run generation synchronously
    result = run_generation(weekId, constraints=constraints)
    
    if result['success']:
        # Return both events and errors (if any) with status 200
        return jsonify({
            'success': True,
            'events': result.get('events', []),
            'errors': result.get('errors', [])
        }), 200
    else:
        # Return errors with status 422 (contraintes trop restrictives / données invalides)
        return jsonify({
            'success': False,
            'errors': result.get('errors', [])
        }), 422
        
@app.route('/years/<int:yearId>/weeks/<int:weekId>/regenerate', methods=['POST'])
def regenerate_year(yearId: int, weekId: int):
    # Get constraints from request body 
    data = request.get_json() or {}
    constraints = data.get('constraints', None)
    
    # Run generation with from_scratch=False to keep existing placements
    result = run_generation(weekId, constraints=constraints, from_scratch=False)
    
    if result['success']:
        # Return both events and errors (if any) with status 200
        return jsonify({
            'success': True,
            'events': result.get('events', []),
            'errors': result.get('errors', [])
        }), 200
    else:
        # Return errors with status 422 (contraintes trop restrictives / données invalides)
        return jsonify({
            'success': False,
            'errors': result.get('errors', [])
        }), 422

if __name__ == '__main__':
    socket.setdefaulttimeout(RESPONSE_TIMEOUT)
    app.run(debug=True, host=APP_HOST, port=APP_PORT)