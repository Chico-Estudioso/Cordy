# Changelog

Todos los cambios relevantes de Cordy se documentan en este archivo.

## [No publicado]

Sin cambios pendientes de publicar.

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
