#!/usr/bin/env bash
#
# Cordy, una suite de add-ons para Vencord
# Copyright (c) 2026 Chico-Estudioso y colaboradores
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Copia los archivos del plugin Cordy dentro de una copia local de Vencord.
#
# Uso:
#   ./scripts/instalar.sh [ruta/a/Vencord]
#
# Si no se indica la ruta, se usa la variable VENCORD_DIR o, si existe,
# ../Vencord.

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
CORDY_DIR="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

if [[ $# -ge 1 ]]; then
    VENCORD_DIR="$1"
elif [[ -n "${VENCORD_DIR:-}" ]]; then
    VENCORD_DIR="${VENCORD_DIR}"
elif [[ -d "${CORDY_DIR}/../Vencord" ]]; then
    VENCORD_DIR="${CORDY_DIR}/../Vencord"
else
    echo "Error: indica la ruta de tu copia local de Vencord." >&2
    echo "Uso: $0 /ruta/a/Vencord" >&2
    exit 1
fi

if [[ ! -d "${VENCORD_DIR}" ]]; then
    echo "Error: no existe el directorio de Vencord: ${VENCORD_DIR}" >&2
    exit 1
fi

if [[ ! -f "${VENCORD_DIR}/package.json" || ! -d "${VENCORD_DIR}/src" ]]; then
    echo "Error: ${VENCORD_DIR} no parece una copia de Vencord (faltan package.json o src/)." >&2
    exit 1
fi

for required in index.tsx native.ts settings.ts components modules; do
    if [[ ! -e "${CORDY_DIR}/${required}" ]]; then
        echo "Error: falta ${CORDY_DIR}/${required} en el repositorio de Cordy." >&2
        exit 1
    fi
done

PLUGINS_DIR="${VENCORD_DIR}/src/userplugins"
TARGET_DIR="${PLUGINS_DIR}/cordy"

mkdir -p "${PLUGINS_DIR}"

# Si existía un symlink u otra copia, se elimina solo el enlace/directorio destino.
if [[ -L "${TARGET_DIR}" || -e "${TARGET_DIR}" ]]; then
    rm -rf "${TARGET_DIR}"
fi

mkdir -p "${TARGET_DIR}"
cp -R "${CORDY_DIR}/index.tsx" "${CORDY_DIR}/native.ts" "${CORDY_DIR}/settings.ts" "${CORDY_DIR}/components" "${CORDY_DIR}/modules" "${TARGET_DIR}/"

echo "Cordy copiado en: ${TARGET_DIR}"
echo
echo "Ahora ejecuta dentro de Vencord:"
echo "  pnpm install --frozen-lockfile"
echo "  pnpm test:ts"
echo "  pnpm build"
echo "  pnpm inject"
