# Instalación de Cordy por sistema operativo

Cordy es un **userplugin de Vencord**: no se instala solo, sino que se copia dentro de una copia local de Vencord y se compila con ella. Esta guía cubre **Windows**, **macOS** y **Linux**.

## Requisitos comunes

- **Node.js 18 o superior** (probado con Node 22).
- **pnpm** (puedes activarlo con `corepack enable`).
- **Git**.
- Una copia local de Vencord:

  ```bash
  git clone https://github.com/Vendicated/Vencord.git
  ```

- Discord de escritorio (recomendado) para probar Cordy. En la versión web algunas funciones nativas no están disponibles.

> Importante: Copia siempre el contenido de Cordy dentro de `Vencord/src/userplugins/cordy`. **No uses un symlink** hacia el repo de Cordy: el empaquetador de Vencord puede resolver mal los alias `@components/*`, `@webpack/*`, etc. y fallar al compilar.

---

## Windows

### 1. Preparar el entorno

Abre **PowerShell** (no hace falta WSL ni Git Bash) y comprueba las herramientas:

```powershell
node --version
corepack enable
pnpm --version
git --version
```

### 2. Clonar Cordy y Vencord

```powershell
cd $HOME\Proyectos
git clone https://github.com/Chico-Estudioso/Cordy.git
git clone https://github.com/Vendicated/Vencord.git
```

Deberías tener algo así:

```text
C:\Users\tu-usuario\Proyectos\
├── Cordy\
└── Vencord\
```

### 3. Copiar Cordy dentro de Vencord

Usa el script de PowerShell incluido:

```powershell
cd $HOME\Proyectos\Cordy
.\scripts\instalar.ps1 -VencordDir ..\Vencord
```

Si PowerShell bloquea la ejecución de scripts, lánzalo así:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\instalar.ps1 -VencordDir ..\Vencord
```

También puedes copiarlo manualmente desde PowerShell:

```powershell
$dest = "..\Vencord\src\userplugins\cordy"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item index.tsx, native.ts, settings.ts, components, modules -Destination $dest -Recurse -Force
```

### 4. Compilar e inyectar Vencord

```powershell
cd ..\Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
pnpm inject
```

`pnpm inject` localiza la instalación de Discord automáticamente. Si tienes varias instalaciones (Discord estable, PTB, Canary), el inyector te pedirá elegir.

### 5. Reiniciar Discord y activar Cordy

1. Cierra Discord por completo, incluido el icono de la bandeja del sistema (`Cerrar`).
2. Vuelve a abrirlo.
3. Entra en **Ajustes → Vencord → Plugins**, activa **Cordy** y pulsa su engranaje para abrir el panel.

### Actualizar Cordy en Windows

```powershell
cd $HOME\Proyectos\Cordy
git pull --ff-only
.\scripts\instalar.ps1 -VencordDir ..\Vencord

cd ..\Vencord
pnpm build
```

Reinicia Discord por completo. `pnpm inject` solo hace falta la primera vez, tras actualizar/reinstalar Discord o Vencord, o si Discord deja de cargar Vencord.

---

## macOS

### 1. Preparar el entorno

Abre **Terminal** (zsh) y comprueba las herramientas:

```bash
node --version
corepack enable
pnpm --version
git --version
```

Si instalas Node con Homebrew: `brew install node git` y luego `corepack enable`.

### 2. Clonar Cordy y Vencord

```bash
mkdir -p ~/Proyectos && cd ~/Proyectos
git clone https://github.com/Chico-Estudioso/Cordy.git
git clone https://github.com/Vendicated/Vencord.git
```

### 3. Copiar Cordy dentro de Vencord

```bash
cd ~/Proyectos/Cordy
chmod +x scripts/instalar.sh
./scripts/instalar.sh ~/Proyectos/Vencord
```

El script elimina la copia anterior de `Vencord/src/userplugins/cordy` y copia `index.tsx`, `native.ts`, `settings.ts`, `components/` y `modules/`.

### 4. Compilar e inyectar Vencord

```bash
cd ~/Proyectos/Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
pnpm inject
```

En macOS, `pnpm inject` puede pedir permisos de administrador y solicitar la ruta de la aplicación Discord (`/Applications/Discord.app`). Si macOS bloquea algún archivo por cuarentena, permite el acceso en **Ajustes del Sistema → Privacidad y seguridad**.

### 5. Reiniciar Discord y activar Cordy

1. Cierra Discord por completo con `Cmd + Q` (no basta con cerrar la ventana).
2. Vuelve a abrirlo.
3. Entra en **Ajustes → Vencord → Plugins**, activa **Cordy** y pulsa su engranaje.

### Actualizar Cordy en macOS

```bash
cd ~/Proyectos/Cordy
git pull --ff-only
./scripts/instalar.sh ~/Proyectos/Vencord

cd ~/Proyectos/Vencord
pnpm build
```

Reinicia Discord por completo.

---

## Linux

### 1. Preparar el entorno

Comprueba las herramientas en tu terminal:

```bash
node --version
corepack enable
pnpm --version
git --version
```

Instala Node 18+ desde el gestor de paquetes de tu distribución o con `nvm`. Activa `pnpm` con `corepack enable` si no lo tienes.

### 2. Clonar Cordy y Vencord

```bash
mkdir -p ~/Proyectos && cd ~/Proyectos
git clone https://github.com/Chico-Estudioso/Cordy.git
git clone https://github.com/Vendicated/Vencord.git
```

### 3. Copiar Cordy dentro de Vencord

```bash
cd ~/Proyectos/Cordy
chmod +x scripts/instalar.sh
./scripts/instalar.sh ~/Proyectos/Vencord
```

El script acepta la ruta de Vencord como argumento, usa `VENCORD_DIR` o, si existe, `../Vencord`:

```bash
./scripts/instalar.sh /ruta/a/Vencord
# o
VENCORD_DIR=/ruta/a/Vencord ./scripts/instalar.sh
```

### 4. Compilar e inyectar Vencord

```bash
cd ~/Proyectos/Vencord
pnpm install --frozen-lockfile
pnpm test:ts
pnpm lint
pnpm fmt:check
pnpm build
pnpm inject
```

Notas según la instalación de Discord:

- **Paquete `.deb` / `.rpm` / tar.gz oficial**: `pnpm inject` suele detectarlo automáticamente. Si no, indica la ruta con `pnpm inject -- -d /ruta/a/discord` o revisa las opciones de `pnpm inject --help`.
- **Flatpak o Snap**: el inyector oficial de Vencord puede no localizar o no poder modificar esas instalaciones; consulta la documentación de Vencord para tu formato y usa preferentemente la app oficial de Discord o Vesktop.
- Si el inyector necesita permisos de escritura en la carpeta de Discord, ejecútalo con `sudo` solo para ese paso.

### 5. Reiniciar Discord y activar Cordy

1. Cierra Discord por completo (incluida la bandeja del sistema).
2. Vuelve a abrirlo.
3. Entra en **Ajustes → Vencord → Plugins**, activa **Cordy** y pulsa su engranaje.

### Actualizar Cordy en Linux

```bash
cd ~/Proyectos/Cordy
git pull --ff-only
./scripts/instalar.sh ~/Proyectos/Vencord

cd ~/Proyectos/Vencord
pnpm build
```

Reinicia Discord por completo.

---

## Si usas Vesktop o Vencord Web

- **Vesktop**: incluye Vencord integrado, pero para cargar un userplugin propio como Cordy necesitas compilar Vencord con Cordy dentro y usar esa compilación en Vesktop/Vencord según su documentación. Las funciones que dependen de `native.ts` (dictado, descarga nativa de ZIP y registro de ExportToMarkdown) solo funcionan en la app de escritorio con Vencord inyectado.
- **Vencord Web**: puedes cargar Cordy si compilas Vencord para web, pero los helpers del proceso principal no estarán disponibles; Dictado por voz no podrá transcribir.

## Solución rápida de problemas

| Problema | Solución |
| --- | --- |
| Error al resolver `@components/...`, `@webpack/...`, etc. | Estás usando un symlink o una copia incompleta. Ejecuta de nuevo `instalar.sh` o `instalar.ps1`. |
| `pnpm: command not found` | Ejecuta `corepack enable` (o instala pnpm con `npm install -g pnpm`). |
| PowerShell no ejecuta `instalar.ps1` | Usa `powershell -ExecutionPolicy Bypass -File .\scripts\instalar.ps1 -VencordDir ..\Vencord`. |
| Los cambios no aparecen en Discord | Vuelve a copiar Cordy, ejecuta `pnpm build`, cierra Discord por completo y ábrelo de nuevo. Si sigue igual, ejecuta `pnpm inject` y reinicia. |
| Error de tipos en `pnpm test:ts` | Corrige el error en Cordy, vuelve a copiar y recompila. |
| El helper nativo de `native.ts` no aparece | Ejecuta `pnpm build`, reinicia Discord; si sigue sin aparecer, `pnpm inject` y reinicia de nuevo. |

Para el flujo completo de desarrollo y publicación de cambios, consulta [DESARROLLO.md](DESARROLLO.md).
