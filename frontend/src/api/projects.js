import api from './index';

export const projectApi = {
  list: () => api.get('/projects'),
  get: (id) => api.get(`/projects/${id}`),
  start: (id) => api.post(`/projects/${id}/start`),
  runStep: (id, stepNum, code) => api.post(`/projects/${id}/steps/${stepNum}/run`, { code }),
  submitStep: (id, stepNum, code) => api.post(`/projects/${id}/steps/${stepNum}/submit`, { code }),
  getStepHint: (id, stepNum, userMessage, history) => api.post(`/projects/${id}/steps/${stepNum}/hint`, { userMessage, history }),
  runFinal: (id, code) => api.post(`/projects/${id}/final/run`, { code }),
  submitFinal: (id, code) => api.post(`/projects/${id}/final/submit`, { code }),
};