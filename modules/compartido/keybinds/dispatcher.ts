/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en _libKeybindRegistry de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { HeldModifiers, LayerHandler, ChordHandler } from "./types";
import { normalizeEvent, isModifierCode } from "./format";
import { getAll, getResolution, getDeclaration } from "./registry";

let listening = false;
const modHoldListeners = new Set<(mods: HeldModifiers) => void>();

// ─── Estado de acordes ───────────────────────────────────────────────────

let activeChord: {
    keybindId: string;
    declaration: ChordHandler;
    timer: ReturnType<typeof setTimeout>;
} | null = null;

function clearChord(): void {
    if (activeChord) {
        clearTimeout(activeChord.timer);
        activeChord = null;
    }
}

// ─── Detección de campos de texto ────────────────────────────────────────

/**
 * Comprueba si el elemento activo actual es un campo de texto.
 * Usa document.activeElement como respaldo porque los eventos despachados
 * manualmente con document.dispatchEvent() no tendrán e.target en el campo enfocado.
 */
function isTextInput(target: EventTarget | null): boolean {
    const el = (target instanceof HTMLElement && target !== document.documentElement && target !== document.body)
        ? target
        : document.activeElement;
    if (!(el instanceof HTMLElement)) return false;
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return true;
    if (el.getAttribute("role") === "textbox") return true;
    if (el.isContentEditable) return true;
    return false;
}

// ─── Extracción de dígitos ───────────────────────────────────────────────

function extractDigit(code: string): number | null {
    const match = code.match(/^Digit([1-9])$/);
    return match ? parseInt(match[1]) : null;
}

// ─── Despacho principal ──────────────────────────────────────────────────

function dispatch(e: KeyboardEvent): void {
    // Acorde pendiente — interceptar la segunda pulsación
    if (activeChord) {
        if (e.key === "Escape" && activeChord.declaration.cancelOnEscape) {
            clearChord();
            e.preventDefault();
            return;
        }
        const digit = extractDigit(e.code);
        if (digit !== null) {
            const { declaration } = activeChord;
            clearChord();
            e.preventDefault();
            e.stopPropagation();
            declaration.secondHandler(e, digit);
            return;
        }
        // No es dígito ni Escape: cancelar el acorde y continuar
        clearChord();
    }

    const normalized = normalizeEvent(e);
    const textFocused = isTextInput(e.target);

    // Comprobar atajos de capa (coincidencia solo del modificador + dígito)
    const digit = extractDigit(e.code);
    if (digit !== null) {
        const parts: string[] = [];
        if (e.ctrlKey) parts.push("ctrl");
        if (e.altKey) parts.push("alt");
        if (e.shiftKey) parts.push("shift");
        if (e.metaKey) parts.push("meta");
        const modString = parts.join("+");

        for (const kb of getAll()) {
            if (!kb.enabled) continue;
            if (!kb.keys) continue; // omitir atajos sin teclas (p. ej., valores predeterminados desactivados)
            if (textFocused && kb.textInputBehavior === "block") continue;
            if (kb.keys !== modString) continue;

            const decl = getDeclaration(kb.id);
            if (decl && typeof decl.handler === "object" && "type" in decl.handler) {
                if (decl.handler.type === "layer") {
                    e.preventDefault();
                    e.stopPropagation();
                    (decl.handler as LayerHandler).handler(e, digit);
                    return;
                }
                if (decl.handler.type === "chord") {
                    const chord = decl.handler as ChordHandler;
                    e.preventDefault();
                    e.stopPropagation();
                    chord.firstHandler(e, digit);
                    activeChord = {
                        keybindId: kb.id,
                        declaration: chord,
                        timer: setTimeout(clearChord, chord.timeout()),
                    };
                    return;
                }
            }
        }
    }

    // Recopilar atajos activados coincidentes (coincidencia exacta de combinación)
    const matches = getAll().filter(kb => {
        if (!kb.enabled) return false;
        if (kb.keys !== normalized) return false;
        if (textFocused && kb.textInputBehavior === "block") return false;
        return true;
    });

    if (matches.length === 0) return;

    if (matches.length === 1) {
        e.preventDefault();
        e.stopPropagation();
        matches[0].handler(e);
        return;
    }

    // Conflicto — comprobar la resolución
    const winner = getResolution(normalized);
    if (winner) {
        const winnerKb = matches.find(m => m.id === winner);
        if (winnerKb) {
            e.preventDefault();
            e.stopPropagation();
            winnerKb.handler(e);
            return;
        }
    }

    // Conflicto sin resolver — no llamar a nada, registrar advertencia
    console.warn(
        `[_keybindRegistry] Conflicto sin resolver para "${normalized}":`,
        matches.map(m => m.id).join(", "),
        "— resuélvelo en los ajustes de Cordy o cambia una de las combinaciones"
    );
}

// ─── Seguimiento de modificadores mantenidos ─────────────────────────────

let lastMods: HeldModifiers = { ctrl: false, alt: false, shift: false, meta: false };

function onModKey(e: KeyboardEvent): void {
    if (!isModifierCode(e.code)) return;

    const mods: HeldModifiers = {
        ctrl: e.ctrlKey,
        alt: e.altKey,
        shift: e.shiftKey,
        meta: e.metaKey,
    };

    // En keyup, el indicador del modificador liberado ya es false en el evento
    if (e.type === "keyup") {
        if (e.code.startsWith("Control")) mods.ctrl = false;
        else if (e.code.startsWith("Alt")) mods.alt = false;
        else if (e.code.startsWith("Shift")) mods.shift = false;
        else if (e.code.startsWith("Meta")) mods.meta = false;
    }

    if (mods.ctrl !== lastMods.ctrl || mods.alt !== lastMods.alt ||
        mods.shift !== lastMods.shift || mods.meta !== lastMods.meta) {
        lastMods = mods;
        modHoldListeners.forEach(fn => fn(mods));
    }
}

// ─── Ciclo de vida ───────────────────────────────────────────────────────

export function startDispatcher(): void {
    if (listening) return;
    document.addEventListener("keydown", dispatch, true);
    document.addEventListener("keydown", onModKey);
    document.addEventListener("keyup", onModKey);
    listening = true;
}

export function stopDispatcher(): void {
    if (!listening) return;
    document.removeEventListener("keydown", dispatch, true);
    document.removeEventListener("keydown", onModKey);
    document.removeEventListener("keyup", onModKey);
    listening = false;
    clearChord();
    lastMods = { ctrl: false, alt: false, shift: false, meta: false };
}

export function onModifierHold(fn: (mods: HeldModifiers) => void): () => void {
    modHoldListeners.add(fn);
    return () => { modHoldListeners.delete(fn); };
}
