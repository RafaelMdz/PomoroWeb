# MEMORY

## Estado actual
- **Etapa 1 (en curso, sin aprobar):** las 6 tareas están implementadas y se corrigieron los detalles pedidos. Falta la revisión visual en el navegador y la aprobación de la etapa.
- **Spec 001** (Verificación de Estado del Sistema y Manejo de Errores): implementada. Archivos en `specs/001-estado-y-errores/` (`spec.md`, `plan.md`, `tasks.md`).
- **Pendientes:** revisión visual del frontend; prueba del caso 404 de tarea inexistente contra la base de datos; aprobación de la Etapa 1.

## Etapa 1: tareas
1. **Infraestructura backend y conexión a BD:** hecha. Arranque sin bloquearse por la BD (`backend/src/server.ts`), verificación con `SELECT 1` y timeout de 5 s (`backend/src/config/db.ts`). Confirmado en uso con Insomnia.
2. **Módulo `tasks`, tipos, repositorio y servicio:** hecho en `backend/src/modules/tasks/` (`task_types.ts`, `task_repository.ts`, `task_service.ts`, `index.ts`). Estilo de objetos con funciones flecha.
3. **Controlador y endpoints REST:** hecho (`task_controller.ts`, `task_router.ts`, montado en `backend/src/app.ts` bajo `/api/tasks`).
4. **Temporizador en frontend y estilos:** hecho (`frontend/src/components/timer.jsx`, `frontend/src/utils/timer_logic.js`, `frontend/src/styles/global.css`).
5. **Gestión de tareas en frontend:** hecha (`frontend/src/services/api.js` con `taskApi`, `frontend/src/components/task_form.jsx`, `frontend/src/components/task_list.jsx`).
6. **Integración final:** hecha (`frontend/src/components/navbar.jsx`, `App.jsx` une temporizador, tarea activa, lista y barra `Pomos: completados / estimados`).

## Endpoints de tareas
- `GET /api/tasks`: lista las tareas activas.
- `POST /api/tasks`: crea una tarea (`title`, `estimatedPomodoros` opcional, por defecto 1).
- `PATCH /api/tasks/:id/complete`: marca o desmarca como terminada (body `isCompleted`).
- `PATCH /api/tasks/:id/pomodoro`: suma un pomodoro completado.
- `PATCH /api/tasks/:id/softDelete`: borrado lógico.

## Correcciones aplicadas
- **Saltar:** desde un pomodoro lleva al descanso corto, o al largo si es el pomodoro número 4. Desde un descanso vuelve al pomodoro. Saltar no suma pomodoros a la tarea.
- **Título de la pestaña:** muestra el tiempo restante y el modo en tiempo real.
- **Color de fondo:** cubre toda la página según el modo (`body[data-mode]`).
- **Pomodoros estimados:** se escriben con el teclado además de los botones − y +. Al salir del campo se corrige a un entero de al menos 1. Se ocultaron las flechas nativas del campo.
- **Descansos:** al terminar un pomodoro, el siguiente descanso queda seleccionado pero no inicia solo. Cada 4 pomodoros toca descanso largo, también sin iniciar.
- **Ciclo:** `finishedInCycle` en `timer.jsx` cuenta pomodoros terminados o saltados y se reinicia al empezar el descanso largo.

## Base de datos
- Base: `Pomodoro` en PostgreSQL local, usuario `postgres`. Credenciales en `backend/.env` (no versionado).
- Script: `backend/database/db_creation.sql`.
- Tabla `task`. Columnas clave: `is_completed` (terminada) y `state_task` (borrado lógico: `true` activa, `false` borrada).
- `updated_at` se actualiza con el trigger `task_set_updated_at` (BEFORE UPDATE).
- Sin columna de anotación; la app no la usa.

## Git
- `e7db910` ("inicio de inicios"): contiene `backend/.env` con valores por defecto (`postgres`/`postgres`, `pomodoro_db`). Tu contraseña real no quedó en el historial.
- `c83bdb0`: agrega `.gitignore` y quita del repositorio `backend/.env` y las carpetas `node_modules`. Los archivos siguen en disco.
- Hay otros cambios sin commit (decisión tuya para commitear).

## Comandos y convenciones
- `.openCode/commands/implement.md`: comando `/implement <tarea>` para implementar una tarea siguiendo la constitución.
- Archivos en `snake_case`, comentarios y textos de usuario en español, identificadores y logs en inglés.

## Verificación (última ejecución)
- Backend: `npm run typecheck` sin errores; `npm test` 30 de 30.
- Frontend: `npm run build` OK; `npm test` 4 de 4.

## Decisiones y supuestos
- Duraciones: 30 min de pomodoro, 5 de descanso corto y 15 de descanso largo, tomadas de la captura de ajustes. Supuesto, no confirmado.
- Descanso largo cada 4 pomodoros.
- Sin hora de fin (`Finish At`) en la barra inferior.
- Cabecera solo con el nombre de la app.
- El temporizador no ocupa toda la pantalla; las tareas quedan debajo.
- Los errores de la API no revelan detalles internos (formato `statusCode`, `error: true`, `message`).
- El sistema arranca aunque la base de datos no esté lista; responde 503 y se recupera solo.
- Timeout de consulta de estado: 5 segundos.
- Pruebas con `node --test`, sin Jest, Vitest ni Supertest.
- Indicadores visuales de estado de conexión quedan fuera de la spec 001.
