// Pantalla de acceso: iniciar sesión o crear una cuenta
import { useState } from 'react';
import { useAuth } from '../context/auth_context.jsx';

// Modos posibles de la pantalla
const LOGIN_MODE = 'login';
const REGISTER_MODE = 'register';

const AuthScreen = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(LOGIN_MODE);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLogin = mode === LOGIN_MODE;

  // Cambia entre iniciar sesión y crear cuenta, borrando el error y las contraseñas
  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setPassword('');
    setPasswordConfirmation('');
  };

  // Envía el formulario al contexto de autenticación (el servidor valida los datos)
  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (isLogin) {
      if (!identifier.trim() || !password) {
        setErrorMessage('Escribe tu correo o usuario y tu contraseña');
        return;
      }
    } else if (!email.trim() || !username.trim() || !password) {
      setErrorMessage('Completa todos los campos');
      return;
    } else if (password !== passwordConfirmation) {
      setErrorMessage('Las contraseñas no coinciden');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isLogin) {
        await login({ identifier: identifier.trim(), password });
      } else {
        await register({ email: email.trim(), username: username.trim(), password });
      }
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="glass-card auth-card" aria-label="Acceso a la cuenta">
      <h2 className="tasks-title mb-3">{isLogin ? 'Iniciar sesión' : 'Crear cuenta'}</h2>

      <div className="mode-tabs d-flex mb-3" role="group" aria-label="Acceso a la cuenta">
        <button
          type="button"
          className={`mode-tab ${isLogin ? 'active' : ''}`}
          aria-pressed={isLogin}
          onClick={() => switchMode(LOGIN_MODE)}
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          className={`mode-tab ${!isLogin ? 'active' : ''}`}
          aria-pressed={!isLogin}
          onClick={() => switchMode(REGISTER_MODE)}
        >
          Crear cuenta
        </button>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        {isLogin ? (
          <input
            className="task-input"
            type="text"
            placeholder="Correo o nombre de usuario"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            aria-label="Correo o nombre de usuario"
            autoComplete="username"
          />
        ) : (
          <>
            <input
              className="task-input"
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-label="Correo electrónico"
              autoComplete="email"
            />
            <input
              className="task-input"
              type="text"
              placeholder="Nombre de usuario"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              aria-label="Nombre de usuario"
              autoComplete="username"
            />
          </>
        )}

        <input
          className="task-input"
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-label="Contraseña"
          autoComplete={isLogin ? 'current-password' : 'new-password'}
        />

        {!isLogin && (
          <>
            <input
              className="task-input"
              type="password"
              placeholder="Repite la contraseña"
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              aria-label="Repetir contraseña"
              autoComplete="new-password"
            />
            <p className="auth-hint">La contraseña debe tener al menos 8 caracteres.</p>
          </>
        )}

        {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

        <button type="submit" className="glass-button glass-button--strong" disabled={isSubmitting}>
          {isSubmitting ? 'Enviando...' : isLogin ? 'Entrar' : 'Crear cuenta'}
        </button>
      </form>
    </section>
  );
};

export default AuthScreen;
