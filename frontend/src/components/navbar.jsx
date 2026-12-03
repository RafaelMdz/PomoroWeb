// Cabecera con la marca y las acciones de la cuenta del usuario
import { useState } from 'react';
import { useAuth } from '../context/auth_context.jsx';

// Textos e iconos del botón de notificaciones según el permiso
const NOTIFICATION_STATES = {
  default: { label: 'Activar notificaciones', icon: 'bi-bell' },
  granted: { label: 'Notificaciones activadas', icon: 'bi-bell-fill' },
  denied: { label: 'Notificaciones bloqueadas en el navegador', icon: 'bi-bell-slash' },
  unsupported: { label: 'Tu navegador no admite notificaciones', icon: 'bi-bell-slash' },
};

const Navbar = ({
  notificationPermission = 'default',
  onEnableNotifications,
  isSoundMuted = false,
  isSoundSupported = true,
  onToggleSound,
  onOpenReports,
}) => {
  const { user, isAuthenticated, logout, deleteAccount } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');

  const notificationState =
    NOTIFICATION_STATES[notificationPermission] ?? NOTIFICATION_STATES.default;
  const isNotificationEnabled = notificationPermission === 'granted';
  const isNotificationDisabled =
    isNotificationEnabled ||
    notificationPermission === 'denied' ||
    notificationPermission === 'unsupported';

  const soundLabel = !isSoundSupported
    ? 'Tu navegador no admite sonidos'
    : isSoundMuted
      ? 'Activar sonidos'
      : 'Silenciar sonidos';
  const soundIcon =
    !isSoundSupported || isSoundMuted ? 'bi-volume-mute-fill' : 'bi-volume-up-fill';

  // Cierra la sesión local y en el servidor
  const handleLogout = async () => {
    setErrorMessage('');
    await logout();
  };

  // Pide confirmación antes de eliminar la cuenta y todas sus tareas
  const handleDeleteAccount = async () => {
    setErrorMessage('');
    const confirmed = window.confirm(
      '¿Eliminar tu cuenta? También se borrarán todas tus tareas.'
    );
    if (!confirmed) {
      return;
    }

    try {
      await deleteAccount();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  return (
    <header className="app-header">
      <div className="app-brand">
        <i className="bi bi-check-circle-fill"></i>
        <span>Pomodoro</span>
      </div>

      {isAuthenticated && (
        <div className="app-user">
          <button
            type="button"
            className="app-user__toggle report-button"
            onClick={onOpenReports}
          >
            <i className="bi bi-bar-chart"></i>
            <span>Reporte</span>
          </button>

          <button
            type="button"
            className={`app-user__toggle sound-button ${isSoundMuted ? 'sound-button--muted' : ''}`}
            onClick={onToggleSound}
            disabled={!isSoundSupported}
            title={soundLabel}
            aria-label={soundLabel}
          >
            <i className={`bi ${soundIcon}`}></i>
          </button>

          <button
            type="button"
            className={`app-user__toggle notification-button ${
              isNotificationEnabled ? 'notification-button--active' : ''
            }`}
            onClick={onEnableNotifications}
            disabled={isNotificationDisabled}
            title={notificationState.label}
            aria-label={notificationState.label}
          >
            <i className={`bi ${notificationState.icon}`}></i>
          </button>

          <div className="dropdown">
            <button
              type="button"
              className="app-user__toggle dropdown-toggle"
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              <i className="bi bi-person-circle"></i>
              {user.username}
            </button>

            <ul className="dropdown-menu dropdown-menu-end app-user__menu">
              <li>
                <span className="dropdown-item-text app-user__email">{user.email}</span>
              </li>
              <li><hr className="dropdown-divider" /></li>
              <li>
                <button type="button" className="dropdown-item" onClick={handleLogout}>
                  Cerrar sesión
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="dropdown-item app-user__danger"
                  onClick={handleDeleteAccount}
                >
                  Eliminar cuenta
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}

      {errorMessage && (
        <p className="task-error app-header__error" role="alert">{errorMessage}</p>
      )}
    </header>
  );
};

export default Navbar;
