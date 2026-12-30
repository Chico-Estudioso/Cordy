# Cordy

Suite modular de add-ons para [Vencord](https://github.com/Vendicated/Vencord). Incluye **Misiones** para completar manualmente **Discord Quests** (incluidas las que dan **Orbs**) con estrategias configurables, **Dispositivo**, un indicador de la plataforma actual de cada autor en los mensajes, **Personalización**, para cambiar el icono de Inicio de Discord y los colores de la interfaz, **Dictado por voz**, para grabar voz desde un botón del chat y transcribirla con Whisper o GPT-4o Transcribe, **doce add-ons comunitarias** adaptadas como módulos independientes (`FakeDeafen`, `VoiceChatUtilities`, `BetterActivities`, `FollowUser`, `NotifyUserChanges`, `ChannelTabs`, `HotkeyNav`, `MinimalCallBar`, `BetterBlockIgnore`, `CompactDMBar`, `EntranceSounds` y `AntiRickroll`) y **diecinueve add-ons portadas** de Equicord, Vencord y otros proyectos con licencia libre: detalles de encuestas, contador de no leídos, velocidad de reproducción, control de ping en respuestas, buscador de respuestas, invitaciones mejoradas, vista previa de enlaces a mensajes, exportación de mensajes, descarga de adjuntos, división de mensajes largos, cambio rápido entre MD recientes, reconexión a voz, ignorar llamadas, aviso de contenido, vista previa de ZIP, búsqueda global, modo concentración, exportación a Markdown y transmisiones sin límite de calidad. Cada módulo se activa o desactiva por separado y Cordy muestra los posibles solapamientos con otros plugins. Las add-ons comunitarias, las portadas y **Personalización** están **desactivadas por defecto**; **Dictado por voz** viene **activado por defecto**.

> [!WARNING]
> Automatizar misiones puede infringir los términos de servicio de Discord y conllevar riesgos para tu cuenta (incluida la suspensión de acceso a Quests o el Account Standing). Cordy no garantiza que Discord no detecte estas peticiones ni que las recompensas se acrediten. Úsalo solo en tu propia cuenta y bajo tu responsabilidad.
>
> Varias add-ons comunitarias también pueden chocar con las normas de Discord o de los servidores (por ejemplo, simular sordera o silencio, mover o desconectar a terceros, seguir a personas entre canales de voz, desbloquear el selector de sonidos de entrada sin Nitro o reproducir sonidos entre servidores). Están desactivadas por defecto, se activan bajo tu responsabilidad y conservan la atribución y licencia de sus autores originales.

## Estado

- Versión actual: **v0.8.0** (2026-12-28).
- Módulos incluidos: **35** en total: **Misiones** (`quests`), **Dispositivo** (`device-indicator`), **Personalización** (`personalizacion`), **Dictado por voz** (`dictado`), las **doce add-ons comunitarias** (`FakeDeafen`, `VoiceChatUtilities`, `BetterActivities`, `FollowUser`, `NotifyUserChanges`, `ChannelTabs`, `HotkeyNav`, `MinimalCallBar`, `BetterBlockIgnore`, `CompactDMBar`, `EntranceSounds` y `AntiRickroll`) y las **diecinueve add-ons portadas** (`BetterPollDetails`, `UnreadCountBadge`, `MediaPlaybackSpeed`, `ReplyPingControl`, `FindReply`, `BetterInvites`, `MessageLinkTooltip`, `ExportMessages`, `DownloadAllAttachments`, `SplitLargeMessages`, `RecentDMSwitcher`, `VoiceRejoin`, `IgnoreCalls`, `ContentWarning`, `ZipPreview`, `Global Search`, `FocusMode`, `ExportToMarkdown` y `Transmisiones`).
- Arquitectura modular con activación independiente y detección de compatibilidad con plugins de Vencord y entre módulos propios.
- Panel propio de Cordy con búsqueda, filtros por origen y estado, lista de módulos con interruptores, ficha detallada y controles de ajustes integrados.

## Panel de Cordy

Abre Ajustes → Vencord → Plugins y pulsa el engranaje de **Cordy** para entrar en su panel. Todos los controles de Cordy se editan ahí; los ajustes crudos de Vencord se ocultan para no mostrar cientos de campos sueltos, pero se guardan exactamente en las mismas claves de `settings.ts` y conservan sus valores por defecto.

- **Cabecera**: muestra el número de módulos activos, un resumen de avisos pendientes y una barra de progreso de activación.
- **Compatibilidad**: si hay solapamientos con otros plugins o entre módulos de Cordy, aparece una sección desplegable con el motivo, la recomendación, el estado del módulo y botones para desactivar el módulo implicado o aplicar una configuración de menos conflictos.
- **Búsqueda y filtros**: busca por nombre, descripción, etiqueta o nombre/descripción de cualquier ajuste; filtra por origen (**propios**, **comunidad** o **portadas**) y por estado (**todos**, **activos** o **inactivos**). El contador de cada filtro se actualiza al momento.
- **Lista de módulos**: agrupa los módulos por origen, muestra su icono, nombre y descripción breve, y permite activarlos o desactivarlos con el interruptor de cada fila sin salir de la lista.
- **Ficha del módulo**: muestra el icono, la etiqueta de origen, el estado, los avisos de recarga y el interruptor principal. Debajo se explican las advertencias del módulo, sus ajustes propios y el contenido específico de su panel.
- **Ajustes legibles**: los ajustes booleanos usan interruptores; los de selección usan botones segmentados o desplegables; los numéricos y deslizantes muestran rango y valor actual; los de color combinan selector y campo hexadecimal; las claves y textos largos se pueden mostrar u ocultar. Todos los cambios se guardan al instante.
- **Paneles propios**: **Personalización** y **Dictado por voz** conservan sus controles completos (vista previa, paleta, capas, proveedor, clave, modelo…) sin duplicar ajustes genéricos. **Misiones**, **Dispositivo** y el resto de módulos muestran sus ajustes en la ficha y sus notas, créditos, atribución y controles adicionales en el cuerpo del módulo.
- **Accesibilidad y diseño adaptable**: interruptores y botones tienen etiquetas y foco visibles, el panel se adapta a contenedores estrechos y respeta `prefers-reduced-motion`. Los créditos, licencias y avisos de cada add-on se mantienen visibles en su ficha.

## Módulo Misiones

El módulo lee tus Discord Quests desde el cliente de Discord y muestra en una lista las misiones activas o completadas pendientes de reclamar. Nada se ejecuta en segundo plano de forma automática: tú eliges qué misión activar y cuándo detenerla.

Cada misión muestra:

- Nombre, aplicación y recompensa (por ejemplo, `+30 Orbs`).
- Estado (`Sin inscribir`, `En curso`, `Completada · recompensa pendiente` o `Reclamada`).
- Tareas, progreso, objetivo y notas de cada una.
- Botones **Completar misión**, **Detener misión** y **Reclamar recompensa**.

Al pulsar **Completar misión**, Cordy se inscribe en la misión si aún no lo estabas y ejecuta las tareas con la estrategia configurada. Solo se permite **un trabajo activo a la vez** para reducir el riesgo. Si una misión `OR` ofrece varias tareas, Cordy prueba la siguiente tarea ejecutable si la primera falla; en misiones `AND` intenta todas las necesarias. Al terminar, la recompensa se reclama de forma manual.

### Estrategias configurables

Cada familia de tareas tiene su propia estrategia en los ajustes de Cordy:

- **Jugar en PC (`PLAY_ON_DESKTOP`, `PLAY_ON_DESKTOP_V2`)**: `auto` intenta primero un heartbeat directo por API, válido para cualquier juego y plataforma, y si Discord lo rechaza o no acredita progreso recurre a la simulación local del proceso. `direct` usa solo heartbeat directo; `spoof` usa solo la simulación local de `RunningGameStore` (requiere app de escritorio).
- **Transmitir en PC (`STREAM_ON_DESKTOP`)**: `auto` intenta heartbeat directo con una clave de voz o DM real y, si falla, mantiene la simulación local con Go Live. `direct` usa solo la API; `spoof` solo la simulación local.
- **Consolas (`PLAY_ON_XBOX`, `PLAY_ON_PLAYSTATION`)**: `auto` intenta heartbeat directo y, si falla, inicia el seguimiento de consola de Discord. `direct` o `console` fuerzan una sola vía.
- **Logros (`ACHIEVEMENT_IN_ACTIVITY`, `ACHIEVEMENT_IN_GAME`)**: `ACHIEVEMENT_IN_ACTIVITY` usa heartbeat directo y, en modo `auto`, puede recurrir al bypass OAuth con el backend Discord Says de la actividad si activas explícitamente **Permitir bypass de logros por OAuth (riesgo alto)**. `ACHIEVEMENT_IN_GAME` intenta heartbeat directo, pero Discord valida ese logro con el juego vinculado.
- **Tareas desconocidas**: se intentan completar mediante heartbeat directo con la aplicación de la misión y las notas indican que no es un tipo conocido.

La simulación local de juego parchea `RunningGameStore` (`getRunningGames`, `getGameForPID`, `getVisibleGame`, `getVisibleRunningGames`, `getCandidateGames` y `getRunningDiscordApplicationIds`) con metadatos reales de la aplicación, y puede mantener la sesión simulada una cola aleatoria configurable tras completar la misión. Todo se restaura al detener, desactivar el módulo o reconectar.

### Tareas y estado real

| Tarea | Estrategia | Notas |
| --- | --- | --- |
| `WATCH_VIDEO` | Progreso REST | Envía el progreso del vídeo en tiempo real sin reproducirlo. |
| `WATCH_VIDEO_ON_MOBILE` | Progreso REST | Igual que la anterior, sin usar el móvil. |
| `PLAY_ON_DESKTOP` | Directo / local / auto | Heartbeat directo con `application_id` o proceso simulado local; sin instalar el juego. |
| `PLAY_ON_DESKTOP_V2` | Directo / local / auto | Igual que `PLAY_ON_DESKTOP`, usando la aplicación propia de la tarea. |
| `STREAM_ON_DESKTOP` | Directo / local / auto | Heartbeat directo con clave `call:`/`guild:` o simulación local con Go Live real y espectador. Discord puede exigir la transmisión real. |
| `PLAY_ACTIVITY` | Heartbeat directo | Envía heartbeats con clave de voz/DM y aplicación de la misión, sin abrir el juego. |
| `PLAY_ON_XBOX` | Directo / consola / auto | Intenta heartbeat directo y seguimiento de consola. Sin cuenta de consola vinculada y en línea, Discord puede rechazarlo. |
| `PLAY_ON_PLAYSTATION` | Directo / consola / auto | Igual que Xbox, con cuenta de PlayStation vinculada y en línea. |
| `ACHIEVEMENT_IN_ACTIVITY` | Heartbeat / Discord Says / auto | Heartbeat directo y, con bypass OAuth explícito, progreso en `discordsays.com`. Revoca solo las concesiones OAuth nuevas. |
| `ACHIEVEMENT_IN_GAME` | Heartbeat directo | Se intenta, pero Discord valida el logro obtenido realmente dentro del juego vinculado; no existe backend de actividad que simular. |
| Tipos desconocidos | Heartbeat directo | Se intentan con la aplicación de la misión; Discord puede rechazarlos si exige otra validación. |

El bypass OAuth de logros habla con el backend de la actividad desde el proceso principal de Electron (`native.ts`) para evitar bloqueos de CSP, valida todos los identificadores y no registra tokens, códigos ni tickets. En navegador puede fallar por CORS/CSP; se recomienda la app de escritorio con Vencord.

### Reclamar recompensas

El botón **Reclamar recompensa** utiliza la acción nativa de Discord cuando está disponible para que puedas resolver una posible ventana CAPTCHA. Si no se encuentra esa acción, usa la API REST de Discord como alternativa. Las recompensas de tipo código pueden abrir el flujo nativo correspondiente.

## Módulo Dispositivo

Añade junto a cada mensaje un indicador de la plataforma que su autor está usando **en ese momento** según la presencia de Discord: ordenador, navegador web, móvil, consola/juego integrado o VR. Se puede mostrar solo el icono, solo el texto o ambos.

- El indicador usa `PresenceStore` (y `SessionsStore` para tu propia cuenta cuando está disponible). No guarda ni inventa un dispositivo histórico por mensaje: si el autor cambia de plataforma, el indicador cambia.
- Añade un adorno de mensaje con identificador propio (`cordy-device-indicator`) y no parchea el cliente ni modifica el plugin oficial `PlatformIndicators`.
- Si `PlatformIndicators` también está mostrando indicadores en mensajes, Cordy avisa de la posible duplicación y permite desactivar su propio módulo con un clic.

## Módulo Personalización

El módulo **Personalización** (`personalizacion`, ajuste `enablePersonalizacion`) viene **desactivado por defecto** y permite cambiar dos cosas por separado, con una **vista previa en vivo** en su ficha del panel de Cordy. Mientras está desactivado, el panel sirve como taller de diseño, pero no modifica Discord ni inyecta estilos.

### Icono de Inicio de Discord

- **Plantillas propias**: Original de Discord, Corazón, Estrella, Luna, Rayo, Corona, Gato, Fantasma, Cohete y Calavera.
- **Imagen propia**: URL `http(s)://…` o `data:image/…` (se recomienda cuadrada y con fondo transparente).
- **Color, escala, brillo y animación**: color hexadecimal opcional, escala de 0,6× a 1,6×, resplandor con color e intensidad configurables (desactivado por defecto) y animaciones Pulso, Flotar, Vaivén, Rebote o Girar.
- **Capas decorativas pintadas encima**: corona, orejas de gato, aureola, gafas, mejillas y destellos, además de un emoji o símbolo propio de hasta 12 caracteres que se puede colocar en seis posiciones y atenuar con la opacidad de capas.

Las plantillas y capas son dibujos SVG propios de Cordy. El módulo marca el icono nativo de Inicio (selector `guildsnav___home` y clases `homeIcon_`) y añade una capa absoluta sobre él. Mientras está activado, un `MutationObserver` y un `ResizeObserver` mantienen la decoración si Discord vuelve a dibujar la barra de servidores; al desactivarse se retiran atributos, capas, observadores, oyentes y estilos.

### Colores de la interfaz

- **Paletas predefinidas**: Original de Discord, Medianoche, Neón, Bosque, Atardecer, Lavanda, Carmesí, Océano y Oscuridad (AMOLED).
- **Paleta personalizada**: diez colores editables (fondo, superficie, elevado, acento, acento secundario, texto, texto apagado, peligro, éxito y aviso) con selector de color y campo hexadecimal, más un degradado opcional en botones y acentos.
- **Redondeo de bordes**: radio configurable de 0 a 24 px para botones, campos, tarjetas y menús (0 conserva el aspecto original).
- **CSS propio**: reglas adicionales que se aplican al final mientras el módulo está activo.

La paleta y el CSS se inyectan en una etiqueta `<style id="cordy-personalizacion-runtime">` que se elimina por completo al desactivar el módulo. No necesita recargar Discord, no aplica parches estáticos y no envía datos ni modifica tu cuenta.

> [!NOTE]
> La personalización es solo visual. El **CSS propio** se aplica tal cual lo escribas: evita reglas que oculten avisos, botones de seguridad o elementos de moderación. Si usas `ClientTheme` u otro plugin de temas, activa solo uno para los colores base de la interfaz.

## Módulo Dictado por voz

El módulo **Dictado por voz** (`dictado`, ajuste `enableDictado`) viene **activado por defecto** y añade un botón de micrófono a la barra de cualquier chat. Púlsalo una vez para grabar con el micrófono de Discord y otra vez para detener la grabación, transcribirla y entregar el texto:

- **Insertar en la caja de chat** (modo predeterminado): el texto aparece en la caja de chat para que lo revises, lo completes o lo envíes tú mismo.
- **Enviar el mensaje directamente**: al terminar la transcripción se envía al canal actual.
- La grabación se detiene sola al alcanzar la duración máxima configurada (120 s por defecto, entre 10 y 600 s) y el botón muestra el estado con iconos y animación (grabando, preparando micrófono o transcribiendo).
- Si el micrófono no tiene permiso o está ocupado, el panel y un aviso indican la causa. El botón se cancela pulsando de nuevo mientras prepara el micrófono.

### Proveedores y precisión

La transcripción no usa la Web Speech API del navegador (poco fiable en Electron): Cordy graba con `MediaRecorder` usando el dispositivo de entrada configurado en Discord, convierte el audio a **WAV mono de 16 kHz** y lo envía al proveedor elegido desde el proceso principal de Electron (`native.ts`) para evitar CSP/CORS.

| Proveedor | Clave | Modelo predeterminado | Notas |
| --- | --- | --- | --- |
| **OpenAI** | Obligatoria (`sk-…`) | `gpt-4o-mini-transcribe` | También acepta `gpt-4o-transcribe` o `whisper-1`. Buena precisión y puntuación. |
| **Groq** | Obligatoria (`gsk_…`) | `whisper-large-v3-turbo` | Muy rápido y con plan gratuito; también acepta `whisper-large-v3` o `distil-whisper-large-v3-en`. |
| **Personalizado** | Opcional | El que indiques | Cualquier servidor compatible con la API de transcripciones de OpenAI, por ejemplo whisper.cpp, faster-whisper o Speaches en tu equipo. |

El endpoint personalizado debe aceptar `POST` multipart en `/audio/transcriptions`; si indicas una URL base sin esa ruta, Cordy la añade automáticamente. Por seguridad solo se permite `http://` en `localhost`, `127.0.0.1` o `::1`; el resto de destinos debe usar `https://`. La clave de API se guarda en la configuración local de Vencord y solo se envía al proveedor seleccionado en cada petición; no se registra en los logs. El audio se envía al proveedor desde el proceso principal, no se guarda en disco y no pasa por servidores de Cordy. Junto con el audio se envían el modelo, el idioma fijado (si no es automático) y el texto de **Contexto y vocabulario**, que ayuda a reconocer nombres propios, siglas y jerga.

> [!NOTE]
> **Dictado por voz** necesita la app de escritorio de Discord con Vencord y su helper nativo (`dictadoTranscribe` en `native.ts`). En la versión web del cliente el botón no puede transcribir. Envía audio a un servicio externo salvo que uses un servidor personalizado local; revisa la privacidad y los términos del proveedor que elijas. El uso de OpenAI o Groq puede tener coste o límites de cuota.

## Add-ons comunitarias incluidas

Las doce add-ons comunitarias se integraron como módulos `CordyModule` independientes, con su propio ajuste `enable*` y sin registrar plugins adicionales en Vencord. Todas están **desactivadas por defecto** para que la instalación sea conservadora: actívalas una a una desde su ficha en el panel de Cordy o desde su interruptor en la lista de módulos.

- Cada módulo limpia sus oyentes, menús, adornos, temporizadores, parches en tiempo de ejecución y APIs propias en `stop()`.
- Los ajustes internos de NotifyUserChanges, ChannelTabs, CompactDMBar y FollowUser necesarios para recordar datos se guardan en claves ocultas de Cordy (`hidden: true`).
- Los módulos que dependen de parches estáticos de Vencord indican en su ficha que hace falta **recargar Discord** al activarlos o desactivarlos con el cliente abierto. Los guards en tiempo de ejecución impiden que sigan actuando cuando el módulo está desactivado.
- Se conservan autores, atribución y licencia original de cada add-on en la cabecera de sus archivos, en el panel de créditos de cada módulo y en esta tabla.
- Cordy no sustituye ni desactiva ningún plugin externo: solo avisa de solapamientos y ofrece desactivar sus propios módulos.

| Add-on | Ajuste de activación | Autor(es) originales | Licencia | Recarga al activar/desactivar | Qué hace y avisos |
| --- | --- | --- | --- | --- | --- |
| **FakeDeafen** | `enableFakeDeafen` | Nandak070 | GPL-3.0-or-later | Sí (parche del botón) | Simula sordera y silencio ante los demás sin dejar de oír; añade botón en la cuenta y atajo `Ctrl+Mayús+Q` opcional. Simular estados de voz puede incumplir normas de servidores o Discord; no lo uses para eludir moderación. |
| **VoiceChatUtilities** | `enableVoiceChatUtilities` | Nandak070 y dutake | GPL-3.0-or-later | No | Añade acciones masivas al menú contextual de canales de voz: desconectar, silenciar, ensordecer o mover a todos sus miembros. Requiere permisos y puede conllevar sanciones si se abusa; pausas configurables con `waitAfter` y `waitSeconds`. |
| **BetterActivities** | `enableBetterActivities` | Vendicated, D3SOX, Arjix, AutumnVN, thororen e IllusiuonOfLiving | GPL-3.0-or-later | Sí (parches de lista de miembros y estado; el popout no) | Muestra iconos de actividad en la lista de miembros, un carrusel con todas las actividades en perfiles y el panel de actividades de la cuenta. El popout de perfil responde al cambio al instante y conserva las actividades nativas cuando el módulo está desactivado; los parches de lista de miembros y estado de actividad requieren recargar Discord si cambias su activación en caliente. |
| **FollowUser** | `enableFollowUser` | Nandak070 | GPL-3.0-or-later | Sí (indicador de barra superior) | Sigue a un usuario por voz desde su menú contextual y entra automáticamente en su canal. Añade indicador en la barra superior y opciones conservadoras (`executeOnFollow`, `onlyManualTrigger`, `followLeave`, `autoMoveBack`, `channelFull`). Respeta la privacidad y las normas del servidor. |
| **NotifyUserChanges** | `enableNotifyUserChanges` | 0fau y najette | GPL-3.0-or-later | No | Vigila cambios de estado, voz, perfil, apodo y actividad de las personas elegidas y muestra notificaciones animadas con historial y filtros. Puede resultar intrusivo; avisa solo a quien corresponda y respeta las expectativas de privacidad del servidor. |
| **ChannelTabs** | `enableChannelTabs` | kamaras | GPL-3.0-or-later | No | Barra de pestañas para canales, mensajes directos, rutas y grupos, con fijado, restauración, menús contextuales y atajos. Usa el registro interno de atajos de Cordy (no necesita `settingsHub`) y expone `window.__channelTabs` solo mientras el módulo está activo. |
| **HotkeyNav** | `enableHotkeyNav` | kamaras | GPL-3.0-or-later | No | Atajos de teclado y pistas visuales para saltar a notificaciones, mensajes directos, servidores y canales. Usa el registro interno de Cordy compatible con `_libKeybindRegistry` sin sobrescribir el de otros plugins. |
| **MinimalCallBar** | `enableMinimalCallBar` | kamaras | GPL-3.0-or-later | No | Sustituye el panel grande de llamadas por una barra compacta de 32 px para llamadas privadas y canales de voz, con avatares, duración, ping, tooltip y menús de volumen/silencio local. Expone `window.__minimalCallBar` solo mientras está activo y se integra con ChannelTabs (módulo de Cordy) en modo pestaña. |
| **BetterBlockIgnore** | `enableBetterBlockIgnore` | kamaras (basado en NoBlockedMessages de rushii, Samu y jamesbt365) | GPL-3.0-or-later | Sí (parches de mensajes, reacciones y lista de miembros) | Oculta de forma más completa mensajes, respuestas, menciones, reacciones y filas de la lista de miembros de usuarios bloqueados o ignorados. Los filtros en tiempo de ejecución se apagan al instante, pero retirar los parches estáticos exige recargar Discord. |
| **CompactDMBar** | `enableCompactDMBar` | itsmeares | GPL-3.0-or-later | Sí (botón del panel de cuenta) | Permite alternar la barra lateral de Inicio/Mensajes directos entre el diseño normal y una barra compacta solo con iconos, recordando anchuras por ruta con claves ocultas. |
| **EntranceSounds** | `enableEntranceSounds` | itsmeares | GPL-3.0-or-later | Sí (parches del motor de voz y selector) | Desbloquea el selector nativo de sonidos de entrada sin necesidad de Nitro y reproduce sonidos de entrada en canales de voz de otros servidores mezclándolos localmente con el micrófono. **Riesgo alto de ToS**; desactívalo y recarga Discord si notas eco, cortes o problemas de audio. |
| **AntiRickroll** | `enableAntiRickroll` | Nandak070 | MIT (con componentes de Vencord GPL-3.0-or-later) | No | Muestra un aviso visible en mensajes que contienen enlaces de Rickroll conocidos, enmascarados o añadidos por ti (`customLinks`, `customVideoIds`). Solo es informativo: no bloquea ni modifica mensajes ni enlaces. |

## Add-ons portadas de Vencord, Equicord y otros proyectos

Las diecinueve add-ons portadas se integraron como módulos `CordyModule` independientes, con su propio ajuste `enable*` y sin registrar plugins adicionales en Vencord. Todas están **desactivadas por defecto** y se activan una a una desde su ficha en el panel de Cordy o desde su interruptor en la lista de módulos. Se conservan los autores originales, la atribución y la licencia de cada proyecto en las cabeceras de los archivos, en los paneles de créditos y en esta tabla.

- Los módulos que usan parches estáticos están declarados en `index.tsx` y sus helpers consultan el estado del módulo en tiempo real, por lo que pueden activarse y desactivarse sin recargar salvo donde se indica.
- Los módulos con código en el proceso principal incluyen su propio `native.ts` dentro de la carpeta del módulo; los wrappers del `native.ts` raíz validan el remitente de Discord y los argumentos antes de delegar en ese código.
- Las vistas previas, exportaciones y descargas solo se ejecutan cuando tú las solicitas desde la interfaz de Discord.

| Add-on | Ajuste de activación | Autor(es) originales | Origen y licencia | Recarga al activar/desactivar | Qué hace y avisos |
| --- | --- | --- | --- | --- | --- |
| **BetterPollDetails** | `enableBetterPollDetails` | lethied | Equicord, GPL-3.0-or-later | No | Muestra porcentajes y recuentos de votos en las encuestas antes de votar o de que caduquen, sin impedir votar ni alterar los votos. |
| **UnreadCountBadge** | `enableUnreadCountBadge` | Joona | Equicord, GPL-3.0-or-later | No | Añade una insignia numérica con los mensajes sin leer junto a canales e hilos. Permite mostrarla en silenciados y limitar la cifra a «+99». |
| **MediaPlaybackSpeed** | `enableMediaPlaybackSpeed` | D3SOX | Equicord, GPL-3.0-or-later | Sí (parches de los controles de reproducción) | Añade un botón de velocidad de 0,25× a 3,5× para mensajes de voz, audios y vídeos, con velocidad inicial configurable por tipo. |
| **ReplyPingControl** | `enableReplyPingControl` | ant0n, MrDiamond y keircn | Equicord, GPL-3.0-or-later | No | Decide si recibes ping cuando alguien responde a tus mensajes; admite aviso siempre, lista de permitidos y lista de bloqueados por ID (la de bloqueados tiene prioridad). |
| **FindReply** | `enableFindReply` | newwares | Equicord/Vencord, GPL-3.0-or-later | No | Añade al menú del mensaje un botón para saltar a su primera respuesta y, si hay varias, recorrerlas con un navegador flotante. Puede incluir menciones o respuestas a otros mensajes del autor. |
| **BetterInvites** | `enableBetterInvites` | iamme y thororen | Equicord, GPL-3.0-or-later | No | Muestra la caducidad de la invitación, quién la envió con enlace a su perfil y permite entrar como observador en servidores descubribles. Explorar servidores ajenos debe hacerse respetando sus normas. |
| **MessageLinkTooltip** | `enableMessageLinkTooltip` | Kyuuhachi | Equicord, GPL-3.0-or-later | No | Muestra una vista previa del mensaje al pasar el ratón por enlaces a mensajes, respuestas y reenvíos. Cada tipo se activa por separado y el estilo puede ser automático, compacto o cómodo. |
| **ExportMessages** | `enableExportMessages` | veygax y dat_insanity | Equicord, GPL-3.0-or-later | Sí (solo la exportación de contactos) | Añade al menú del mensaje la opción de exportarlo a un archivo de texto con autor, fecha, adjuntos y embeds. Opcionalmente añade un botón en Amigos para copiar contactos y solicitudes en JSON; esa parte usa parches estáticos. |
| **DownloadAllAttachments** | `enableDownloadAllAttachments` | dhopcs y ShaunLWM | Equicord, GPL-3.0-or-later | No | Añade al menú del mensaje un botón para descargar todos sus adjuntos en un ZIP (o uno a uno si solo hay uno). Cada adjunto se descarga desde el proxy de Discord; la opción de archivos no multimedia añade la URL original como alternativa. Límite total de 1 GB. |
| **SplitLargeMessages** | `enableSplitLargeMessages` | Reycko y justjxke | Equicord, GPL-3.0-or-later | Sí (parches del límite de envío si se activa tras iniciar Discord) | Divide en varios mensajes los textos que superan el límite de Discord (2000 caracteres, o 4000 con Nitro), respetando saltos de línea, espacios o corte estricto, con retraso configurable y opciones de modo lento. |
| **RecentDMSwitcher** | `enableRecentDMSwitcher` | mmeta | Equicord, GPL-3.0-or-later | No | Permite mantener Ctrl y pulsar Tab para recorrer los MD y grupos recientes (Ctrl+Mayús+Tab al revés); al soltar Ctrl se abre el seleccionado. Muestra superposición estilo Alt+Tab, aviso emergente o nada, y guarda el historial localmente. |
| **VoiceRejoin** | `enableVoiceRejoin` | omaw y keircn | Equicord, GPL-3.0-or-later | No | Guarda el último canal de voz o llamada y vuelve a entrar al reiniciar Discord tras un retraso configurable, con caducidad y reglas para no reconectar a llamadas terminadas o canales vacíos. Los datos son locales. |
| **IgnoreCalls** | `enableIgnoreCalls` | TheArmagan y thororen | Equicord, GPL-3.0-or-later | No | Añade opciones en los menús de usuarios y grupos para ignorar sus llamadas temporal o permanentemente, y un botón en la llamada entrante para descartarla. Las llamadas temporales se olvidan al reiniciar; las permanentes se guardan por ID en los ajustes. |
| **ContentWarning** | `enableContentWarning` | camila314 | Equicord, GPL-3.0-or-later | No | Difumina los mensajes que contienen las palabras o frases configuradas (sin distinguir mayúsculas y con coincidencia parcial) hasta pasar el ratón o hacer clic. Es solo visual y no modifica el mensaje. |
| **ZipPreview** | `enableZipPreview` | justjxke | Equicord, GPL-3.0-or-later | No | Añade un desplegable bajo los adjuntos ZIP para explorar carpetas, leer archivos de texto y ver imágenes sin descomprimirlos. En escritorio descarga el ZIP desde el proceso principal con confirmación previa; límite de 50 MB, 1000 entradas y 10 MB por vista previa. |
| **Global Search** | `enableGlobalSearch` | Jaisal (AtomicByte) | Global Search, GPL-3.0-or-later | No | Añade una lupa a la barra del chat para buscar mensajes por contenido en todos tus MD o servidores, con paginación y salto directo al resultado. Usa los endpoints internos de búsqueda de Discord con tu sesión actual. |
| **FocusMode** | `enableFocusMode` | AutumnVN | FocusMode (AutumnVN), GPL-3.0-or-later | No | Oculta y silencia todos los servidores y canales privados salvo los incluidos en las listas blancas. No abandona servidores ni borra o marca mensajes como leídos; al desactivarlo se restaura la vista normal. |
| **ExportToMarkdown** | `enableExportToMarkdown` | miwgel | ExportToMarkdown, MIT | No | Añade al menú contextual de canales, hilos, MD y grupos la opción de exportar su historial a Markdown por intervalos de fechas, con encabezados, respuestas, embeds, adjuntos, reacciones, mensajes fijados, sistema y, si está disponible, historial de ediciones. Reintenta y espera ante límites de peticiones; incluye registro de depuración opcional. |
| **Transmisiones** | `enableTransmisiones` | Kaitlyn y ThaUnknown (WebScreenShareFixes); Arjix, D3SOX, Ven, fawn, captain, Nuckyz, AutumnVN y sadan (FakeNitro) | Vencord, GPL-3.0-or-later | Sí (parches de transmisión) | Quita el tope de 2500 kbps en Vencord Web y Vesktop, activa audio estéreo con más bitrate, mejora el arranque de la imagen, prefiere H264 por hardware, evita picos de audio en las vistas previas y desbloquea las opciones de calidad Nitro y los requisitos de mejora del servidor. No aumenta el límite de subida de archivos; los parches WebRTC solo existen en navegador y Vesktop. |

> [!NOTE]
> **ZipPreview** y **ExportToMarkdown** usan helpers del proceso principal (`fetchDiscordAttachment`, `initLog` y `debugLog` del `native.ts` raíz). En la versión web del cliente, ZipPreview intenta descargar directamente desde el renderer y el registro de depuración de ExportToMarkdown cae a la consola del navegador; la exportación a Markdown y el resto de funciones siguen disponibles en navegador. **BetterInvites** solo permite explorar servidores que Discord marque como descubribles; no elude invitaciones privadas ni requisitos de acceso.
>
> **Transmisiones** usa parches estáticos y necesita recargar Discord al activarse, desactivarse o cambiar sus opciones. En Discord de escritorio solo se desbloquean las opciones de calidad Nitro y se eliminan los requisitos de mejora; el tope de bitrate y los ajustes WebRTC (audio estéreo, H264 por hardware y AV1 opcional) se aplican en Vencord Web y Vesktop. AV1 solo se ofrece cuando el equipo puede codificarlo por hardware; activarlo en otros equipos puede dejar transmisiones cargando indefinidamente. Desbloquear calidades reservadas a Nitro o mejoras del servidor puede contravenir las condiciones de Discord: actívalo bajo tu responsabilidad.



## Compatibilidad y menos conflictos

Cordy no pisa ni desactiva otros plugins. Cada módulo se puede activar o desactivar desde el interruptor de la lista, desde su ficha en el panel de Cordy o desde su ajuste `enable*`. El panel muestra una sección de **Compatibilidad con otros plugins** con los solapamientos activos:

- **Misiones** avisa si detecta plugins de misiones no oficiales activos (`OrionQuests`, `Questify`, `KornolQuest`, `DiscordQuestCompleter`, `BypassQuests`, `DiscordQuests`, `QuestCompleter`), porque podrían duplicar heartbeats o competir por las mismas misiones.
- **Dispositivo** avisa si `PlatformIndicators` está activo y puede duplicar los iconos en mensajes.
- **Personalización** avisa si `ClientTheme` está activo porque ambos cambian los colores globales de la interfaz; la personalización del icono y las capas no se ve afectada por ese solapamiento.
- Las add-ons comunitarias avisan de sus solapamientos con plugins externos equivalentes o relacionados (por ejemplo `FakeDeafen`/`FakeMute`, `VoiceChatUtilities`, `BetterActivities`/`MemberListActivities`/`UserVoiceShow`, `FollowUser`, `NotifyUserChanges`/`RelationshipNotifier`/`UserNotifications`, `ChannelTabs`/`OpenInNewTab`, `HotkeyNav`/`KeybindRegistry`, `MinimalCallBar`/`CallBar`, `BetterBlockIgnore`/`NoBlockedMessages`, `CompactDMBar`/`BetterDMList`, `EntranceSounds`/`Soundboard` y `AntiRickroll`).
- Las add-ons portadas avisan si está activo su plugin original o equivalente (`BetterPollDetails`, `UnreadCountBadge`, `MediaPlaybackSpeed`, `ReplyPingControl`, `FindReply`, `BetterInvites`, `MessageLinkTooltip`, `ExportMessages`, `DownloadAllAttachments`, `SplitLargeMessages`, `RecentDMSwitcher`, `VoiceRejoin`, `IgnoreCalls`, `ContentWarning`, `ZipPreview`, `Global Search`, `FocusMode`, `ExportToMarkdown` y `Transmisiones`, que avisa de `WebScreenShareFixes` y `FakeNitro`), porque duplicarían botones, parches o vistas previas.
- El registro de conflictos también comprueba los **otros módulos de Cordy activos** con el mismo identificador o nombre, de modo que, si conviven módulos propios relacionados (por ejemplo ChannelTabs y MinimalCallBar, o FollowUser y VoiceChatUtilities), el panel muestra el aviso con su contexto aunque el plugin externo no esté instalado.
- Los avisos indican el módulo y el plugin implicados, ofrecen una recomendación y permiten **Desactivar módulo** o **Aplicar configuración de menos conflictos** (desactiva los módulos de Cordy con conflictos importantes; los avisos informativos se muestran pero no se desactivan automáticamente).

Si quieres el modo más conservador, deja todas las add-ons comunitarias desactivadas, desactiva los módulos que no uses y no tengas a la vez dos herramientas que ejecuten misiones o realicen la misma acción sobre voz o mensajes.

## Instalación

Cordy es un **userplugin** de Vencord: se coloca dentro de una copia local de Vencord y se compila con él. Tienes una guía detallada para **Windows**, **macOS** y **Linux** en [INSTALACION.md](INSTALACION.md).

### Requisitos

- Node.js 18 o superior (probado con Node 22).
- [pnpm](https://pnpm.io/).
- [Git](https://git-scm.com/).
- Una copia local de Vencord (por ejemplo, `git clone https://github.com/Vendicated/Vencord`).

### Instalación con el script

**Linux y macOS:**

```bash
git clone https://github.com/Chico-Estudioso/Cordy.git
cd Cordy
chmod +x scripts/instalar.sh
./scripts/instalar.sh /ruta/a/tu/Vencord
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/Chico-Estudioso/Cordy.git
cd Cordy
powershell -ExecutionPolicy Bypass -File .\scripts\instalar.ps1 -VencordDir C:\ruta\a\tu\Vencord
```

Los scripts copian los archivos del plugin en `Vencord/src/userplugins/cordy`, incluidos `native.ts` y todo `modules/` de forma recursiva (también los `native.ts` internos de los módulos). No uses un symlink directo a este repositorio: el empaquetador de Vencord puede resolver los alias `@components/*`, `@webpack/*`, etc. fuera de `src/` y fallar al compilar.

Después compila e inyecta Vencord:

```bash
cd /ruta/a/tu/Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
pnpm inject
```

### Instalación manual

Copia en `Vencord/src/userplugins/cordy/` los siguientes elementos desde la raíz de Cordy:

- `index.tsx`
- `native.ts`
- `settings.ts`
- `components/`
- `modules/`

Después ejecuta `pnpm test:ts`, `pnpm build` y `pnpm inject` dentro de Vencord.

### Uso

1. Abre Discord con Vencord y activa el plugin **Cordy** en Ajustes → Vencord → Plugins.
2. Pulsa el engranaje de **Cordy** para abrir su panel. Puedes buscar «Misiones» en la lista o filtrar por **Propios** para encontrarlo; su interruptor aparece en la fila y en la cabecera de su ficha.
3. Selecciona **Misiones** y pulsa **Actualizar lista** si acabas de abrir Discord.
4. Pulsa **Completar misión** en la misión deseada y espera a que termine.
5. Cuando figure como completada, pulsa **Reclamar recompensa**.
6. Revisa tu inventario o perfil de Discord para confirmar la recompensa (Orbs, decoración, etc.).

Si la lista indica que no se pudo leer la tienda de misiones, abre la página de Misiones de Discord, espera a que cargue y vuelve a pulsar **Actualizar lista**.

## Configuración

Los ajustes se editan en el panel de Cordy (Ajustes → Vencord → Plugins → engranaje de Cordy), en la ficha del módulo correspondiente; los controles crudos de Vencord quedan ocultos para evitar duplicarlos. Los valores por defecto son conservadores, salvo **Dictado por voz**, que viene activado por defecto.

| Ajuste | Por defecto | Rango / opciones | Descripción |
| --- | --- | --- | --- |
| Activar módulo Misiones | Activado | — | Activa o desactiva el módulo de Quests y detiene cualquier trabajo en curso al desactivarlo. |
| Activar indicador de dispositivo en mensajes | Activado | — | Muestra la plataforma actual del autor junto a cada mensaje. |
| Estilo del indicador de dispositivo | Solo icono | Icono / texto / ambos | Formato visual del indicador de plataforma. |
| Intervalo de heartbeat (s) | 20 | 10–60 | Segundos entre heartbeats directos de actividad. Discord suma como máximo 2 minutos por heartbeat. |
| Intervalo de heartbeat directo de escritorio (s) | 55 | 20–120 | Segundos entre heartbeats directos de juego, transmisión, consola y logros. |
| Intervalo de progreso de vídeo (s) | 10 | 5–60 | Cada cuántos segundos se envía el progreso de las misiones de vídeo. |
| Añadir aleatoriedad (jitter) | Activado | — | Aplica ±20 % aleatorio a las esperas entre peticiones. |
| Pausa tras inscribirse (s) | 3 | 0–30 | Espera después de inscribirse antes de empezar a enviar progreso. |
| Intentar tareas de escritorio en cualquier plataforma | Activado | — | Permite intentar juego, transmisión, consola y logros en navegador, móvil o clientes alternativos mediante heartbeat directo. |
| Estrategia para jugar en PC | Automático | Automático / directo / local | Cómo completar `PLAY_ON_DESKTOP` y `PLAY_ON_DESKTOP_V2`. |
| Estrategia para transmitir en PC | Automático | Automático / directo / local | Cómo completar `STREAM_ON_DESKTOP`. |
| Estrategia para consolas | Automático | Automático / directo / consola | Cómo intentar `PLAY_ON_XBOX` y `PLAY_ON_PLAYSTATION`. |
| Permitir bypass de logros por OAuth (riesgo alto) | Desactivado | — | Habilita el flujo OAuth/Discord Says para `ACHIEVEMENT_IN_ACTIVITY`. Es la opción de mayor riesgo. |
| Estrategia para logros | Automático | Automático / heartbeat / OAuth | Cómo completar `ACHIEVEMENT_IN_ACTIVITY`; el OAuth solo se usa si el bypass está permitido. |
| Cola de sesión tras completar (min) | 2 | 0–30 | Mantiene el proceso simulado entre el 40 % y el 100 % de este máximo tras completar una misión de juego. |
| Prioridad de tipos de tarea | Lista por defecto | Lista separada por comas | Orden en que se eligen las tareas cuando una misión ofrece varias. |
| Mostrar misiones sin tareas ejecutables | Activado | — | Muestra también misiones que no tienen tareas que Cordy pueda intentar. |

### Configuración del módulo Personalización

El módulo viene desactivado por defecto y sus valores iniciales conservan el aspecto original (plantilla original, paleta original, sin brillo, animación, capas ni CSS y radio 0). Hasta que cambies alguna opción, activarlo no altera Discord.

| Ajuste | Por defecto | Descripción |
| --- | --- | --- |
| `enablePersonalizacion` | Desactivado | Activa o desactiva el módulo; al desactivarlo se limpian estilos, capas, observadores y oyentes. |
| `iconTemplate` | `original` | Plantilla del icono de Inicio: `original`, `corazon`, `estrella`, `luna`, `rayo`, `corona`, `gato`, `fantasma`, `cohete`, `calavera` o `personalizado`. |
| `iconCustomImage` | Vacío | URL `http(s)` o `data:image` usada con la plantilla `personalizado`. |
| `iconColor` | Vacío | Color hexadecimal del icono; vacío hereda el color original. |
| `iconScale` | `1` | Escala del icono (0,6–1,6). |
| `iconGlow` | Desactivado | Añade resplandor alrededor del icono. |
| `iconGlowColor` | Vacío | Color del resplandor; vacío usa el color del icono o el acento de la paleta. |
| `iconGlowStrength` | `10` | Radio del resplandor en píxeles (0–40). |
| `iconAnimation` | `none` | Animación del icono: `none`, `pulse`, `float`, `wiggle`, `bounce` o `spin`. |
| `iconOverlayCrown`, `iconOverlayCatEars`, `iconOverlayHalo`, `iconOverlayGlasses`, `iconOverlayBlush`, `iconOverlaySparkles` | Desactivados | Cada capa decorativa (corona, orejas de gato, aureola, gafas, mejillas y destellos) se activa por separado. |
| `iconOverlayEmoji` | Vacío | Emoji o símbolo extra de hasta 12 caracteres pintado como capa. |
| `iconOverlayEmojiPosition` | `top-right` | Posición del emoji: `top-left`, `top-right`, `top-center`, `bottom-left`, `bottom-right` o `center`. |
| `iconOverlayOpacity` | `100` | Opacidad de las capas decorativas en porcentaje (10–100). |
| `uiColorPreset` | `original` | Paleta: `original`, `medianoche`, `neon`, `bosque`, `atardecer`, `lavanda`, `carmesi`, `oceano`, `oscuridad` o `personalizado`. |
| `uiBackgroundColor` | `#313338` | Color de fondo principal. |
| `uiSurfaceColor` | `#2b2d31` | Color de barras laterales y paneles secundarios. |
| `uiElevatedColor` | `#383a40` | Color de tarjetas, menús y campos. |
| `uiAccentColor` | `#5865f2` | Color de acento principal. |
| `uiAccentSecondaryColor` | `#eb459e` | Color de acento secundario del degradado. |
| `uiTextColor` | `#dbdee1` | Color del texto principal. |
| `uiMutedTextColor` | `#949ba4` | Color del texto secundario y apagado. |
| `uiDangerColor` | `#f23f43` | Color de errores, acciones destructivas y estado no molestar. |
| `uiSuccessColor` | `#23a55a` | Color de estados positivos y en línea. |
| `uiWarningColor` | `#f0b232` | Color de avisos y estado ausente. |
| `uiAccentGradient` | Activado | Aplica un degradado entre el acento principal y el secundario en botones y elementos destacados. |
| `uiRadius` | `0` | Redondeo de bordes en píxeles (0–24; 0 conserva el aspecto original). |
| `uiCustomCss` | Vacío | CSS adicional aplicado al final; se recomienda editarlo desde la ficha Personalización del panel de Cordy. |

Al elegir una paleta desde el panel también se guardan sus diez colores en las claves individuales, de modo que puedes partir de una paleta y retocarla pasando al modo `personalizado`. Los cambios de cualquier clave se aplican en caliente mientras el módulo está activado.

### Configuración del módulo Dictado por voz

El módulo viene activado por defecto y no envía nada hasta que pulsas el botón del chat con un proveedor configurado. Se puede configurar desde su ficha en el panel de Cordy.

| Ajuste | Por defecto | Descripción |
| --- | --- | --- |
| `enableDictado` | Activado | Activa o desactiva el módulo y su botón de micrófono en la barra del chat; al desactivarlo se detiene cualquier grabación o transcripción en curso y se libera el micrófono. |
| `dictadoProvider` | `openai` | Proveedor: `openai`, `groq` o `custom` (servidor personalizado compatible con OpenAI). |
| `dictadoApiKey` | Vacío | Clave de API del proveedor. Obligatoria para OpenAI y Groq; opcional para un servidor personalizado local. |
| `dictadoModel` | Vacío | Modelo de transcripción. Vacío usa `gpt-4o-mini-transcribe` en OpenAI y `whisper-large-v3-turbo` en Groq; en `custom` es obligatorio indicarlo. |
| `dictadoCustomBaseUrl` | Vacío | URL base del servidor personalizado, por ejemplo `http://127.0.0.1:8000/v1`. Debe usar `https://` salvo en localhost/127.0.0.1/::1. |
| `dictadoLanguage` | `auto` | Idioma de la voz: `auto` o un código como `es`, `en`, `pt`, `fr`, `de`, `it`, `ca`, `gl`, `eu`, `ja`, `zh`, `ko`, etc. |
| `dictadoPrompt` | Vacío | Contexto y vocabulario opcional (hasta 1000 caracteres) que se envía como pista al modelo. |
| `dictadoInsertMode` | `insert` | `insert` inserta el texto en la caja de chat; `send` envía el mensaje directamente al canal actual. |
| `dictadoMaxSeconds` | `120` | Duración máxima de una grabación en segundos (10–600). Al alcanzarla se detiene y se transcribe sola. |

El botón usa el identificador propio `cordy-dictado` y se retira por completo al desactivar el módulo. El módulo no añade parches estáticos propios: se apoya en la API `ChatInputButtonAPI` de Vencord (declarada como dependencia de Cordy) y no requiere recargar Discord al activarlo o desactivarlo.

### Configuración de las add-ons comunitarias

Todas las claves `enable*` de las add-ons comunitarias empiezan en `false`. Los ajustes específicos se agrupan por módulo en el mismo panel de Cordy y se pueden cambiar sin salir de Ajustes → Vencord → Plugins → Cordy:

| Módulo | Claves de ajustes |
| --- | --- |
| **FakeDeafen** | `enableFakeDeafen`, `fakeMute`, `fakeDeafen`, `showButton`, `enableKeybind` |
| **VoiceChatUtilities** | `enableVoiceChatUtilities`, `waitAfter`, `waitSeconds` |
| **BetterActivities** | `enableBetterActivities`, `memberList`, `betterActivitiesIconSize`, `specialFirst`, `renderGifs`, `removeGameActivityStatus`, `userPopout`, `hideTooltip`, `allActivitiesStyle` |
| **FollowUser** | `enableFollowUser`, `executeOnFollow`, `onlyManualTrigger`, `followLeave`, `autoMoveBack`, `channelFull`, `followUserId` (oculta, gestionada por el módulo) |
| **NotifyUserChanges** | `enableNotifyUserChanges`; datos internos ocultos: `accounts`, `migrated`, `userIds`, `notifyStatus`, `notifyVoice` |
| **ChannelTabs** | `enableChannelTabs`, `tabBarPosition`, `showServerIcon`, `autoOpenDMs`, `autoOpenMentions`, `restoreTabs`, `tabOverflowMode`, `fontSize`, `tabHeight`, `iconSize`, `tabGap`, `tabPadding`, `tabRadius`, `bottomMargin`, `animationSpeed`, `tabMaxWidth`, `closeButtonVisibility`, `activeTabStyle`, `doubleClickAction`, `contextMenuMode`, `tabsSubmenuPosition`, `pinIconOpacity`, `closeIconOpacity`, `maxGroupIcons`, `groupChipStyle`, `emptyGroupBehavior`, `tabActionConfigs` (oculta), `savedTabs` (oculta) y las claves `keybind_*` / `keybind_*_enabled` de sus atajos |
| **HotkeyNav** | `enableHotkeyNav`, `keybind_notificationLayer`, `keybind_dmPositionalLayer`, `keybind_serverPositionalLayer`, `keybind_notificationLayer_enabled`, `keybind_dmPositionalLayer_enabled`, `keybind_serverPositionalLayer_enabled`, `trackDms`, `trackMentions`, `trackRolePings`, `trackEveryone`, `priorityOrder`, `keybind_channelNav`, `keybind_channelNav_enabled`, `channelNavMode`, `channelTimeout`, `includeCollapsedCategories`, `treatFavoritesAsCategory`, `alwaysShowHints`, `showHintsOnModHold`, `keycapSide`, `keycapStyle`, `keycapSize`, `hintOpacity` |
| **MinimalCallBar** | `enableMinimalCallBar`, `displayMode`, `showMic`, `showDeafen`, `showCamera`, `showScreenshare`, `showOverflow`, `responsiveAvatars`, `maxVisibleAvatars`, `tooltipUsers`, `tooltipDuration`, `tooltipChannel`, `hoverDelay`, `clickAction`, `expandWhenViewing`, `showVoiceTextChat`, `keepBarWhenExpanded`, `keybind_cycleMode`, `keybind_cycleMode_enabled`, `keybind_expandCollapse`, `keybind_expandCollapse_enabled` |
| **BetterBlockIgnore** | `enableBetterBlockIgnore`, `hideBlockedMessages`, `ignoreMessages`, `applyToIgnoredUsers`, `hideReactionsFromBlockedUsers`, `hideRepliesToBlockedUsers`, `hideMentionsOfBlockedUsers`, `hideSidebarMembers` |
| **CompactDMBar** | `enableCompactDMBar`; estado oculto: `compactMode`, `homeWidth`, `guildWidth` |
| **EntranceSounds** | `enableEntranceSounds` |
| **AntiRickroll** | `enableAntiRickroll`, `customLinks`, `customVideoIds` |

Los ajustes se guardan en la configuración de Vencord; los módulos que usan `createCordySettings` propagan los cambios de activación al instante. Los parches estáticos indicados en la tabla de add-ons siguen necesitando recarga de Discord para aplicarse o retirarse por completo.

### Configuración de las add-ons portadas

Todas las claves `enable*` de las add-ons portadas empiezan en `false` y se pueden cambiar desde la ficha del módulo en el panel de Cordy. Los valores indicados son los predeterminados:

| Módulo | Claves de ajustes |
| --- | --- |
| **BetterPollDetails** | `enableBetterPollDetails` |
| **UnreadCountBadge** | `enableUnreadCountBadge`, `unreadShowOnMutedChannels` (desactivado), `unreadNotificationCountLimit` (desactivado) |
| **MediaPlaybackSpeed** | `enableMediaPlaybackSpeed`, `mediaDefaultVoiceMessageSpeed` (`1`), `mediaDefaultVideoSpeed` (`1`), `mediaDefaultAudioSpeed` (`1`); rango de 0,25× a 3,5× |
| **ReplyPingControl** | `enableReplyPingControl`, `replyPingAlwaysOnReply` (desactivado), `replyPingWhitelist` (vacío), `replyPingBlacklist` (vacío) |
| **FindReply** | `enableFindReply`, `findReplyIncludePings` (desactivado), `findReplyIncludeAuthor` (desactivado), `findReplyHideButtonIfNoReply` (activado) |
| **BetterInvites** | `enableBetterInvites` |
| **MessageLinkTooltip** | `enableMessageLinkTooltip`, `messageLinkOnLink` (activado), `messageLinkOnReply` (activado), `messageLinkOnForward` (activado), `messageLinkDisplay` (`auto`; también `compact` o `cozy`) |
| **ExportMessages** | `enableExportMessages`, `exportMessagesOpenFileAfterExport` (activado), `exportMessagesExportContacts` (desactivado; requiere recargar) |
| **DownloadAllAttachments** | `enableDownloadAllAttachments`, `downloadAllFileTypes` (desactivado) |
| **SplitLargeMessages** | `enableSplitLargeMessages`, `splitSendDelay` (`1` s), `splitMode` (`newlines`; también `spaces` o `characters`), `splitInSlowmode` (desactivado), `slowmodeMax` (`5` s) |
| **RecentDMSwitcher** | `enableRecentDMSwitcher`, `rdmsVisualStyle` (`overlay`; también `toast` u `off`), `rdmsOverlayMode` (`row` o `current`), `rdmsAmountOfUsers` (`20`), `rdmsOverlayRowLength` (`5`), `rdmsOverlayShowAvatars` (activado), `rdmsToastDurationMs` (`600`) |
| **VoiceRejoin** | `enableVoiceRejoin`, `voiceRejoinDelay` (`2` s), `voiceRejoinTimeout` (`30` s), `voiceRejoinPreventMode` (`both`; también `none`, `dms` o `servers`), `voiceRejoinApplyOnlyToDms` (desactivado) |
| **IgnoreCalls** | `enableIgnoreCalls`, `ignoreCallsPermanentlyIgnoredUsers` (vacío; IDs separados por comas) |
| **ContentWarning** | `enableContentWarning`, `contentWarningWords` (vacío; palabras o frases separadas por comas), `contentWarningOnClick` (desactivado: revela al pasar el ratón) |
| **ZipPreview** | `enableZipPreview` |
| **Global Search** | `enableGlobalSearch` |
| **FocusMode** | `enableFocusMode`, `focusModeServerWhitelist` (vacío; IDs de servidor separados por comas), `focusModeDmWhitelist` (vacío; IDs de MD o grupos separados por comas) |
| **ExportToMarkdown** | `enableExportToMarkdown`, `exportMarkdownIncludeEmbeds` (activado), `exportMarkdownIncludeReactions` (activado), `exportMarkdownIncludeAttachments` (activado), `exportMarkdownIncludeEditHistory` (activado), `exportMarkdownIncludePinIndicator` (activado), `exportMarkdownIncludeSystemMessages` (activado), `exportMarkdownBatchDelay` (`600` ms), `exportMarkdownDebugMode` (desactivado) |
| **Transmisiones** | `enableTransmisiones`, `transmisionesCalidadNitro` (activado), `transmisionesQuitarLimite` (activado), `transmisionesAv1` (desactivado) |

Los ajustes de las add-ons portadas se guardan en la configuración de Vencord. Los parches estáticos de **MediaPlaybackSpeed**, **SplitLargeMessages** (para poder escribir mensajes largos si se activa tras iniciar Discord), **ExportMessages** (solo la exportación de contactos) y **Transmisiones** (activación, desactivación y todos sus ajustes) necesitan recargar Discord para aplicarse por completo; el resto de funciones y módulos respeta el estado en tiempo real.

## Limitaciones reales

- El heartbeat directo intenta funcionar en cualquier plataforma y juego, pero **Discord decide si lo acepta**: algunos clientes alternativos reciben rechazos `40001`, y el servidor puede exigir una sesión real.
- `ACHIEVEMENT_IN_GAME` no se puede falsear de forma fiable: Discord valida que el logro se haya obtenido dentro del juego vinculado. Cordy lo intenta por heartbeat directo y explica el rechazo.
- `ACHIEVEMENT_IN_ACTIVITY` con bypass OAuth implica autorizar temporalmente la aplicación y hablar con su backend; es la parte más arriesgada para la cuenta y requiere confirmar que el backend de la actividad siga disponible.
- `PLAY_ON_XBOX` y `PLAY_ON_PLAYSTATION` pueden requerir una cuenta de consola vinculada y en línea; sin ella, el seguimiento de consola devuelve el error real de Discord.
- `STREAM_ON_DESKTOP` puede requerir una transmisión Go Live real con al menos un espectador; la clave de transmisión usada por heartbeat directo se construye con un DM o canal de voz disponible.
- La disponibilidad de recompensas, tipos de tarea y eventos internos de Discord cambia con el tiempo; si Discord modifica su API o el cliente, alguna función puede dejar de estar disponible.
- El reclamo de recompensa puede requerir resolver un CAPTCHA en la ventana nativa de Discord.
- El módulo Misiones depende de que Discord haya cargado `QuestStore`; hasta entonces la lista no estará disponible.
- El indicador de dispositivo muestra la presencia actual, no el dispositivo desde el que se envió cada mensaje históricamente.
- El bypass por Discord Says requiere la app de escritorio con Vencord para usar `native.ts`; en navegador puede ser bloqueado por CORS/CSP.
- El plugin está pensado para la app de escritorio de Discord con Vencord; las estrategias de heartbeat directo se pueden intentar en otros clientes, pero no se han probado end-to-end en todos ellos.
- **MediaPlaybackSpeed**, **SplitLargeMessages** (límite de envío) y la exportación de contactos de **ExportMessages** usan parches estáticos: si los activas con Discord ya abierto, recarga Discord para que todas sus funciones queden disponibles.
- **ExportToMarkdown** descarga los mensajes por lotes de 100 con reintentos, espera ante límites de peticiones y puede tardar en canales muy grandes; el historial de ediciones solo aparece si otro plugin como MessageLogger lo conserva localmente. El modo de depuración escribe un registro en la carpeta de datos de Discord (`cordy-export-to-markdown-debug.log`).
- **ZipPreview** necesita la app de escritorio para usar la confirmación y descarga desde el proceso principal; en navegador intenta descargar directamente desde el renderer. Solo admite ZIP de hasta 50 MB, muestra como máximo 1000 entradas y omite la vista previa de entradas de más de 10 MB o de tipos no admitidos.
- **Global Search** depende de los endpoints internos de búsqueda de Discord y de tu sesión actual; puede fallar o limitar peticiones, y en la búsqueda por servidores consulta los lotes de 5 en 5. Los resultados pueden tardar unos instantes en cargar al saltar al mensaje.
- **DownloadAllAttachments** limita el tamaño total a 1 GB y omite los adjuntos que fallen avisando al final. Si activas «incluir archivos no multimedia», se intenta la URL original como alternativa y debes confiar en el remitente.
- **RecentDMSwitcher** captura Ctrl+Tab (o Cmd+Tab en macOS) mientras el módulo está activo; puede entrar en conflicto con atajos de Discord u otros plugins. El historial se guarda en el almacén local de Vencord y se puede borrar desde su panel.
- **VoiceRejoin** solo reconecta si habías estado en voz en la sesión anterior, respeta el retraso y la caducidad, y no reconecta a llamadas terminadas o canales vacíos según la configuración; si el canal ya no está disponible, cancela el intento.
- **IgnoreCalls** guarda las llamadas ignoradas temporalmente en memoria (se olvidan al reiniciar) y las permanentes como IDs en los ajustes de Cordy; se aplica a usuarios y grupos desde sus menús contextuales.
- **FocusMode** solo oculta y silencia servidores y canales privados que no estén en las listas blancas: no abandona servidores, no borra mensajes y no cambia su estado de leído. Las listas se editan por ID o desde los menús contextuales cuando el modo está desactivado.
- **Transmisiones** usa parches estáticos: activar, desactivar o cambiar sus opciones requiere recargar Discord. El tope de 2500 kbps y los ajustes WebRTC (audio estéreo, bitrate inicial, H264 por hardware y AV1 opcional) solo se aplican en Vencord Web y Vesktop; en Discord de escritorio solo se desbloquean las opciones de calidad Nitro y se eliminan los requisitos de mejora del servidor. AV1 solo se ofrece cuando el equipo tiene codificación por hardware y puede dejar transmisiones cargando indefinidamente en otros equipos. El módulo no cambia el límite de subida de archivos de Discord ni los límites del servidor de voz, y desbloquear calidad reservada a Nitro o mejoras puede contravenir las condiciones de Discord.
- **ContentWarning** hace una comparación parcial sin distinguir mayúsculas ni minúsculas; es un aviso visual y no reemplaza la moderación ni oculta el mensaje en otros clientes.
- **BetterInvites** solo permite explorar como observador servidores marcados como descubribles por Discord; respeta las normas del servidor y no elude invitaciones privadas.
- **MessageLinkTooltip** muestra la vista previa con el formato del mensaje de Discord; si el mensaje no está en caché, lo pide a la API y puede tardar o fallar si se borró o no tienes acceso.
- Las add-ons comunitarias dependen de componentes y tiendas internas de Discord que cambian entre versiones; si una actualización de Discord rompe un parche estático, desactiva el módulo y recarga Discord. Mantén siempre atribuidos a sus autores y licencias originales.
- `EntranceSounds` puede infringir los términos de servicio de Discord al desbloquear sonidos de entrada sin Nitro o reproducirlos fuera de su servidor; `FakeDeafen`, `VoiceChatUtilities`, `FollowUser` y `NotifyUserChanges` pueden chocar con normas de servidores o expectativas de privacidad. Actívalas solo si entiendes el riesgo.
- Los módulos con parches estáticos (`FakeDeafen`, `BetterActivities`, `FollowUser`, `BetterBlockIgnore`, `CompactDMBar`, `EntranceSounds`, `MediaPlaybackSpeed`, `SplitLargeMessages`, `Transmisiones` y la exportación de contactos de `ExportMessages`) pueden necesitar recarga de Discord para aplicar o retirar todos sus cambios; sus guards en tiempo de ejecución desactivan la lógica nueva mientras el módulo esté apagado.
- **Personalización** depende de los selectores y clases internas del icono de Inicio (`guildsnav___home`, `homeIcon_`); una actualización de Discord que los cambie puede requerir adaptar el módulo. El icono y las capas no se aplican a otras secciones de Discord.
- Las imágenes propias remotas de **Personalización** se cargan como fondo CSS desde su URL (la petición la realiza el cliente); usa `data:image` si prefieres no depender de un servidor externo. El **CSS propio** se ejecuta tal cual y puede ocultar o descolocar elementos si escribes reglas agresivas.
- **Personalización** aplica sus variables y reglas con `!important`; si convive con temas externos, plugins de color o CSS global, pueden solaparse. Activa una sola herramienta de tema para los colores base.
- **Dictado por voz** requiere la app de escritorio con Vencord y el helper nativo de `native.ts`; no funciona en la versión web del cliente. La transcripción depende del proveedor y de tu conexión: OpenAI/Groq pueden aplicar cuotas, costes o cambios de modelo, y un servidor personalizado debe exponer la ruta `/audio/transcriptions` compatible con OpenAI y tener el modelo instalado.
- El dictado envía el audio al proveedor elegido (salvo que sea un servidor local) y exige permiso de micrófono; si Discord está usando un dispositivo de entrada exclusivo u ocupado, puede fallar la captura. La grabación máxima es de 600 s y el audio enviado no puede superar 24 MB; la conversión a WAV de 16 kHz y las peticiones largas consumen más tiempo y recursos.
- Si cambias de canal durante una grabación, el modo **Enviar** no enviará el mensaje a otro canal: insertará el texto en la caja del canal actual y mostrará un aviso. Los textos procedentes de voz pueden contener errores propios del reconocimiento; revísalos antes de enviarlos en el modo **Insertar**.

## Arquitectura y cómo añadir otro add-on

Cada add-on es un submódulo que implementa el contrato `CordyModule` definido en `modules/types.ts`:

```ts
export interface CordyModule {
    id: string;
    name: string;
    description: string;
    settingKey?: string;
    isEnabled?: () => boolean;
    conflicts?: ModuleConflict[];
    start?(): void;
    stop?(): void;
    render(): ReactNode;
}
```

Pasos para añadir una nueva add-on:

1. Crea una carpeta dentro de `modules/`, por ejemplo `modules/mi-addon/`.
2. Implementa un objeto que cumpla `CordyModule`, con `isEnabled` conectado a un ajuste booleano si quieres que se pueda activar o desactivar por separado.
3. Declara en `conflicts` los plugins de Vencord con los que pueda solaparse, con severidad, explicación y recomendación.
4. Registra el módulo en el array `modules` de `modules/index.ts`.
5. Si el módulo usa eventos de Flux, adornos o tareas en segundo plano, límpialo todo en `stop()` y en sus propias paradas manuales.
6. Añade sus ajustes en `settings.ts` (con `onChange: () => notifyModuleSettingsChange()` si controla la activación del módulo), mapea las claves locales con `createCordySettings` si el módulo portado las usa y documenta los nuevos campos en este README.

El panel principal (`components/CordyPanel.tsx`) muestra una cabecera con estadísticas, búsqueda y filtros, una lista agrupada por origen con interruptores, una sección de compatibilidad con los conflictos activos y la ficha del módulo seleccionado. `components/moduleCatalog.ts` define el origen, icono, etiquetas, ajustes y necesidad de recarga de cada módulo; `components/ModuleSettings.tsx` pinta los controles legibles de los ajustes y `components/CordySwitch.tsx` aporta el interruptor accesible. Los ajustes de `settings.ts` se ocultan en la interfaz estándar de Vencord salvo un ancla `OptionType.CUSTOM` (`panelAnchor`) que mantiene el botón de engranaje; se siguen guardando en las mismas claves y `onChange` notifica a los módulos igual que antes.

Los módulos **Misiones** y **Dispositivo** demuestran el patrón completo: lectura de tiendas del cliente, planificación/configuración, runtime con cancelación y limpieza, adornos de mensaje, ajustes propios y avisos de convivencia. **Personalización** sirve de ejemplo para módulos visuales sin parches estáticos: inyección y retirada de CSS dinámico, observadores del DOM limitados a su objetivo y limpieza completa en `stop()`. **Dictado por voz** sirve de ejemplo para módulos que añaden un botón a la barra del chat, graban audio con el micrófono de Discord y delegan peticiones externas en `native.ts` con validación de origen, URL, clave y tamaño. Las **doce add-ons comunitarias** y las **diecinueve add-ons portadas** siguen el mismo contrato con `ModulePanel`, guards en tiempo de ejecución, parches estáticos declarados en `index.tsx` y adaptación de ajustes mediante `createCordySettings`. Los módulos con proceso principal (**ZipPreview** y **ExportToMarkdown**) colocan su código nativo en `modules/<id>/native.ts` y lo exponen a través de wrappers con validación en el `native.ts` raíz.

Para una UI nueva, añade su ficha en `components/moduleCatalog.ts` (origen, icono, etiquetas, claves de `settings.ts` y `restart` si hace falta recargar). Si el módulo pinta todos sus ajustes en su propio panel, marca `ownSettings: true` para no duplicar controles genéricos.

### Estructura del proyecto

```text
Cordy/
├── index.tsx                     # Definición del plugin Vencord y eventos Flux
├── native.ts                     # Proceso principal: Discord Says, dictado, descarga de ZIP y registro de ExportToMarkdown
├── settings.ts                   # Ajustes del plugin
├── components/
│   ├── CordyPanel.tsx            # Panel: cabecera, búsqueda, filtros, lista y ficha
│   ├── CordyPanel.css            # Estilos del panel y de los controles propios
│   ├── CordySwitch.tsx           # Interruptor accesible
│   ├── ModuleSettings.tsx        # Controles de ajustes (interruptor, selección, rango, color…)
│   ├── moduleCatalog.ts          # Origen, icono, etiquetas y ajustes de cada módulo
│   └── icons.tsx                 # Iconos SVG y logo de Cordy
├── modules/
│   ├── types.ts                  # Contrato CordyModule y conflictos
│   ├── index.ts                  # Registro, activación y detección de conflictos
│   ├── settingsHooks.ts          # Notificación de cambios de ajustes y activación
│   ├── compartido/
│   │   ├── panel.tsx             # Contenido común: detalles, notas, créditos y extras
│   │   ├── settingsAdapter.ts    # Adaptador createCordySettings sobre los ajustes de Cordy
│   │   ├── animations.css        # Animaciones compartidas
│   │   └── keybinds/             # Registro interno de atajos (basado en _libKeybindRegistry de kamaras)
│   ├── quests/
│   │   ├── index.tsx             # Módulo Misiones y sus conflictos
│   │   ├── types.ts              # Tipos de Quests de Discord
│   │   ├── quests.ts             # Lectura de QuestStore y utilidades
│   │   ├── tasks.ts              # Planificador y notas de tareas
│   │   ├── api.ts                # Peticiones REST, heartbeats y reclamo nativo
│   │   ├── achievement.ts        # Flujo OAuth/Discord Says con limpieza
│   │   ├── runtime.ts            # Ejecución, estrategias, simulación y limpieza
│   │   └── components/
│   │       └── QuestsPanel.tsx   # Interfaz del módulo Misiones
│   ├── deviceIndicator/
│   │   ├── index.tsx             # Módulo Dispositivo y sus conflictos
│   │   └── components/
│   │       └── DeviceIndicator.tsx # Adorno de mensaje con la plataforma actual
│   ├── personalizacion/
│   │   ├── index.tsx             # Módulo Personalización, observadores y limpieza
│   │   ├── colors.ts             # Utilidades de color, contraste y mezclas
│   │   ├── presets.ts            # Plantillas de icono, paletas y animaciones
│   │   ├── overlays.ts           # Capas decorativas, emoji y posiciones
│   │   ├── theme.ts              # Generación de CSS del icono y de la interfaz
│   │   ├── style.css             # Estilos del panel, vista previa y capas
│   │   └── components/
│   │       └── PersonalizacionPanel.tsx # Panel con vista previa y controles
│   ├── dictado/
│   │   ├── index.tsx             # Módulo Dictado y botón de la barra del chat
│   │   ├── runtime.ts            # Estados, grabación, transcripción y entrega del texto
│   │   ├── providers.ts          # Proveedores, validación y errores compartidos con native.ts
│   │   ├── audio.ts              # Conversión de la grabación a WAV mono de 16 kHz
│   │   ├── icons.tsx             # Iconos del micrófono, detener y transcribir
│   │   ├── style.css             # Animaciones del botón y estilos del panel
│   │   └── components/
│   │       ├── DictadoButton.tsx # Botón de micrófono de la barra del chat
│   │       └── DictadoPanel.tsx  # Panel de configuración y guía
│   ├── fakeDeafen/               # FakeDeafen (Nandak070)
│   ├── voiceChatUtilities/       # VoiceChatUtilities (Nandak070 y dutake)
│   ├── betterActivities/         # BetterActivities (Vendicated y colaboradores)
│   ├── followUser/               # FollowUser (Nandak070)
│   ├── notifyUserChanges/        # NotifyUserChanges (0fau y najette)
│   ├── channelTabs/              # ChannelTabs (kamaras)
│   ├── hotkeyNav/                # HotkeyNav (kamaras)
│   ├── minimalCallBar/           # MinimalCallBar (kamaras)
│   ├── betterBlockIgnore/        # BetterBlockIgnore (kamaras, basado en NoBlockedMessages)
│   ├── compactDMBar/             # CompactDMBar (itsmeares)
│   ├── entranceSounds/           # EntranceSounds (itsmeares)
│   ├── antiRickroll/             # AntiRickroll (Nandak070)
│   ├── betterPollDetails/        # BetterPollDetails (lethied, Equicord)
│   ├── unreadCountBadge/         # UnreadCountBadge (Joona, Equicord)
│   ├── mediaPlaybackSpeed/       # MediaPlaybackSpeed (D3SOX, Equicord)
│   ├── replyPingControl/         # ReplyPingControl (ant0n, MrDiamond y keircn, Equicord)
│   ├── findReply/                # FindReply (newwares, Equicord/Vencord)
│   ├── betterInvites/            # BetterInvites (iamme y thororen, Equicord)
│   ├── messageLinkTooltip/       # MessageLinkTooltip (Kyuuhachi, Equicord)
│   ├── exportMessages/           # ExportMessages (veygax y dat_insanity, Equicord)
│   ├── downloadAllAttachments/   # DownloadAllAttachments (dhopcs y ShaunLWM, Equicord)
│   ├── splitLargeMessages/       # SplitLargeMessages (Reycko y justjxke, Equicord)
│   ├── recentDMSwitcher/         # RecentDMSwitcher (mmeta, Equicord)
│   ├── voiceRejoin/              # VoiceRejoin (omaw y keircn, Equicord)
│   ├── ignoreCalls/              # IgnoreCalls (TheArmagan y thororen, Equicord)
│   ├── contentWarning/           # ContentWarning (camila314, Equicord)
│   ├── zipPreview/               # ZipPreview (justjxke, Equicord; native.ts propio)
│   ├── globalSearch/             # Global Search (Jaisal/AtomicByte)
│   ├── focusMode/                # FocusMode (AutumnVN)
│   └── exportToMarkdown/         # ExportToMarkdown (miwgel, MIT; native.ts propio)
├── scripts/
│   ├── instalar.sh               # Copia el plugin (incluido native.ts y modules/) a Vencord en Linux/macOS
│   └── instalar.ps1              # Copia el plugin a Vencord en Windows (PowerShell)
├── CHANGELOG.md
├── DESARROLLO.md                 # Pasos recurrentes de desarrollo, build e inyección
├── INSTALACION.md                # Guía de instalación para Windows, macOS y Linux
├── LICENSE
└── README.md
```

## Desarrollo

El flujo completo —qué copiar, cuándo hace falta `pnpm build`, cuándo `pnpm inject`, cómo probar `native.ts` y cómo publicar cambios— está detallado en [DESARROLLO.md](DESARROLLO.md).

Resumen rápido tras modificar el plugin:

```bash
./scripts/instalar.sh /ruta/a/tu/Vencord
cd /ruta/a/tu/Vencord
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
# Reinicia Discord por completo. `pnpm inject` solo hace falta la primera vez
# o tras actualizar/reinstalar Discord o Vencord.
```

## Licencia

Cordy se distribuye bajo la licencia **GNU General Public License v3.0 o posterior** (`GPL-3.0-or-later`). Consulta [LICENSE](LICENSE).

Las add-ons portadas conservan la atribución y la licencia de sus proyectos originales: **ExportToMarkdown** (miwgel) usa **MIT** y el resto de add-ons portadas de Vencord/Equicord, Global Search y FocusMode usan **GPL-3.0-or-later**. Los avisos completos figuran en la cabecera de cada archivo, en los paneles de créditos de Cordy y en las tablas de este README.
