"""
Auto Excel Export
=================
Saves all BKT training data to Excel after every BKT update.
Files are saved to /app/exports/ inside the ml-service container,
which is volume-mounted to ./ml-service/exports/ on the host machine.

Sheets:
  1. bkt_states     — current p(L) per student per concept
  2. bkt_history    — append-only log of every BKT update
  3. student_summary — overall mastery per student
  4. forgetting_log — concepts that have decayed
"""

import os
import json
import math
import logging
from datetime import datetime, timezone

try:
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.utils import get_column_letter
except ImportError:
    openpyxl = None

logger = logging.getLogger(__name__)

EXPORT_DIR   = os.environ.get('EXPORT_DIR', '/app/exports')
HISTORY_FILE = os.path.join(EXPORT_DIR, 'bkt_history.json')
STATE_DIR    = os.path.join(os.path.dirname(__file__), 'artifacts', 'bkt_states')

os.makedirs(EXPORT_DIR, exist_ok=True)


def log_bkt_update(user_id, concept_id, correct, p_l_before, p_l_after, source='quiz'):
    """Append one row to the history JSON log."""
    entry = {
        'timestamp':   datetime.now(timezone.utc).isoformat(),
        'user_id':     str(user_id),
        'concept_id':  concept_id,
        'correct':     correct,
        'source':      source,
        'p_l_before':  round(p_l_before, 4),
        'p_l_after':   round(p_l_after,  4),
        'delta':       round(p_l_after - p_l_before, 4),
    }

    # Load existing history
    history = []
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE) as f:
                history = json.load(f)
        except Exception:
            history = []

    history.append(entry)

    # Save updated history
    try:
        with open(HISTORY_FILE, 'w') as f:
            json.dump(history, f, indent=2)
    except Exception as e:
        logger.warning(f'Could not save BKT history: {e}')


def write_excel():
    """
    Write the full Excel workbook from current state + history.
    Called after every BKT batch update.
    """
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter
    except ImportError:
        logger.warning('[EXCEL] openpyxl not installed — skipping Excel export')
        return

    wb = openpyxl.Workbook()

    header_font   = Font(bold=True, color='FFFFFF', size=10)
    header_fill   = PatternFill(start_color='1a1a2e', end_color='1a1a2e', fill_type='solid')
    accent_fill   = PatternFill(start_color='5c6bff', end_color='5c6bff', fill_type='solid')
    green_fill    = PatternFill(start_color='39d98a', end_color='39d98a', fill_type='solid')
    amber_fill    = PatternFill(start_color='ffb547', end_color='ffb547', fill_type='solid')
    red_fill      = PatternFill(start_color='ff5c5c', end_color='ff5c5c', fill_type='solid')
    center_align  = Alignment(horizontal='center')

    def write_header(ws, headers):
        ws.append(headers)
        for cell in ws[1]:
            cell.font      = Font(bold=True, color='FFFFFF', size=10)
            cell.fill      = PatternFill(start_color='2d2d44', end_color='2d2d44', fill_type='solid')
            cell.alignment = center_align

    def auto_width(ws):
        for col in ws.columns:
            max_len = max((len(str(cell.value or '')) for cell in col), default=10)
            ws.column_dimensions[get_column_letter(col[0].column)].width = min(max_len + 4, 40)

    ws1 = wb.active
    ws1.title = 'BKT States'
    write_header(ws1, ['User ID', 'Concept', 'p(L)', 'Mastery %', 'Level', 'Last Seen'])

    all_states = _load_all_states()
    for user_id, state in all_states.items():
        for concept, entry in state.items():
            p_l       = entry.get('p_l', entry) if isinstance(entry, dict) else float(entry)
            last_seen = entry.get('last_seen', '') if isinstance(entry, dict) else ''
            pct       = round(p_l * 100)
            level     = 'Mastered' if p_l >= 0.75 else 'Learning' if p_l >= 0.45 else 'Weak'
            row = [user_id, concept, round(p_l, 4), f'{pct}%', level, last_seen]
            ws1.append(row)
            level_cell = ws1.cell(row=ws1.max_row, column=5)
            if level == 'Mastered':
                level_cell.fill = PatternFill(start_color='1a4d35', end_color='1a4d35', fill_type='solid')
                level_cell.font = Font(color='39d98a', bold=True)
            elif level == 'Learning':
                level_cell.fill = PatternFill(start_color='4d3a0a', end_color='4d3a0a', fill_type='solid')
                level_cell.font = Font(color='ffb547', bold=True)
            else:
                level_cell.fill = PatternFill(start_color='4d1a1a', end_color='4d1a1a', fill_type='solid')
                level_cell.font = Font(color='ff5c5c', bold=True)
    auto_width(ws1)

    ws2 = wb.create_sheet('BKT History')
    write_header(ws2, ['Timestamp', 'User ID', 'Concept', 'Correct', 'Source', 'p(L) Before', 'p(L) After', 'Delta'])

    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE) as f:
                history = json.load(f)
            for h in history:
                ws2.append([
                    h.get('timestamp', ''),
                    h.get('user_id',   ''),
                    h.get('concept_id',''),
                    '✓' if h.get('correct') else '✗',
                    h.get('source',    'quiz'),
                    h.get('p_l_before', 0),
                    h.get('p_l_after',  0),
                    h.get('delta',      0),
                ])
        except Exception as e:
            logger.warning(f'[EXCEL] Could not load history: {e}')
    auto_width(ws2)

    ws3 = wb.create_sheet('Student Summary')
    write_header(ws3, ['User ID', 'Concepts Tracked', 'Avg p(L)', 'Overall Mastery %',
                        'Mastered (≥75%)', 'Learning (45-74%)', 'Weak (<45%)', 'Last Active'])

    for user_id, state in all_states.items():
        if not state:
            continue
        p_ls      = []
        last_seen = ''
        for concept, entry in state.items():
            p_l = entry.get('p_l', entry) if isinstance(entry, dict) else float(entry)
            p_ls.append(p_l)
            ls  = entry.get('last_seen', '') if isinstance(entry, dict) else ''
            if ls > last_seen:
                last_seen = ls

        if not p_ls:
            continue

        avg       = sum(p_ls) / len(p_ls)
        mastered  = sum(1 for p in p_ls if p >= 0.75)
        learning  = sum(1 for p in p_ls if 0.45 <= p < 0.75)
        weak      = sum(1 for p in p_ls if p < 0.45)

        ws3.append([
            user_id,
            len(p_ls),
            round(avg, 4),
            f'{round(avg * 100)}%',
            mastered,
            learning,
            weak,
            last_seen,
        ])
    auto_width(ws3)

    ws4 = wb.create_sheet('Forgetting Log')
    write_header(ws4, ['User ID', 'Concept', 'p(L) Original', 'p(L) Now',
                        'Decay %', 'Days Elapsed', 'Needs Review'])

    now = datetime.now(timezone.utc)
    for user_id, state in all_states.items():
        for concept, entry in state.items():
            if not isinstance(entry, dict):
                continue
            p_l_stored = entry.get('p_l', 0.15)
            last_seen  = entry.get('last_seen')
            if not last_seen:
                continue
            try:
                last_dt      = datetime.fromisoformat(last_seen)
                if last_dt.tzinfo is None:
                    last_dt = last_dt.replace(tzinfo=timezone.utc)
                days_elapsed = (now - last_dt).total_seconds() / 86400.0
                p_forget     = 0.04  # default medium
                p_l_now      = p_l_stored * math.exp(-p_forget * days_elapsed)
                decay_amount = p_l_stored - p_l_now
                if decay_amount > 0.03:
                    ws4.append([
                        user_id,
                        concept,
                        round(p_l_stored, 4),
                        round(p_l_now,    4),
                        f'{round(decay_amount * 100, 1)}%',
                        round(days_elapsed, 1),
                        'YES' if decay_amount > 0.15 else 'monitor',
                    ])
            except Exception:
                continue
    auto_width(ws4)

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    filename  = os.path.join(EXPORT_DIR, f'bkt_training_data_{timestamp}.xlsx')
    latest    = os.path.join(EXPORT_DIR, 'bkt_training_data_latest.xlsx')

    try:
        wb.save(filename)
        wb.save(latest)
        logger.info(f'[EXCEL] Saved: {filename}')
    except Exception as e:
        logger.warning(f'[EXCEL] Could not save workbook: {e}')


def _load_all_states():
    states = {}
    if not os.path.exists(STATE_DIR):
        return states
    for fname in os.listdir(STATE_DIR):
        if not fname.endswith('.json'):
            continue
        user_id = fname[:-5]
        try:
            with open(os.path.join(STATE_DIR, fname)) as f:
                states[user_id] = json.load(f)
        except Exception:
            pass
    return states