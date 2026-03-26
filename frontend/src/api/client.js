import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout
});

// Add a request interceptor to include the token in headers
client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — log errors cleanly
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const msg = error.response
      ? `API ${error.response.status}: ${error.response.data?.message || error.message}`
      : `Network error: ${error.message}`;
    console.error(`[CHECK API] ${msg}`);
    return Promise.reject(error);
  }
);

export default client;

