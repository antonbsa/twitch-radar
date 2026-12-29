# Changelog

Qué cambió para quienes usan Twitch Radar, una sección por versión publicada. Escrito en lenguaje simple para el panel "Novedades" de la app — sin números de PR, prefijos de commit ni cambios internos; la lista técnica completa vive en cada GitHub Release, generada a partir de las labels de los PRs (ver [ADR 0050](docs/decisions/0050-changelog-as-source-of-truth-for-release-notes.md)). Una sección `## Unreleased`, cuando existe, es ignorada por el panel y por el parser de build.

## v0.4.2 — 2026-12-29

Una página de Alertas más limpia, con todo sobre una alerta a un toque de distancia.

### New

- Ahora puedes excluir un canal de una alerta de "Todos los canales" directamente desde las alertas de ese canal.

### Improved

- La página de Alertas ahora es una sola lista más fácil de leer, y al tocar una alerta o un canal se abre todo lo que puedes cambiar.
- Cada alerta de "Todos los canales" ahora muestra qué canales omite.
- Pausar ahora es un interruptor en la parte superior de la página de Alertas y, mientras las notificaciones están en pausa, una barra con el botón "Reanudar" permanece en la parte inferior de la página.
- Filtrar los canales por categoría ahora muestra solo los canales en vivo que coinciden, sin los canales sin conexión debajo.

### Fixed

- Un problema de conexión al abrir la app ya no te lleva a la pantalla de inicio de sesión: ves un mensaje con "Reintentar", y la app también vuelve a intentarlo cuando regresas a ella.
- Se corrigió otro caso en el que la misma notificación podía llegar dos veces.

## v0.4.1 — 2026-11-08

Un nuevo ícono de radar, confirmación antes de acciones difíciles de deshacer y notificaciones más confiables.

### New

- Twitch Radar tiene un nuevo ícono de radar en la pantalla de inicio, en las notificaciones y en la parte superior de cada pestaña.
- La app ahora te pide confirmación antes de cerrar sesión o desactivar las notificaciones en este dispositivo.

### Improved

- Los botones y chips son más grandes y fáciles de tocar en el móvil.
- En Android y en computadoras, si tu dispositivo estuvo sin conexión mientras un canal cambió varias veces, ahora recibes solo la notificación más reciente en lugar de una ráfaga.
- Si el inicio de sesión con Twitch se cancela o se interrumpe, vuelves a la pantalla de inicio de sesión con un mensaje en lugar de una página de error.

### Fixed

- Las notificaciones ya no se pierden ni llegan duplicadas cuando el servidor tiene un problema pasajero.
- Los canales que excluiste de una alerta de "Todos los canales" ya no se destacan ni aparecen en "Con alertas".
- Los canales que dejas de seguir en Twitch ahora salen de tu lista en la siguiente sincronización, y una sincronización ya no elimina un canal que acabas de seguir.
- Tocar "Recordarme en 15m" más de una vez en la misma transmisión ahora envía todos los recordatorios.
- Las retransmisiones siguen sin notificar, y los canales sin conexión conservan su última categoría y título después de que tu lista de canales se actualiza desde Twitch.

## v0.4.0 — 2026-10-11

Más control sobre tus alertas: pausa todo, silencia canales y mira más sobre lo que un canal está jugando.

### New

- Puedes pausar todas las notificaciones a la vez, y tus alertas siguen como están para cuando las reactives.
- Puedes silenciar canales individuales para que dejen de notificarte.
- Las alertas de "Todos los canales" en una categoría ahora pueden omitir canales específicos que excluyas.
- La lista de canales muestra cuándo estuvo en directo un canal por última vez y qué jugaba, y resalta tus categorías preferidas.
- La imagen de las categorías ahora aparece en las alertas, en la lista de exclusiones y en la búsqueda de categorías.
- Los canales en directo muestran cuánto llevan en la categoría actual junto al tiempo de transmisión.
- El filtro de canales muestra el número de cada categoría y tiene la opción "Con alertas".

### Improved

- Ya no recibes notificaciones repetidas del mismo canal en poco tiempo.
- Los mensajes al crear o quitar una alerta ahora nombran el canal y la categoría.
- Los botones de los mensajes y de cerrar son más grandes y fáciles de tocar, y el interruptor de pausa tiene más contraste en el tema oscuro.
- El encabezado de los detalles del canal es más compacto, con las acciones secundarias agrupadas.
- Sigues con la sesión iniciada mientras sigas usando la app.
- Las caídas temporales de Twitch ahora muestran el mensaje "Twitch no está disponible" en lugar de un error genérico.

### Fixed

- El icono de la app ahora se ve bien al añadirla a la pantalla de inicio del iPhone.
- La pantalla de pausa ya no salta y los canales muestran la bandera del idioma.

## v0.3.0 — 2026-10-04

Las notificaciones son mucho más útiles: foto del canal, botón Ver y un texto que realmente dice qué cambió.

### New

- Las notificaciones ahora tienen un botón "Ver" que abre el canal en Twitch y pueden mostrar una vista previa de la transmisión.
- Las notificaciones, la lista de canales y los detalles del canal ahora muestran la foto de perfil del streamer.
- El panel "Novedades" muestra qué cambió en cada versión y se puede abrir desde el número de versión en la app.

### Improved

- El texto de las notificaciones ahora aporta información nueva, como cuánto tiempo lleva el canal en vivo, a qué estaba jugando antes o el título de la transmisión, en lugar de repetir el título de la notificación.
- Varias alertas seguidas del mismo canal ahora se reemplazan entre sí en lugar de acumularse.
- Tus canales seguidos ahora se sincronizan automáticamente al abrir la app o al volver a ella después de un rato.
- El filtro de categorías en Canales muestra cuántos canales están en vivo en cada categoría.
- Buscar una categoría o añadir un canal ahora abre una pantalla completa que no queda tapada por el teclado, con tus categorías guardadas primero.
- La app ahora confirma cuando se guarda una preferencia o cuando un cambio falla.

### Fixed

- Las repeticiones, playlists y watch parties ya no envían alertas como si el canal acabara de entrar en vivo.
- La barra de pestañas inferior y los paneles ya no quedan debajo del indicador de inicio del iPhone, y las listas ya no se desplazan por detrás de la barra de pestañas.

## v0.2.0 — 2026-09-28

Twitch Radar ahora está disponible en español y portugués de Brasil, junto con una página de Alertas rediseñada y nuevas formas de reaccionar a las notificaciones de canales en vivo.

### New

- La app y las notificaciones push ahora están disponibles en español y portugués de Brasil, además de inglés.
- Tocar un canal seguido abre una vista con su última instantánea, título, categoría y número de espectadores, con un enlace directo para verlo en Twitch.
- La lista de canales ahora se puede buscar, filtrar y ordenar.
- La página de Alertas fue rediseñada, agrupando las preferencias de notificación por canal para facilitar su gestión.
- Cuando un canal seguido está en vivo, puedes activar las notificaciones para su categoría actual con un toque, y se te sugiere activar el push si aún no está activo.
- Las notificaciones ahora ofrecen la opción "Recordarme en 15m" en lugar de solo poder descartarse.

### Improved

- Las notificaciones son más confiables de configurar, recuperándose automáticamente de problemas que antes podían impedir que se activaran.

## v0.1.1 — 2026-08-30

### Improved

- Sincronizar tus canales seguidos ahora es más rápido.
- Un breve intervalo entre sincronizaciones evita que toques repetidos inicien la misma sincronización dos veces.

### Fixed

- Cancelar la pantalla de inicio de sesión de Twitch ahora te lleva de vuelta a la página de inicio de sesión con un mensaje claro en lugar de un error.
- Cuando tu conexión con Twitch necesita renovarse, la app te avisa en cuanto se carga la página.

## v0.1.0 — 2026-07-31

El primer lanzamiento de Twitch Radar.

### New

- Inicia sesión con tu cuenta de Twitch, y tus canales seguidos se sincronizan automáticamente.
- Elige las categorías de juegos que te interesan, para todos los canales o para canales específicos.
- Recibe una notificación push cuando un canal que sigues entra en vivo en una de esas categorías.
- Instala Twitch Radar en tu teléfono o computadora como una app.
