// Configuración de Vite: herramienta que ejecuta y compila el frontend
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Habilita React en Vite
  plugins: [react()],
  server: {
    // Puerto donde corre el frontend en desarrollo
    port: 5173,
  },
});
