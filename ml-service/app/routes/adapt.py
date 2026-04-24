from flask import Blueprint, request, jsonify
from app.engine.adaptive_engine import rank_modules, update_model, get_model_info

bp = Blueprint('adapt', __name__)


@bp.route('/adapt/rank', methods=['POST'])
def rank():
    """
    Rank modules for a user using the adaptive engine.

    Body:
    {
      "modules": [{ "_id": "...", "concepts": [...], "difficulty": "MEDIUM", ... }],
      "conceptMastery": { "variables": 0.8, "functions": 0.3, ... },
      "sessions": { "moduleId": { "status": "completed", "quizScore": 80, "quizAttempts": 2 } },
      "prereqMap": { "moduleId": ["concept1", "concept2"] },
      "epsilon": 0.15
    }

    Returns: { "rankedModuleIds": ["id1", "id2", ...] }
    """
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    modules             = data.get('modules', [])
    concept_mastery_map = data.get('conceptMastery', {})
    session_map         = data.get('sessions', {})
    prereq_map          = data.get('prereqMap', {})
    epsilon             = float(data.get('epsilon', 0.15))

    if not modules:
        return jsonify({'success': False, 'message': 'No modules provided'}), 400

    ranked = rank_modules(
        modules,
        concept_mastery_map,
        session_map,
        prereq_map,
        epsilon=epsilon,
    )

    ranked_ids = [str(m['_id']) for m in ranked]

    return jsonify({
        'success': True,
        'message': 'Modules ranked',
        'data': {
            'rankedModuleIds': ranked_ids,
            'total': len(ranked_ids),
        }
    })


@bp.route('/adapt/train', methods=['POST'])
def train():
    """
    Update the bandit model with new reward observations.

    Body:
    {
      "samples": [
        { "features": [0.8, 0.6, 0.9, 0.2, 0.5, 0.0, 1.0], "reward": 0.85 }
      ]
    }
    """
    data = request.get_json()
    if not data or 'samples' not in data:
        return jsonify({'success': False, 'message': 'samples array required'}), 400

    result = update_model(data['samples'])
    return jsonify({'success': True, 'message': 'Model updated', 'data': result})


@bp.route('/adapt/info', methods=['GET'])
def info():
    """Return model info and feature names."""
    return jsonify({'success': True, 'data': get_model_info()})