// Dirección base de la API: toma VITE_API_URL o usa el backend local por defecto
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

/**
 * Cliente HTTP base para comunicación JSON con el backend
 */
// Envía una petición al backend, agrega el token si existe y devuelve el JSON recibido
export async function apiRequest(endpoint, options = {}) {
  // Token guardado tras iniciar sesión (si lo hay)
  const token = localStorage.getItem('token');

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

  // Si el servidor respondió con error, lanza un Error con el mensaje recibido
  if (!response.ok) {
    throw new Error(data?.message || 'Error en la petición al servidor');
  }

  return data;
}

// Funciones para la sección de tareas (/api/tasks)
export const taskApi = {
  // Trae la lista de tareas activas
  list: async () => (await apiRequest('/tasks')).data,

  // Crea una tarea con nombre y pomodoros estimados
  create: async (task) =>
    (await apiRequest('/tasks', { method: 'POST', body: JSON.stringify(task) })).data,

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
