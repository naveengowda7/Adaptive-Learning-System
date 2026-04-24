"""
Remediation Engine
==================
When a student fails a module (score < 70%), this engine:
1. Identifies which concepts they got wrong
2. Uses BKT to find which of those concepts are genuinely weak (P(L) < threshold)
3. Traces back to ROOT CAUSE concepts (prerequisite weaknesses causing downstream failure)
4. Returns a remediation plan — what to teach, in what order, before retrying
"""

import logging
from app.engine.bkt import (
    identify_weak_concepts,
    get_knowledge_state,
    predict_pass_probability,
)

logger = logging.getLogger(__name__)

CONCEPT_PREREQUISITES = {
    'variables':            [],
    'data_types':           ['variables'],
    'type_casting':         ['variables', 'data_types'],
    'conditionals':         ['variables', 'boolean_logic'],
    'boolean_logic':        ['variables'],
    'comparison_operators': ['variables', 'boolean_logic'],
    'for_loops':            ['variables', 'range'],
    'while_loops':          ['variables', 'conditionals'],
    'range':                ['variables'],
    'loop_control':         ['for_loops', 'while_loops'],
    'lists':                ['variables', 'for_loops'],
    'indexing':             ['lists'],
    'slicing':              ['lists', 'indexing'],
    'list_methods':         ['lists'],
    'list_comprehension':   ['lists', 'for_loops'],
    'dictionaries':         ['variables', 'lists'],
    'dict_methods':         ['dictionaries'],
    'sets':                 ['lists', 'dictionaries'],
    'key_value':            ['dictionaries'],
    'functions':            ['variables', 'conditionals', 'for_loops'],
    'parameters':           ['functions'],
    'return_values':        ['functions'],
    'scope':                ['functions', 'variables'],
    'default_args':         ['functions', 'parameters'],
    'classes':              ['functions', 'scope'],
    'objects':              ['classes'],
    'methods':              ['classes', 'functions'],
    'inheritance':          ['classes', 'objects'],
    'encapsulation':        ['classes', 'objects'],
    'exceptions':           ['conditionals', 'functions'],
    'try_except':           ['exceptions'],
    'raise':                ['exceptions'],
    'finally':              ['try_except'],
    'custom_exceptions':    ['classes', 'exceptions'],
    'file_io':              ['functions', 'variables'],
    'context_managers':     ['file_io', 'classes'],
    'read_write':           ['file_io'],
    'json':                 ['dictionaries', 'file_io'],
}


def _trace_root_causes(weak_concepts, knowledge_state, threshold=0.50, depth=0, visited=None):
    """
    Recursively trace prerequisite chain to find ROOT CAUSE concepts.
    A root cause is a weak concept whose prerequisites are all strong.
    """
    if visited is None:
        visited = set()
    if depth > 4:  
        return weak_concepts

    root_causes = []
    for concept in weak_concepts:
        if concept in visited:
            continue
        visited.add(concept)

        prereqs      = CONCEPT_PREREQUISITES.get(concept, [])
        weak_prereqs = [p for p in prereqs if knowledge_state.get(p, 0.15) < threshold]

        if not weak_prereqs:
            root_causes.append(concept)
        else:
            deeper = _trace_root_causes(weak_prereqs, knowledge_state, threshold, depth + 1, visited)
            root_causes.extend(deeper)

    seen = set()
    unique = []
    for c in root_causes:
        if c not in seen:
            seen.add(c)
            unique.append(c)
    return unique


def analyse_failure(user_id, module_concepts, failed_concepts, quiz_score):
    """
    Full failure analysis after a failed quiz.
    
    Returns remediation plan:
    {
        needs_remediation: bool,
        failed_concepts: [...],
        weak_concepts: [...],        # BKT says genuinely weak
        root_causes: [...],          # prerequisite trace
        remediation_concepts: [...], # what to teach (root causes first)
        predicted_retry_prob: float, # predicted pass prob AFTER remediation
        severity: 'mild'|'moderate'|'severe'
    }
    """
    if quiz_score >= 70:
        return { 'needs_remediation': False }

    knowledge_state = get_knowledge_state(user_id)

    # Step 1 — which module concepts are genuinely weak per BKT
    # threshold=None uses concept-specific p_mastery (EASY=0.75, MEDIUM=0.80, HARD=0.85)
    weak = identify_weak_concepts(user_id, module_concepts, threshold=None)
    weak_ids = [w['concept_id'] for w in weak]

    # Also include failed concepts that might be above threshold (fresh failures)
    all_weak = list(set(weak_ids + failed_concepts))

    # Step 2 — trace root causes
    root_causes = _trace_root_causes(all_weak, knowledge_state, threshold=0.50)

    # Step 3 — build remediation sequence
    # Root causes first (must learn these before the module's direct concepts)
    direct_weak    = [c for c in all_weak if c not in root_causes]
    remediation_seq = root_causes + direct_weak

    # Step 4 — predict pass probability after remediation
    # Simulate: assume remediation brings root cause concepts to 0.70
    simulated_state = knowledge_state.copy()
    for c in root_causes:
        simulated_state[c] = 0.70

    predicted_after = predict_pass_probability_with_state(
        simulated_state, module_concepts
    )

    # Step 5 — severity
    gap = 70 - quiz_score
    if gap <= 15:
        severity = 'mild'
    elif gap <= 35:
        severity = 'moderate'
    else:
        severity = 'severe'

    return {
        'needs_remediation':   len(remediation_seq) > 0,
        'failed_concepts':     failed_concepts,
        'weak_concepts':       weak,
        'root_causes':         root_causes,
        'remediation_concepts': remediation_seq,
        'predicted_retry_prob': predicted_after,
        'severity':            severity,
        'quiz_score':          quiz_score,
    }


def predict_pass_probability_with_state(knowledge_state, module_concepts):
    """Predict pass probability using a given (possibly simulated) state."""
    from app.engine.bkt import _get_params
    p_corrects = []
    for concept in module_concepts:
        params    = _get_params(concept)
        p_l       = knowledge_state.get(concept, params['p_init'])
        p_correct = p_l * (1 - params['p_slip']) + (1 - p_l) * params['p_guess']
        p_corrects.append(p_correct)
    if not p_corrects:
        return 0.5
    return round(float(sum(p_corrects) / len(p_corrects)), 4)


def should_warn_before_attempt(user_id, module_concepts, difficulty='MEDIUM'):
    """
    Check if student should be warned before attempting a module.
    Returns { warn: bool, predicted_prob: float, weak_prereqs: [...] }
    """
    from app.engine.bkt import predict_pass_probability, identify_weak_concepts
    predicted = predict_pass_probability(user_id, module_concepts, difficulty)
    weak      = identify_weak_concepts(user_id, module_concepts, threshold=None)

    return {
        'warn':           predicted < 0.55,
        'predicted_prob': predicted,
        'weak_prereqs':   weak,
    }


def analyse_code_failure(user_id, failed_concepts, pass_rate):
    """
    ML-driven decision engine for code failures.

    pass_rate: float 0.0–1.0 (fraction of tests passed)

    Returns:
    {
        needs_remediation: bool,
        remediation_type: 'none' | 'hint' | 'practice' | 'rebuild',
        severity: 'none' | 'mild' | 'moderate' | 'severe',
        avg_knowledge:  float,    # mean BKT p(L) across failed concepts
        weak_concepts:  [...],
        reasoning:      str       # human-readable explanation of the decision
    }
    """
    knowledge_state = get_knowledge_state(user_id)

    # Get BKT p(L) for each failed concept
    knowledge_levels = []
    for concept in failed_concepts:
        from app.engine.bkt import _get_params
        params = _get_params(concept)
        p_l = knowledge_state.get(concept, params['p_init'])
        knowledge_levels.append(p_l)

    avg_knowledge = float(sum(knowledge_levels) / len(knowledge_levels)) if knowledge_levels else 0.15

    # Weak concepts = those below 0.50 mastery
    weak = identify_weak_concepts(user_id, failed_concepts, threshold=0.50)

    #  Decision logic 
    # Axis 1: How much do they know? (BKT p(L))
    # Axis 2: How badly did they fail? (pass_rate)

    if avg_knowledge > 0.60 and pass_rate > 0.50:
        # They know the concept well and nearly passed — syntax slip or small mistake
        # Don't remediate — they'll get it on retry
        return {
            'needs_remediation': False,
            'remediation_type':  'none',
            'severity':          'none',
            'avg_knowledge':     round(avg_knowledge, 4),
            'weak_concepts':     weak,
            'reasoning':         (
                f'BKT shows strong knowledge (p(L)={avg_knowledge:.2f}) and {round(pass_rate*100)}% tests '
                f'passed — likely a small syntax slip, not a knowledge gap. No remediation needed.'
            ),
        }

    elif avg_knowledge > 0.50 and pass_rate > 0.30:
        # They have partial knowledge and got some tests right — targeted practice
        return {
            'needs_remediation': True,
            'remediation_type':  'practice',
            'severity':          'mild',
            'avg_knowledge':     round(avg_knowledge, 4),
            'weak_concepts':     weak,
            'reasoning':         (
                f'BKT shows partial knowledge (p(L)={avg_knowledge:.2f}) with {round(pass_rate*100)}% tests '
                f'passed — student understands the concept but needs more coding practice.'
            ),
        }

    elif avg_knowledge > 0.30:
        # Moderate gap — needs explanation + practice
        return {
            'needs_remediation': True,
            'remediation_type':  'practice',
            'severity':          'moderate',
            'avg_knowledge':     round(avg_knowledge, 4),
            'weak_concepts':     weak,
            'reasoning':         (
                f'BKT shows moderate knowledge gap (p(L)={avg_knowledge:.2f}) with {round(pass_rate*100)}% tests '
                f'passed — needs targeted explanation and coding practice to solidify understanding.'
            ),
        }

    else:
        # Severe gap — they don't understand the concept at all
        return {
            'needs_remediation': True,
            'remediation_type':  'rebuild',
            'severity':          'severe',
            'avg_knowledge':     round(avg_knowledge, 4),
            'weak_concepts':     weak,
            'reasoning':         (
                f'BKT shows very low knowledge (p(L)={avg_knowledge:.2f}) with only {round(pass_rate*100)}% tests '
                f'passed — student needs a full rebuild of this concept from scratch.'
            ),
        }