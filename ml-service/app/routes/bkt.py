from flask import Blueprint, request, jsonify
import threading
from app.engine.bkt import (
    update_knowledge_batch,
    get_knowledge_state,
    predict_pass_probability,
    identify_weak_concepts,
    get_overall_mastery,
    get_model_info,
    is_concept_mastered,
    get_forgetting_report,
)
from app.engine.remediation import analyse_failure, analyse_code_failure, should_warn_before_attempt
from app.engine.excel_export import write_excel, log_bkt_update

bp = Blueprint('bkt', __name__)


# POST /bkt/update
# Update BKT state after a batch of answers
# Body: { userId, answers: [{ concept_id, correct }] }
@bp.route('/bkt/update', methods=['POST'])
def update():
    data = request.get_json()
    if not data or 'userId' not in data or 'answers' not in data:
        return jsonify({'success': False, 'message': 'userId and answers required'}), 400

    user_id = str(data['userId'])
    answers = data['answers']

    state_before = get_knowledge_state(user_id)

    updated_state = update_knowledge_batch(user_id, answers)

    overall = get_overall_mastery(user_id)

    def save_async():
        try:
            for ans in answers:
                concept  = ans.get('concept_id', '')
                correct  = ans.get('correct', False)
                source   = ans.get('source', 'quiz')
                p_before = state_before.get(concept, 0.15)
                p_after  = updated_state.get(concept, p_before)
                log_bkt_update(user_id, concept, correct, p_before, p_after, source)
            write_excel()
        except Exception as e:
            pass  

    threading.Thread(target=save_async, daemon=True).start()

    return jsonify({
        'success': True,
        'message': 'BKT state updated',
        'data': {
            'updatedConcepts': list(updated_state.keys()),
            'knowledgeState':  updated_state,
            'overallMastery':  overall,
        }
    })


# GET /bkt/state/<userId>
@bp.route('/bkt/state/<user_id>', methods=['GET'])
def get_state(user_id):
    state   = get_knowledge_state(user_id)
    overall = get_overall_mastery(user_id)
    return jsonify({
        'success': True,
        'data': {
            'knowledgeState': state,
            'overallMastery': overall,
            'conceptCount':   len(state),
        }
    })


# POST /bkt/predict
# Predict pass probability for a module before attempting
# Body: { userId, moduleConcepts: [...], difficulty }
@bp.route('/bkt/predict', methods=['POST'])
def predict():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    user_id  = str(data.get('userId', ''))
    concepts = data.get('moduleConcepts', [])
    diff     = data.get('difficulty', 'MEDIUM')

    predicted = predict_pass_probability(user_id, concepts, diff)
    weak      = identify_weak_concepts(user_id, concepts, threshold=0.45)
    warning   = should_warn_before_attempt(user_id, concepts, diff)

    return jsonify({
        'success': True,
        'data': {
            'predictedPassProbability': predicted,
            'predictedPassPercent':     round(predicted * 100),
            'warn':                     warning['warn'],
            'weakConcepts':             weak,
            'recommendation':           (
                'You are ready — go for it!' if predicted >= 0.70
                else 'You might struggle — consider reviewing prerequisites first.'
                if predicted >= 0.50
                else 'High difficulty ahead — we recommend completing the suggested remedial module first.'
            ),
        }
    })


# POST /bkt/analyse-failure
# Full failure analysis after a failed quiz
# Body: { userId, moduleConcepts, failedConcepts, quizScore }
@bp.route('/bkt/analyse-failure', methods=['POST'])
def analyse():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    user_id         = str(data.get('userId', ''))
    module_concepts = data.get('moduleConcepts', [])
    failed_concepts = data.get('failedConcepts', [])
    quiz_score      = data.get('quizScore', 0)

    plan = analyse_failure(user_id, module_concepts, failed_concepts, quiz_score)

    return jsonify({
        'success': True,
        'message': 'Failure analysis complete',
        'data':    plan,
    })


# POST /bkt/analyse-code-failure
# ML decision engine: should we remediate after a code failure, and how severely?
# Body: { userId, failedConcepts: [...], passRate: float }
@bp.route('/bkt/analyse-code-failure', methods=['POST'])
def analyse_code():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    user_id         = str(data.get('userId', ''))
    failed_concepts = data.get('failedConcepts', [])
    pass_rate       = float(data.get('passRate', 0.0))

    if not failed_concepts:
        return jsonify({'success': False, 'message': 'failedConcepts required'}), 400

    plan = analyse_code_failure(user_id, failed_concepts, pass_rate)

    return jsonify({
        'success': True,
        'message': 'Code failure analysis complete',
        'data':    plan,
    })


#  GET /bkt/mastery/<userId>/<conceptId>
# Check if a concept is mastered using concept-specific p_mastery threshold
@bp.route('/bkt/mastery/<user_id>/<concept_id>', methods=['GET'])
def concept_mastery(user_id, concept_id):
    result = is_concept_mastered(str(user_id), concept_id)
    return jsonify({
        'success': True,
        'data': result,
    })


#  GET /bkt/forgetting/<userId> 
# Show which concepts have decayed due to inactivity (Ebbinghaus report)
@bp.route('/bkt/forgetting/<user_id>', methods=['GET'])
def forgetting_report(user_id):
    report = get_forgetting_report(str(user_id))
    needs_review = [r for r in report if r['needs_review']]
    return jsonify({
        'success': True,
        'data': {
            'report':       report,
            'needs_review': needs_review,
            'total_decayed': len(report),
        }
    })


#  GET /bkt/info 
@bp.route('/bkt/info', methods=['GET'])
def info():
    return jsonify({'success': True, 'data': get_model_info()})