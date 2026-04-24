
import axios from 'axios';

let _token = null;

export const tokenStore = {
  set: (token) => { _token = token; },
  get: () => _token,
  clear: () => { _token = null; },
};

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:4100/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

export default api;