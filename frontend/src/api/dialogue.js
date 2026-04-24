import api from './index';

export const dialogueApi = {
  start: (moduleId) => api.post('/dialogue/start', { moduleId }),
  sendMessage: (moduleId, userMessage, history, exchangeCount) =>
    api.post('/dialogue/message', { moduleId, userMessage, history, exchangeCount }),
  getCheckpoint: (moduleId, dialogueHistory) => api.post('/dialogue/checkpoint', { moduleId, dialogueHistory }),
  submitCheckpoint: (moduleId, answers) => api.post('/dialogue/quiz/submit', { moduleId, answers }),
};