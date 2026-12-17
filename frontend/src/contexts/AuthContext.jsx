import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../api/axiosClient';

const AuthContext = createContext(null);

function formatUser(u) {
  if (!u) return null;
  const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  return {
    ...u,
    name: u.name || fullName || u.email,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('tsms_user');
      return stored ? formatUser(JSON.parse(stored)) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(() => !!localStorage.getItem('tsms_token'));

  useEffect(() => {
    const handleForcedLogout = () => {
      setUser(null);
      setInitializing(false);
    };
    const handleStorageSync = (e) => {
      if (e.key === 'tsms_token' && !e.newValue) {
        setUser(null);
      }
    };
    window.addEventListener('tsms_auth_logout', handleForcedLogout);
    window.addEventListener('storage', handleStorageSync);

    // Strictly verify stored JWT and role against the server on mount
    const token = localStorage.getItem('tsms_token');
    if (token) {
      apiClient
        .get('/auth/me')
        .then(({ data }) => {
          if (data?.data?.user) {
            const formatted = formatUser(data.data.user);
            setUser(formatted);
            localStorage.setItem('tsms_user', JSON.stringify(formatted));
          }
        })
        .catch(() => {
          localStorage.removeItem('tsms_token');
          localStorage.removeItem('tsms_user');
          setUser(null);
        })
        .finally(() => {
          setInitializing(false);
        });
    } else {
      setInitializing(false);
    }

    return () => {
      window.removeEventListener('tsms_auth_logout', handleForcedLogout);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    const { token, user: u } = data.data;
    const formatted = formatUser(u);
    localStorage.setItem('tsms_token', token);
    localStorage.setItem('tsms_user', JSON.stringify(formatted));
    setUser(formatted);
    return formatted;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await apiClient.post('/auth/register', payload);
    const { token, user: u } = data.data;
    const formatted = formatUser(u);
    localStorage.setItem('tsms_token', token);
    localStorage.setItem('tsms_user', JSON.stringify(formatted));
    setUser(formatted);
    return formatted;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('tsms_token');
    localStorage.removeItem('tsms_user');
    setUser(null);
  }, []);

  const updateUser = useCallback((updated) => {
    const formatted = formatUser(updated);
    setUser(formatted);
    if (formatted) {
      localStorage.setItem('tsms_user', JSON.stringify(formatted));
    }
    return formatted;
  }, []);

  const isAdmin = user?.role === 'ADMIN';
  const isCustomer = user?.role === 'CUSTOMER';

  return (
    <AuthContext.Provider value={{ user, loading, initializing, login, register, logout, updateUser, isAdmin, isCustomer }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
