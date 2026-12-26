/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en _libKeybindRegistry de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const MODIFIER_CODES = new Set([
    "ControlLeft", "ControlRight",
    "AltLeft", "AltRight",
    "ShiftLeft", "ShiftRight",
    "MetaLeft", "MetaRight",
]);

/** Convierte un KeyboardEvent.code en una etiqueta legible. */
export function codeToLabel(code: string): string {
    if (code.startsWith("Control")) return "ctrl";
    if (code.startsWith("Alt")) return "alt";
    if (code.startsWith("Shift")) return "shift";
    if (code.startsWith("Meta")) return "meta";
    if (code.startsWith("Key")) return code.slice(3).toLowerCase();
    if (code.startsWith("Digit")) return code.slice(5);
    return code.toLowerCase();
}

/** Comprueba si un código corresponde a una tecla modificadora. */
export function isModifierCode(code: string): boolean {
    return MODIFIER_CODES.has(code);
}

/**
 * Normaliza un KeyboardEvent en una cadena de tecla canónica.
 * Formato: "ctrl+alt+shift+meta+KeyCode" (los modificadores siempre en este orden).
 * Si la tecla pulsada ES un modificador, devuelve una cadena solo de modificadores (p. ej., "ctrl+alt").
 */
export function normalizeEvent(e: KeyboardEvent): string {
    const parts: string[] = [];
    if (e.ctrlKey) parts.push("ctrl");
    if (e.altKey) parts.push("alt");
    if (e.shiftKey) parts.push("shift");
    if (e.metaKey) parts.push("meta");

    if (!isModifierCode(e.code)) {
        parts.push(e.code);
    }

    return parts.join("+");
}

/** Divide una cadena de atajo en partes. */
export function parseKeybind(keybind: string): string[] {
    return keybind.split("+").map(s => s.trim()).filter(Boolean);
}

/** Une las partes de un atajo en una cadena. */
export function serializeKeybind(parts: string[]): string {
    return parts.join("+");
}

/**
 * Extrae los indicadores de modificadores y el código de tecla de una cadena de atajo guardada.
 * Devuelve { ctrl, alt, shift, meta, code }, donde code es la parte no modificadora (o null si solo hay modificadores).
 */
export function parseKeybindParts(keybind: string): {
    ctrl: boolean; alt: boolean; shift: boolean; meta: boolean;
    code: string | null;
} {
    const parts = parseKeybind(keybind);
    let ctrl = false, alt = false, shift = false, meta = false;
    let code: string | null = null;

    for (const part of parts) {
        switch (part.toLowerCase()) {
            case "ctrl": ctrl = true; break;
            case "alt": alt = true; break;
            case "shift": shift = true; break;
            case "meta": meta = true; break;
            default: code = part; break;
        }
    }

    return { ctrl, alt, shift, meta, code };
}
