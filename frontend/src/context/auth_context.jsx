// Contexto global de autenticación: mantiene el usuario activo y su token en localStorage
import { createContext, useContext, useState } from 'react';
import {
  authApi,
  clearStoredSession,
  readStoredSession,
  saveStoredSession,
} from '../services/api.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Inicialización perezosa: lee localStorage una sola vez al montar la aplicación
  const [session, setSession] = useState(() => readStoredSession());

  // Guarda la sesión nueva en localStorage y en el estado de React
  const applySession = (nextSession) => {
    saveStoredSession(nextSession);
    setSession(nextSession);
    return nextSession;
  };

  // Limpia la sesión local sin depender de que el servidor responda
  const clearSession = () => {
    clearStoredSession();
    setSession(null);
  };

  // Crea una cuenta nueva y deja la sesión iniciada
  const register = async (credentials) => applySession(await authApi.register(credentials));

  // Inicia sesión con usuario o correo y contraseña
  const login = async (credentials) => applySession(await authApi.login(credentials));

  // Cierra la sesión en el servidor (si sigue activa) y borra siempre los datos locales
  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Si el token ya expiró, igual cerramos la sesión local
    } finally {
      clearSession();
    }
  };

  // Elimina la cuenta del usuario en el servidor y limpia la sesión local
  const deleteAccount = async () => {
    await authApi.deleteAccount();
    clearSession();
  };

  const value = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session?.token && session?.user),
    register,
    login,
    logout,
    deleteAccount,
    clearSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Hook para leer y usar la sesión desde cualquier componente
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
};
