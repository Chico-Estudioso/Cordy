# Changelog

Todos los cambios relevantes de Cordy se documentan en este archivo.

## [No publicado]

### Añadido

- Documento [DESARROLLO.md](DESARROLLO.md) con el flujo recurrente de desarrollo: copiar Cordy a Vencord, cuándo ejecutar `pnpm test:ts`, `pnpm lint`, `pnpm build` y `pnpm inject`, cómo probar `native.ts` y cómo publicar cambios.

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
