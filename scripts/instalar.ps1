#
# Cordy, una suite de add-ons para Vencord
# Copyright (c) 2026 Chico-Estudioso y colaboradores
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Copia los archivos del plugin Cordy dentro de una copia local de Vencord.
#
# Uso:
#   .\scripts\instalar.ps1 [-VencordDir <ruta\a\Vencord>]
#
# Si no se indica ruta, se usa la variable de entorno VENCORD_DIR o, si existe,
# ..\Vencord.

param(
    [string]$VencordDir
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$CordyDir = Split-Path -Parent $ScriptDir

if (-not $VencordDir) {
    if ($env:VENCORD_DIR) {
        $VencordDir = $env:VENCORD_DIR
    } else {
        $DefaultDir = Join-Path (Split-Path -Parent $CordyDir) "Vencord"
        if (Test-Path -LiteralPath $DefaultDir -PathType Container) {
            $VencordDir = $DefaultDir
        } else {
            Write-Error "Indica la ruta de tu copia local de Vencord. Uso: .\scripts\instalar.ps1 -VencordDir C:\ruta\a\Vencord"
            exit 1
        }
    }
}

if (-not (Test-Path -LiteralPath $VencordDir -PathType Container)) {
    Write-Error "No existe el directorio de Vencord: $VencordDir"
    exit 1
}

$VencordPackage = Join-Path $VencordDir "package.json"
$VencordSrc = Join-Path $VencordDir "src"
if (-not (Test-Path -LiteralPath $VencordPackage -PathType Leaf) -or -not (Test-Path -LiteralPath $VencordSrc -PathType Container)) {
    Write-Error "$VencordDir no parece una copia de Vencord (faltan package.json o src/)."
    exit 1
}

$Required = @("index.tsx", "native.ts", "settings.ts", "components", "modules")
foreach ($Item in $Required) {
    $Path = Join-Path $CordyDir $Item
    if (-not (Test-Path -LiteralPath $Path)) {
        Write-Error "Falta $Path en el repositorio de Cordy."
        exit 1
    }
}

$PluginsDir = Join-Path $VencordSrc "userplugins"
$TargetDir = Join-Path $PluginsDir "cordy"

New-Item -ItemType Directory -Force -Path $PluginsDir | Out-Null

# Si existía un enlace simbólico u otra copia, se elimina solo el destino.
if (Test-Path -LiteralPath $TargetDir) {
    Remove-Item -LiteralPath $TargetDir -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

foreach ($Item in $Required) {
    Copy-Item -LiteralPath (Join-Path $CordyDir $Item) -Destination $TargetDir -Recurse -Force
}

Write-Host "Cordy copiado en: $TargetDir"
Write-Host ""
Write-Host "Ahora ejecuta dentro de Vencord:"
Write-Host "  pnpm install --frozen-lockfile"
Write-Host "  pnpm test:ts"
Write-Host "  pnpm lint"
Write-Host "  pnpm fmt:check"
Write-Host "  pnpm build"
Write-Host "  pnpm inject"
