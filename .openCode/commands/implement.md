---
description: Implementa una tarea respetando la constitución y el estilo del proyecto
agent: build
---
Implementa SOLO la tarea: $ARGUMENTS
Usa las Skills que tengas disponibles que consideres para que te ayuden a realizar la tarea.
Lee primero `docs/constitution.md`, `AGENTS.md` y `MEMORY.md`.

Reglas:
1. Monolito modular: cada módulo vive en `src/modules/<dominio>/` y expone su interfaz pública por `index.ts`. Ningún módulo importa archivos internos de otro.
2. Estilo de código: funciones flecha agrupadas en un objeto completo y tipado (`taskRepository`, `taskService`, `taskController`) con `export default`. Los helpers internos van fuera del objeto y no se exportan.
3. Nombres e idiomas (constitución):
   - Archivos en `snake_case` (`task_service.ts`), constantes en `UPPER_CASE`, tipos y clases en `UpperCamelCase`, funciones y objetos en `lowerCamelCase`. Sin abreviaturas (`taskService`, no `sTask`).
   - Comentarios y textos para el usuario en español. Identificadores, rutas, columnas y logs en inglés.
4. Seguridad y minimalismo: validar toda entrada en el servidor, SQL siempre parametrizado con `pool` (usando `result.rows`), errores sin detalles internos, y escribir solo lo necesario para la tarea.
5. Comentarios simples y al grano en español en todo el código creado.
6. Verificación: ejecutar `npm run typecheck` y `npm test` dentro de `backend/` (si aplica) y mostrar el resultado.
7. Actualizar `MEMORY.md` con lo hecho y parar sin empezar la siguiente tarea.
