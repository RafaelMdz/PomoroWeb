// Utilidad compartida para validar la zona horaria del navegador
const DEFAULT_TIME_ZONE = 'UTC';

// Devuelve la zona recibida si es válida; en cualquier otro caso usa UTC
export const normalizeTimeZone = (timeZone: unknown): string => {
  if (typeof timeZone !== 'string' || timeZone.trim().length === 0) {
    return DEFAULT_TIME_ZONE;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format();
    return timeZone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
};
