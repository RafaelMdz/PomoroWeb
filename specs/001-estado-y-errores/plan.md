# Plan Técnico — Spec 001: Verificación de Estado del Sistema y Manejo de Errores

## 1. Archivos a crear o modificar y responsabilidades

| Archivo | Acción | Responsabilidad | Requisitos cubiertos |
| :--- | :--- | :--- | :--- |
| `backend/src/shared/utils/http_response.ts` | Crear | Funciones puras para construir el cuerpo JSON de error (`statusCode`, `error: true`, `message`) y el cuerpo JSON de estado saludable (`status: "ok"`, `message`, `timestamp`). | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RNF-2 |
| `backend/src/shared/middlewares/error_middleware.ts` | Crear | Middlewares de Express: `notFoundMiddleware` (rutas inexistentes → `404`) y `errorMiddleware` (JSON mal formado → `400`; cualquier otro fallo → `500` sin trazas ni detalles internos). | RF-4, RF-5, RF-6, RF-7, RNF-2 |
| `backend/src/config/db.ts` | Modificar | Exponer `checkDbConnectionWithTimeout(timeoutMs)` que ejecuta `SELECT 1` y devuelve `true`/`false`. El límite de `5000` ms vive como constante `HEALTH_CHECK_TIMEOUT_MS`. No detiene el arranque si falla. | RF-1, RF-2, RF-3, RNF-1 |
| `backend/src/app.ts` | Modificar | Conectar `GET /api/health` con la verificación de base de datos (`200` o `503`) y registrar al final de la cadena `notFoundMiddleware` y `errorMiddleware`. Se convierte en una fábrica `createApp(dbChecker)` para poder inyectar la verificación en tests. | RF-1 a RF-7 |
| `backend/src/server.ts` | Modificar | Arrancar el servidor aunque la base de datos no esté lista al inicio (ya no se detiene ni se bloquea el arranque). | RF-2, Casos límite (arranque sin base de datos) |
| `backend/tests/health_and_errors.test.ts` | Crear | Pruebas automatizadas con `node --test` para funciones puras y endpoints HTTP. | RF-1 a RF-7, RNF-1, RNF-2 |
| `backend/package.json` | Modificar | Agregar el script `"test": "node --import tsx --test tests/*.test.ts"`. | Estrategia de tests |

---

## 2. Funciones puras de lógica

1. **`buildHealthSuccessResponse(now: Date)`** — *RF-1, RNF-2*
   - **Entrada:** `now` (momento actual).
   - **Salida:** `{ status: "ok", message: "Servicio disponible", timestamp: now.toISOString() }`.
   - **Pureza:** no lee el reloj; para un mismo `now` devuelve siempre lo mismo.

2. **`buildErrorResponse(statusCode: number, message: string)`** — *RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RNF-2*
   - **Entrada:** código numérico y mensaje en español.
   - **Salida:** `{ statusCode, error: true, message }`.
   - **Pureza:** solo empaqueta los tres campos permitidos, por lo que nunca se filtran `stack` ni detalles internos (RF-7).

3. **`classifyError(err: unknown)`** — *RF-5, RF-6, RF-7, RNF-2*
   - **Entrada:** cualquier error capturado.
   - **Salida:** `{ statusCode: number, message: string }`.
   - **Comportamiento:**
     - Si es un error de parseo de cuerpo JSON (`type === "entity.parse.failed"`), devuelve `{ statusCode: 400, message: "Formato de solicitud inválido" }` (RF-5).
     - En cualquier otro caso, devuelve `{ statusCode: 500, message: "Error interno del servidor" }` (RF-6, RF-7).

4. **`withTimeout<T>(operation: Promise<T>, timeoutMs: number)`** — *RF-3, RNF-1*
   - **Entrada:** promesa a vigilar y tiempo límite en milisegundos.
   - **Salida:** resuelve con el resultado si termina a tiempo; rechaza con un error de tiempo agotado si se cumple `timeoutMs`. Siempre limpia el temporizador.

---

## 3. Algoritmo en pseudocódigo

### A. Consulta de disponibilidad (`GET /api/health`) — *RF-1, RF-2, RF-3, RF-7, RNF-1, RNF-2*
```text
CONSTANTE HEALTH_CHECK_TIMEOUT_MS = 5000

CUANDO llega una petición GET a "/api/health":
  INTENTAR:
    resultado = withTimeout(dbChecker(), HEALTH_CHECK_TIMEOUT_MS)
    SI resultado es verdadero:
      responder HTTP 200 con buildHealthSuccessResponse(now)      // RF-1
    SI NO:
      responder HTTP 503 con buildErrorResponse(503, "Servicio no disponible")  // RF-2
  CAPTURAR cualquier error o tiempo agotado:
    registrar en log "Health check failed" (sin datos sensibles)
    responder HTTP 503 con buildErrorResponse(503, "Servicio no disponible")    // RF-3, RF-7
```

### B. Rutas inexistentes (`notFoundMiddleware`) — *RF-4, RF-7, RNF-2*
```text
CUANDO ninguna ruta coincide:
  responder HTTP 404 con buildErrorResponse(404, "Recurso no encontrado")
```

### C. Manejo centralizado de errores (`errorMiddleware`) — *RF-5, RF-6, RF-7, RNF-2*
```text
CUANDO Express captura un error (err):
  registrar en log "Request error occurred" (sin credenciales ni datos sensibles)
  { statusCode, message } = classifyError(err)                 // RF-5 o RF-6
  responder HTTP statusCode con buildErrorResponse(statusCode, message)  // RF-7
```

### D. Arranque del servidor — *Casos límite de la spec*
```text
AL iniciar:
  levantar el servidor sin esperar a la base de datos
  las consultas a /api/health reflejan el estado actual (200 o 503)
  nunca se detiene el proceso por fallo de la base de datos
```

---

## 4. Contrato de interfaz (respuestas JSON)

*No hay cambios en la interfaz gráfica; la interfaz expuesta son las respuestas JSON.*

- **`GET /api/health` éxito (`200` — RF-1):**
  ```json
  { "status": "ok", "message": "Servicio disponible", "timestamp": "2026-11-26T12:00:00.000Z" }
  ```
- **`GET /api/health` almacenamiento caído o más de 5 s (`503` — RF-2, RF-3):**
  ```json
  { "statusCode": 503, "error": true, "message": "Servicio no disponible" }
  ```
- **Ruta inexistente (`404` — RF-4):**
  ```json
  { "statusCode": 404, "error": true, "message": "Recurso no encontrado" }
  ```
- **JSON mal formado (`400` — RF-5):**
  ```json
  { "statusCode": 400, "error": true, "message": "Formato de solicitud inválido" }
  ```
- **Fallo interno (`500` — RF-6, RF-7):**
  ```json
  { "statusCode": 500, "error": true, "message": "Error interno del servidor" }
  ```

---

## 5. Decisiones técnicas justificadas

1. **Fábrica `createApp(dbChecker)` con la verificación inyectada**
   - **Justificación:** permite probar `200`, `503` por caída y `503` por tiempo agotado de forma determinista, sin apagar PostgreSQL durante las pruebas.
   - **Alternativa descartada:** acoplar `pool.query` directamente al manejador. Obligaría a mocks complejos de módulos para probar el timeout (RF-3).

2. **Timeout explícito de `5000` ms con `withTimeout`**
   - **Justificación:** garantiza el límite de 5 segundos (RF-3, RNF-1) sin depender del timeout del sistema operativo para sockets TCP, que puede tardar entre 20 y 120 segundos.
   - **Alternativa descartada:** confiar en el timeout por defecto del sistema operativo.

3. **Runner nativo `node --test` y `fetch` nativo**
   - **Justificación:** respeta el principio de minimalismo de la Constitución (6) y la skill `sdd`. No requiere añadir dependencias de testing.
   - **Alternativa descartada:** `jest`, `vitest` o `supertest`, que añaden dependencias innecesarias.

---

## 6. Estrategia de tests con `node --test`

Ejecución desde `backend/`: `npm test`.

1. **Funciones puras**
   - `buildHealthSuccessResponse(fecha fija)` devuelve `status`, `message` y `timestamp` exactos (**RF-1, RNF-2**).
   - `buildErrorResponse(código, mensaje)` devuelve exactamente `statusCode`, `error: true` y `message` (**RF-7**).
   - `classifyError(err)` clasifica un error de parseo JSON como `400` y un error genérico como `500` sin filtrar detalles (**RF-5, RF-6, RF-7**).
2. **Endpoints HTTP** (servidor efímero con `port: 0`)
   - `dbChecker` resuelve `true` → `200` con el cuerpo de éxito (**RF-1**).
   - `dbChecker` resuelve `false` o lanza error → `503` con el cuerpo de error (**RF-2, RF-7**).
   - `dbChecker` tarda más que el límite → `503` tras cortar la espera (**RF-3, RNF-1**). En tests se inyecta un límite menor para no esperar 5 s reales.
   - `GET /api/ruta-inexistente` → `404` (**RF-4**).
   - `POST /api/health` con cuerpo `{ json_invalido` → `400` (**RF-5**).
   - Ruta que lanza `new Error("detalle secreto")` → `500`, verificando que la respuesta no contiene `"detalle secreto"` ni `"stack"` (**RF-6, RF-7**).
   - Cobertura de arranque sin base de datos: `dbChecker` falla y el servidor sigue respondiendo (**Casos límite**).
