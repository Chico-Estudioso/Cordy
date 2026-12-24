# Cordy

Suite modular de add-ons para [Vencord](https://github.com/Vendicated/Vencord). Por ahora incluye un primer módulo, **Misiones**, que permite completar manualmente **Discord Quests** (incluidas las que dan **Orbs** para el perfil) sin necesidad de jugar al juego ni poseer la plataforma, con control manual por misión.

> [!WARNING]
> Automatizar misiones puede infringir los términos de servicio de Discord y conllevar riesgos para tu cuenta. Cordy no garantiza que Discord no detecte estas peticiones ni que las recompensas se acrediten. Úsalo solo en tu propia cuenta y bajo tu responsabilidad.

## Estado

- Versión actual: **v0.1.0** (2026-12-24).
- Módulo incluido: **Misiones** (`quests`).
- Arquitectura preparada para añadir más add-ons como submódulos independientes.

## Módulo Misiones

El módulo lee tus Discord Quests desde el cliente de Discord y muestra en una lista las misiones activas o completadas pendientes de reclamar. Nada se ejecuta en segundo plano de forma automática: tú eliges qué misión activar y cuándo detenerla.

Cada misión muestra:

- Nombre, aplicación y recompensa (por ejemplo, `+30 Orbs`).
- Estado (`Sin inscribir`, `En curso`, `Completada · recompensa pendiente` o `Reclamada`).
- Tareas, progreso y objetivo de cada una.
- Botones **Completar misión**, **Detener misión** y **Reclamar recompensa**.

Al pulsar **Completar misión**, Cordy se inscribe en la misión si aún no lo estabas y ejecuta únicamente la primera tarea compatible. Solo se permite **un trabajo activo a la vez** para reducir el riesgo. Al terminar, la recompensa se reclama de forma manual.

### Tareas soportadas

| Tarea | Estado | Notas |
| --- | --- | --- |
| `WATCH_VIDEO` | Compatible | Envía el progreso del vídeo en tiempo real sin reproducirlo. |
| `WATCH_VIDEO_ON_MOBILE` | Compatible | Igual que la anterior, sin usar el móvil. |
| `PLAY_ON_DESKTOP` | Compatible | Simula que el juego está abierto en segundo plano; no requiere instalarlo. |
| `STREAM_ON_DESKTOP` | Compatible con condiciones | Simula la aplicación en emisión, pero debes iniciar una transmisión en un canal de voz con al menos un espectador para que Discord cuente el progreso. |
| `PLAY_ACTIVITY` | Compatible | Envía heartbeats de actividad sin abrir el juego. |
| `PLAY_ON_XBOX` | Limitada | Intenta iniciar el seguimiento de consola de Discord. Requiere una cuenta de Xbox vinculada y en línea jugando al juego; no se puede simular desde PC. |
| `PLAY_ON_PLAYSTATION` | Limitada | Igual que Xbox, con cuenta de PlayStation vinculada y en línea. |
| `PLAY_ON_DESKTOP_V2` | No soportada | Tipo no implementado en esta versión. |
| `ACHIEVEMENT_IN_GAME` | No soportada | Los logros los valida el servidor del juego. |
| `ACHIEVEMENT_IN_ACTIVITY` | No soportada | Los logros los valida el servidor de la actividad. |

Las misiones con operador `AND` requieren completar todas sus tareas; si alguna no es compatible, Cordy lo indica y bloquea la ejecución. Las misiones con operador `OR` se completan con cualquier tarea compatible.

### Reclamar recompensas

El botón **Reclamar recompensa** utiliza la acción nativa de Discord cuando está disponible para que puedas resolver una posible ventana CAPTCHA. Si no se encuentra esa acción, usa la API REST de Discord como alternativa. Las recompensas de tipo código pueden abrir el flujo nativo correspondiente.

## Instalación

Cordy es un **userplugin** de Vencord: se coloca dentro de una copia local de Vencord y se compila con él.

### Requisitos

- Node.js 18 o superior (probado con Node 22).
- [pnpm](https://pnpm.io/).
- Una copia local de Vencord (por ejemplo, `git clone https://github.com/Vendicated/Vencord`).

### Instalación con el script

```bash
git clone https://github.com/Chico-Estudioso/Cordy.git
cd Cordy
./scripts/instalar.sh /ruta/a/tu/Vencord
```

El script copia los archivos del plugin en `Vencord/src/userplugins/cordy`. No uses un symlink directo a este repositorio: el empaquetador de Vencord puede resolver los alias `@components/*`, `@webpack/*`, etc. fuera de `src/` y fallar al compilar.

Después compila e inyecta Vencord:

```bash
cd /ruta/a/tu/Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm build
pnpm inject
```

### Instalación manual

Copia en `Vencord/src/userplugins/cordy/` los siguientes elementos desde la raíz de Cordy:

- `index.tsx`
- `settings.ts`
- `components/`
- `modules/`

Después ejecuta `pnpm test:ts`, `pnpm build` y `pnpm inject` dentro de Vencord.

### Uso

1. Abre Discord con Vencord y activa el plugin **Cordy** en Ajustes → Vencord → Plugins.
2. Entra en los ajustes del plugin **Cordy** para ver el panel de la suite.
3. Abre la pestaña **Misiones** y pulsa **Actualizar lista** si acabas de abrir Discord.
4. Pulsa **Completar misión** en la misión deseada y espera a que termine.
5. Cuando figure como completada, pulsa **Reclamar recompensa**.
6. Revisa tu inventario o perfil de Discord para confirmar la recompensa (Orbs, decoración, etc.).

Si la lista indica que no se pudo leer la tienda de misiones, abre la página de Misiones de Discord, espera a que cargue y vuelve a pulsar **Actualizar lista**.

## Configuración

Los ajustes están en Ajustes → Vencord → Plugins → Cordy. Los valores por defecto son conservadores.

| Ajuste | Por defecto | Rango | Descripción |
| --- | --- | --- | --- |
| Intervalo de heartbeat (s) | 20 | 10–60 | Segundos entre heartbeats de misiones de actividad. Discord suma como máximo 2 minutos por heartbeat. |
| Intervalo de progreso de vídeo (s) | 10 | 5–60 | Cada cuántos segundos se envía el progreso de las misiones de vídeo. |
| Añadir aleatoriedad (jitter) | Activado | — | Aplica ±20 % aleatorio a las esperas entre peticiones para que el patrón sea menos regular. |
| Pausa tras inscribirse (s) | 3 | 0–30 | Espera después de inscribirse antes de empezar a enviar progreso. |
| Mostrar misiones no compatibles | Activado | — | Muestra también misiones con tareas no compatibles (logros, tipos desconocidos, etc.). |

## Limitaciones conocidas

- Las misiones de consola (`PLAY_ON_XBOX`, `PLAY_ON_PLAYSTATION`) dependen de que Discord acepte iniciar el seguimiento; sin una cuenta de consola vinculada y en línea jugando al juego no se completan. Cordy no puede falsear ese estado.
- Las misiones de transmisión (`STREAM_ON_DESKTOP`) requieren un espectador real en el canal de voz.
- Los logros (`ACHIEVEMENT_*`) y `PLAY_ON_DESKTOP_V2` no están soportados.
- La disponibilidad de recompensas, tipos de tarea y eventos internos de Discord cambia con el tiempo; si Discord modifica su API o el cliente, alguna función puede dejar de estar disponible.
- El reclamo de recompensa puede requerir resolver un CAPTCHA en la ventana nativa de Discord.
- El módulo depende de que Discord haya cargado `QuestStore`; hasta entonces la lista no estará disponible.
- El plugin está pensado para la app de escritorio de Discord con Vencord; no se ha probado en navegador ni en otros clientes.

## Arquitectura y cómo añadir otro add-on

Cada add-on es un submódulo que implementa el contrato `CordyModule` definido en `modules/types.ts`:

```ts
export interface CordyModule {
    id: string;
    name: string;
    description: string;
    start?(): void;
    stop?(): void;
    render(): ReactNode;
}
```

Pasos para añadir una nueva add-on:

1. Crea una carpeta dentro de `modules/`, por ejemplo `modules/mi-addon/`.
2. Implementa un objeto que cumpla `CordyModule` y exporta su componente de interfaz.
3. Registra el módulo en el array `modules` de `modules/index.ts`.
4. Si el módulo usa eventos de Flux o tareas en segundo plano, límpialo todo en `stop()` y en sus propias paradas manuales.
5. Añade sus ajustes en `settings.ts` o en un archivo de ajustes propio y documenta los nuevos campos en este README.

El panel principal (`components/CordyPanel.tsx`) muestra automáticamente una pestaña por cada módulo registrado. El módulo **Misiones** demuestra el patrón completo: lectura de la tienda del cliente, planificación de tareas, runtime con cancelación y limpieza, y panel React.

### Estructura del proyecto

```text
Cordy/
├── index.tsx                     # Definición del plugin Vencord y eventos Flux
├── settings.ts                   # Ajustes del plugin
├── components/
│   └── CordyPanel.tsx            # Panel con pestañas por módulo
├── modules/
│   ├── types.ts                  # Contrato CordyModule
│   ├── index.ts                  # Registro de módulos
│   └── quests/
│       ├── index.tsx             # Módulo Misiones
│       ├── types.ts              # Tipos de Quests de Discord
│       ├── quests.ts             # Lectura de QuestStore y utilidades
│       ├── tasks.ts              # Planificador de tareas
│       ├── api.ts                # Peticiones REST y reclamo nativo
│       ├── runtime.ts            # Ejecución manual, progreso y limpieza
│       └── components/
│           └── QuestsPanel.tsx   # Interfaz del módulo Misiones
├── scripts/
│   └── instalar.sh               # Copia el plugin a Vencord
├── CHANGELOG.md
├── LICENSE
└── README.md
```

## Desarrollo

Tras modificar el plugin, vuelve a copiarlo en Vencord (con `./scripts/instalar.sh /ruta/a/tu/Vencord`) y ejecuta desde Vencord:

```bash
pnpm test:ts
pnpm lint
pnpm build
```

## Licencia

Cordy se distribuye bajo la licencia **GNU General Public License v3.0 o posterior** (`GPL-3.0-or-later`). Consulta [LICENSE](LICENSE).
