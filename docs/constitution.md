# Constitución del Desarrollo de Pomodoro

Principios innegociables. Si un cambio los viola, no se hace.

1. **Estructura de backend**: se usa monolito modular siempre. Cada funcionalidad vive en su propio módulo (una carpeta por dominio), los módulos se comunican solo por su interfaz pública (`index.js`) y no se crean microservicios. *Verificable: el backend se despliega como una sola aplicación y ningún módulo importa archivos internos de otro.*

2. **La spec manda sobre el código**: se implementa lo pedido, ni más ni menos; toda funcionalidad nueva pasa por una spec cerrada y un plan aprobado antes de programar. *Verificable: cada cambio se explica con un requisito existente.*

3. **Seguridad del sistema**: la seguridad es parte de cada cambio, no una fase posterior. Se cumple siempre lo siguiente:
   - Nunca se confía en la entrada: todo dato se valida en el servidor, aunque la interfaz ya lo valide.
   - Los secretos (claves, tokens, contraseñas, URL de la base de datos) viven en variables de entorno, nunca en el código ni en Git. El archivo `.env` está en `.gitignore` y existe un `.env.example` sin valores reales.
   - Las consultas a la base de datos son siempre parametrizadas; nunca se arma SQL concatenando texto.
   - Las contraseñas se guardan solo con un hash seguro (argon2 o bcrypt), nunca en texto plano ni en los logs.
   - La identidad y los permisos se verifican en el backend en cada petición, nunca solo en la interfaz. Cada rol recibe el mínimo acceso necesario.
   - Las dependencias son pocas, mantenidas y se auditan (`npm audit`) antes de cada despliegue.
   - Los errores que ve el usuario no revelan detalles internos, y los logs no guardan datos sensibles.
   - En producción se usa HTTPS y CORS restringido al dominio del front.

   *Verificable: no hay secretos en el repositorio, ninguna consulta construida con texto concatenado, y toda ruta protegida valida la sesión en el backend.*

4. **Idiomas y legibilidad para principiantes**: el código es simple y lo puede leer alguien que empieza, y cada cosa va en su idioma.
   - **En español**: comentarios en el código, documentación, interfaz (todo texto que ve el usuario) y mensajes de commit de git.
   - **En inglés simple e intuitivo**: todo lo demás, es decir, nombres de variables, funciones, clases, archivos y carpetas, rutas de la API, tablas y columnas de la base de datos, y mensajes de log.
   - **La jerga técnica se conserva** sin traducir (`middleware`, `token`, `endpoint`, `hook`, `commit`, etc.).
   - El inglés es de palabras comunes y nombres descriptivos, sin abreviaturas crípticas ni modismos (`user`, no `usr`).

   *Verificable: interfaz, comentarios, documentación y commits están en español; todo identificador y nombre de archivo está en inglés, sin abreviaturas crípticas ni trucos difíciles de leer.*

5. **Nombres de archivos, variables y constantes**:
   - Archivos: `snake_case` (`timer_service.js`).
   - Constantes: `UPPER_CASE` (`POMODORO_DURATION_MINUTES`).
   - Clases: `UpperCamelCase` (`PomodoroTimer`).
   - Objetos, primitivos, funciones e instancias: `lowerCamelCase` (`startTimer`).
   - Los identificadores y nombres de archivo usan solo caracteres ASCII (sin tildes ni eñes).

   *Verificable: el linter no marca ningún nombre fuera de estas reglas.*

6. **Minimalismo como filosofía**: se escribe lo mínimo que cumple el requisito. No hay funcionalidades "por si acaso", ni abstracciones sin uso actual, ni dependencias que se puedan evitar con código simple. Todo archivo, función y dependencia debe justificarse, y el código muerto se borra. *Verificable: no hay código, archivos ni dependencias sin uso, y cada dependencia nueva se justifica con un requisito de la spec.*

7. **Equilibrio entre legibilidad y reutilización**: la legibilidad va primero y la reutilización solo cuando hay repetición real.
   - Se aplica la regla de tres: se puede repetir un fragmento dos veces; a la tercera se extrae a una función.
   - Se prefiere un poco de duplicación a una abstracción genérica y confusa.
   - Una función hace una sola cosa, tiene un nombre claro y es corta.
   - Lo que comparten varios módulos vive en una carpeta común (`shared/`), y nunca depende de un módulo concreto.

   *Verificable: ninguna función mezcla responsabilidades, no hay abstracciones usadas en un solo lugar y no hay código idéntico repetido tres o más veces.*