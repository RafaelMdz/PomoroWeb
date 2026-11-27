# Tareas — Spec 001: Verificación de Estado del Sistema y Manejo de Errores

- [x] **T1. Configurar `npm test` y crear funciones puras de respuesta, clasificación de errores y timeout en `backend/src/shared/utils/http_response.ts`.** RF-1, RF-2, RF-3, RF-5, RF-6, RF-7, RNF-1, RNF-2
  - Hecho cuando: `npm test` en `backend/` ejecuta `node --test` y pasan las pruebas unitarias de `buildHealthSuccessResponse(now)`, `buildErrorResponse(statusCode, message)`, `classifyError(err)` y `withTimeout(promise, timeoutMs)`, además de `npm run typecheck` sin errores.

- [x] **T2. Implementar `notFoundMiddleware` y `errorMiddleware` en `backend/src/shared/middlewares/error_middleware.ts`.** RF-4, RF-5, RF-6, RF-7, RNF-2
  - Hecho cuando: `npm test` y `npm run typecheck` en `backend/` pasan verificando que `notFoundMiddleware` responde `404` (`"Recurso no encontrado"`) y `errorMiddleware` responde `400` ante JSON inválido (`"Formato de solicitud inválido"`) o `500` ante errores inesperados (`"Error interno del servidor"`), devolviendo únicamente `{ statusCode, error: true, message }` sin filtrar `stack` ni detalles internos.

- [x] **T3. Implementar `checkDbConnectionWithTimeout` con `HEALTH_CHECK_TIMEOUT_MS = 5000` en `backend/src/config/db.ts` y arranque resiliente en `backend/src/server.ts`.** RF-1, RF-2, RF-3, RNF-1
  - Hecho cuando: `npm test` y `npm run typecheck` en `backend/` pasan comprobando que la verificación devuelve `true` cuando la consulta responde dentro del límite y `false` cuando la conexión falla o excede el tiempo máximo de espera, sin detener el proceso del servidor al arrancar.

- [x] **T4. Integrar `createApp(dbChecker)` en `backend/src/app.ts` con `GET /api/health` y los middlewares de error, completando la suite HTTP en `backend/tests/health_and_errors.test.ts`.** RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RNF-1, RNF-2
  - Hecho cuando: `npm test` y `npm run typecheck` en `backend/` pasan en verde todas las pruebas de integración HTTP (`200` en `/api/health` con BD activa, `503` con BD caída, `503` por timeout, `404` en ruta inexistente, `400` en JSON mal formado y `500` en fallo inesperado sin detalles internos).
