import React, { createContext, useState, useContext, useEffect } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

const TOKEN_KEY = 'token';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await client.get('/auth/me');
        setUser(data.user);
      } catch (error) {
        // Token invalid/expired — clear it
        localStorage.removeItem(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (email, password) => {
    try {
      const { data } = await client.post('/auth/login', { email, password });
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
      return { success: true, data };
    } catch (error) {
      const message = error.response?.data?.message || error.message;
      console.error('Login failed:', message);
      return { success: false, message };
    }
  };

  const logout = async () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  const signUp = async (email, password) => {
    try {
      const { data } = await client.post('/auth/register', { email, password });
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
      return { success: true, data };
    } catch (error) {
      const message = error.response?.data?.message || error.message;
      return { success: false, message };
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, signUp, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
