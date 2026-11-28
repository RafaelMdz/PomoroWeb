// Punto de entrada del frontend: carga los estilos y muestra la aplicación en la página
import React from 'react';
import ReactDOM from 'react-dom/client';
// Estilos de Bootstrap, iconos y estilos propios
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/global.css';
import App from './App.jsx';
import { AuthProvider } from './context/auth_context.jsx';

// Monta la aplicación dentro del elemento <div id="root"> de index.html
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
