// Utilidades para notificaciones locales; solo funcionan con la app abierta
const NOTIFICATION_TAG_PREFIX = 'pomodoro-session-';

// Límite de sesiones recordadas para no acumular memoria sin fin
const NOTIFIED_SESSIONS_LIMIT = 100;

// Textos de la notificación según el tipo de sesión
const NOTIFICATION_TEXTS = {
  pomodoro: {
    title: 'Pomodoro completado',
    body: 'Buen trabajo. Es momento de descansar.',
  },
  short_break: {
    title: 'Descanso terminado',
    body: 'Es momento de volver a concentrarte.',
  },
  long_break: {
    title: 'Descanso largo terminado',
    body: 'Es momento de volver a concentrarte.',
  },
};

// Sesiones ya notificadas para no repetir el aviso
const notifiedSessionIds = new Set();

// Indica si el navegador admite notificaciones
export const isNotificationSupported = () =>
  typeof globalThis.Notification === 'function';

// Devuelve el permiso actual o 'unsupported' si no hay soporte
export const getNotificationPermission = () => {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return globalThis.Notification.permission;
};

// Pide permiso al usuario y devuelve el permiso resultante
export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  try {
    return await globalThis.Notification.requestPermission();
  } catch {
    return getNotificationPermission();
  }
};

// Texto de la notificación según el tipo de sesión
export const getNotificationText = (sessionType) =>
  NOTIFICATION_TEXTS[sessionType] ?? {
    title: 'Sesión terminada',
    body: 'El temporizador terminó.',
  };

// Recuerda una sesión notificada y limpia el registro si crece demasiado
const rememberNotifiedSession = (sessionId) => {
  if (notifiedSessionIds.size >= NOTIFIED_SESSIONS_LIMIT) {
    notifiedSessionIds.clear();
  }
  notifiedSessionIds.add(sessionId);
};

// Muestra la notificación si hay permiso y la sesión no se avisó antes
export const showSessionNotification = (sessionType, sessionId) => {
  if (getNotificationPermission() !== 'granted') {
    return false;
  }

  if (sessionId != null) {
    if (notifiedSessionIds.has(sessionId)) {
      return false;
    }
    rememberNotifiedSession(sessionId);
  }

  const { title, body } = getNotificationText(sessionType);

  try {
    new globalThis.Notification(title, {
      body,
      tag: `${NOTIFICATION_TAG_PREFIX}${sessionId ?? 'unknown'}`,
    });
    return true;
  } catch {
    // Si el navegador rechaza la notificación, el temporizador sigue funcionando
    return false;
  }
};
