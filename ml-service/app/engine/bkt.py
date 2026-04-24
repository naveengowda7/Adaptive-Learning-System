"""
Bayesian Knowledge Tracing (BKT) — Extended 6-Parameter Model
==============================================================

Original model: Corbett & Anderson (1994), Carnegie Mellon University.
Used in Carnegie Mellon's Cognitive Tutors and widely cited in
educational ML / Intelligent Tutoring Systems (ITS) literature.

For each concept c and student s, BKT maintains:
  P(L_t)  — probability student has LEARNED the concept at time t

─── Original 4 Parameters (Corbett & Anderson) ───────────────────────────────
  p_init    — prior probability of knowing the concept before any practice
  p_learn   — probability of transitioning unlearned → learned after each attempt
  p_slip    — probability of answering incorrectly DESPITE knowing (careless error)
  p_guess   — probability of answering correctly WITHOUT knowing (lucky guess)

─── Extended Parameters (This Implementation) ────────────────────────────────

  p_forget  — [NEW] Ebbinghaus forgetting rate per day of inactivity
              Based on Ebbinghaus (1885) forgetting curve: memory decays
              exponentially without reinforcement.
              P(L)_decayed = P(L) × e^(−p_forget × days_since_last_attempt)
              Lower value = slower forgetting. EASY concepts decay slower
              (more foundational, reviewed often). HARD concepts decay faster.

  p_mastery — [NEW] Concept-specific mastery threshold
              Standard BKT uses a fixed threshold (e.g. 70%) for all concepts.
              We make this adaptive: harder concepts require a higher p(L)
              before the system considers them truly mastered.
              Prevents students from advancing on a weak foundation.

─── Update Equations (Bayes Theorem) ────────────────────────────────────────
  After correct answer:
    P(L | correct) = P(L) × (1−p_slip) / [P(L)×(1−p_slip) + (1−P(L))×p_guess]

  After incorrect answer:
    P(L | wrong) = P(L) × p_slip / [P(L)×p_slip + (1−P(L))×(1−p_guess)]

  Learning transition (after updating):
    P(L_{t+1}) = P(L_updated) + (1 − P(L_updated)) × p_learn

  Forgetting decay (applied on state load if time has passed):
    P(L)_now = P(L)_last × e^(−p_forget × Δdays)

─── Why 6 Parameters Beat 4 ─────────────────────────────────────────────────
  The original 4-parameter model assumes:
    1. Knowledge, once acquired, is permanent  ← p_forget fixes this
    2. All concepts have the same mastery bar  ← p_mastery fixes this

  Together these make the model more realistic for real learning systems
  where students forget over time and harder concepts need stronger mastery.
"""

import numpy as np
import json
import os
import math
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

PARAMS_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'bkt_params.json')
STATE_DIR   = os.path.join(os.path.dirname(__file__), 'artifacts', 'bkt_states')

os.makedirs(os.path.dirname(PARAMS_PATH), exist_ok=True)
os.makedirs(STATE_DIR, exist_ok=True)


# ─── Extended BKT parameters per difficulty ──────────────────────────────────
#
# p_forget calibration (Ebbinghaus-inspired):
#   EASY   = 0.02 → loses ~2% mastery per day of inactivity (foundational, sticks well)
#   MEDIUM = 0.04 → loses ~4% per day (moderate decay)
#   HARD   = 0.07 → loses ~7% per day (complex concepts fade faster)
#
# p_mastery calibration:
#   EASY   = 0.75 → need 75% confidence to be considered mastered
#   MEDIUM = 0.80 → need 80% confidence
#   HARD   = 0.85 → need 85% confidence (harder concepts need stronger foundation)
#
DEFAULT_PARAMS = {
    'EASY': {
        'p_init':    0.25,
        'p_learn':   0.35,
        'p_slip':    0.10,
        'p_guess':   0.25,
        'p_forget':  0.02,   # NEW — Ebbinghaus forgetting rate
        'p_mastery': 0.75,   # NEW — concept-specific mastery threshold
    },
    'MEDIUM': {
        'p_init':    0.15,
        'p_learn':   0.25,
        'p_slip':    0.12,
        'p_guess':   0.20,
        'p_forget':  0.04,
        'p_mastery': 0.80,
    },
    'HARD': {
        'p_init':    0.08,
        'p_learn':   0.15,
        'p_slip':    0.15,
        'p_guess':   0.15,
        'p_forget':  0.07,
        'p_mastery': 0.85,
    },
}

# Concept → difficulty mapping (aligned with seed data)
CONCEPT_DIFFICULTY = {
    'variables':             'EASY',   'data_types':          'EASY',
    'type_casting':          'EASY',   'conditionals':        'EASY',
    'boolean_logic':         'EASY',   'comparison_operators':'EASY',
    'for_loops':             'EASY',   'while_loops':         'EASY',
    'range':                 'EASY',   'loop_control':        'EASY',
    'lists':                 'MEDIUM', 'indexing':            'EASY',
    'slicing':               'MEDIUM', 'list_methods':        'MEDIUM',
    'list_comprehension':    'MEDIUM', 'dictionaries':        'MEDIUM',
    'dict_methods':          'MEDIUM', 'sets':                'MEDIUM',
    'key_value':             'MEDIUM', 'functions':           'MEDIUM',
    'parameters':            'MEDIUM', 'return_values':       'MEDIUM',
    'scope':                 'MEDIUM', 'default_args':        'MEDIUM',
    'classes':               'HARD',   'objects':             'HARD',
    'methods':               'MEDIUM', 'inheritance':         'HARD',
    'encapsulation':         'HARD',   'exceptions':          'MEDIUM',
    'try_except':            'MEDIUM', 'raise':               'MEDIUM',
    'finally':               'MEDIUM', 'custom_exceptions':   'HARD',
    'file_io':               'MEDIUM', 'context_managers':    'HARD',
    'read_write':            'MEDIUM', 'json':                'MEDIUM',
}


def _get_params(concept_id):
    """Get full 6-parameter BKT params for a concept."""
    if os.path.exists(PARAMS_PATH):
        try:
            with open(PARAMS_PATH) as f:
                all_params = json.load(f)
            if concept_id in all_params:
                p = all_params[concept_id]
                # Back-fill new params if loading old 4-param file
                diff = CONCEPT_DIFFICULTY.get(concept_id, 'MEDIUM')
                p.setdefault('p_forget',  DEFAULT_PARAMS[diff]['p_forget'])
                p.setdefault('p_mastery', DEFAULT_PARAMS[diff]['p_mastery'])
                return p
        except Exception:
            pass
    diff = CONCEPT_DIFFICULTY.get(concept_id, 'MEDIUM')
    return DEFAULT_PARAMS[diff].copy()


def _get_state_path(user_id):
    return os.path.join(STATE_DIR, f'{user_id}.json')


def load_user_state(user_id):
    """
    Load BKT state for a user.
    State format: { concept_id: { p_l, last_seen } }
    Applies Ebbinghaus forgetting decay based on days since last attempt.
    """
    path = _get_state_path(user_id)
    if not os.path.exists(path):
        return {}

    try:
        with open(path) as f:
            raw = json.load(f)
    except Exception:
        return {}

    now     = datetime.now(timezone.utc)
    decayed = {}

    for concept_id, entry in raw.items():
        if isinstance(entry, dict):
            p_l       = entry.get('p_l', 0.15)
            last_seen = entry.get('last_seen', None)
        else:
            p_l       = float(entry)
            last_seen = None

        # Apply Ebbinghaus forgetting decay 
        # P(L)_now = P(L)_stored × e^(−p_forget × days_elapsed)
        if last_seen:
            try:
                last_dt   = datetime.fromisoformat(last_seen)
                if last_dt.tzinfo is None:
                    last_dt = last_dt.replace(tzinfo=timezone.utc)
                days_elapsed = (now - last_dt).total_seconds() / 86400.0
                params       = _get_params(concept_id)
                p_forget     = params['p_forget']

                if days_elapsed > 0.1:  # only decay after ~2.4 hours
                    p_l_decayed = p_l * math.exp(-p_forget * days_elapsed)
                    p_l_decayed = float(np.clip(p_l_decayed, 0.0, 1.0))

                    if days_elapsed > 1:
                        logger.debug(
                            f'[FORGET] {concept_id}: p(L) {p_l:.3f} → {p_l_decayed:.3f} '
                            f'after {days_elapsed:.1f} days (p_forget={p_forget})'
                        )
                    p_l = p_l_decayed
            except Exception as e:
                logger.warning(f'Forgetting decay failed for {concept_id}: {e}')

        decayed[concept_id] = round(p_l, 4)

    return decayed


def save_user_state(user_id, state):
    """
    Persist BKT state with timestamps for forgetting decay.
    state: flat dict { concept_id: p_l_float }
    Saves as: { concept_id: { p_l, last_seen } }
    """
    now = datetime.now(timezone.utc).isoformat()
    enriched = {}

    for concept_id, p_l in state.items():
        enriched[concept_id] = {
            'p_l':       round(float(p_l), 4),
            'last_seen': now,
        }

    try:
        with open(_get_state_path(user_id), 'w') as f:
            json.dump(enriched, f, indent=2)
    except Exception as e:
        logger.warning(f'Could not save BKT state for {user_id}: {e}')


def update_knowledge(user_id, concept_id, correct):
    """
    Update P(L) for a single concept after one answer.
    Returns the new P(L).
    """
    state  = load_user_state(user_id)
    params = _get_params(concept_id)

    p_l     = state.get(concept_id, params['p_init'])
    p_learn = params['p_learn']
    p_slip  = params['p_slip']
    p_guess = params['p_guess']

    # Step 1 — Bayesian update given evidence
    if correct:
        num = p_l * (1 - p_slip)
        den = num + (1 - p_l) * p_guess
    else:
        num = p_l * p_slip
        den = num + (1 - p_l) * (1 - p_guess)

    p_l_given = num / den if den > 0 else p_l

    # Step 2 — Learning transition
    p_l_new = float(np.clip(
        p_l_given + (1 - p_l_given) * p_learn,
        0.0, 1.0
    ))

    state[concept_id] = round(p_l_new, 4)
    save_user_state(user_id, state)
    return p_l_new


def update_knowledge_batch(user_id, answers):
    """
    Update multiple concepts at once.
    answers: [{ concept_id, correct }]
    Returns updated flat state dict.
    """
    state = load_user_state(user_id)

    for ans in answers:
        concept_id = ans['concept_id']
        correct    = ans['correct']
        source     = ans.get('source', 'quiz')  # 'quiz' | 'code' | 'dialogue'
        params     = _get_params(concept_id)

        p_l     = state.get(concept_id, params['p_init'])
        p_learn = params['p_learn']
        p_slip  = params['p_slip']
        p_guess = params['p_guess']

        # Dialogue is a softer signal — apply 0.7x learning rate
        # (student showed understanding through conversation, not a formal test)
        if source == 'dialogue':
            p_learn = p_learn * 0.7

        if correct:
            num = p_l * (1 - p_slip)
            den = num + (1 - p_l) * p_guess
        else:
            num = p_l * p_slip
            den = num + (1 - p_l) * (1 - p_guess)

        p_l_given = num / den if den > 0 else p_l
        p_l_new   = float(np.clip(
            p_l_given + (1 - p_l_given) * p_learn,
            0.0, 1.0
        ))
        state[concept_id] = round(p_l_new, 4)

    save_user_state(user_id, state)
    return state


def get_knowledge_state(user_id):
    """Return full knowledge state (with forgetting applied)."""
    return load_user_state(user_id)


def is_concept_mastered(user_id, concept_id):
    """
    Check if a concept is mastered using the concept-specific p_mastery threshold.
    EASY concepts: mastered at p(L) >= 0.75
    MEDIUM: >= 0.80
    HARD: >= 0.85
    """
    state     = load_user_state(user_id)
    params    = _get_params(concept_id)
    p_l       = state.get(concept_id, params['p_init'])
    threshold = params['p_mastery']
    return {
        'mastered':   p_l >= threshold,
        'p_l':        round(p_l, 4),
        'threshold':  threshold,
        'gap':        round(max(0, threshold - p_l), 4),
        'difficulty': CONCEPT_DIFFICULTY.get(concept_id, 'MEDIUM'),
    }


def predict_pass_probability(user_id, module_concepts, difficulty='MEDIUM'):
    """
    Predict probability a student passes a module (score ≥ 70%).
    Uses decayed p(L) — so a student who hasn't practised recently
    will show a lower predicted probability.
    """
    state = load_user_state(user_id)

    p_corrects = []
    for concept in module_concepts:
        params    = _get_params(concept)
        p_l       = state.get(concept, params['p_init'])
        p_correct = p_l * (1 - params['p_slip']) + (1 - p_l) * params['p_guess']
        p_corrects.append(p_correct)

    if not p_corrects:
        return 0.5

    return round(float(np.mean(p_corrects)), 4)


def identify_weak_concepts(user_id, module_concepts, threshold=None):
    """
    Identify which concepts are below their mastery threshold.
    If threshold=None, uses concept-specific p_mastery (the new parameter).
    If threshold is given, uses that fixed value (backward compat).
    Returns list sorted by gap (worst first).
    """
    state = load_user_state(user_id)
    weak  = []

    for concept in module_concepts:
        params     = _get_params(concept)
        p_l        = state.get(concept, params['p_init'])
        cutoff     = threshold if threshold is not None else params['p_mastery']

        if p_l < cutoff:
            weak.append({
                'concept_id': concept,
                'p_learned':  round(p_l, 4),
                'threshold':  cutoff,
                'gap':        round(cutoff - p_l, 4),
                'difficulty': CONCEPT_DIFFICULTY.get(concept, 'MEDIUM'),
            })

    weak.sort(key=lambda x: x['gap'], reverse=True)
    return weak


def get_overall_mastery(user_id):
    """
    Compute overall mastery as mean p(L) across all tracked concepts.
    Uses forgetting-decayed values.
    """
    state = load_user_state(user_id)
    if not state:
        return 0.0
    return round(float(np.mean(list(state.values()))), 4)


def get_forgetting_report(user_id):
    """
    Show which concepts have decayed significantly since last practice.
    Useful for spaced repetition recommendations.
    Returns list of concepts that need review.
    """
    path = _get_state_path(user_id)
    if not os.path.exists(path):
        return []

    try:
        with open(path) as f:
            raw = json.load(f)
    except Exception:
        return []

    now    = datetime.now(timezone.utc)
    report = []

    for concept_id, entry in raw.items():
        if not isinstance(entry, dict):
            continue

        p_l_stored = entry.get('p_l', 0.15)
        last_seen  = entry.get('last_seen')
        if not last_seen:
            continue

        last_dt = datetime.fromisoformat(last_seen)
        if last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)

        days_elapsed = (now - last_dt).total_seconds() / 86400.0
        params       = _get_params(concept_id)
        p_l_now      = p_l_stored * math.exp(-params['p_forget'] * days_elapsed)
        p_l_now      = float(np.clip(p_l_now, 0.0, 1.0))
        decay_amount = p_l_stored - p_l_now

        if decay_amount > 0.05: 
            report.append({
                'concept_id':   concept_id,
                'p_l_original': round(p_l_stored, 4),
                'p_l_now':      round(p_l_now, 4),
                'decay':        round(decay_amount, 4),
                'days_elapsed': round(days_elapsed, 1),
                'needs_review': decay_amount > 0.15,
            })

    report.sort(key=lambda x: x['decay'], reverse=True)
    return report


def get_model_info():
    return {
        'model':       'Extended Bayesian Knowledge Tracing (BKT)',
        'reference':   'Corbett & Anderson (1994) + Ebbinghaus (1885)',
        'parameters':  {
            'original': ['p_init', 'p_learn', 'p_slip', 'p_guess'],
            'extended': ['p_forget (Ebbinghaus decay)', 'p_mastery (adaptive threshold)'],
        },
        'concepts':    len(CONCEPT_DIFFICULTY),
        'description': (
            'Extended 6-parameter BKT. Original 4 parameters from Corbett & Anderson (1994) '
            'model knowledge acquisition with slip and guess probabilities. '
            'p_forget adds Ebbinghaus exponential forgetting decay — knowledge fades '
            'over time without reinforcement. '
            'p_mastery adds concept-specific mastery thresholds — harder concepts '
            'require higher demonstrated knowledge before being considered mastered.'
        ),
    }