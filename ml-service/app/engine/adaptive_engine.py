"""
Adaptive Engine — Phase 5
Uses an epsilon-greedy multi-armed bandit to rank modules for a given user.

Features per module-user pair:
  - concept_mastery_avg   : avg EMA mastery score for module's concepts (0-1)
  - concept_mastery_min   : min mastery across concepts (weakest link)
  - quiz_score_norm       : last quiz score normalised 0-1 (0 if never attempted)
  - attempts              : number of times module was attempted
  - difficulty_enc        : EASY=0, MEDIUM=0.5, HARD=1
  - is_completed          : 1 if completed, 0 otherwise
  - prereq_mastery_avg    : avg mastery of prerequisite concepts

The bandit selects the module with the highest predicted reward with probability
(1 - epsilon), or a random un-completed module with probability epsilon.

Reward signal: quiz_score * (1 - is_completed) — high score on unseen module.
"""

import numpy as np
from sklearn.linear_model import SGDRegressor
from sklearn.preprocessing import StandardScaler
import joblib
import os
import logging

logger = logging.getLogger(__name__)

DIFFICULTY_ENC = {'EASY': 0.0, 'MEDIUM': 0.5, 'HARD': 1.0}
MODEL_PATH  = os.path.join(os.path.dirname(__file__), 'artifacts', 'bandit_model.pkl')
SCALER_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'bandit_scaler.pkl')

os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)


def _load_or_create_model():
    if os.path.exists(MODEL_PATH) and os.path.exists(SCALER_PATH):
        try:
            model  = joblib.load(MODEL_PATH)
            scaler = joblib.load(SCALER_PATH)
            return model, scaler
        except Exception as e:
            logger.warning(f"Could not load model: {e}. Creating fresh.")
    model  = SGDRegressor(learning_rate='adaptive', eta0=0.01, max_iter=1000, random_state=42)
    scaler = StandardScaler()
    return model, scaler


def _save_model(model, scaler):
    try:
        joblib.dump(model, MODEL_PATH)
        joblib.dump(scaler, SCALER_PATH)
    except Exception as e:
        logger.warning(f"Could not save model: {e}")


def _build_features(module, concept_mastery_map, session_map, prereq_map):
    """Build feature vector for a single module."""
    concepts     = module.get('concepts', [])
    difficulty   = module.get('difficulty', 'MEDIUM')
    module_id    = str(module.get('_id', ''))

    # Concept mastery
    masteries = [concept_mastery_map.get(c, 0.0) for c in concepts]
    mastery_avg = float(np.mean(masteries)) if masteries else 0.0
    mastery_min = float(np.min(masteries)) if masteries else 0.0

    # Session info
    session      = session_map.get(module_id, {})
    quiz_score   = session.get('quizScore', 0) or 0
    quiz_norm    = quiz_score / 100.0
    attempts     = session.get('quizAttempts', 0) or 0
    is_completed = 1.0 if session.get('status') == 'completed' else 0.0

    # Prerequisite mastery
    prereqs         = prereq_map.get(module_id, [])
    prereq_masteries = [concept_mastery_map.get(c, 0.0) for c in prereqs]
    prereq_avg      = float(np.mean(prereq_masteries)) if prereq_masteries else 1.0

    diff_enc = DIFFICULTY_ENC.get(difficulty, 0.5)

    return np.array([
        mastery_avg,
        mastery_min,
        quiz_norm,
        min(attempts / 5.0, 1.0), 
        diff_enc,
        is_completed,
        prereq_avg,
    ], dtype=np.float32)


def rank_modules(modules, concept_mastery_map, session_map, prereq_map, epsilon=0.15):
    """
    Rank modules using epsilon-greedy bandit.
    Returns list of module dicts sorted by predicted reward (best first).
    Completed modules are pushed to the end.
    """
    if not modules:
        return []

    model, scaler = _load_or_create_model()

    feature_matrix = []
    for mod in modules:
        feat = _build_features(mod, concept_mastery_map, session_map, prereq_map)
        feature_matrix.append(feat)

    X = np.array(feature_matrix)

    model_fitted  = hasattr(model, 'coef_')
    scaler_fitted = hasattr(scaler, 'mean_')

    if scaler_fitted:
        X_scaled = scaler.transform(X)
    else:
        X_scaled = X

    if model_fitted:
        scores = model.predict(X_scaled)
    else:
        # Cold start — score purely by: prereq_avg * (1 - is_completed) * (1 - mastery_avg) + difficulty_weight
        scores = np.array([
            feat[6] * (1 - feat[5]) * (1 - feat[0]) + (1 - feat[4]) * 0.3
            for feat in feature_matrix
        ])

    # Epsilon-greedy: with prob epsilon, shuffle incomplete modules randomly
    incomplete_indices = [i for i, mod in enumerate(modules)
                         if session_map.get(str(mod.get('_id','')), {}).get('status') != 'completed']
    completed_indices  = [i for i, mod in enumerate(modules)
                         if session_map.get(str(mod.get('_id','')), {}).get('status') == 'completed']

    if incomplete_indices and np.random.random() < epsilon:
        np.random.shuffle(incomplete_indices)
        ordered = incomplete_indices + completed_indices
    else:
        # Sort by score descending, completed last
        incomplete_sorted = sorted(incomplete_indices, key=lambda i: scores[i], reverse=True)
        ordered = incomplete_sorted + completed_indices

    return [modules[i] for i in ordered]


def update_model(training_samples):
    """
    Online learning — update the bandit model with new observations.
    training_samples: list of dicts with keys:
      features (list[float]), reward (float)
    """
    if not training_samples:
        return {'updated': False, 'reason': 'No samples provided'}

    model, scaler = _load_or_create_model()

    X = np.array([s['features'] for s in training_samples], dtype=np.float32)
    y = np.array([s['reward']   for s in training_samples], dtype=np.float32)

    scaler_fitted = hasattr(scaler, 'mean_')
    if not scaler_fitted:
        scaler.fit(X)

    X_scaled = scaler.transform(X)

    model.partial_fit(X_scaled, y)
    _save_model(model, scaler)

    return {
        'updated':       True,
        'samples_used':  len(training_samples),
        'model_fitted':  hasattr(model, 'coef_'),
    }


def get_model_info():
    model, scaler = _load_or_create_model()
    return {
        'model_fitted':   hasattr(model, 'coef_'),
        'scaler_fitted':  hasattr(scaler, 'mean_'),
        'model_path':     MODEL_PATH,
        'feature_names': [
            'concept_mastery_avg',
            'concept_mastery_min',
            'quiz_score_norm',
            'attempts_norm',
            'difficulty_enc',
            'is_completed',
            'prereq_mastery_avg',
        ],
    }