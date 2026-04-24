import api from './index';

export const progressApi = {
  getPath: () => api.get('/progress/path'),
  regeneratePath: () => api.post('/progress/path/regenerate'),
  startSession: (moduleId) => api.post('/progress/session/start', { moduleId }),
  submitQuiz: (moduleId, answers) => api.post('/progress/quiz/submit', { moduleId, answers }),
  submitCode: (moduleId, results, depth = 1) => api.post('/progress/code/submit', { moduleId, results, depth }),
  getMastery: () => api.get('/progress/mastery'),
};