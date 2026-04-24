const express = require('express');
const cors = require('cors');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

const TIMEOUT_MS = 5000;
const TMP_DIR = '/tmp/sandbox';
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

app.get('/health', (req, res) => {
  res.json({ success: true, message: 'Sandbox is running' });
});

function cleanTraceback(raw) {
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/^[A-Z][a-zA-Z]*Error:|^[A-Z][a-zA-Z]*Exception:|^[A-Z][a-zA-Z]*Warning:/.test(lines[i])) {
      return lines[i];
    }
  }
  return lines[lines.length - 1] || raw.trim();
}

/**
 * Flexible comparison:
 * - Normalise whitespace and punctuation spacing
 * - For error outputs: compare cleaned error message only
 * - For normal outputs: exact match after normalisation
 *   OR actual contains expected (handles trailing newlines, minor diffs)
 */
function compareOutputs(expected, actual) {
  const norm = s => s.replace(/\s*,\s*/g, ', ').replace(/\s*:\s*/g, ': ')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const expTrim = String(expected).trim();
  const actTrim = actual.trim();
  const expNorm = norm(expTrim);
  const actNorm = norm(actTrim);

  const looksLikeError = /Error|Exception|Traceback/i.test(expTrim);

  if (looksLikeError) {
    const cleanedAct = norm(cleanTraceback(actTrim));
    const cleanedExp = expNorm.replace(/traceback.*?:\s*/i, '').trim();
    return cleanedAct === cleanedExp
      || cleanedAct.includes(cleanedExp)
      || cleanedExp.includes(cleanedAct);
  }

  // Normal: exact norm match or actual contains expected
  return actNorm === expNorm || actNorm.includes(expNorm);
}

/**
 * POST /run
 * Body: {
 *   language:  'python'|'javascript',
 *   code:      string,        — student's function definitions
 *   testCases: [{
 *     input:          string, — e.g. 'add(2, 3)'  (a Python expression to evaluate)
 *     expectedOutput: string,
 *   }]
 * }
 *
 * The sandbox appends `print(<input>)` to the student code so that
 * calling the function and printing its result happens automatically.
 * Students only need to write their function body.
 *
 * Returns: { results: [{input, expectedOutput, actualOutput, passed, error}], allPassed }
 */
app.post('/run', (req, res) => {
  const { language = 'python', code, testCases = [] } = req.body;

  if (!code) return res.status(400).json({ success: false, message: 'No code provided' });

  const id = crypto.randomBytes(6).toString('hex');
  const results = [];

  try {
    for (const tc of testCases) {
      const { input = '', expectedOutput } = tc;
      const fileId = `${id}_${Math.random().toString(36).slice(2)}`;

      let actualOutput = '';
      let errorMsg = null;
      let hasCrash = false;

      try {
        if (language === 'python') {
          const filePath = path.join(TMP_DIR, `${fileId}.py`);
          const fullCode = [
            code,
            '',
            'import sys as _sys',
            'try:',
            `    _result = ${input}`,
            '    print(_result)',
            'except Exception as _e:',
            '    print(type(_e).__name__ + ": " + str(_e))',
          ].join('\n');

          fs.writeFileSync(filePath, fullCode, 'utf8');
          try {
            actualOutput = execSync(`python3 ${filePath}`, {
              timeout: TIMEOUT_MS,
              encoding: 'utf8',
            }).trim();
          } finally {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          }

        } else if (language === 'javascript') {
          const filePath = path.join(TMP_DIR, `${fileId}.js`);
          const fullCode = `${code}\ntry { console.log(${input}); } catch(e) { console.log(e.constructor.name + ': ' + e.message); }`;
          fs.writeFileSync(filePath, fullCode, 'utf8');
          try {
            actualOutput = execSync(`node ${filePath}`, {
              timeout: TIMEOUT_MS,
              encoding: 'utf8',
            }).trim();
          } finally {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          }
        }
      } catch (e) {
        hasCrash = true;
        errorMsg = e.message;
        const raw = (e.stderr?.toString() || e.stdout?.toString() || e.message || '').trim();
        actualOutput = cleanTraceback(raw) || raw;
      }

      const passed = !hasCrash && compareOutputs(expectedOutput, actualOutput);

      results.push({
        input,
        expectedOutput,
        actualOutput: actualOutput.trim(),
        passed,
        error: errorMsg ? cleanTraceback(errorMsg) : null,
      });
    }

    const allPassed = results.length > 0 && results.every(r => r.passed);
    res.json({ success: true, data: { results, allPassed } });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`[SANDBOX] Running on port ${PORT}`));