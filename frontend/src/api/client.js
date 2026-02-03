import axios from 'axios';

const client = axios.create({
  baseURL: 'http://localhost:8000/api', // Backend running on port 8000
  headers: {
    'Content-Type': 'application/json',
  },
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

export default client;
