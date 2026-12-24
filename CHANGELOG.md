# Changelog

Todos los cambios relevantes de Cordy se documentan en este archivo.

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
