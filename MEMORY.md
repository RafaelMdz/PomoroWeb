# MEMORY

## Estado actual
- **Etapa 1 (en curso, sin aprobar):** las 6 tareas están implementadas y se corrigieron los detalles pedidos. Falta la revisión visual en el navegador y la aprobación de la etapa.
- **Etapa 2 (en curso):** base de datos lista (el usuario ejecutó el script: tabla `app_user`, columna `task.user_id`, índices parciales). Las 8 tareas están completadas; falta la revisión visual y la aprobación de la etapa.
- **Spec 001** (Verificación de Estado del Sistema y Manejo de Errores): implementada. Archivos en `specs/001-estado-y-errores/` (`spec.md`, `plan.md`, `tasks.md`).
- **Pendientes:** revisión visual del frontend; prueba del caso 404 de tarea inexistente contra la base de datos; aprobación de la Etapa 1.

## Etapa 1: tareas
1. **Infraestructura backend y conexión a BD:** hecha. Arranque sin bloquearse por la BD (`backend/src/server.ts`), verificación con `SELECT 1` y timeout de 5 s (`backend/src/config/db.ts`). Confirmado en uso con Insomnia.
2. **Módulo `tasks`, tipos, repositorio y servicio:** hecho en `backend/src/modules/tasks/` (`task_types.ts`, `task_repository.ts`, `task_service.ts`, `index.ts`). Estilo de objetos con funciones flecha.
3. **Controlador y endpoints REST:** hecho (`task_controller.ts`, `task_router.ts`, montado en `backend/src/app.ts` bajo `/api/tasks`).
4. **Temporizador en frontend y estilos:** hecho (`frontend/src/components/timer.jsx`, `frontend/src/utils/timer_logic.js`, `frontend/src/styles/global.css`).
5. **Gestión de tareas en frontend:** hecha (`frontend/src/services/api.js` con `taskApi`, `frontend/src/components/task_form.jsx`, `frontend/src/components/task_list.jsx`).
6. **Integración final:** hecha (`frontend/src/components/navbar.jsx`, `App.jsx` une temporizador, tarea activa, lista y barra `Pomos: completados / estimados`).

## Etapa 2: tareas
1. **Rendimiento y seguridad HTTP (hecha):**
   - `backend/src/config/db.ts`: pool con `max: 25`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 3000` (constantes `UPPER_CASE` locales).
   - `backend/src/app.ts`: `express.json({ limit: '16kb' })` con constante `JSON_BODY_LIMIT`.
   - `backend/src/config/env.ts`: `JWT_SECRET` obligatorio y de al menos 32 caracteres; se quitó el valor por defecto del código. Si falta, el arranque falla con log en inglés.
   - `backend/src/shared/utils/http_response.ts`: `entity.too.large` ahora responde 413 (`La solicitud es demasiado grande`).
   - `backend/.env.example`: comentario sobre el mínimo de 32 caracteres.
   - Pruebas nuevas: clasificación 413 y cuerpo mayor a 16kb vía `POST /api/tasks`.
2. **Módulo `auth` en backend — tipos, repositorio y servicio (hecha):**
   - `backend/src/modules/auth/auth_types.ts`: tipos `User`, `UserWithPassword`, `RegisterInput`, `LoginInput`, `AuthSession`, `AuthTokenPayload`, `UserRow` y clase `AuthError` (extiende `AppError`).
   - `backend/src/modules/auth/auth_repository.ts`: `createUser`, `findActiveByIdentifier` (por `LOWER(email)` o `LOWER(username)` sobre usuarios activos) y `softDeleteAccount` (CTE atómico que desactiva la cuenta en `app_user` y sus tareas en `task` usando `result.rows`).
   - `backend/src/modules/auth/auth_service.ts`: `register` (normaliza correo a minúsculas, valida usuario de 3 a 30 caracteres y contraseña de 8 a 72 caracteres, hashea con `bcryptjs` a 10 rondas, traduce error `23505` de PostgreSQL a `409`), `login` (verifica credenciales y firma JWT con `{ userId, email, username }`) y `deleteAccount` (valida `userId` y lanza `404` si no existe).
   - `backend/src/modules/auth/index.ts`: interfaz pública del módulo (`authService`, `AuthError` y tipos).
   - `backend/tests/auth_service.test.ts`: 12 pruebas unitarias de `register`, `login` y `deleteAccount`.
3. **Middleware de autenticación JWT (hecha):**
   - `backend/src/shared/middlewares/auth_middleware.ts`: `authMiddleware` (stateless en memoria, verifica encabezado `Authorization: Bearer <token>` con `jwt.verify` y `env.jwt.secret`, valida payload `{ userId, email, username }`, adjunta `req.user` tipado con `AuthenticatedRequest` y responde `401` con `buildErrorResponse(401, 'Sesión no válida o expirada')` sin filtrar detalles internos).
   - `backend/tests/auth_middleware.test.ts`: 6 pruebas de integración con Express cubriendo encabezado faltante, prefijo inválido, firma inválida, token expirado, payload incompleto y paso exitoso con `req.user`.
4. **Controlador y rutas REST del módulo `auth` (hecha):**
   - `backend/src/modules/auth/auth_controller.ts`: objeto `authController` con `register` (201), `login` (200), `logout` (200) y `deleteAccount` (200), todos con respuestas en el formato `{ status: 'ok', data | message }`.
   - `backend/src/modules/auth/auth_router.ts`: monta `/register` y `/login` (públicas), y `/logout` y `/account` (protegidas con `authMiddleware`).
   - `backend/src/modules/auth/index.ts`: exporta `authRouter`; `backend/src/app.ts` monta el router bajo `/api/auth`.
   - `backend/tests/auth_routes.test.ts`: 10 pruebas de integración (validaciones 400, registro 201, duplicado 409, login 200, logout y eliminación sin token 401, y rutas protegidas con token válido).
5. **Adaptación del módulo `tasks` — aislamiento por usuario y edición (hecha):**
   - `backend/src/modules/tasks/task_types.ts`: nuevo tipo `UpdateTaskInput` (`title`, `estimatedPomodoros`), reexportado en `index.ts`.
   - `backend/src/modules/tasks/task_repository.ts`: todas las consultas (`findAll`, `create`, `update`, `setCompleted`, `incrementCompletedPomodoros`, `softDelete`) filtran por `user_id` y `state_task = true` usando `result.rows` (aprovecha el índice compuesto parcial `task_active_user_created_idx`).
   - `backend/src/modules/tasks/task_service.ts`: valida `userId` en todas las operaciones y agrega `update(userId, id, input)` para editar nombre y pomodoros estimados (devuelve `404` si la tarea no existe o pertenece a otro usuario).
   - `backend/src/modules/tasks/task_controller.ts` y `task_router.ts`: aplica `authMiddleware` a todo `/api/tasks`, toma `userId` de `req.user.userId` y agrega `PATCH /api/tasks/:id`.
   - `backend/tests/tasks_service.test.ts` y `backend/tests/tasks_routes.test.ts`: actualizados y ampliados con pruebas de protección JWT (`401`), aislamiento por `userId` y edición de tarea (`PATCH /api/tasks/:id`).
6. **Cliente API y estado de autenticación en frontend (hecha):**
   - `frontend/src/services/api.js`: funciones `readStoredSession`, `saveStoredSession`, `clearStoredSession` (`token` y `user` en `localStorage`), objeto `authApi` (`register`, `login`, `logout`, `deleteAccount`), `taskApi.update(id, task)` (`PATCH /tasks/:id`) y `error.statusCode` en `apiRequest`.
   - `frontend/src/context/auth_context.jsx`: `AuthProvider` y hook `useAuth` con inicialización perezosa de `localStorage` (`useState(() => readStoredSession())`), exponiendo `user`, `token`, `isAuthenticated`, `register`, `login`, `logout`, `deleteAccount` y `clearSession`.
   - `frontend/src/main.jsx`: envuelve `<App />` con `<AuthProvider>`.
   - `frontend/tests/api_and_auth.test.js`: 6 pruebas nuevas del almacenamiento de sesión, `authApi` y `taskApi.update`.
7. **Interfaz de cuentas y edición de tareas en frontend (hecha):**
   - `frontend/src/components/auth_screen.jsx`: tarjeta de acceso con pestañas "Iniciar sesión" / "Crear cuenta", validación básica, estado de envío y errores del servidor (crear cuenta pide correo, usuario y contraseña).
   - `frontend/src/components/navbar.jsx`: muestra el usuario autenticado, "Cerrar sesión" y "Eliminar cuenta" (con confirmación con `window.confirm` y manejo de errores).
   - `frontend/src/components/task_form.jsx`: acepta `initialTask` para editar (título y pomodoros estimados) reutilizando el mismo formulario; el botón cambia a "Guardar cambios".
   - `frontend/src/components/task_list.jsx`: botón de editar (lápiz) por tarea, junto al de eliminar.
   - `frontend/src/App.jsx`: usa `useAuth`; muestra el temporizador siempre y la pantalla de acceso cuando no hay sesión; carga las tareas al iniciar sesión, las limpia al cerrarla, abre el formulario en modo edición y cierra la sesión automáticamente ante un `401`.
   - `frontend/src/styles/global.css`: cabecera con marca y cuenta, botón de peligro, pantalla de acceso, acciones por tarea y botón deshabilitado.
8. **Pruebas automatizadas y verificación de rendimiento (hecha):**
   - `backend/tests/integration/etapa2_flow.test.ts`: prueba de integración real contra PostgreSQL (registro de dos cuentas, login por correo y por usuario, crear/editar/completar/pomodoro de tareas, aislamiento entre usuarios con `404` al editar una tarea ajena, eliminación de cuenta con sus tareas y login rechazado después). Limpia de verdad las filas creadas.
   - `backend/tests/auth_service.test.ts`: 3 pruebas nuevas (usuario de más de 30 caracteres, contraseña de más de 72 y `identifier` que no es texto).
   - `backend/scripts/load_test.ts` y script `npm run loadtest`: prueba de carga sin dependencias con concurrencia y duración configurables (`LOAD_TEST_URL`, `LOAD_TEST_CONCURRENCY`, `LOAD_TEST_DURATION_SECONDS`).
   - `backend/package.json`: scripts `test:integration` y `loadtest`.
   - `frontend/tests/api_and_auth.test.js`: 3 pruebas nuevas (`readStoredSession` con usuario inválido, `apiRequest` con mensaje y `statusCode` del servidor, y rutas de `taskApi.list`/`taskApi.remove`).

## Endpoints de autenticación
- `POST /api/auth/register`: crea una cuenta (`email`, `username`, `password`) y devuelve `{ user, token }`.
- `POST /api/auth/login`: inicia sesión (`identifier` = correo o usuario, `password`) y devuelve `{ user, token }`.
- `POST /api/auth/logout`: protegida con JWT; confirma el cierre de sesión (el frontend borra el token).
- `DELETE /api/auth/account`: protegida con JWT; borra de forma lógica la cuenta y sus tareas.

## Endpoints de tareas (protegidos con JWT)
- `GET /api/tasks`: lista las tareas activas del usuario autenticado.
- `POST /api/tasks`: crea una tarea del usuario (`title`, `estimatedPomodoros` opcional, por defecto 1).
- `PATCH /api/tasks/:id`: edita el nombre (`title`) y los pomodoros estimados (`estimatedPomodoros`) de una tarea del usuario.
- `PATCH /api/tasks/:id/complete`: marca o desmarca como terminada (body `isCompleted`).
- `PATCH /api/tasks/:id/pomodoro`: suma un pomodoro completado.
- `PATCH /api/tasks/:id/softDelete`: borrado lógico.

## Correcciones aplicadas
- **Confirmación de contraseña:** al crear una cuenta se pide repetir la contraseña; si no coinciden, se muestra el error y no se envía al servidor (`auth_screen.jsx`).
- **Acceso sin reloj:** mientras se muestra la tarjeta de login/registro, el temporizador y la lista de tareas no se renderizan (`App.jsx`).
- **Menú de cuenta:** el nombre del usuario abre un menú desplegable de Bootstrap con el correo, "Cerrar sesión" y "Eliminar cuenta" (con confirmación). Ya no hay botones sueltos en la cabecera (`navbar.jsx`).
- **Tarjeta de acceso centrada:** sin sesión, la cabecera flota arriba (`position: absolute`) y la tarjeta de login/registro queda centrada en el centro exacto de la pantalla (`App.jsx` con `.app-shell--auth` y `.auth-main`).
- **Saltar:** desde un pomodoro lleva al descanso corto, o al largo si es el pomodoro número 4. Desde un descanso vuelve al pomodoro. Saltar no suma pomodoros a la tarea.
- **Título de la pestaña:** muestra el tiempo restante y el modo en tiempo real.
- **Color de fondo:** cubre toda la página según el modo (`body[data-mode]`).
- **Pomodoros estimados:** se escriben con el teclado además de los botones − y +. Al salir del campo se corrige a un entero de al menos 1. Se ocultaron las flechas nativas del campo.
- **Descansos:** al terminar un pomodoro, el siguiente descanso queda seleccionado pero no inicia solo. Cada 4 pomodoros toca descanso largo, también sin iniciar.
- **Ciclo:** `finishedInCycle` en `timer.jsx` cuenta pomodoros terminados o saltados y se reinicia al empezar el descanso largo.

## Base de datos
- Base: `Pomodoro` en PostgreSQL local, usuario `postgres`. Credenciales en `backend/.env` (no versionado).
- Script: `backend/database/db_creation.sql`.
- Tabla `task`. Columnas clave: `is_completed` (terminada), `state_task` (borrado lógico: `true` activa, `false` borrada) y `user_id` (dueño, `NULL` en las tareas de la Etapa 1).
- Tabla `app_user`. Columnas clave: `password_hash` (bcrypt), `state_user` (borrado lógico de la cuenta) e índices únicos parciales por correo y usuario activos.
- `updated_at` se actualiza con el trigger `task_set_updated_at` y `app_user_set_updated_at` (BEFORE UPDATE).
- Sin columna de anotación; la app no la usa.

## Git
- `e7db910` ("inicio de inicios"): contiene `backend/.env` con valores por defecto (`postgres`/`postgres`, `pomodoro_db`). Tu contraseña real no quedó en el historial.
- `c83bdb0`: agrega `.gitignore` y quita del repositorio `backend/.env` y las carpetas `node_modules`. Los archivos siguen en disco.
- Hay otros cambios sin commit (decisión tuya para commitear).

## Comandos y convenciones
- `.openCode/commands/implement.md`: comando `/implement <tarea>` para implementar una tarea siguiendo la constitución.
- Backend: `npm run test:integration` (requiere PostgreSQL) y `npm run loadtest` (requiere el servidor encendido; mide `/api/health` por defecto).
- Archivos en `snake_case`, comentarios y textos de usuario en español, identificadores y logs en inglés.

## Verificación (última ejecución)
- Backend: `npm run typecheck` sin errores; `npm test` 72 de 72; `npm run test:integration` 1 de 1; `npm run build` OK.
- Frontend: `npm run build` OK; `npm test` 13 de 13.
- Rendimiento (servidor local, `/api/health` con `SELECT 1`): 73 485 peticiones, 0 fallos, **7 343 req/s** con concurrencia 100 durante 10 s (latencia media 13,5 ms, p95 20,9 ms).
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
- El temporizador solo se muestra con sesión iniciada; sin sesión aparece la tarjeta de acceso.
- El menú de la cuenta usa el dropdown de Bootstrap 5 (el bundle ya se importa en `main.jsx`).
- Sin sesión, la cabecera no ocupa espacio en el flujo y la tarjeta de acceso se centra en el viewport con `min-height: 100vh`.
- Editar una tarea reutiliza `TaskForm` con `initialTask` y una `key` por tarea para reiniciar sus campos.
- Un `401` en cualquier petición de tareas cierra la sesión local y devuelve a la pantalla de acceso.
