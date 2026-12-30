# Desarrollo y flujo de trabajo

Este documento reúne los pasos que hay que repetir al modificar Cordy y querer probarlo dentro de Vencord, además de los pasos para publicar cambios en el repositorio.

## Requisitos previos

- Node.js 18 o superior y `pnpm`.
- Una copia local de Vencord (por ejemplo en `../Vencord` respecto a Cordy).
- Discord de escritorio con Vencord inyectado (para probar en la app real).

Si usas **Windows**, la guía por sistema operativo y el script `scripts/instalar.ps1` están en [INSTALACION.md](INSTALACION.md).

La **primera vez** que se prepara el entorno de desarrollo:

```bash
cd /ruta/a/Cordy
./scripts/instalar.sh /ruta/a/Vencord

cd /ruta/a/Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
pnpm inject
```

Después de `pnpm inject`, cierra Discord por completo y vuelve a abrirlo. El script `instalar.sh` usa `../Vencord` si no se le pasa ruta, y siempre copia el contenido de Cordy en `Vencord/src/userplugins/cordy`. **No uses un symlink** en lugar de la copia: el empaquetador de Vencord puede resolver los alias `@components/*`, `@webpack/*`, etc. fuera de `src/` y fallar.

## Cada vez que cambias el código de Cordy

El ciclo normal es este:

1. **Edita siempre en el repositorio de Cordy**, no en `Vencord/src/userplugins/cordy` (la copia se sobrescribe en el siguiente paso).

2. **Copia Cordy a Vencord** (incluye `index.tsx`, `native.ts`, `settings.ts`, `components/` y `modules/`):

   ```bash
   cd /ruta/a/Cordy
   ./scripts/instalar.sh /ruta/a/Vencord
   ```

3. **Comprueba tipos y lint, y compila** dentro de Vencord:

   ```bash
   cd /ruta/a/Vencord
   pnpm test:ts
   pnpm lint
   pnpm fmt:check
   pnpm build
   ```

4. **Aplica los cambios en Discord**:
   - Si ya ejecutaste `pnpm inject` antes y sigues con la misma instalación de Vencord/Discord, **normalmente no hace falta repetir `pnpm inject`**: `pnpm build` actualiza `dist/` y Vencord en modo desarrollo carga ese `dist/` al arrancar. Basta con **reiniciar Discord por completo** (cerrar también desde el icono de la bandeja del sistema, no solo cerrar la ventana).
   - Ejecuta `pnpm inject` si es la **primera vez**, si has **actualizado o reinstalado Discord o Vencord**, o si has perdido el parche. Después reinicia Discord.
   - Si tras reiniciar no ves los cambios, ejecuta `pnpm inject` y vuelve a reiniciar Discord.

5. **Prueba en Discord**: activa el plugin **Cordy** en Ajustes → Vencord → Plugins y pulsa su engranaje para abrir el panel de Cordy.

## ¿Cuándo hace falta cada comando?

| Comando | ¿Cada cambio? | Cuándo se ejecuta | Qué hace |
| --- | --- | --- | --- |
| `./scripts/instalar.sh /ruta/a/Vencord` | Sí | Siempre que quieras probar cambios de Cordy en Vencord, o al cambiar de rama. | Borra la copia anterior y copia los archivos actuales de Cordy en `src/userplugins/cordy`. |
| `pnpm install --frozen-lockfile` | No | Solo la primera vez o si cambian `package.json` o el lockfile de Vencord. | Instala las dependencias de Vencord. |
| `pnpm test:ts` | Recomendado | Después de cambios en archivos TypeScript/TSX. | Comprueba los tipos sin emitir archivos. |
| `pnpm lint` | Recomendado | Después de cambios de código. | Ejecuta el linter (`oxlint`) de Vencord. |
| `pnpm fmt:check` | Recomendado | Después de cambios de código o estilos. | Comprueba el formato de CSS, HTML, JSON y YAML con `oxfmt` sin modificar archivos. |
| `pnpm build` | Sí | Siempre que haya cambios que quieras probar en Discord (incluidos cambios en `native.ts`, `settings.ts` o solo estilos/interfaz). | Compila los plugins y genera `Vencord/dist/`, incluido el proceso principal para `native.ts`. |
| `pnpm inject` | No | Primera instalación, tras actualizar/reinstalar Discord o Vencord, o si Discord dejó de cargar Vencord. | Parchea la instalación de Discord para cargar Vencord en modo desarrollo desde tu copia local. |
| Reiniciar Discord por completo | Sí | Después de cada `pnpm build` que quieras probar. | Hace que Discord cargue el nuevo `dist/`. |

> Nota: los cambios solo en documentación o en el `LICENSE` no necesitan copiarse a Vencord ni compilarse para probarlos, aunque puedes ejecutar las comprobaciones si quieres validar el conjunto.

## Cambios en `native.ts`

`native.ts` se compila en el proceso principal de Vencord (`dist/vencordDesktopMain.js` o equivalente) y no en el renderer. Lo mismo ocurre con el código nativo de los módulos (`modules/zipPreview/native.ts` y `modules/exportToMarkdown/native.ts`), que se importa desde el `native.ts` raíz. Por eso, cada vez que modifiques cualquiera de ellos:

1. Ejecuta `./scripts/instalar.sh /ruta/a/Vencord` (copia también `modules/` de forma recursiva).
2. Ejecuta `pnpm build`.
3. Reinicia Discord por completo.
4. Si los helpers nativos no aparecen en `VencordNative.pluginHelpers.Cordy`, vuelve a ejecutar `pnpm inject` y reinicia de nuevo.

Los nombres expuestos en `VencordNative.pluginHelpers.Cordy` son los exports del `native.ts` raíz: `discordSaysAchievement`, `dictadoTranscribe`, `fetchDiscordAttachment`, `initLog` y `debugLog`. Los wrappers raíz validan el remitente y los argumentos antes de llamar al código del módulo.

## Probar el panel de Cordy

El panel es la puerta de entrada a todos los módulos. Tras copiar y compilar los cambios, reinicia Discord y abre Ajustes → Vencord → Plugins → engranaje de **Cordy**:

1. **Cabecera y estadísticas**: comprueba que el logo, el contador de módulos activos, la barra de progreso y los avisos pendientes coinciden con el estado real de los módulos.
2. **Búsqueda**: escribe parte del nombre de un módulo (por ejemplo «dictado» o «misiones»), una etiqueta o el nombre de un ajuste; prueba también sin tildes y en mayúsculas. El botón de limpiar debe vaciar la búsqueda.
3. **Filtros**: alterna los filtros de origen (**Propios**, **Comunidad**, **Portadas**) y de estado (**Todos**, **Activos**, **Inactivos**) y comprueba que los contadores, los grupos y la lista vacía con «Limpiar filtros» funcionan.
4. **Lista e interruptores**: activa y desactiva un módulo desde la fila y desde la ficha; comprueba que el estado se sincroniza en ambos sitios, que el módulo arranca o se detiene al instante y que el cambio persiste tras cerrar y volver a abrir el panel.
5. **Ficha y ajustes**: selecciona varios módulos y revisa sus etiquetas de origen y recarga, la sección desplegable de ajustes y los controles: interruptores, selección segmentada/desplegable, texto y contraseña (mostrar/ocultar), texto multilínea, números con rango, deslizantes y colores. Cambia valores, cierra y reabre el panel y confirma que se conservan.
6. **Paneles propios**: en **Personalización** debe verse la vista previa y todos sus controles sin una sección genérica duplicada; en **Dictado por voz**, el formulario de proveedor/clave/modelo completo; en **Misiones**, la lista y sus ajustes genéricos; en el resto, notas, créditos/licencias y contenido adicional.
7. **Compatibilidad**: activa temporalmente un módulo con conflicto o un plugin en conflicto y comprueba la sección desplegable, los botones **Desactivar módulo** y **Aplicar configuración de menos conflictos**, y que el aviso desaparece al resolverlo.
8. **Vencord estándar**: confirma que en el modal solo aparece el panel de Cordy y no cientos de ajustes crudos, que el engranaje sigue disponible en la tarjeta del plugin y que los cambios hechos en el panel se guardan en las claves de siempre.
9. **Ventana estrecha y accesibilidad**: reduce la anchura del modal o de la ventana y comprueba que la lista y la ficha se apilan sin cortes, que el foco es visible con teclado y que los interruptores responden a Espacio/Intro.

## Probar el módulo Personalización

**Personalización** no aplica parches estáticos: inyecta CSS y decora el icono de Inicio en tiempo de ejecución, así que los cambios de ajustes se ven en caliente sin ejecutar `pnpm inject` ni recargar Discord. Para probarlo:

1. Copia el plugin y compila (`./scripts/instalar.sh /ruta/a/Vencord` y `pnpm build` dentro de Vencord) tras cambiar el código del módulo.
2. Reinicia Discord por completo una vez si el `dist/` acaba de actualizarse y abre el panel de Cordy (Ajustes → Vencord → Plugins → engranaje de **Cordy**) → **Personalización** (o activa `enablePersonalizacion` desde su interruptor).
3. Comprueba que el módulo empieza desactivado y que el panel permite previsualizar sin alterar Discord. Al activarlo, prueba plantillas, imagen propia, color, escala, brillo, animaciones, capas y emoji; en colores, prueba una paleta, el modo personalizado con los diez colores, el degradado, el redondeo y el CSS propio.
4. Verifica que al desactivar el módulo desaparecen el `<style id="cordy-personalizacion-runtime">`, los atributos `data-cordy-home-icon` / `data-cordy-icon-host-position` / `data-cordy-icon-animation` y las capas `.cordy-icon-overlay-layer`, y que el icono vuelve al aspecto original.
5. Si el icono no cambia, comprueba en las herramientas de desarrollo que la barra de servidores sigue usando `data-list-item-id="guildsnav___home"` y clases `homeIcon_`; si Discord cambió esos selectores hay que adaptar `modules/personalizacion/index.tsx`. Si usas `ClientTheme` u otro plugin de temas, activa solo uno para los colores base: el panel mostrará el aviso de compatibilidad.

El CSS del panel y de las capas vive en `modules/personalizacion/style.css`; tras tocarlo ejecuta `pnpm fmt:check` y `pnpm build` como con cualquier otro cambio visual. Recuerda que el CSS propio se ejecuta tal cual y que las imágenes por URL se solicitan al servidor indicado.

## Probar el módulo Dictado por voz

**Dictado por voz** añade un botón a la barra del chat y usa el helper nativo `dictadoTranscribe` de `native.ts`, así que cualquier cambio en el módulo o en el helper necesita copiar y compilar:

1. Ejecuta `./scripts/instalar.sh /ruta/a/Vencord` y, dentro de Vencord, `pnpm test:ts`, `pnpm lint`, `pnpm fmt:check` y `pnpm build`.
2. Reinicia Discord por completo. Si el helper nativo no aparece, ejecuta `pnpm inject` y vuelve a reiniciar.
3. Abre el panel de Cordy (Ajustes → Vencord → Plugins → engranaje de **Cordy**), selecciona **Dictado por voz** y, si hace falta, actívalo con el interruptor de la ficha. Comprueba que empieza activado y que el panel muestra el estado del proveedor.
4. Configura un proveedor:
   - **OpenAI**: clave de `platform.openai.com/api-keys` y modelo vacío (`gpt-4o-mini-transcribe`) o `gpt-4o-transcribe`/`whisper-1`.
   - **Groq**: clave de `console.groq.com/keys` y modelo vacío (`whisper-large-v3-turbo`).
   - **Personalizado**: una URL como `http://127.0.0.1:8000/v1` (por ejemplo con whisper.cpp, faster-whisper o Speaches) y el modelo que espere el servidor. Solo se permite `http://` en localhost/127.0.0.1; el resto debe ser `https://`.
5. Entra en un chat con el módulo activado. Debe aparecer el botón de micrófono junto a la caja de chat. Pulsa una vez, habla y pulsa otra vez: el botón pasa por grabar → transcribir y el texto aparece en la caja (modo **Insertar**) o se envía (modo **Enviar**). Prueba también a pulsar mientras prepara el micrófono para cancelar y a agotar la duración máxima para ver la parada automática.
6. Comprueba los errores habituales: clave vacía o incorrecta, URL personalizada con `http://` remoto o con credenciales, formato de audio rechazado, grabación vacía, permiso de micrófono denegado y pérdida de conexión. Los mensajes deben ser claros y en español.
7. Desactiva el módulo mientras grabas o transcribes: el botón debe desaparecer, el micrófono liberarse y no debe insertarse ningún texto pendiente. Al reactivarlo, el botón vuelve a aparecer sin recargar Discord.

Para probar el helper sin claves reales puedes levantar un servidor local que responda en `POST /v1/audio/transcriptions` con `{"text":"hola"}` y usar el proveedor **Personalizado** apuntando a `http://127.0.0.1:<puerto>/v1`. La lógica de validación compartida vive en `modules/dictado/providers.ts` y el helper en `native.ts`; el renderer está en `modules/dictado/runtime.ts`.

## Probar las add-ons portadas

Las diecinueve add-ons portadas (`BetterPollDetails`, `UnreadCountBadge`, `MediaPlaybackSpeed`, `ReplyPingControl`, `FindReply`, `BetterInvites`, `MessageLinkTooltip`, `ExportMessages`, `DownloadAllAttachments`, `SplitLargeMessages`, `RecentDMSwitcher`, `VoiceRejoin`, `IgnoreCalls`, `ContentWarning`, `ZipPreview`, `Global Search`, `FocusMode`, `ExportToMarkdown` y `Transmisiones`) empiezan desactivadas. Tras copiar y compilar, reinicia Discord y actívalas de una en una desde Ajustes → Vencord → Plugins → Cordy:

1. **Parches dinámicos** (se activan sin recargar en su mayoría): comprueba encuestas con **BetterPollDetails**; canales con mensajes sin leer en **UnreadCountBadge** (incluido silenciar y el límite «+99»); control de velocidad en un audio, vídeo y mensaje de voz con **MediaPlaybackSpeed** (recarga si lo activas con Discord abierto); respuestas en **ReplyPingControl** probando lista de permitidos y bloqueados; el botón «Saltar a la respuesta» y el navegador flotante en **FindReply**; invitaciones descubribles con **BetterInvites**; vista previa de enlaces, respuestas y reenvíos con **MessageLinkTooltip**; exportación de un mensaje y del botón de contactos (recarga para los contactos) con **ExportMessages**; descarga de adjuntos y límite de tamaño con **DownloadAllAttachments**; fragmentación de un texto de más de 2000 caracteres con **SplitLargeMessages** (recarga si activas el módulo tras iniciar Discord y no puedes escribir el texto largo); Ctrl+Tab y Ctrl+Mayús+Tab en **RecentDMSwitcher**; ignorar y descartar llamadas en **IgnoreCalls**; difuminado y revelado con **ContentWarning**; y el modo concentración con listas blancas en **FocusMode**.
2. **Reconexión de voz**: con **VoiceRejoin** activado, entra en un canal de voz, cierra Discord por completo, vuelve a abrirlo y comprueba que se reconecta tras el retraso configurado siempre que el canal siga disponible y no se haya superado la caducidad. Prueba también a salir del canal antes de cerrar para verificar que no reconecta.
3. **Global Search**: activa el módulo y pulsa la lupa de la barra del chat; busca en MD y en todos los servidores, carga más resultados y haz clic en uno para comprobar el cambio de canal y el salto al mensaje. Si Discord limita peticiones o devuelve un formato inesperado, revisa la consola con el prefijo `Cordy.GlobalSearch`.
4. **ZipPreview**: adjunta un ZIP pequeño con una carpeta, un `.txt` y una imagen, y despliega la vista previa en el mensaje. En escritorio debe aparecer el diálogo de confirmación del proceso principal; cancélalo y comprueba que no se descarga, y vuelve a aceptarlo para explorar carpetas, abrir el texto y ver la imagen. Comprueba que al desactivar el módulo se limpia la caché en memoria.
5. **ExportToMarkdown**: abre el menú contextual de un canal con poco historial y elige **Exportar a Markdown**; prueba un intervalo de fechas, cancela una exportación en curso, copia al portapapeles y descarga el archivo. Con `exportMarkdownDebugMode` activado debe crearse `cordy-export-to-markdown-debug.log` en la carpeta de datos local de Discord (puedes localizarla con `app.getPath("userData")` en desarrollo) y no debe escribirse nada si desactivas el modo.
6. **Limpieza y conflictos**: desactiva cada módulo y comprueba que desaparecen botones, insignias, vistas previas, parches visuales y atajos; el panel de Cordy debe avisar si está activo el plugin original equivalente. Los módulos con parches estáticos (`MediaPlaybackSpeed`, `SplitLargeMessages`, `Transmisiones` y la exportación de contactos de `ExportMessages`) indican en su ficha si necesitan recarga.
7. **Transmisiones**: con el módulo desactivado, comprueba que sigue disponible la calidad normal de transmisión y que no se aplican los ajustes WebRTC. Actívalo, recarga Discord y prueba en un canal de voz o directo:
   - En **Vencord Web o Vesktop**, inicia una transmisión de pantalla y comprueba que puedes elegir calidades reservadas a Nitro, que no aparece el aviso de mejora del servidor, que el audio de la transmisión es estéreo y que el bitrate supera el tope anterior de 2500 kbps. Si activas `transmisionesAv1`, verifica que el códec ofrecido es AV1 en equipos con codificación por hardware y que no degrada la transmisión en otros equipos.
   - En **Discord de escritorio**, comprueba que siguen disponibles las opciones de calidad Nitro y que no se exige nivel de mejora; los parches de bitrate y WebRTC no se aplican en este cliente.
   - Desactiva el módulo o cambia `transmisionesCalidadNitro`, `transmisionesQuitarLimite` o `transmisionesAv1`: el panel debe indicar que hace falta recargar Discord y, tras recargar, los cambios deben aplicarse o retirarse.
   - Con `WebScreenShareFixes` o `FakeNitro` activos, el panel debe mostrar el aviso de compatibilidad correspondiente. Confirma también que el módulo no altera el límite de subida de archivos.

## Publicar cambios en Cordy

El flujo habitual es rama aparte, push, PR y merge:

```bash
cd /ruta/a/Cordy
git checkout main
git pull --ff-only
git checkout -b feat/mi-cambio

# hacer cambios y probarlos

git add -A
git commit -m "feat: descripción del cambio"
git push -u origin feat/mi-cambio
gh pr create --base main --head feat/mi-cambio --title "..." --body "..."
gh pr merge --merge

git checkout main
git pull --ff-only
```

No hace falta ejecutar `pnpm build` ni copiar a Vencord para hacer el commit o el push: el repositorio de Cordy solo guarda el código fuente del plugin; Vencord y su `dist/` se mantienen en la otra carpeta.

## Problemas frecuentes

- **Error de resolución con `@components/...`, `@webpack/...`, etc.**: suele venir de usar un symlink en lugar de una copia. Ejecuta de nuevo `./scripts/instalar.sh /ruta/a/Vencord`.
- **Los cambios no aparecen en Discord**: comprueba que `./scripts/instalar.sh` se ejecutó después del último cambio, que `pnpm build` terminó sin errores y que cerraste Discord por completo. Si sigue igual, ejecuta `pnpm inject` y reinicia.
- **Error de tipos en `pnpm test:ts`**: no avances al build; corrige primero el error en Cordy y vuelve a copiar.
- **`pnpm install` no es necesario en cada iteración**: solo si Vencord cambia sus dependencias.
