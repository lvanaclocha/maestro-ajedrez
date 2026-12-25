# Maestro de Ajedrez

**Descubre qué errores repites en tus partidas de ajedrez y aprende a dejar de cometerlos.**

Importa tu historial de Lichess, de Chess.com o de un fichero PGN, lo analiza con Stockfish en tu propio aparato y te dice, en español y para tu nivel, qué te está costando más partidas, por qué y qué había que jugar.

### [Abrir la app](https://lvanaclocha.github.io/maestro-ajedrez/) · [Descargar para Windows](https://github.com/lvanaclocha/maestro-ajedrez/releases/latest/download/Maestro-de-Ajedrez.exe)

Funciona en el navegador, se instala en iPhone, iPad y Android, y tiene programa propio para Windows. Es gratis y no pide registro.

![Pantalla Hoy: el error que más se repite, con la jugada hecha en rojo y la buena en azul](docs/hoy.png)

## Para qué sirve

Repasar una partida con un motor te dice dónde fallaste ese día. Lo difícil es ver lo que se repite: que siempre se te escapa el mismo tipo de golpe, que llegas sin tiempo a la jugada 20 o que en cierta apertura haces cada vez la misma jugada floja.

Maestro de Ajedrez mira todas tus partidas juntas y responde a tres preguntas:

- **¿Qué hago mal una y otra vez?** Agrupa tus errores por tipo y los ordena por lo que te cuestan.
- **¿Por qué era mala esa jugada?** Te lo explica con palabras, delante del tablero, con el castigo y la jugada correcta.
- **¿Cómo dejo de hacerlo?** Te prepara ejercicios con tus propias posiciones, y problemas elegidos por lo que más te cuesta, y comprueba si el error va a menos.

Es para quien ya juega y quiere mejorar con sus propias partidas, sea cual sea su nivel: los comentarios se ajustan a tu ELO.

## Qué puedes hacer

| Sección | Para qué |
| --- | --- |
| **Hoy** | Ver el error que más se repite en tus últimas partidas, si va a más o a menos, y tus metas. |
| **Partidas** | Traer tu historial y repasar cada partida: curva, relojes y tus errores del más caro al más barato. |
| **Patrones** | Entender qué tienen en común tus errores, cómo evolucionas, cómo usas el reloj y en qué aperturas repites una jugada floja. «Tu repertorio» las compara con lo que juegan los maestros. |
| **Entrenar** | Repetir tus errores con repaso espaciado, rematar contra el reloj las posiciones ganadas que se te escaparon, resolver problemas a tu medida, decidir deprisa si una jugada es segura, corregir tus aperturas y adivinar las jugadas de los maestros. |
| **Jugar** | Jugar contra un rival que se equivoca como una persona de tu nivel (Maia) o contra la máquina, con reloj, pistas y aviso cuando te equivocas. |
| **Analizar** | Conversar con un entrenador con el tablero siempre a la vista. Las jugadas que cita se tocan y se ven en el tablero. |

![Pantalla Analizar: el tablero con el error y, al lado, la conversación con el entrenador](docs/analizar.png)

![Pantalla Patrones: los errores ordenados por lo que cuestan](docs/patrones.png)

Las imágenes son de partidas de muestra, no de una persona real.

## Empezar

1. Abre [la app](https://lvanaclocha.github.io/maestro-ajedrez/) y escribe tu usuario de **Lichess** o de **Chess.com**, o elige un **fichero PGN**. No hace falta contraseña, porque solo se leen partidas públicas.
2. Por defecto se trae **todo tu historial**. Stockfish lo analiza de la partida más reciente a la más antigua mientras tengas la app abierta: unos segundos por partida. Puedes usarla desde el principio, y si la cierras sigue donde iba.
3. Para instalarla: en iPhone y iPad, *Compartir → Añadir a pantalla de inicio* desde Safari; en Android, *Instalar aplicación* desde Chrome. En Windows, mejor el programa.

Dentro de la app, el botón **?** de arriba explica la pantalla en la que estás y abre la guía completa.

## El programa para Windows

[Descárgalo](https://github.com/lvanaclocha/maestro-ajedrez/releases/latest/download/Maestro-de-Ajedrez.exe), ábrelo y se instala solo, sin permisos de administrador. Vale para Windows 10 y 11. Es la misma app, con lo que un navegador no deja hacer:

- **Stockfish 19 completo**, hecho para tu procesador, y tantos a la vez como dé tu ordenador.
- **Tus partidas nuevas entran solas.** Mira cada pocos minutos si has jugado, las analiza y te avisa si repites un error. Si quieres, sigue en marcha junto al reloj al cerrar la ventana.
- **Tu plan de ChatGPT (Plus o Pro), con un botón.** Las preguntas gastan de tu plan, sin claves ni pagos aparte.
- **Ficheros `.pgn`** con doble clic, copias donde tú digas y actualizaciones con un clic.

La primera vez Windows puede avisar de que no reconoce el programa, porque no está firmado con un certificado de pago: toca «Más información» y «Ejecutar de todas formas». El instalador lo construye y lo prueba GitHub a partir de este código, a la vista de todos, en [Actions](https://github.com/lvanaclocha/maestro-ajedrez/actions/workflows/windows.yml).

Para llevar allí lo que tengas en la web, guarda una copia en Ajustes y recupérala en el programa.

## Quién encuentra los errores y qué hace la IA

**Los patrones no los busca una IA.** Stockfish mide cuánto baja tu probabilidad de ganar con cada jugada. Si es un error, unas reglas buscan la causa en el tablero (una pieza sin defensa, una amenaza no vista, un mate, un tenedor…) y apuntan la fase, la apertura, el reloj y si ibas ganando. Después la app los cuenta y los ordena por lo que te cuestan. Las cifras salen de contar, no de una opinión.

**La IA sirve para conversar**: preguntar con tus palabras, repreguntar y entender las ideas, sobre todo cuando una jugada es mala sin perder material y una regla no puede contarte bien por qué. No decide qué jugada es buena: consulta a Stockfish y tus estadísticas, y la app comprueba con el motor las jugadas que cita.

## La IA es opcional

Sin IA, la app contesta con frases preparadas a partir del motor y de tus datos. Para conversar libremente hay varios caminos:

- **Tu plan de ChatGPT (Plus o Pro), con un botón**, en el programa de Windows. OpenAI [lo permite](https://developers.openai.com/siwc/token-sharing-open-source) a los programas abiertos que se ejecutan en tu ordenador.
- **Tu suscripción de ChatGPT, Claude o Gemini, llevando la pregunta.** Una web no puede conectarse a ellas, y Anthropic [no lo permite](https://code.claude.com/docs/en/legal-and-compliance) tampoco a otros programas. Lo que sí hace «Usar mi suscripción» es preparar la pregunta con la posición, el análisis de Stockfish y tus patrones: la copias, la pegas en tu chat y traes la respuesta, que se ve en el tablero y se comprueba con el motor.
- **OpenRouter, con un botón.** Hay modelos gratis con un tope diario y, con saldo, Claude, GPT y Gemini.
- **Una clave** de la API de Claude, OpenAI, Gemini u OpenRouter. Se paga por uso, aparte de cualquier suscripción; Gemini tiene una parte gratis.

La conexión se guarda solo en ese aparato, no entra en las copias y se envía únicamente al servicio elegido, igual que las preguntas y los datos de tus partidas necesarios para contestarlas.

## Privacidad

- Al importar, tu aparato pide las partidas directamente a Lichess o a Chess.com.
- Partidas, conversaciones y progreso se guardan en tu aparato. No hay analítica ni cookies.
- El programa de Windows guarda el permiso de ChatGPT cifrado por Windows, y pregunta a GitHub si hay una versión nueva.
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
- `app/js/pantallas/`: una por sección. `app/js/visor.js` es el tablero con mandos y `app/js/ayuda.js`, los textos de la ayuda.
- `app/lib/`: bibliotecas. Solo se regeneran al actualizarlas, con `npm install` y `node construir.mjs`.
- `app/maia/`, `app/problemas/` y `app/maestros/`: las redes que juegan como personas, los problemas y la base de maestros. Van comprimidos y solo se descargan al usarlos.
- `herramientas/`: los programas que preparan esos datos a partir de las bases abiertas de Lichess.
- `web/`: lo que solo necesita la versión instalable.
- `windows/`: el programa de Windows, con [Tauri](https://tauri.app) y Rust. `app/js/windows.js` es el puente entre los dos lados, y `.github/workflows/windows.yml` lo construye, lo instala, lo prueba y lo publica cuando cambia la versión en `windows/tauri.conf.json` y `windows/Cargo.toml`.
- `pruebas/`: recorridos en un navegador real, con Playwright. Usan partidas históricas y respuestas imitadas de los sitios y de las IA, así que no gastan nada.
- `publicar.mjs`: sube `dist/web` a la rama `gh-pages`.

`node armar.mjs USUARIO` prepara además `dist/claude`, una página privada para Claude con partidas ya analizadas. Esas partidas salen de `bajar.mjs`, `historial.mjs` (las analiza con Stockfish nativo) y `libro.mjs` (comprueba las aperturas que repites). Se guardan en `datos/` y no entran en el repositorio.

Un error cuenta cuando una jugada pierde 10 puntos o más de probabilidad de ganar; grave, 20 o más. El primer análisis es rápido, para poder mirar miles de partidas: comparado con otro diez veces más largo, encuentra unos cinco de cada seis errores. Al abrir una posición, el motor la mira mucho más a fondo.

## Licencia

[GPL 3 o posterior](LICENSE), porque usa Stockfish, Stockfish.js, chess-tactics y Maia. Los problemas y los nombres de aperturas son de [Lichess](https://database.lichess.org) (CC0). El árbol y las partidas de maestros salen de sus retransmisiones y conservan su licencia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El detalle de todas las licencias está en [`app/lib/LICENCIAS.txt`](app/lib/LICENCIAS.txt). No está afiliada a Lichess, Chess.com, Anthropic, OpenAI, Google ni OpenRouter.
