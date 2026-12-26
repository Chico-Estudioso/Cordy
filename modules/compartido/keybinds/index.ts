/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en _libKeybindRegistry de kamaras (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import type { KeybindRegistryAPI } from "./types";
import { getAll, getConflicts, onChange, register, resolve, setEnabled, unregister, updateKeys } from "./registry";
import { onModifierHold, startDispatcher } from "./dispatcher";

export type * from "./types";
export { codeToLabel, isModifierCode, normalizeEvent, parseKeybind, parseKeybindParts, serializeKeybind } from "./format";
export { getAll, getConflicts, onChange, register, resolve, setEnabled, unregister, updateKeys } from "./registry";
export { onModifierHold } from "./dispatcher";

declare global {
    interface Window {
        __keybindRegistry?: KeybindRegistryAPI;
    }
}

let installed = false;

/**
 * Inicializa el registro compartido de atajos solo si ningún otro plugin ha
 * creado ya el suyo. Así Cordy no pisa el registro de terceros.
 */
export function ensureKeybindRegistry(): void {
    if (installed) return;
    installed = true;

    startDispatcher();

    if (window.__keybindRegistry) return;

    window.__keybindRegistry = {
        register,
        unregister,
        getAll,
        getConflicts,
        resolve,
        updateKeys,
        setEnabled,
        onModifierHold,
        onChange,
    };
}
