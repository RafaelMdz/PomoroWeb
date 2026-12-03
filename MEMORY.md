# MEMORY

## Estado actual
- **Etapa 1 (en curso, sin aprobar):** las 6 tareas están implementadas y se corrigieron los detalles pedidos. Falta la revisión visual en el navegador y la aprobación de la etapa.
- **Etapa 2 (en curso):** base de datos lista (el usuario ejecutó el script: tabla `app_user`, columna `task.user_id`, índices parciales). Las 8 tareas están completadas; falta la revisión visual y la aprobación de la etapa.
- **Etapa 3 (en curso):** T1, T2, T3, T4, T5, T6, T7 y T8 completadas. T1: módulo `projects` y scripts SQL. T2: tareas asociadas a proyectos. T3: motor de sesiones backend y planificador. T4: temporizador frontend persistente, contador diario y aviso al reabrir. T5: notificaciones locales del navegador con la app abierta. T6: sonidos de fin de sesión con Web Audio y control de silencio. T7: reportes backend por semana, mes, año y 5 años. T8: pantalla de reportes con tarjetas y gráfico. La base ya tiene `project`, `focus_session` y el trigger `focus_session_increment_task` (verificado); faltan los triggers `project_set_updated_at` y `focus_session_set_updated_at` (no bloquean T4–T8). El resto de tareas de la etapa sigue pendiente.
- **Spec 001** (Verificación de Estado del Sistema y Manejo de Errores): implementada. Archivos en `specs/001-estado-y-errores/` (`spec.md`, `plan.md`, `tasks.md`).
- **Pendientes:** revisión visual del frontend; prueba del caso 404 de tarea inexistente contra la base de datos; aprobación de la Etapa 1; crear los triggers `project_set_updated_at` y `focus_session_set_updated_at` que faltan en la base; T9: detalle semanal.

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
   - `backend/src/modules/tasks/task_repository.ts`: todas las consultas (`findAll`, `create`, `update`, `setCompleted`, `softDelete`) filtran por `user_id` y `state_task = true` usando `result.rows` (aprovecha el índice compuesto parcial `task_active_user_created_idx`).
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
   - `backend/tests/integration/etapa2_flow.test.ts`: prueba de integración real contra PostgreSQL (registro de dos cuentas, login por correo y por usuario, crear/editar/completar tareas, aislamiento entre usuarios con `404` al editar una tarea ajena, eliminación de cuenta con sus tareas y login rechazado después). Limpia de verdad las filas creadas.
   - `backend/tests/auth_service.test.ts`: 3 pruebas nuevas (usuario de más de 30 caracteres, contraseña de más de 72 y `identifier` que no es texto).
   - `backend/scripts/load_test.ts` y script `npm run loadtest`: prueba de carga sin dependencias con concurrencia y duración configurables (`LOAD_TEST_URL`, `LOAD_TEST_CONCURRENCY`, `LOAD_TEST_DURATION_SECONDS`).
   - `backend/package.json`: scripts `test:integration` y `loadtest`.
   - `frontend/tests/api_and_auth.test.js`: 3 pruebas nuevas (`readStoredSession` con usuario inválido, `apiRequest` con mensaje y `statusCode` del servidor, y rutas de `taskApi.list`/`taskApi.remove`).

## Etapa 3: tareas
1. **T1. Corrección de base de datos y módulo `projects` backend (hecha):**
   - `backend/database/stage3_migration.sql`: script idempotente y aditivo, sin Web Push. Crea `project`, `focus_session`, `task.project_id`, índices parciales y los triggers `project_set_updated_at`, `focus_session_set_updated_at` y `focus_session_increment_task`; también asegura los triggers de la Etapa 2.
   - `backend/database/stage3_cleanup_notifications.sql`: limpieza opcional de `notified_at`, su índice y `push_subscription`.
   - `backend/database/db_creation.sql`: actualizado como esquema completo hasta la Etapa 3, sin restos de Web Push.
   - `backend/src/modules/projects/`: `project_types.ts`, `project_repository.ts`, `project_service.ts`, `project_controller.ts`, `project_router.ts` e `index.ts`. CRUD con borrado lógico; al archivar un proyecto se desasignan sus tareas activas en la misma consulta.
   - `backend/src/app.ts`: monta `/api/projects`.
   - `backend/tests/projects_service.test.ts` y `backend/tests/projects_routes.test.ts`: validaciones, duplicados, aislamiento por usuario, protección JWT y respuestas REST.
   - Pendiente: el usuario debe ejecutar `stage3_migration.sql` en la base (y opcionalmente `stage3_cleanup_notifications.sql`).

2. **T2. Asociar tareas a proyectos (hecha):**
   - Backend: `Task.project`, `CreateTaskInput.projectId` y `UpdateTaskInput.projectId`; el repositorio une `task` con `project` y devuelve `project: { id, name } | null`.
   - `projectService.getById` valida que el proyecto exista, esté activo y sea del usuario; `taskService` lo consume por la interfaz pública de `projects`.
   - `PATCH /api/tasks/:id` sin `projectId` conserva el proyecto actual; `projectId: null` lo desasigna.
   - Frontend: `projectApi`, selector de proyecto y creación rápida en `task_form.jsx`, etiqueta de proyecto en `task_list.jsx`, `ProjectManager` para renombrar/archivar y estado de proyectos en `App.jsx`.
   - `global.css`: estilos del selector, la etiqueta, la ventana de proyectos y el foco visible.
   - Pruebas: `projects_service.test.ts` (`getById`), `tasks_service.test.ts` (asociación y validaciones), `tasks_routes.test.ts` (`projectId` y `404`) y `frontend/tests/api_and_auth.test.js` (`projectApi` y `projectId`).

3. **T3. Motor de sesiones backend y planificador (hecha):**
   - `backend/src/modules/sessions/`: `session_types.ts`, `session_repository.ts`, `session_service.ts`, `session_controller.ts`, `session_router.ts`, `session_scheduler.ts` e `index.ts`.
   - Endpoints: `GET /api/sessions/state`, `POST /api/sessions`, y `PATCH /api/sessions/:id/pause|resume|complete|skip|cancel`.
   - Duraciones fijas: 30 min pomodoro, 5 min descanso corto y 15 min descanso largo. Una sola sesión activa por usuario; el índice único de la base es la última defensa.
   - `sessionService.start` valida la tarea opcional con `taskService.getById` y guarda `task_id`/`project_id`.
   - Pausar guarda el tiempo restante; reanudar recalcula `ends_at`; completar solo se permite cuando la sesión ya venció (con 1 s de margen) o ya estaba completada; saltar y cancelar no suman estadísticas.
   - `completeDueSessions` completa sesiones vencidas con `FOR UPDATE SKIP LOCKED`; `server.ts` arranca `startSessionScheduler` cada 10 s.
   - `GET /api/sessions/state` devuelve sesión activa, última sesión, pomodoros de hoy (según `X-Time-Zone`), duraciones y `serverTime`.
   - `authRepository.softDeleteAccount` ahora cancela las sesiones activas al eliminar la cuenta.
   - Se eliminó `PATCH /api/tasks/:id/pomodoro` y el método `addCompletedPomodoro`; el incremento lo hace el trigger `focus_session_increment_task`.
   - Pruebas: `sessions_service.test.ts`, `sessions_routes.test.ts`, `session_scheduler.test.ts` y `time_zone.test.ts`.
   - Pendiente consciente: el temporizador actual del frontend todavía llama a `/api/tasks/:id/pomodoro`; T4 lo conectará a `/api/sessions`.

4. **T4. Temporizador frontend persistente y contador diario (hecha):**
   - `frontend/src/hooks/use_session_timer.js`: hook que sincroniza el temporizador con `/api/sessions/state` y las acciones de sesión.
   - Calcula el tiempo restante con `endsAt` y `serverTime`; no usa un contador local ciego.
   - Restaura la sesión activa al cargar, resincroniza al volver a la pestaña y completa la sesión al llegar a cero.
   - Persiste modo, ciclo y tarea activa en `localStorage` por usuario (`timer_storage.js`).
   - Si una sesión terminó con la pestaña cerrada, avanza el modo y muestra un aviso dentro de la app al reabrir.
   - `frontend/src/components/timer.jsx`: componente controlado por el hook; muestra “Pomodoros hoy”, aviso y error.
   - `frontend/src/App.jsx`: usa el hook, refresca las tareas al completar un pomodoro y bloquea el cambio de tarea mientras hay una sesión activa.
   - `frontend/src/components/task_list.jsx`: deshabilita la selección de tarea durante una sesión.
   - `frontend/src/services/api.js`: `sessionApi` y encabezado `X-Time-Zone`; se retiró `taskApi.addPomodoro`.
   - Pruebas: `timer_logic.test.js`, `timer_storage.test.js` y `api_and_auth.test.js` (23 pruebas de frontend).

5. **T5. Notificaciones locales del navegador (hecha):**
   - `frontend/src/utils/notifications.js`: soporte (`isNotificationSupported`), permiso (`getNotificationPermission`, `requestNotificationPermission`), textos por tipo de sesión y `showSessionNotification`.
   - Solo usa `new Notification(...)` con la app abierta. Sin Web Push, VAPID, service worker ni suscripciones.
   - `tag` por sesión y registro de sesiones avisadas para no repetir la notificación.
   - Si no hay permiso, el navegador no admite notificaciones o la creación falla, el temporizador sigue funcionando.
   - `frontend/src/hooks/use_session_timer.js`: callback `onSessionCompleted`, que se ejecuta solo al completar una sesión con la app abierta; no se dispara al reabrir ni al saltar o cancelar.
   - `frontend/src/components/navbar.jsx`: botón de campana con estados activar / activadas / bloqueadas / no compatible.
   - `frontend/src/App.jsx`: estado del permiso y petición al pulsar la campana; pasa el callback al hook.
   - `frontend/src/styles/global.css`: estilos del botón de campana.
   - Pruebas: `frontend/tests/notifications.test.js` (11 pruebas nuevas; 34 en total).

6. **T6. Sonidos de fin de sesión (hecha):**
   - `frontend/src/utils/sounds.js`: sonidos generados con la Web Audio API, sin archivos ni dependencias nuevas.
   - Patrones distintos para pomodoro, descanso corto y descanso largo; un tipo desconocido usa un tono genérico.
   - `createSoundPlayer` comparte un solo `AudioContext`, reanuda el audio tras una interacción del usuario (`unlock`) y reproduce las notas con entrada y salida suaves.
   - Silencio guardado en `localStorage` del navegador (`pomodoro_sound_muted`); `readSoundMuted` y `saveSoundMuted` toleran errores de almacenamiento.
   - Sin Web Audio o con el audio bloqueado, la app sigue funcionando sin sonido.
   - `frontend/src/App.jsx`: reproduce el sonido en `onSessionCompleted`, reanuda el audio al pulsar Iniciar o Saltar y permite activar o silenciar los sonidos.
   - `frontend/src/components/navbar.jsx`: botón de altavoz con estados activar/silenciar y aviso si el navegador no admite audio.
   - `frontend/src/styles/global.css`: estilos del botón de altavoz.
   - Pruebas: `frontend/tests/sounds.test.js` (10 pruebas nuevas; 44 en total).

7. **T7. Reportes backend por periodo (hecha):**
   - `backend/src/modules/reports/`: `report_types.ts`, `report_repository.ts`, `report_service.ts`, `report_controller.ts`, `report_router.ts` e `index.ts`.
   - Endpoint `GET /api/reports/summary?range=week|month|year|five_years&offset=0`, protegido con JWT, con la zona horaria en `X-Time-Zone`.
   - Calcula totales (`pomodoros`, `focusSeconds`, `daysAccessed`, `currentStreak`), desglose por proyecto y series del gráfico con intervalos vacíos incluidos.
   - Agrupación: semana por días, mes por semanas, año por meses y 5 años por años; `offset` navega al periodo anterior o siguiente.
   - Solo cuentan sesiones `completed` de tipo `pomodoro`; descansos, saltadas y canceladas quedan fuera.
   - `app.ts`: monta `/api/reports`.
   - Pruebas: `reports_service.test.ts`, `reports_routes.test.ts` y la integración real `tests/integration/reports_flow.test.ts`.

8. **T8. Pantalla de reportes con gráficos (hecha):**
   - `frontend/src/services/api.js`: `reportApi.getSummary({ range, offset })` contra `/api/reports/summary`.
   - `frontend/src/utils/report_view.js`: conversión de segundos a horas, etiquetas de periodo e intervalos y datos para Chart.js con una serie por proyecto.
   - `frontend/src/components/report_view.jsx`: ventana con tarjetas (horas enfocadas, días con actividad y racha), selector Semana/Mes/Año/5 años, navegación entre periodos, gráfico de barras apiladas y estados de carga, error y sin actividad.
   - `frontend/src/components/navbar.jsx`: botón “Reporte”.
   - `frontend/src/App.jsx`: abre y cierra la ventana de reportes.
   - `frontend/src/styles/global.css`: estilos de la ventana, tarjetas, selectores y gráfico.
   - La pestaña “Detalle” aparece deshabilitada hasta T9; “Ranking” queda fuera.
   - Pruebas: `frontend/tests/report_view.test.js` y `reportApi` en `api_and_auth.test.js` (14 pruebas nuevas; 58 en total).

## Endpoints de autenticación
- `POST /api/auth/register`: crea una cuenta (`email`, `username`, `password`) y devuelve `{ user, token }`.
- `POST /api/auth/login`: inicia sesión (`identifier` = correo o usuario, `password`) y devuelve `{ user, token }`.
- `POST /api/auth/logout`: protegida con JWT; confirma el cierre de sesión (el frontend borra el token).
- `DELETE /api/auth/account`: protegida con JWT; borra de forma lógica la cuenta y sus tareas.

## Endpoints de tareas (protegidos con JWT)
- `GET /api/tasks`: lista las tareas activas del usuario autenticado. Cada tarea incluye `project: { id, name } | null`.
- `POST /api/tasks`: crea una tarea del usuario (`title`, `estimatedPomodoros` opcional por defecto 1, `projectId` opcional).
- `PATCH /api/tasks/:id`: edita el nombre (`title`), los pomodoros estimados (`estimatedPomodoros`) y el proyecto (`projectId` opcional) de una tarea del usuario. Si `projectId` no se envía, el proyecto actual se conserva; si se envía `null`, se desasigna.
- `PATCH /api/tasks/:id/complete`: marca o desmarca como terminada (body `isCompleted`).
- `PATCH /api/tasks/:id/softDelete`: borrado lógico.

## Endpoints de proyectos (protegidos con JWT)
- `GET /api/projects`: lista los proyectos activos del usuario.
- `POST /api/projects`: crea un proyecto (`name`).
- `PATCH /api/projects/:id`: renombra un proyecto (`name`).
- `DELETE /api/projects/:id`: archiva el proyecto y desasigna sus tareas activas.

## Endpoints de sesiones (protegidos con JWT)
- `GET /api/sessions/state`: devuelve `activeSession`, `lastSession`, `todayPomodoros`, `durations` y `serverTime`. Usa `X-Time-Zone` para el conteo diario.
- `POST /api/sessions`: inicia una sesión (`sessionType`: `pomodoro`, `short_break` o `long_break`; `taskId` opcional para pomodoro).
- `PATCH /api/sessions/:id/pause`: pausa una sesión en curso.
- `PATCH /api/sessions/:id/resume`: reanuda una sesión pausada.
- `PATCH /api/sessions/:id/complete`: completa una sesión vencida.
- `PATCH /api/sessions/:id/skip`: salta una sesión sin sumar estadísticas.
- `PATCH /api/sessions/:id/cancel`: cancela una sesión sin sumar estadísticas.

## Endpoints de reportes (protegidos con JWT)
- `GET /api/reports/summary`: resumen del periodo (`range`: `week`, `month`, `year` o `five_years`; `offset` entero opcional). Usa `X-Time-Zone` para los límites de los días. Devuelve `period`, `totals`, `projects` y `buckets`.

## Correcciones aplicadas
- **Inicio de sesiones:** el `INSERT` de `focus_session` usaba `$5` como entero en las columnas y como intervalo en `ends_at`; PostgreSQL lo rechazaba con `42P08` (tipos inconsistentes) y el botón Iniciar devolvía 500. Ahora el cálculo usa `$5::int * interval '1 second'` (`session_repository.ts`). Prueba de integración nueva: `backend/tests/integration/sessions_flow.test.ts`, que inicia pomodoro con `taskId`, descanso corto y descanso largo contra PostgreSQL.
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
- Script de Etapa 3: `backend/database/stage3_migration.sql` (idempotente, sin Web Push). Limpieza opcional: `backend/database/stage3_cleanup_notifications.sql`.
- Tabla `task`. Columnas clave: `is_completed` (terminada), `state_task` (borrado lógico: `true` activa, `false` borrada), `user_id` (dueño) y `project_id` (proyecto opcional).
- Tabla `app_user`. Columnas clave: `password_hash` (bcrypt), `state_user` (borrado lógico de la cuenta) e índices únicos parciales por correo y usuario activos.
- Tabla `project`. Proyectos por usuario con borrado lógico (`state_project`) y nombre único por usuario entre los activos.
- Tabla `focus_session`. Sesiones de pomodoro/descanso con `session_type`, `status`, `planned_seconds`, `remaining_seconds`, `task_id`, `project_id`, `started_at`, `ends_at` y `ended_at`; un solo registro activo por usuario. El planificador completa las vencidas cada 10 s.
- Verificación de solo lectura: `focus_session_increment_task` existe; faltan `project_set_updated_at` y `focus_session_set_updated_at`, por lo que `updated_at` no se actualiza solo en esas dos tablas. No afecta al temporizador.
- `updated_at` se actualiza con los triggers `task_set_updated_at`, `app_user_set_updated_at`, `project_set_updated_at` y `focus_session_set_updated_at`.
- `focus_session_increment_task` suma un pomodoro a `task.completed_pomodoros` exactamente una vez al completar una sesión.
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
- Backend (sin cambios en T8): `npm run typecheck` sin errores; `npm test` 161 de 161.
- Backend (integración T7): `npm run test:integration` 4 de 4.
- Frontend (T8): `npm test` 58 de 58; `npm run build` OK.
- Base de datos (consulta de solo lectura): existen `project`, `focus_session` y el trigger `focus_session_increment_task`; faltan `project_set_updated_at` y `focus_session_set_updated_at`.
- Backend (Etapa 2, ejecución anterior): `npm run test:integration` 1 de 1.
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
- Etapa 3: sin Web Push, VAPID, service worker ni suscripciones. Las notificaciones del sistema solo se muestran con la app abierta; con la pestaña cerrada el backend completa la sesión y el estado se recupera al reabrir.
- Los proyectos se archivan con borrado lógico; sus tareas activas quedan sin proyecto y el historial de sesiones conserva la referencia.
- El proyecto de una tarea es opcional. En `PATCH /api/tasks/:id`, si `projectId` no se envía se conserva el proyecto actual; si se envía `null`, se desasigna.
- La creación rápida de proyecto desde el formulario actualiza la lista y deja el proyecto seleccionado.
- Archivar un proyecto cierra el formulario de tarea abierto para evitar una selección inválida.
- El backend es la fuente de verdad del tiempo. El frontend (T4) calculará el restante desde `endsAt` y `serverTime`, no con un contador local.
- Duraciones fijas: 30/5/15 minutos. Una sola sesión activa por usuario; completar solo se permite cuando la sesión venció (1 s de margen); saltar y cancelar no suman.
- El conteo diario usa `X-Time-Zone`; si falta o es inválida, se usa UTC.
- El planificador arranca con el servidor y completa las sesiones vencidas cada 10 s, aunque la pestaña esté cerrada.
- El frontend calcula el restante con `endsAt` y `serverTime`; restaura la sesión activa al reabrir y resincroniza al volver a la pestaña.
- El modo, el ciclo y la tarea activa se guardan en `localStorage` por usuario. Mientras hay una sesión activa no se puede cambiar de tarea.
- Si una sesión terminó con la pestaña cerrada, al reabrir se avanza el modo y se muestra un aviso dentro de la app.
- El contador diario sale de `todayPomodoros` y usa `X-Time-Zone` en cada petición.
- T5 muestra notificaciones locales solo con la app abierta; si la sesión terminó con la pestaña cerrada no hay aviso retroactivo, solo el aviso interno al reabrir.
- T6 genera los sonidos con Web Audio API (sin archivos) y guarda el silencio en `localStorage` del navegador como preferencia global, no por usuario.
- Los reportes solo cuentan pomodoros `completed`; el tiempo enfocado suma `planned_seconds`. La racha cuenta días consecutivos con al menos un pomodoro y se corta si el último día es anterior a ayer.
- Los periodos del reporte usan la fecha local de `X-Time-Zone`: semana de lunes a domingo, mes agrupado por semanas, año por meses y 5 años por años (el actual y los cuatro anteriores).
- La vista de reportes muestra barras apiladas por proyecto y horas con un decimal. La flecha “siguiente” se desactiva en el periodo actual para no navegar al futuro. La pestaña “Detalle” queda deshabilitada hasta T9.
