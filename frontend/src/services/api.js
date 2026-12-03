// Dirección base de la API: toma VITE_API_URL o usa el backend local por defecto
const API_BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:4000/api';

// Claves de localStorage donde se guarda la sesión activa
const TOKEN_STORAGE_KEY = 'token';
const USER_STORAGE_KEY = 'user';

// Lee la sesión guardada en localStorage; si no existe o está dañada, devuelve null
export const readStoredSession = () => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !rawUser) {
      return null;
    }
    const user = JSON.parse(rawUser);
    if (!user || typeof user.id !== 'number' || typeof user.username !== 'string') {
      return null;
    }
    return { token, user };
  } catch {
    return null;
  }
};

// Guarda el token y los datos públicos del usuario en localStorage
export const saveStoredSession = ({ token, user }) => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
};

// Borra el token y el usuario de localStorage al cerrar sesión o eliminar la cuenta
export const clearStoredSession = () => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
};

/**
 * Cliente HTTP base para comunicación JSON con el backend
 */
// Envía una petición al backend, agrega el token si existe y devuelve el JSON recibido
export async function apiRequest(endpoint, options = {}) {
  // Token guardado tras iniciar sesión (si lo hay)
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Si la respuesta no es JSON válido, data queda en null
  const data = await response.json().catch(() => null);

  // Si el servidor respondió con error, lanza un Error con el mensaje recibido y el código HTTP
  if (!response.ok) {
    const error = new Error(data?.message || 'Error en la petición al servidor');
    error.statusCode = response.status;
    throw error;
  }

  return data;
}

// Funciones para la sección de cuentas (/api/auth)
export const authApi = {
  // Crea una cuenta nueva y devuelve { user, token }
  register: async (credentials) =>
    (
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })
    ).data,

  // Inicia sesión con correo o usuario y contraseña, y devuelve { user, token }
  login: async (credentials) =>
    (
      await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })
    ).data,

  // Cierra la sesión activa en el servidor
  logout: async () => apiRequest('/auth/logout', { method: 'POST' }),

  // Elimina la cuenta del usuario autenticado y todas sus tareas
  deleteAccount: async () => apiRequest('/auth/account', { method: 'DELETE' }),
};

// Funciones para la sección de tareas (/api/tasks)
export const taskApi = {  // Trae la lista de tareas activas del usuario
  list: async () => (await apiRequest('/tasks')).data,

  // Crea una tarea con nombre y pomodoros estimados
  create: async (task) =>
    (await apiRequest('/tasks', { method: 'POST', body: JSON.stringify(task) })).data,

  // Edita el nombre y los pomodoros estimados de una tarea existente
  update: async (id, task) =>
    (
      await apiRequest(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(task),
      })
    ).data,

  // Marca o desmarca la tarea como terminada
  setCompleted: async (id, isCompleted) =>
    (
      await apiRequest(`/tasks/${id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted }),
      })
    ).data,

  // Suma un pomodoro completado a la tarea
  addPomodoro: async (id) => (await apiRequest(`/tasks/${id}/pomodoro`, { method: 'PATCH' })).data,

  // Borra la tarea de forma lógica
  remove: async (id) => apiRequest(`/tasks/${id}/softDelete`, { method: 'PATCH' }),
};

// Funciones para la sección de proyectos (/api/projects)
export const projectApi = {
  // Trae la lista de proyectos activos del usuario
  list: async () => (await apiRequest('/projects')).data,

  // Crea un proyecto con su nombre
  create: async (project) =>
    (await apiRequest('/projects', { method: 'POST', body: JSON.stringify(project) })).data,

  // Renombra un proyecto existente
  update: async (id, project) =>
    (await apiRequest(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(project) })).data,

  // Archiva un proyecto y desasigna sus tareas activas
  remove: async (id) => apiRequest(`/projects/${id}`, { method: 'DELETE' }),
};
