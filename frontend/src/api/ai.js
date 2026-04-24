import api from './index';

export const aiApi = {
  getStatus: () => api.get('/ai/status'),
  generateQuiz: (moduleId, concept, difficulty, count) =>
    api.post('/ai/quiz/generate', { moduleId, concept, difficulty, count }),
  generateContent: (moduleId, concept, difficulty) =>
    api.post('/ai/content/generate', { moduleId, concept, difficulty }),
  generateCoding: (moduleId, concept, difficulty) =>
    api.post('/ai/coding/generate', { moduleId, concept, difficulty }),
  generateModule: (concept, difficulty, pedagogyType) =>
    api.post('/ai/module/generate', { concept, difficulty, pedagogyType }),
};

const SANDBOX_URL = process.env.REACT_APP_SANDBOX_URL || 'http://localhost:5101';

export const sandboxApi = {
  run: (language, code, testCases) =>
    fetch(`${SANDBOX_URL}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, code, testCases }),
    }).then(r => r.json()),
};