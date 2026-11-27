# Spec 001 — Verificación de Estado del Sistema y Manejo de Errores
Estado: implementada

## Contexto y objetivo
Antes de gestionar tareas y sesiones de enfoque, el sistema necesita una forma confiable de informar si se encuentra operativo y con acceso a su almacenamiento de datos, así como un formato único, predecible y seguro para comunicar cualquier error sin exponer información interna sensible.

## Usuarios
- **Cliente consumidor (aplicación web o administrador):** Necesita comprobar si el servicio y su almacenamiento de datos están disponibles, y recibir mensajes de error claros y uniformes cuando algo falla.

## Historias de usuario
- HU-1. Como cliente consumidor, quiero consultar el estado de disponibilidad del sistema para saber si el servicio y el almacenamiento de datos están listos para operar.
- HU-2. Como cliente consumidor, quiero recibir todas las respuestas de error con una estructura uniforme y sin detalles técnicos internos para poder interpretar los fallos de manera segura y predecible.

## Definiciones
- **Almacenamiento de datos:** El sistema persistente donde se guardan y consultan los registros de la aplicación.
- **Respuesta de error estándar:** Estructura de datos que contiene únicamente tres elementos: código numérico de estado (`statusCode`), indicador booleano de error (`error: true`) y mensaje descriptivo breve en español (`message`).

## Requisitos funcionales
- RF-1: CUANDO se consulte el estado de disponibilidad del sistema y el almacenamiento de datos responda dentro del tiempo límite, EL SISTEMA devolverá el código de estado `200`, un indicador de éxito (`status: "ok"`) y un mensaje en español confirmando que el servicio está disponible.
- RF-2: SI al consultar el estado de disponibilidad el almacenamiento de datos no está accesible o rechaza la comunicación, ENTONCES EL SISTEMA devolverá el código de estado `503`, el indicador `error: true` y el mensaje `"Servicio no disponible"`.
- RF-3: SI al consultar el estado de disponibilidad el almacenamiento de datos tarda más de 5 segundos en responder, ENTONCES EL SISTEMA cancelará la espera y devolverá el código de estado `503`, el indicador `error: true` y el mensaje `"Servicio no disponible"`.
- RF-4: CUANDO se solicite una operación o ruta que no exista en el sistema, EL SISTEMA devolverá el código de estado `404`, el indicador `error: true` y el mensaje `"Recurso no encontrado"`.
- RF-5: SI el cliente envía datos con una estructura ilegible o mal formada, ENTONCES EL SISTEMA devolverá el código de estado `400`, el indicador `error: true` y el mensaje `"Formato de solicitud inválido"`.
- RF-6: SI ocurre un fallo inesperado durante el procesamiento de cualquier solicitud, ENTONCES EL SISTEMA devolverá el código de estado `500`, el indicador `error: true` y el mensaje `"Error interno del servidor"`.
- RF-7: EL SISTEMA omitirá en todas las respuestas enviadas al cliente cualquier traza de ejecución, consulta interna, credencial o detalle técnico del entorno.

## Requisitos no funcionales
- RNF-1: El tiempo máximo de respuesta de la consulta de disponibilidad del sistema no superará los 5 segundos en ningún escenario.
- RNF-2: Todos los mensajes dirigidos al cliente en las respuestas deberán estar redactados en español.

## Casos límite
- **El almacenamiento de datos no está disponible al encender el sistema:** El sistema debe iniciar igualmente sin cerrarse, respondiendo `503` ("Servicio no disponible") mientras dure la caída y pasando a responder `200` automáticamente en cuanto el almacenamiento vuelva a estar activo.
- **El almacenamiento de datos queda colgado sin rechazar la conexión:** El sistema corta la espera al cumplirse los 5 segundos y responde con el código `503`.
- **Solicitud con cuerpo vacío o mal formado:** El sistema captura el fallo de lectura y responde con el código `400` siguiendo la estructura de error estándar, sin interrumpir su funcionamiento.

## Fuera de alcance
- Indicadores visuales o alertas de estado de conexión en la interfaz de usuario.
- Creación, lectura, modificación o eliminación de tareas de enfoque.
- Lógica del temporizador (enfoque, descanso corto y descanso largo).
- Reintentos automáticos en segundo plano ante caídas del almacenamiento de datos.

## Criterios de finalización
- La consulta de estado devuelve `200` en menos de 5 segundos cuando el almacenamiento de datos está activo.
- La consulta de estado devuelve `503` con `{ "statusCode": 503, "error": true, "message": "Servicio no disponible" }` cuando el almacenamiento de datos está apagado o supera los 5 segundos de espera.
- Las solicitudes a rutas inexistentes devuelven `404` con la estructura de error estándar.
- Las solicitudes con formato inválido devuelven `400` con la estructura de error estándar.
- Ninguna respuesta de error incluye trazas internas ni datos sensibles.

## Dudas abiertas
- Ninguna.
