# Changelog

Todos los cambios relevantes de Cordy se documentan en este archivo.

## [No publicado]

### Añadido

- Guía de instalación por sistema operativo en `INSTALACION.md` (Windows, macOS y Linux), enlazada desde `README.md` y `DESARROLLO.md`.
- Script `scripts/instalar.ps1` para copiar Cordy a Vencord en Windows con PowerShell, equivalente a `scripts/instalar.sh`.

## [v0.8.0] - 2026-12-28

### Añadido

- Nuevo módulo portado **Transmisiones** (`transmisiones`, ajuste `enableTransmisiones`), desactivado por defecto, que integra en Cordy las mejoras de **WebScreenShareFixes** (Kaitlyn y ThaUnknown) y de calidad de transmisión de **FakeNitro** (Arjix, D3SOX, Ven, fawn, captain, Nuckyz, AutumnVN y sadan), ambos de Vencord con licencia GPL-3.0-or-later:
  - **Quitar el límite de transmisión**: elimina el tope de 2500 kbps en Vencord Web y Vesktop, activa audio estéreo con más bitrate (mínimo 128 kbps), sube el bitrate inicial de la imagen para evitar los primeros segundos borrosos, prefiere H264 por hardware, evita picos de audio en la generación de miniaturas y corrige la retirada de `srcObject`.
  - **Calidad Nitro de transmisión**: desbloquea las opciones de calidad reservadas a Nitro (`canStreamQuality` y `canUseHighVideoUploadQuality`) y elimina los requisitos de nivel de mejora del servidor (`guildPremiumTier`) en cualquier cliente.
  - **Códec AV1 opcional**: ofrece AV1 como códec preferido solo cuando el equipo puede codificarlo por hardware; sin él queda detrás de H264.
- Ajustes nuevos en `settings.ts`: `enableTransmisiones` (desactivado), `transmisionesCalidadNitro` (activado), `transmisionesQuitarLimite` (activado) y `transmisionesAv1` (desactivado). Todos avisan de que hace falta recargar Discord.
- Entrada de **Transmisiones** en `components/moduleCatalog.ts` (origen portado, icono `broadcast`, etiquetas de búsqueda, ajustes y recarga completa) y nuevo icono `broadcast` en `components/icons.tsx`.
- Avisos de compatibilidad con los plugins `WebScreenShareFixes` y `FakeNitro`, que aplican los mismos parches o parte de ellos.
- `index.tsx` registra los parches del módulo, expone sus helpers (`transmisionesFindPreferredCodec`, `transmisionesFixAnswer`, `transmisionesGetStreamAudioBitrate` y `transmisionesGetVideoCodecs`) y amplía sus términos de búsqueda.

### Cambios

- `modules/index.ts` registra los 35 módulos (4 propios, 12 comunitarios y 19 portados).
- Documentación actualizada en `README.md` (intro, estado, tabla de add-ons portadas, ajustes, compatibilidad, limitaciones y arquitectura), `CHANGELOG.md` con esta versión y `DESARROLLO.md` con la prueba recomendada de **Transmisiones**.
- Las add-ons comunitarias y portadas siguen desactivadas por defecto; **Dictado por voz** sigue activado por defecto. No se modifica ningún otro módulo, valor por defecto, clave de ajuste, `native.ts`, script ni instalación.

### Seguridad y compatibilidad

- **Transmisiones** usa parches estáticos: activar, desactivar o cambiar sus opciones requiere recargar Discord. Sus parches WebRTC solo se incluyen en Vencord Web y Vesktop; en Discord de escritorio quedan las mejoras de calidad Nitro y de requisitos de mejora, de modo que el plugin no falla por parches ausentes.
- El módulo no aumenta el límite de subida de archivos de Discord ni modifica el servidor de voz; actúa sobre el comportamiento del cliente. Desbloquear calidades reservadas a Nitro o mejoras del servidor puede contravenir las condiciones de Discord y se activa bajo la responsabilidad de quien lo use.
- Se conservan la atribución, los avisos de copyright y la licencia original de **WebScreenShareFixes** y **FakeNitro** en la cabecera del módulo, en su panel de créditos y en la documentación.

### Verificación

- Ejecutados con éxito `./scripts/instalar.sh`, `pnpm test:ts`, `pnpm lint`, `pnpm fmt:check` y `pnpm build` sobre Vencord.
- Comprobación manual de transmisiones en Discord/Vesktop pendiente de realizar en un entorno gráfico con la app abierta (calidades Nitro sin mejora, tope de bitrate en Vesktop, audio estéreo, H264/AV1 y recarga al cambiar ajustes).

## [v0.7.0] - 2026-12-28

### Añadido

- Nuevo panel propio de Cordy (Ajustes → Vencord → Plugins → engranaje de **Cordy**), pensado para encontrar, activar y configurar módulos sin perderse entre cientos de ajustes:
  - Cabecera con logo, número de módulos activos, avisos pendientes y barra de progreso.
  - Búsqueda instantánea por nombre, descripción, etiqueta y nombre/descripción de cualquier ajuste, ignorando mayúsculas y tildes.
  - Filtros por origen (**propios**, **comunidad** y **portadas**) y por estado (**todos**, **activos** e **inactivos**), con contadores y botón para limpiar filtros.
  - Lista agrupada por origen con icono, nombre, descripción breve e interruptor accesible para activar o desactivar cada módulo sin abrir su ficha.
  - Ficha del módulo con etiqueta de origen, avisos de recarga, estado del interruptor, sección desplegable de ajustes y cuerpo específico del módulo.
  - Controles propios en español para ajustes booleanos (interruptores), selección (botones segmentados o desplegable), texto y contraseña (con mostrar/ocultar), texto multilínea, números con validación de rango, deslizantes con valor actual y colores (selector + hexadecimal).
  - Paneles propios de **Personalización** y **Dictado por voz** integrados sin duplicar sus ajustes genéricos; **Misiones**, **Dispositivo** y el resto conservan sus notas, compatibilidad, controles adicionales, atribución y licencias.
- Archivos nuevos `components/CordyPanel.css`, `components/CordySwitch.tsx`, `components/ModuleSettings.tsx`, `components/moduleCatalog.ts` y `components/icons.tsx`.
- Sección de compatibilidad desplegable con estado de cada aviso, botones para desactivar el módulo implicado y acción global para aplicar una configuración de menos conflictos.

### Cambios

- `settings.ts` oculta los controles crudos de Vencord (`hidden: true`) para que todos los ajustes se editen desde el panel de Cordy. Se añade el ancla visible `panelAnchor` de tipo `OptionType.CUSTOM` para conservar el engranaje del plugin en Vencord; los ajustes siguen guardándose en las mismas claves, con los mismos valores por defecto y los mismos `onChange`.
- `modules/compartido/panel.tsx` deja de repetir cabecera, estado e interruptor; conserva los detalles ampliados, notas, créditos/licencias y contenido adicional de cada módulo.
- Los paneles de **Misiones**, **Dispositivo**, **Personalización** y **Dictado por voz** se simplifican para no duplicar título, estado ni botones de activación; conservan sus avisos y funcionalidad.
- `components/CordyPanel.tsx` se reescribe con la nueva interfaz reactiva y `index.tsx` amplía sus términos de búsqueda con «panel», «interfaz», «ajustes», «módulos» y «filtros».
- Documentación actualizada en `README.md` (sección «Panel de Cordy», uso, estructura de archivos y desarrollo), `CHANGELOG.md` y `DESARROLLO.md` (prueba recomendada del panel).

### Seguridad y compatibilidad

- No se modifica ningún módulo funcional, valor por defecto, clave de ajuste, parche de Vencord ni script de instalación. Las add-ons comunitarias y portadas siguen desactivadas por defecto y **Dictado por voz** sigue activado por defecto.
- Cordy sigue sin registrar plugins adicionales ni modificar otros plugins; el panel solo usa APIs públicas de Vencord (`useSettings`/`settings.use`, `settings.store`, `getActiveConflicts`, `isPluginEnabled`) y componentes propios.
- Se conservan la atribución, los avisos de copyright y las licencias originales de todas las add-ons.

### Verificación

- Ejecutados con éxito `./scripts/instalar.sh`, `pnpm test:ts`, `pnpm lint`, `pnpm fmt:check` y `pnpm build` sobre Vencord.
- La comprobación visual manual en Discord queda pendiente de realizarla en un entorno con la app abierta; se recomienda repasar búsqueda, filtros, interruptores, ajustes de cada tipo, conflictos, paneles propios y guardado al cambiar de módulo o reiniciar.

## [v0.6.0] - 2026-12-28

### Añadido

- Dieciocho add-ons portadas como módulos `CordyModule` independientes, todas **desactivadas por defecto**, con atajos y ajustes propios, detección de conflictos y atribución/licencia original:
  - **BetterPollDetails** (`enableBetterPollDetails`): porcentajes y recuentos de votos visibles en encuestas antes de votar o de que caduquen. Autor original: lethied (Equicord, GPL-3.0-or-later).
  - **UnreadCountBadge** (`enableUnreadCountBadge`, `unreadShowOnMutedChannels`, `unreadNotificationCountLimit`): insignias numéricas de mensajes sin leer en canales e hilos, con opción para silenciados y límite «+99». Autor original: Joona (Equicord, GPL-3.0-or-later).
  - **MediaPlaybackSpeed** (`enableMediaPlaybackSpeed`, `mediaDefaultVoiceMessageSpeed`, `mediaDefaultVideoSpeed`, `mediaDefaultAudioSpeed`): control de velocidad de 0,25× a 3,5× para mensajes de voz, audios y vídeos, con velocidad inicial por tipo. Autor original: D3SOX (Equicord, GPL-3.0-or-later).
  - **ReplyPingControl** (`enableReplyPingControl`, `replyPingAlwaysOnReply`, `replyPingWhitelist`, `replyPingBlacklist`): control de ping al recibir respuestas con listas de permitidos y bloqueados; la lista de bloqueados tiene prioridad. Autores originales: ant0n, MrDiamond y keircn (Equicord, GPL-3.0-or-later).
  - **FindReply** (`enableFindReply`, `findReplyIncludePings`, `findReplyIncludeAuthor`, `findReplyHideButtonIfNoReply`): botón en el menú del mensaje para saltar a su primera respuesta y recorrer las demás con un navegador flotante, incluyendo opcionalmente menciones o respuestas al autor. Autor original: newwares (Equicord/Vencord, GPL-3.0-or-later).
  - **BetterInvites** (`enableBetterInvites`): caducidad de la invitación, perfil de quien invita y exploración como observador de servidores descubribles. Autores originales: iamme y thororen (Equicord, GPL-3.0-or-later).
  - **MessageLinkTooltip** (`enableMessageLinkTooltip`, `messageLinkOnLink`, `messageLinkOnReply`, `messageLinkOnForward`, `messageLinkDisplay`): vista previa al pasar el ratón por enlaces a mensajes, respuestas y reenvíos, con estilo automático, compacto o cómodo. Autor original: Kyuuhachi (Equicord, GPL-3.0-or-later).
  - **ExportMessages** (`enableExportMessages`, `exportMessagesOpenFileAfterExport`, `exportMessagesExportContacts`): exportación de mensajes a archivo de texto con autor, fecha, adjuntos y embeds; botón opcional en Amigos para copiar contactos y solicitudes en JSON. Autores originales: veygax y dat_insanity (Equicord, GPL-3.0-or-later).
  - **DownloadAllAttachments** (`enableDownloadAllAttachments`, `downloadAllFileTypes`): descarga de todos los adjuntos de un mensaje en un ZIP (o archivo único), con límite de 1 GB y proxy de Discord como vía principal. Autores originales: dhopcs y ShaunLWM (Equicord, GPL-3.0-or-later).
  - **SplitLargeMessages** (`enableSplitLargeMessages`, `splitSendDelay`, `splitMode`, `splitInSlowmode`, `slowmodeMax`): división automática de mensajes que superan el límite de Discord en fragmentos consecutivos, con retraso, modo de corte y control de modo lento. Autores originales: Reycko y justjxke (Equicord, GPL-3.0-or-later).
  - **RecentDMSwitcher** (`enableRecentDMSwitcher`, `rdmsVisualStyle`, `rdmsOverlayMode`, `rdmsAmountOfUsers`, `rdmsOverlayRowLength`, `rdmsOverlayShowAvatars`, `rdmsToastDurationMs`): cambio rápido entre MD y grupos recientes con Ctrl+Tab, superposición estilo Alt+Tab o aviso, e historial local con botón para borrarlo. Autor original: mmeta (Equicord, GPL-3.0-or-later).
  - **VoiceRejoin** (`enableVoiceRejoin`, `voiceRejoinDelay`, `voiceRejoinTimeout`, `voiceRejoinPreventMode`, `voiceRejoinApplyOnlyToDms`): reconexión automática al último canal de voz o llamada al reiniciar Discord, con retraso, caducidad y protección frente a llamadas terminadas o canales vacíos. Autores originales: omaw y keircn (Equicord, GPL-3.0-or-later).
  - **IgnoreCalls** (`enableIgnoreCalls`, `ignoreCallsPermanentlyIgnoredUsers`): opciones para ignorar llamadas temporalmente o para siempre desde usuarios y grupos, y botón para descartar llamadas entrantes. Autores originales: TheArmagan y thororen (Equicord, GPL-3.0-or-later).
  - **ContentWarning** (`enableContentWarning`, `contentWarningWords`, `contentWarningOnClick`): difuminado de mensajes con las palabras o frases configuradas hasta revelarlos con el ratón o clic. Autor original: camila314 (Equicord, GPL-3.0-or-later).
  - **ZipPreview** (`enableZipPreview`): exploración de adjuntos ZIP desde el mensaje con carpetas, vista de texto e imágenes, límite de 50 MB, 1000 entradas y 10 MB por vista previa; incluye código nativo propio con confirmación de descarga en escritorio. Autor original: justjxke (Equicord, GPL-3.0-or-later).
  - **Global Search** (`enableGlobalSearch`): lupa en la barra del chat para buscar mensajes por contenido en todos los MD o servidores, con paginación y salto directo al resultado. Autor original: Jaisal/AtomicByte (GPL-3.0-or-later).
  - **FocusMode** (`enableFocusMode`, `focusModeServerWhitelist`, `focusModeDmWhitelist`): oculta y silencia servidores y canales privados fuera de las listas blancas, editable por ID o desde los menús contextuales. Autor original: AutumnVN (GPL-3.0-or-later).
  - **ExportToMarkdown** (`enableExportToMarkdown`, `exportMarkdownIncludeEmbeds`, `exportMarkdownIncludeReactions`, `exportMarkdownIncludeAttachments`, `exportMarkdownIncludeEditHistory`, `exportMarkdownIncludePinIndicator`, `exportMarkdownIncludeSystemMessages`, `exportMarkdownBatchDelay`, `exportMarkdownDebugMode`): exportación del historial de canales, hilos, MD y grupos a Markdown por intervalos de fechas, con respuestas, embeds, adjuntos, reacciones, mensajes fijados, sistema, historial de ediciones opcional, reintentos y registro de depuración. Autor original: miwgel (MIT).
- 62 claves nuevas en `settings.ts` para los ajustes de los dieciocho módulos portados.
- Helpers nativos nuevos en `native.ts`: `fetchDiscordAttachment` (descarga de adjuntos ZIP de Discord con validación de remitente y ruta), `initLog` y `debugLog` (registro de depuración de ExportToMarkdown con validación de remitente, tipos y tamaño). El código nativo original vive en `modules/zipPreview/native.ts` y `modules/exportToMarkdown/native.ts`.
- Archivos propios de los módulos portados: estilos CSS adaptados a prefijos `cordy-`, componentes, utilidades y textos en español; `modules/zipPreview/` incluye `components.tsx`, `utils.ts`, `native.ts` y `style.css`, y `modules/exportToMarkdown/` incluye `constants.ts`, `dateUtils.ts`, `fetchMessages.ts`, `formatMarkdown.ts`, `ExportModal.tsx`, `debug.ts`, `native.ts` e `index.tsx`.

### Cambios

- `modules/index.ts` registra los 34 módulos (4 propios, 12 comunitarios y 18 portados).
- `index.tsx` importa y agrega los parches estáticos de los módulos portados, expone los helpers que usan los parches, declara las dependencias `ChatInputButtonAPI`, `MessagePopoverAPI` y `MessageEventsAPI` y amplía los términos de búsqueda.
- Importación de `@components`, `@api` y `@webpack` de Vencord en lugar de APIs específicas de Equicord; se sustituyen helpers de Equicord por equivalentes de Vencord (por ejemplo `DiscordNative.fileManager.showItemInFolder` en ExportMessages y los wrappers nativos de Cordy en ZipPreview/ExportToMarkdown).
- Documentación actualizada en `README.md` (tabla de add-ons portadas, autores, licencias, estados de recarga, ajustes y limitaciones, estructura del proyecto y licencias), `CHANGELOG.md` con esta versión y `DESARROLLO.md` con la prueba de los módulos portados y sus helpers nativos.

### Seguridad y compatibilidad

- Las dieciocho add-ons portadas empiezan desactivadas; sus guards en tiempo de ejecución respetan el estado del módulo y de sus ajustes. Los módulos con parches estáticos indican cuándo hace falta recargar Discord.
- Se conservan atribución, avisos de copyright y licencias originales en todas las cabeceras, paneles de créditos y documentación; Cordy sigue sin registrar plugins adicionales en Vencord.
- Los wrappers nativos validan el remitente de Discord (`isTrustedSender`) y los argumentos; `fetchDiscordAttachment` solo acepta rutas de adjuntos de `cdn.discordapp.com` con confirmación nativa y límite de 50 MB, y el registro de ExportToMarkdown permanece en la carpeta de datos local de Discord.
- Se mantienen sin cambios Misiones, Dispositivo, Personalización, Dictado por voz, las doce add-ons comunitarias, `./scripts/instalar.sh` y la instalación.

### Limitaciones conocidas

- **MediaPlaybackSpeed**, **SplitLargeMessages** (para escribir mensajes largos si se activa tras iniciar Discord) y la exportación de contactos de **ExportMessages** pueden requerir recargar Discord para aplicar sus parches estáticos.
- **Global Search** depende de los endpoints internos de búsqueda de Discord y de la sesión del cliente; puede fallar o limitar peticiones.
- **ExportToMarkdown** puede tardar en canales grandes y el historial de ediciones solo está disponible si otro plugin como MessageLogger lo guarda localmente.
- **ZipPreview** necesita la app de escritorio para usar el proceso principal con confirmación; en navegador recurre a la descarga desde el renderer.
- **RecentDMSwitcher** captura Ctrl+Tab mientras está activo y puede chocar con atajos de Discord u otros plugins.
- **BetterInvites** solo explora servidores descubribles; **FocusMode** solo oculta y silencia sin abandonar servidores ni modificar mensajes.

## [v0.5.1] - 2026-12-27

### Cambios

- El módulo **Dictado por voz** ahora viene **activado por defecto** (`enableDictado: true`). El botón de micrófono aparece en la barra del chat desde el inicio; el audio solo se graba y se envía al proveedor cuando se pulsa el botón y hay un proveedor configurado.
- Actualizados el panel de ajustes y la documentación para reflejar la activación por defecto y el comportamiento de privacidad.

## [v0.5.0] - 2026-12-27

### Añadido

- Nuevo módulo **Dictado por voz** (`dictado`, ajuste `enableDictado`), desactivado por defecto y con activación independiente desde su pestaña o los ajustes:
  - Botón de micrófono en la barra de cualquier chat con estados visuales para grabar, preparar el micrófono, transcribir y detener. Un clic empieza a grabar y otro detiene, transcribe e inserta o envía el texto.
  - Grabación con `MediaRecorder` usando el dispositivo de entrada configurado en Discord (con ajustes de cancelación de eco, supresión de ruido y ganancia automática), conversión a WAV mono de 16 kHz y entrega del texto en la caja de chat o envío directo al canal.
  - Proveedores **OpenAI** (`gpt-4o-mini-transcribe` por defecto, también `gpt-4o-transcribe` o `whisper-1`), **Groq** (`whisper-large-v3-turbo` por defecto, también `whisper-large-v3` o `distil-whisper-large-v3-en`) y servidor **Personalizado** compatible con la API de transcripciones de OpenAI (por ejemplo whisper.cpp, faster-whisper o Speaches en local).
  - Panel de configuración con estado del proveedor, clave de API (mostrar/ocultar), modelo, URL personalizada, idioma, contexto y vocabulario, modo insertar/enviar, duración máxima y guía de uso y privacidad.
- 9 claves nuevas en `settings.ts` para Dictado: `enableDictado`, `dictadoProvider`, `dictadoApiKey`, `dictadoModel`, `dictadoCustomBaseUrl`, `dictadoLanguage`, `dictadoPrompt`, `dictadoInsertMode` y `dictadoMaxSeconds`.
- Helper nativo `dictadoTranscribe` en `native.ts` para enviar el audio al proveedor desde el proceso principal sin CSP/CORS, con validación de origen de Discord, proveedor/URL segura, clave sin saltos de línea, MIME admitido, tamaño máximo de 24 MB y tiempo máximo de espera de 90 s.
- Módulo `modules/dictado/` con `providers.ts` (catálogo, validación y mensajes de error compartidos con el proceso principal), `audio.ts` (conversión a WAV mono de 16 kHz), `runtime.ts` (estados, grabación, transcripción y entrega), `icons.tsx`, `style.css` y los componentes `DictadoButton` y `DictadoPanel`.

### Cambios

- Registrado el módulo Dictado en `modules/index.ts` y añadidos términos de búsqueda y descripción del plugin en `index.tsx`. Cordy declara `ChatInputButtonAPI` como dependencia para inyectar el botón en la barra del chat.
- Documentación actualizada en `README.md` con el módulo Dictado, sus 9 ajustes, proveedores, privacidad, limitaciones y estructura de archivos; `CHANGELOG.md` añade la versión v0.5.0; `DESARROLLO.md` explica cómo probar el dictado y su helper nativo.

### Seguridad y compatibilidad

- **Dictado por voz** empieza desactivado. Al desactivarlo se retira el botón de la barra del chat, se detiene la grabación, se libera el micrófono, se cancelan temporizadores y se descartan transcripciones pendientes.
- La clave de API se guarda solo en la configuración local de Vencord y solo se envía al proveedor elegido; no se registra en logs. El audio no se guarda en disco ni pasa por servidores de Cordy.
- Las URLs personalizadas rechazan credenciales, parámetros y fragmentos; solo se permite `http://` en localhost, 127.0.0.1 o ::1 y el resto debe usar `https://` con redirecciones desactivadas.
- Si cambias de canal durante una grabación, el modo **Enviar** inserta el texto en la caja del canal actual en lugar de enviarlo a otro canal.
- El módulo no añade parches estáticos propios ni requiere recargar Discord al activarlo o desactivarlo; usa la API `ChatInputButtonAPI` como dependencia y su propio identificador de botón para convivir con otros botones del chat.
- Se mantienen sin cambios los módulos Misiones, Dispositivo, Personalización, las doce add-ons comunitarias, los scripts de instalación y su atribución original.

### Limitaciones conocidas

- El dictado necesita la app de escritorio con Vencord y el helper nativo de `native.ts`; en la versión web del cliente no se puede transcribir.
- La precisión, velocidad y disponibilidad dependen del proveedor; OpenAI y Groq pueden aplicar costes, cuotas o límites, y un servidor personalizado debe exponer `/audio/transcriptions` con el modelo instalado.
- El micrófono debe tener permiso y no estar ocupado por otra aplicación; la duración máxima es de 600 s y el audio enviado no puede superar 24 MB.

## [v0.4.0] - 2026-12-26

### Añadido

- Nuevo módulo **Personalización** (`personalizacion`, ajuste `enablePersonalizacion`), desactivado por defecto y con activación independiente desde su pestaña o los ajustes:
  - **Icono de Inicio de Discord**: plantillas propias (Original, Corazón, Estrella, Luna, Rayo, Corona, Gato, Fantasma, Cohete y Calavera), imagen propia por URL `http(s)` o `data:image`, color hexadecimal, escala, resplandor con color e intensidad y animaciones Pulso, Flotar, Vaivén, Rebote y Girar.
  - **Capas decorativas sobre el icono**: corona, orejas de gato, aureola, gafas, mejillas y destellos, además de un emoji o símbolo extra de hasta 12 caracteres con seis posiciones y opacidad configurable.
  - **Colores de la interfaz**: paletas Original de Discord, Medianoche, Neón, Bosque, Atardecer, Lavanda, Carmesí, Océano y Oscuridad (AMOLED), diez colores individuales editables en modo personalizado, degradado opcional en botones y acentos, redondeo de bordes de 0 a 24 px y CSS propio.
  - **Panel de diseño** con vista previa en vivo de la paleta, el icono, las capas y la animación, y controles para restablecer icono o colores.
- 32 claves nuevas en `settings.ts` para el módulo Personalización: `enablePersonalizacion`, `iconTemplate`, `iconCustomImage`, `iconColor`, `iconScale`, `iconGlow`, `iconGlowColor`, `iconGlowStrength`, `iconAnimation`, `iconOverlayCrown`, `iconOverlayCatEars`, `iconOverlayHalo`, `iconOverlayGlasses`, `iconOverlayBlush`, `iconOverlaySparkles`, `iconOverlayEmoji`, `iconOverlayEmojiPosition`, `iconOverlayOpacity`, `uiColorPreset`, `uiBackgroundColor`, `uiSurfaceColor`, `uiElevatedColor`, `uiAccentColor`, `uiAccentSecondaryColor`, `uiTextColor`, `uiMutedTextColor`, `uiDangerColor`, `uiSuccessColor`, `uiWarningColor`, `uiAccentGradient`, `uiRadius` y `uiCustomCss`.

### Cambios

- Registrado el módulo Personalización en `modules/index.ts` y añadidos términos de búsqueda y descripción del plugin en `index.tsx`.
- El módulo inyecta su CSS en `<style id="cordy-personalizacion-runtime">` y decora el icono de Inicio con atributos y capas propias; los cambios de ajustes se aplican en caliente mediante `onSettingChange`.
- Documentación actualizada en `README.md` con el módulo Personalización, sus 32 ajustes, compatibilidad, limitaciones y estructura de archivos; `CHANGELOG.md` añade la versión v0.4.0; `DESARROLLO.md` explica cómo probar el módulo visual, comprobar su limpieza y qué hacer si cambian los selectores de Discord.

### Seguridad y compatibilidad

- **Personalización** empieza desactivada y con valores que conservan el aspecto original (icono y paleta originales, brillo y animación desactivados, sin capas ni CSS, radio 0).
- Al desactivarse elimina la etiqueta de estilos, los atributos del icono, las capas decorativas, el `MutationObserver`, el `ResizeObserver`, el oyente de redimensionado y las suscripciones a ajustes. No usa parches estáticos ni requiere recargar Discord.
- El panel avisa de un posible solapamiento con `ClientTheme` u otros plugins que cambien los colores globales; la personalización del icono no se ve afectada.
- Las URLs de imagen se limitan a `http(s)` o `data:image` y el emoji se escapa antes de insertarse; el CSS propio se aplica bajo responsabilidad de quien lo escribe.
- Se mantienen sin cambios los módulos Misiones, Dispositivo, las doce add-ons comunitarias, `native.ts`, los scripts de instalación y su atribución original.

### Limitaciones conocidas

- El icono de Inicio se localiza mediante selectores y clases internas de Discord (`guildsnav___home`, `homeIcon_`); una actualización de Discord que los cambie puede requerir adaptar el módulo.
- Las imágenes remotas se solicitan al servidor indicado por su URL; las capas decorativas son dibujos propios de Cordy.
- El CSS propio y las variables de paleta pueden solaparse con temas externos; se recomienda usar una sola herramienta de tema para los colores base.

## [v0.3.0] - 2026-12-26

### Añadido

- Doce add-ons comunitarias integradas como módulos `CordyModule` independientes, todas **desactivadas por defecto** y con activación propia desde el panel de Cordy o los ajustes:
  - **FakeDeafen** (`enableFakeDeafen`): sordera y silencio simulados, botón en la cuenta y atajo opcional. Autor original: Nandak070 (GPL-3.0-or-later).
  - **VoiceChatUtilities** (`enableVoiceChatUtilities`): acciones masivas en canales de voz con pausas configurables. Autores originales: Nandak070 y dutake (GPL-3.0-or-later).
  - **BetterActivities** (`enableBetterActivities`): iconos en la lista de miembros, carrusel de actividades en perfiles y panel de actividades de la cuenta. Autores originales: Vendicated, D3SOX, Arjix, AutumnVN, thororen e IllusiuonOfLiving (GPL-3.0-or-later).
  - **FollowUser** (`enableFollowUser`): seguimiento de usuarios por voz con menú contextual, indicador e opciones conservadoras. Autor original: Nandak070 (GPL-3.0-or-later).
  - **NotifyUserChanges** (`enableNotifyUserChanges`): vigilancia de cambios de estado, voz, perfil, apodo y actividad con notificaciones animadas e historial. Autores originales: 0fau y najette (GPL-3.0-or-later).
  - **ChannelTabs** (`enableChannelTabs`): pestañas de canales, mensajes directos, rutas y grupos, con menús contextuales y atajos. Autor original: kamaras (GPL-3.0-or-later).
  - **HotkeyNav** (`enableHotkeyNav`): atajos y pistas visuales para notificaciones, mensajes directos, servidores y canales. Autor original: kamaras (GPL-3.0-or-later).
  - **MinimalCallBar** (`enableMinimalCallBar`): barra de llamada compacta con avatares, controles, tooltip y menús de volumen/silencio local. Autor original: kamaras (GPL-3.0-or-later).
  - **BetterBlockIgnore** (`enableBetterBlockIgnore`): ocultación ampliada de mensajes, respuestas, menciones, reacciones y miembros bloqueados o ignorados. Autor original: kamaras, basado en NoBlockedMessages de rushii, Samu y jamesbt365 (GPL-3.0-or-later).
  - **CompactDMBar** (`enableCompactDMBar`): barra lateral de Inicio/Mensajes directos compacta con anchuras recordadas. Autor original: itsmeares (GPL-3.0-or-later).
  - **EntranceSounds** (`enableEntranceSounds`): selector nativo de sonidos de entrada sin Nitro y reproducción entre servidores a través de la voz. Autor original: itsmeares (GPL-3.0-or-later).
  - **AntiRickroll** (`enableAntiRickroll`): aviso informativo en mensajes con enlaces de Rickroll conocidos, enmascarados o personalizados. Autor original: Nandak070 (MIT, con componentes de Vencord GPL-3.0-or-later).
- Sistema compartido para las add-ons: `modules/compartido/settingsAdapter.ts` (`createCordySettings`), `modules/compartido/panel.tsx` (`ModulePanel`), animaciones compartidas y registro interno de atajos en `modules/compartido/keybinds/` basado en `_libKeybindRegistry` de kamaras.
- Detección de conflictos entre módulos propios y plugins externos en `modules/index.ts`; el panel muestra el módulo y el plugin implicados, el motivo, la recomendación y permite desactivar el módulo o aplicar una configuración de menos conflictos.
- Ajustes nuevos en `settings.ts` para las doce add-ons (incluidas claves ocultas para datos internos de NotifyUserChanges, ChannelTabs, CompactDMBar y FollowUser) y propagación de cambios mediante `modules/settingsHooks.ts`.
- Parches estáticos de los módulos portados declarados en `index.tsx`, con guards en tiempo de ejecución para que las funciones no actúen cuando el módulo está desactivado. El popout de perfil de BetterActivities conserva el renderizado nativo cuando el módulo está apagado y responde al cambio sin recargar; los parches de lista de miembros y estado de actividad siguen requiriendo recarga al cambiar su activación en caliente.
- Documentación actualizada en `README.md` con tabla de add-ons, autores, licencias, claves, avisos de ToS y limitaciones; `CHANGELOG.md` ampliado con esta versión; documento [DESARROLLO.md](DESARROLLO.md) con el flujo recurrente de desarrollo: copiar Cordy a Vencord, cuándo ejecutar `pnpm test:ts`, `pnpm lint`, `pnpm fmt:check`, `pnpm build` y `pnpm inject`, cómo probar `native.ts` y cómo publicar cambios.

### Cambios

- `components/CordyPanel.tsx` ahora se suscribe a todos los ajustes de Cordy para actualizar el estado y los conflictos en tiempo real, y muestra los conflictos también cuando el solapamiento es con otro módulo de Cordy.
- `index.tsx` combina los eventos Flux de Misiones con los de NotifyUserChanges y registra los helpers requeridos por los parches de las add-ons comunitarias.
- `settings.ts` propaga todos los cambios de ajustes a los módulos mediante `notifySettingChange`.
- Los módulos comunitarios usan `createCordySettings` en lugar de declarar ajustes duplicados o depender de `settingsHub`, autoactualizador o registros externos.
- Se mantienen atribución de autores originales, licencias y avisos de ToS en cabeceras, paneles de créditos y documentación; además, las cabeceras y comentarios descriptivos de los módulos portados están en español.

### Seguridad y compatibilidad

- Todas las add-ons comunitarias quedan desactivadas por defecto y limpiadas al desactivarse (oyentes, menús, adornos, temporizadores, animaciones, parches en tiempo de ejecución y APIs `window.__channelTabs` / `window.__minimalCallBar`). ChannelTabs y MinimalCallBar cancelan también sus temporizadores, observadores y animaciones pendientes en paradas forzadas.
- Los módulos con parches estáticos (`FakeDeafen`, `BetterActivities`, `FollowUser`, `BetterBlockIgnore`, `CompactDMBar` y `EntranceSounds`) indican que puede ser necesario recargar Discord al cambiar su activación.
- Se añaden avisos explícitos sobre riesgos de ToS y moderación en FakeDeafen, VoiceChatUtilities, FollowUser, NotifyUserChanges y EntranceSounds, y se recuerda que AntiRickroll solo muestra un aviso sin bloquear mensajes.

### Limitaciones conocidas

- Los parches estáticos se evalúan al cargar el plugin; retirarlos o aplicarlos en caliente puede requerir reiniciar Discord por completo.
- Las add-ons dependen de componentes y tiendas internas de Discord que pueden cambiar tras una actualización y romper algún parche.
- `EntranceSounds` puede infringir los términos de servicio de Discord y las políticas de algunos servidores; su uso es responsabilidad de cada persona.
- El resto de limitaciones de Misiones y Dispositivo descritas en v0.2.0 se mantienen.

## [v0.2.0] - 2026-12-25

### Añadido

- Estrategias configurables por familia de tarea en **Misiones**: juego (`playMode`), transmisión (`streamMode`), consola (`consoleMode`) y logros (`achievementMode`).
- Heartbeat directo por REST como vía universal para intentar completar tareas en cualquier plataforma y juego, con intervalos separados para actividad y para escritorio.
- Soporte para `PLAY_ON_DESKTOP_V2`, `ACHIEVEMENT_IN_ACTIVITY`, `ACHIEVEMENT_IN_GAME` (intento por heartbeat) y tipos de tarea desconocidos mediante heartbeat directo.
- Reintento automático con la siguiente tarea ejecutable en misiones `OR` cuando una tarea falla.
- Simulación local de juego ampliada: parchea `getRunningGames`, `getGameForPID`, `getVisibleGame`, `getVisibleRunningGames`, `getCandidateGames` y `getRunningDiscordApplicationIds`, usa metadatos reales de la aplicación y admite cola de sesión configurable (`playSessionTail`).
- Simulación local de transmisión con respaldo automático desde heartbeat directo usando clave de voz/DM real.
- Flujo opt-in de `ACHIEVEMENT_IN_ACTIVITY` mediante OAuth y backend Discord Says, con limpieza de solo las concesiones nuevas y peticiones CSP-exempt desde `native.ts`.
- Seguimiento de consola combinado con heartbeat directo y mensajes de error reales de Discord.
- Nuevo módulo **Dispositivo**: indicador en mensajes de la plataforma actual del autor (PC, web, móvil, consola o VR), con estilo icono, texto o ambos.
- Sistema de compatibilidad: `CordyModule` declara conflictos con plugins de Vencord, el panel muestra avisos activos, permite desactivar módulos afectados y ofrece «Aplicar configuración de menos conflictos».
- Activación y desactivación independiente de cada módulo desde ajustes o desde su pestaña, con parada y limpieza al desactivar.
- Ajustes nuevos: `enableQuests`, `enableDeviceIndicators`, `deviceIndicatorStyle`, `desktopHeartbeatInterval`, `attemptOnAnyPlatform`, `playMode`, `streamMode`, `consoleMode`, `achievementBypass`, `achievementMode`, `playSessionTail` y `taskOrder`.
- Script `scripts/instalar.sh` actualizado para copiar también `native.ts`.

### Cambios

- Las tareas de vídeo, juego, actividad, transmisión, consola, logros y tipos desconocidos se planifican sin bloquear por plataforma cuando «Intentar tareas de escritorio en cualquier plataforma» está activo.
- La interfaz de Misiones muestra avisos actualizados sobre estrategias, riesgos de ToS y limitaciones reales.
- Documentación ampliada con estrategias, compatibilidad, módulo Dispositivo y limitaciones reales.

### Limitaciones conocidas

- `ACHIEVEMENT_IN_GAME` depende de que Discord acepte un heartbeat directo; el logro real dentro del juego vinculado no se puede falsear de forma fiable.
- Las misiones de consola pueden seguir exigiendo una cuenta vinculada y en línea; las de transmisión pueden exigir un Go Live real con espectador.
- El bypass OAuth de logros está desactivado por defecto por su riesgo alto y puede depender de que el backend Discord Says de la actividad siga disponible.
- Automatizar misiones puede infringir los términos de servicio de Discord y conllevar riesgos para la cuenta.

## [v0.1.0] - 2026-12-24

### Añadido

- Estructura base de Cordy como userplugin modular de Vencord.
- Contrato `CordyModule` y registro de módulos con panel de pestañas.
- Primer módulo: **Misiones** (Discord Quests).
  - Listado de misiones activas y recompensas pendientes de reclamar.
  - Inscripción automática al pulsar **Completar misión**.
  - Ejecución manual con un solo trabajo activo a la vez.
  - Soporte para `WATCH_VIDEO`, `WATCH_VIDEO_ON_MOBILE`, `PLAY_ON_DESKTOP`, `STREAM_ON_DESKTOP`, `PLAY_ACTIVITY`, `PLAY_ON_XBOX` y `PLAY_ON_PLAYSTATION`.
  - Reclamo manual de recompensas mediante la acción nativa de Discord (con flujo CAPTCHA) y alternativa REST.
  - Panel de misiones con estado, progreso, recompensa, avisos y botones de detener.
  - Limpieza de simulaciones de juego y transmisión al detener, desactivar el plugin o reconectar.
- Ajustes configurables: intervalo de heartbeat, intervalo de vídeo, jitter, pausa tras inscripción y visibilidad de misiones no compatibles.
- Documentación en español: instalación, uso, configuración, limitaciones y guía para añadir nuevas add-ons.
- Script `scripts/instalar.sh` para copiar el plugin dentro de una copia local de Vencord.
- Licencia GPL-3.0-or-later.

### Limitaciones conocidas

- `PLAY_ON_DESKTOP_V2`, `ACHIEVEMENT_IN_GAME` y `ACHIEVEMENT_IN_ACTIVITY` no están soportadas.
- Las misiones de consola requieren una cuenta vinculada y en línea; las de transmisión requieren un espectador.
- Automatizar misiones puede infringir los términos de servicio de Discord y conllevar riesgos para la cuenta.
