# Maestro de Ajedrez

Encuentra los errores que repites en tus partidas, los ordena por lo que te cuestan y te los explica en español. Puedes hablar con un entrenador que consulta Stockfish y tus partidas antes de contestar.

**Usarla:** <https://lvanaclocha.github.io/maestro-ajedrez/>

Es gratis, no pide registro y no tiene servidor propio: el análisis se hace en tu aparato y tus datos se quedan en él.

## Empezar

1. Abre la dirección y elige de dónde vienen tus partidas: **Lichess**, **Chess.com** o un **fichero PGN** de cualquier otro sitio. No hace falta contraseña, porque solo se leen partidas públicas.
2. Por defecto se trae **todo tu historial**. Entran al momento con su resultado, relojes y apertura, y Stockfish las va analizando de la más reciente a la más antigua mientras tengas la app abierta: unos segundos por partida. Puedes usarla desde el principio, y si la cierras sigue donde iba.
3. Para instalarla: en iPhone y iPad, *Compartir → Añadir a pantalla de inicio* desde Safari; en Android y Windows, *Instalar aplicación* desde el menú de Chrome o Edge.

## Qué hace

- **Hoy:** el error que más se repite en tus últimas partidas, comparado con las anteriores, y tus metas.
- **Partidas:** todo el historial, la última, las últimas que quieras o solo las nuevas. Puedes tener cuenta en los dos sitios a la vez.
- **Partida:** curva, relojes, tus errores del más caro al más barato, el castigo y la jugada buena.
- **Patrones:** errores por familia y qué tienen en común, tu evolución, seis capacidades frente a tus rivales, reloj y aperturas donde repites una jugada floja.
- **Entrenar:** repite tus errores con repaso espaciado, «¿Segura o no?», tus aperturas y rematar ventajas.
- **Jugar:** diez niveles, reloj, pistas y aviso cuando te equivocas. Al acabar, se analiza.
- **Analizar:** el tablero siempre a la vista y, al lado, la conversación: por qué es mala una jugada, qué plan había, qué errores repites. Las jugadas que cita la respuesta se tocan y se ven en el tablero.

Los comentarios se escriben para tu nivel, que sale de tu ELO. En Ajustes se puede cambiar.

## La IA es opcional

Sin IA, la app contesta con frases preparadas a partir del motor y de tus datos. Para conversar libremente hay tres caminos:

- **Tu suscripción de ChatGPT, Claude o Gemini.** Una web de terceros no puede conectarse a ella: Anthropic [no lo permite](https://code.claude.com/docs/en/legal-and-compliance), OpenAI [lo limita](https://developers.openai.com/siwc/token-sharing-open-source) a programas que se ejecutan en tu ordenador y Google no ofrece una vía. Lo que sí hace «Usar mi suscripción» es preparar la pregunta con la posición, el análisis de Stockfish y tus patrones: la copias, la pegas en tu chat y traes la respuesta, que se ve en el tablero y se comprueba con el motor.
- **OpenRouter, con un botón.** Hay modelos gratis con un tope diario y, con saldo, Claude, GPT y Gemini.
- **Una clave** de la API de Claude, OpenAI, Gemini u OpenRouter. Se paga por uso, aparte de cualquier suscripción; Gemini tiene una parte gratis.

La conexión se guarda solo en ese aparato, no entra en las copias y se envía únicamente al servicio elegido, igual que las preguntas y los datos de tus partidas necesarios para contestarlas.

## Privacidad

- Al importar, tu navegador pide las partidas directamente a Lichess o a Chess.com.
- Partidas, conversaciones y progreso se guardan en el navegador. No hay analítica ni cookies.
- Si borras los datos del navegador, se pierden: en Ajustes puedes guardar una copia y recuperarla en otro aparato.

## Para quien quiera cambiarla

No hay que compilar nada para probarla: `app/` ya lleva las bibliotecas preparadas.

```bash
node armar.mjs
```

```bash
python3 -m http.server 8202 -d dist/web
```

- `app/js/nucleo/`: importación, análisis, clasificación de errores, estadísticas y textos. Funciona igual en Node y en el navegador.
- `app/js/ia/`: herramientas de la IA, instrucciones, respuestas sin IA y comprobación de las jugadas citadas.
- `app/js/pantallas/`: una por sección. `app/js/visor.js` es el tablero con mandos.
- `app/lib/`: bibliotecas. Solo se regeneran al actualizarlas, con `npm install` y `node construir.mjs`.
- `web/`: lo que solo necesita la versión instalable.
- `pruebas/`: recorridos en un navegador real, con Playwright. Usan partidas históricas y respuestas imitadas de los sitios y de las IA, así que no gastan nada.
- `publicar.mjs`: sube `dist/web` a la rama `gh-pages`.

`node armar.mjs USUARIO` prepara además `dist/claude`, una página privada para Claude con partidas ya analizadas. Esas partidas salen de `bajar.mjs`, `historial.mjs` (las analiza con Stockfish nativo) y `libro.mjs` (comprueba las aperturas que repites). Se guardan en `datos/` y no entran en el repositorio.

Un error cuenta cuando una jugada pierde 10 puntos o más de probabilidad de ganar; grave, 20 o más.

## Licencia

[GPL 3 o posterior](LICENSE), porque usa Stockfish.js y chess-tactics. Las licencias de todas las bibliotecas están en [`app/lib/LICENCIAS.txt`](app/lib/LICENCIAS.txt). No está afiliada a Lichess, Chess.com, Anthropic, OpenAI, Google ni OpenRouter.
