# AGENTS.md

## Estructura y Límites del Repositorio

Este repositorio no tiene un `package.json` en la raíz ni un gestor de workspaces. Está dividido en dos aplicaciones independientes que se comunican estrictamente mediante una API REST en formato JSON:

- `backend/` — Monolito modular con Node.js + TypeScript + Express + PostgreSQL (`pg`) (puerto por defecto `4000`).
- `frontend/` — SPA con React (JavaScript puro, sin TypeScript) + Vite + Bootstrap 5 + Chart.js (puerto por defecto `5173`).

Ejecuta todos los comandos `npm` directamente dentro de `backend/` o `frontend/` (usando el parámetro `workdir`).

## Comandos

### Backend (`backend/`)
- Servidor de desarrollo (recarga en caliente): `npm run dev` (`tsx watch src/server.ts`)
- Verificación de tipos (paso principal de validación): `npm run typecheck` (`tsc --noEmit`)
- Compilación para producción: `npm run build` (genera la salida en `backend/dist/`)
- Iniciar versión compilada: `npm start`

### Frontend (`frontend/`)
- Servidor de desarrollo: `npm run dev`
- Compilación para producción / verificación: `npm run build`
- Vista previa de la compilación de producción: `npm run preview`

## Arquitectura y Convenciones

### Backend (Monolito Modular)
- `src/config/env.ts` y `src/config/db.ts`: Carga de variables de entorno (`dotenv`) y pool de conexión directa a PostgreSQL (`pg`). No se utiliza ningún ORM; escribe consultas SQL parametrizadas a través de `pool`.
- `src/modules/`: Aquí residen los módulos de dominio (ej. `auth`, `tasks`, `pomodoros`, `reports`, `settings`). Cada uno encapsula sus propias rutas, controladores, servicios y repositorios/consultas, y luego se monta en `src/app.ts`.
- `src/shared/`: Middlewares transversales de Express (`src/shared/middlewares/`) y utilidades compartidas (`src/shared/utils/`).
- **Particularidad de TypeScript 6**: No agregues `"moduleResolution": "node"` en `backend/tsconfig.json`; TS 6 rechaza la resolución de módulos `node10` con el error `TS5108`.

### Frontend (React en JS por Capas Simples)
- Escrito en JavaScript puro (`.js` / `.jsx`), no en TypeScript.
- `src/services/api.js`: Función centralizada `apiRequest(endpoint, options)` basada en `fetch`. Usa `VITE_API_URL` (por defecto `http://localhost:4000/api`) y adjunta automáticamente el encabezado `Authorization: Bearer <token>` obtenido de `localStorage.getItem('token')`.
- `src/components/`, `src/context/`, `src/styles/global.css`: Mantén el estado global en React Context y los estilos apoyados en clases de Bootstrap 5 + variables CSS en `global.css`.

## Particularidades del Entorno (Windows)
- Node.js se gestiona con `fnm` (`lts-latest`). Si una sesión de terminal no encuentra `node` o `npm`, inicializa `fnm` en PowerShell primero:
  ```powershell
  fnm env --use-on-cd | Out-String | Invoke-Expression; fnm use lts-latest
  ```
- Las credenciales de PostgreSQL y `JWT_SECRET` se configuran en `backend/.env` (ver `backend/.env.example`).
