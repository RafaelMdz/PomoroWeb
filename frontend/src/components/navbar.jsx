// Cabecera con la marca y las acciones de la cuenta del usuario
import { useState } from 'react';
import { useAuth } from '../context/auth_context.jsx';

const Navbar = () => {
  const { user, isAuthenticated, logout, deleteAccount } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');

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
